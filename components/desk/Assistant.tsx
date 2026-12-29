"use client";

import { useEffect, useRef, useState } from "react";
import { Mic, Search, Send, BookmarkPlus } from "lucide-react";
import { getSessionToken } from "./auth";
import { type Stock, stocks, last, cash, change, pct } from "./market";
import { reportFor } from "./Research";
import { type Topic, isTopic, matchTopics } from "@/app/api/assistant/topics";
import "./assistant.css";

type Evidence = { title: string; text: string; source: string; href: string };

function explain(s: Stock, topic: Topic): Evidence {
  const b = last(s);
  const chart = {
    source: "Alpha Vantage · BSE daily · " + b.date,
    href: "/terminal?symbol=" + encodeURIComponent(s.symbol),
  };
  const tail = s.bars.slice(-20);
  const avg = tail.reduce((n, x) => n + x.c, 0) / tail.length;
  const high = Math.max(...tail.map((x) => x.h));
  const low = Math.min(...tail.map((x) => x.l));
  const prev = s.bars.slice(-21, -1);
  const vol = prev.reduce((n, x) => n + x.v, 0) / prev.length;
  const peers = stocks.filter(
    (x) =>
      x.symbol !== s.symbol &&
      last(x).date === b.date &&
      x.bars.at(-2)?.date === s.bars.at(-2)?.date,
  );
  switch (topic) {
    case "day":
      return {
        ...chart,
        title: "At the close",
        text:
          cash(b.c) +
          " · " +
          pct(change(s)) +
          " from the previous close of " +
          cash(s.bars.at(-2)!.c) +
          ". Prices alone cannot establish a cause.",
      };
    case "peers":
      return {
        ...chart,
        title: "Relative performance",
        text: peers.length
          ? peers.filter((x) => change(x) > change(s)).length +
            " of " +
            peers.length +
            " other tracked companies had a higher close-to-close return than " +
            s.symbol +
            " (" +
            pct(change(s)) +
            ")."
          : "No other closes for the same dates.",
      };
    case "trend":
      return {
        ...chart,
        title: "Chart trend",
        text:
          prev.length === 20
            ? "The close is " +
              pct((b.c / avg - 1) * 100) +
              " relative to the 20-session average of " +
              cash(avg) +
              ". Five-session return " +
              pct(change(s, 5)) +
              " · 20-session return " +
              pct(change(s, 20)) +
              "."
            : "Insufficient daily closes.",
      };
    case "range":
      return {
        ...chart,
        title: "Trading range",
        text:
          "Over " +
          tail.length +
          " sessions the price ranged from " +
          cash(low) +
          " to " +
          cash(high) +
          ". The latest close is " +
          pct((b.c / high - 1) * 100) +
          " relative to that high.",
      };
    case "volume":
      return {
        ...chart,
        title: "Trading activity",
        text:
          b.v.toLocaleString("en-IN") +
          " shares traded." +
          (vol > 0 && prev.length === 20
            ? " That’s " +
              (b.v / vol).toFixed(2) +
              "× the previous 20-session average. Volume does not identify buyer intent."
            : ""),
      };
  }
  const report = reportFor(s);
  const rows = report?.sections.quarters || [];
  const labels = {
    income: ["Revenue", "Sales"],
    profit: ["Net Profit", "EPS in Rs"],
    costs: ["Expenses", "Interest"],
  }[topic];
  const values = rows
    .filter((row) => labels.includes(row[0]))
    .map((row) => {
      const [a, b] = row
        .slice(-2)
        .map((x) => (x?.trim() ? Number(x.replaceAll(",", "")) : NaN));
      if (!Number.isFinite(a) || !Number.isFinite(b)) return "";
      const unit = row[0] === "EPS in Rs" ? "" : " cr";
      return (
        row[0] +
        " from " +
        cash(a) +
        unit +
        " to " +
        cash(b) +
        unit +
        (a > 0 ? " (" + pct((b / a - 1) * 100) + ")" : "")
      );
    })
    .filter(Boolean);
  return {
    title: "Consolidated quarterly results",
    text: values.length
      ? rows[0].slice(-2).join(" → ") + " · " + values.join(" · ")
      : "No comparable quarters available.",
    source: "Screener.in · Quarterly statements",
    href: report?.url || "/stocks",
  };
}

type Voice = {
  lang: string;
  start: () => void;
  abort: () => void;
  onresult: (event: { results: SpeechRecognitionResultList }) => void;
  onerror: () => void;
  onend: () => void;
};
type VoiceWindow = Window & {
  SpeechRecognition?: new () => Voice;
  webkitSpeechRecognition?: new () => Voice;
};
type Turn = {
  question: string;
  topics: Topic[];
  method: string;
  saved?: boolean;
};
type Props = {
  s: Stock;
  hidden: boolean;
  search: () => void;
  saveNote: (text: string) => void;
};

export function Assistant({ s, hidden, search, saveNote }: Props) {
  const [question, ask] = useState("");
  const [live, enable] = useState(false);
  const [turns, setTurns] = useState<Turn[]>([]);
  const [busy, wait] = useState(false);
  const [error, notice] = useState("");
  const [lang, select] = useState("en-IN");
  const [listening, listen] = useState(false);
  const mic = useRef<Voice | null>(null);
  const active = useRef<AbortController | null>(null);
  useEffect(
    () => () => {
      mic.current?.abort();
      active.current?.abort();
    },
    [],
  );
  function dictate() {
    if (mic.current) {
      mic.current.abort();
      return;
    }
    const w = window as VoiceWindow;
    const Recognizer = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!Recognizer) {
      notice(
        "Voice input is unavailable in this browser. Type your question instead.",
      );
      return;
    }
    try {
      const voice = new Recognizer();
      voice.lang = lang;
      voice.onresult = (e) => {
        if (mic.current === voice)
          ask(e.results[0][0].transcript.slice(0, 400));
      };
      voice.onerror = () =>
        notice(
          "Dictation stopped. Check microphone permissions and language support.",
        );
      voice.onend = () => {
        mic.current = null;
        listen(false);
      };
      notice("");
      mic.current = voice;
      voice.start();
      listen(true);
    } catch {
      mic.current = null;
      notice("Dictation unavailable.");
    }
  }
  async function submit(q: string, cloud = false) {
    if (busy || hidden || !q.trim()) return;
    notice("");
    let topics = matchTopics(q);
    if (cloud) {
      wait(true);
      const controller = new AbortController();
      active.current = controller;
      try {
        const token = await getSessionToken();
        if (!token) {
          notice("Sign in to use Gemini, or switch to local questions.");
          return;
        }
        const response = await fetch("/api/assistant", {
          method: "POST",
          signal: controller.signal,
          headers: {
            Authorization: "Bearer " + token,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            question: q,
            consent: true,
            previous: turns[0]?.topics,
          }),
        });
        if (!response.ok) {
          notice(
            response.status === 429
              ? "Request limit reached. Try later."
              : response.status === 401
                ? "Sign in again to use Gemini."
                : "Gemini unavailable. Switch to local questions.",
          );
          return;
        }
        const data = await response.json();
        topics = data.topics.filter(isTopic);
      } catch {
        notice("Couldn’t reach Gemini. Local questions are available.");
        return;
      } finally {
        active.current = null;
        wait(false);
      }
    }
    setTurns((old) =>
      [
        { question: q, topics, method: cloud ? "Gemini matched" : "Local" },
        ...old,
      ].slice(0, 6),
    );
    ask("");
  }
  if (hidden)
    return (
      <section className="pane stack">
        <h2>Ask ORION</h2>
        <p>Privacy mode is on. Show values in settings to resume research.</p>
      </section>
    );
  return (
    <section className="pane stack ask-orion">
      <div className="flexrow">
        <div>
          <small>Research assistant · {last(s).date}</small>
          <h2>Ask ORION</h2>
        </div>
        <button onClick={search}>
          <Search />
          {s.name}
        </button>
      </div>
      <div className="flexrow tools">
        {[
          "What changed?",
          "Compare peers",
          "Chart trend",
          "Quarterly results",
          "Trading volume",
        ].map((q) => (
          <button
            disabled={busy || listening}
            key={q}
            onClick={() => submit(q)}
          >
            {q}
          </button>
        ))}
      </div>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void submit(question.trim(), live);
        }}
      >
        <label htmlFor="orion-q">
          Ask about {s.symbol}’s chart or quarterly statements
        </label>
        <input
          id="orion-q"
          disabled={busy || listening}
          maxLength={400}
          value={question}
          onChange={(e) => ask(e.target.value)}
          placeholder="How has profit changed?"
          autoComplete="off"
        />
        <div className="flexrow">
          <button
            type="button"
            disabled={busy}
            aria-pressed={live}
            onClick={() => enable(!live)}
          >
            {live ? "Gemini on" : "Use Gemini"}
          </button>
          <button
            className="primary"
            type="submit"
            disabled={!question.trim() || busy || listening}
          >
            <Send />
            {busy ? "Matching…" : live ? "Send to Gemini" : "Ask locally"}
          </button>
        </div>
        <small>
          {live
            ? "Send only your typed question and previous topic labels to Gemini. Keep private details out. Quick questions stay local."
            : "Local matching · Prices, reports and calculations stay on this device."}
        </small>
      </form>
      <details>
        <summary>Voice input</summary>
        <small>
          Your browser may send audio to its speech provider. Review the
          transcript before submitting.
        </small>
        <div className="flexrow">
          <select
            disabled={listening}
            value={lang}
            onChange={(e) => select(e.target.value)}
            aria-label="Voice language"
          >
            <option value="en-IN">English</option>
            <option value="hi-IN">हिन्दी</option>
            <option value="te-IN">తెలుగు</option>
          </select>
          <button disabled={busy} aria-pressed={listening} onClick={dictate}>
            <Mic />
            {listening ? "Stop" : "Dictate"}
          </button>
        </div>
      </details>
      {error && <p role="alert">{error}</p>}
      {turns.length > 0 && (
        <div className="flexrow">
          <small>Recent questions · This session</small>
          <button disabled={busy} onClick={() => setTurns([])}>
            Clear conversation
          </button>
        </div>
      )}
      <div aria-live="polite" className="stack">
        {turns.map((turn, index) => {
          const facts = turn.topics.map((topic) => explain(s, topic));
          return (
            <article key={index} className="stack">
              <div className="flexrow">
                <b>{turn.question}</b>
                <small>{turn.method}</small>
              </div>
              {!facts.length && (
                <p>
                  I can explain recorded prices, volumes, comparisons and
                  company results. Try a quick question above.
                </p>
              )}
              {facts.map((fact, i) => (
                <div key={i}>
                  <h3>{fact.title}</h3>
                  <p>{fact.text}</p>
                  <a href={fact.href} target="_blank" rel="noopener noreferrer">
                    {fact.source} ↗
                  </a>
                </div>
              ))}
              {facts.length > 0 && (
                <button
                  disabled={turn.saved}
                  onClick={() => {
                    saveNote(
                      s.symbol +
                        " · " +
                        turn.question +
                        "\n" +
                        facts.map((f) => f.text + " · " + f.source).join("\n"),
                    );
                    setTurns((old) =>
                      old.map((t, i) =>
                        i === index ? { ...t, saved: true } : t,
                      ),
                    );
                  }}
                >
                  <BookmarkPlus />
                  {turn.saved ? "Saved to notes" : "Save to notes"}
                </button>
              )}
            </article>
          );
        })}
      </div>
      <small>
        Calculated from recorded data · Verify topic matches and sources. No
        advice or trade execution.
      </small>
    </section>
  );
}
export function ContextBrief({
  s,
  hidden,
  topic,
}: {
  s: Stock;
  hidden: boolean;
  topic: Topic;
}) {
  if (hidden) return null;
  const fact = explain(s, topic);
  return (
    <details>
      <summary>Ask ORION · {fact.title}</summary>
      <p>{fact.text}</p>
      <small>{fact.source}</small>
      <a href={"/analyst?symbol=" + s.symbol}>Ask about {s.symbol} ↗</a>
    </details>
  );
}
