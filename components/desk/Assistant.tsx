"use client";

import { useEffect, useRef, useState } from "react";
import { Mic, Search, Send, BookmarkPlus } from "lucide-react";
import { getSessionToken } from "./auth";
import { type Stock, stocks, last, cash, change, pct } from "./market";
import { reportFor } from "./Research";
import { type Topic, isTopic, matchTopics } from "@/app/api/assistant/topics";
import { AssistantStatement, language } from "./AssistantStatement";
import "./assistant.css";

type Evidence = {
  title: string;
  text: string;
  source: string;
  href: string;
  calculation?: {
    inputs: string[];
    formula?: string;
    dates: string;
    freshness: string;
  };
};

function explain(s: Stock, topic: Topic, lang = "en-IN"): Evidence {
  const t = language(lang);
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
  const peerCount = peers.filter((x) => change(x) > change(s)).length;
  const prevBar = s.bars.at(-2)!;
  const freshChart = "Alpha Vantage · BSE daily close (" + b.date + ")";
  switch (topic) {
    case "day":
      return {
        ...chart,
        title: t("At the close", "बंद भाव", "ముగింపు ధర"),
        text:
          cash(b.c) +
          " · " +
          t("Previous close", "पिछला बंद भाव", "గత ముగింపు ధర") +
          " " +
          cash(prevBar.c) +
          " · " +
          pct(change(s)) +
          ". " +
          t(
            "Prices alone cannot establish a cause.",
            "सिर्फ कीमतों से कारण नहीं पता चलता।",
            "ధరల ఆధారంగా మాత్రమే కారణాన్ని నిర్ధారించలేము.",
          ),
        calculation: {
          inputs: [
            "Close (" + b.date + "): " + cash(b.c),
            "Previous close (" + prevBar.date + "): " + cash(prevBar.c),
          ],
          formula: "((" + b.c + " / " + prevBar.c + ") − 1) × 100",
          dates: prevBar.date + " → " + b.date,
          freshness: freshChart,
        },
      };
    case "peers":
      return {
        ...chart,
        title: t("Relative performance", "तुलनात्मक प्रदर्शन", "సాపేక్ష పనితీరు"),
        text: peers.length
          ? s.symbol +
            " " +
            pct(change(s)) +
            " · " +
            t(
              "Other tracked companies with higher daily returns",
              "अधिक दैनिक रिटर्न वाली अन्य कंपनियाँ",
              "ఎక్కువ రోజువారీ రాబడి ఉన్న ఇతర కంపెనీలు",
            ) +
            " " +
            peerCount +
            " / " +
            peers.length
          : t(
              "No comparable closes.",
              "तुलना के लिए भाव उपलब्ध नहीं हैं।",
              "పోల్చడానికి ధరలు అందుబాటులో లేవు.",
            ),
        calculation: {
          inputs: [
            s.symbol + " daily return: " + pct(change(s)),
            "Comparable tracked peers: " + peers.length,
            "Peers ahead on same sessions: " + peerCount,
          ],
          dates: prevBar.date + " → " + b.date,
          freshness: freshChart,
        },
      };
    case "trend":
      return {
        ...chart,
        title: t("Chart trend", "चार्ट का रुझान", "చార్ట్ ధోరణి"),
        text:
          prev.length === 20
            ? t("20-session average", "20 सत्रों का औसत", "20 సెషన్ల సగటు") +
              " " +
              cash(avg) +
              " · " +
              t("Close vs average", "औसत से अंतर", "సగటుతో పోలిస్తే ముగింపు ధర") +
              " " +
              pct((b.c / avg - 1) * 100) +
              " · " +
              t("5-session return", "5 सत्रों का रिटर्न", "5 సెషన్ల రాబడి") +
              " " +
              pct(change(s, 5)) +
              " · " +
              t("20-session return", "20 सत्रों का रिटर्न", "20 సెషన్ల రాబడి") +
              " " +
              pct(change(s, 20))
            : t(
                "Insufficient daily closes.",
                "पर्याप्त आँकड़े नहीं हैं।",
                "తగిన ధరలు లేవు.",
              ),
        calculation:
          prev.length === 20
            ? {
                inputs: [
                  "Latest close (" + b.date + "): " + cash(b.c),
                  "20-session mean close: " + cash(avg),
                  "5-session base (" +
                    s.bars.at(-6)!.date +
                    "): " +
                    cash(s.bars.at(-6)!.c),
                  "20-session base (" +
                    s.bars.at(-21)!.date +
                    "): " +
                    cash(s.bars.at(-21)!.c),
                ],
                formula: "Close vs avg = ((close / mean20) − 1) × 100",
                dates: tail[0].date + " → " + b.date,
                freshness: freshChart,
              }
            : undefined,
      };
    case "range":
      return {
        ...chart,
        title: t("Trading range", "भाव का दायरा", "ధరల పరిధి"),
        text:
          tail.length +
          " " +
          t("sessions", "सत्र", "సెషన్లు") +
          " · " +
          cash(low) +
          " – " +
          cash(high) +
          " · " +
          t("Close vs high", "उच्चतम भाव से अंतर", "గరిష్ఠంతో పోలిస్తే ముగింపు ధర") +
          " " +
          pct((b.c / high - 1) * 100),
        calculation: {
          inputs: [
            "Window sessions: " + tail.length,
            "Lowest session low: " + cash(low),
            "Highest session high: " + cash(high),
            "Latest close (" + b.date + "): " + cash(b.c),
          ],
          formula: "Close vs high = ((close / high) − 1) × 100",
          dates: tail[0].date + " → " + b.date,
          freshness: freshChart,
        },
      };
    case "volume":
      return {
        ...chart,
        title: t("Trading activity", "कारोबार की मात्रा", "ట్రేడింగ్ పరిమాణం"),
        text:
          b.v.toLocaleString("en-IN") +
          " " +
          t("shares traded", "शेयरों का कारोबार", "షేర్లు ట్రేడ్ అయ్యాయి") +
          (vol > 0 && prev.length === 20
            ? " · " +
              (b.v / vol).toFixed(2) +
              "× " +
              t(
                "previous 20-session average",
                "पिछले 20 सत्रों का औसत",
                "గత 20 సెషన్ల సగటు",
              )
            : ""),
        calculation: {
          inputs: [
            "Session volume (" + b.date + "): " + b.v.toLocaleString("en-IN"),
            ...(prev.length === 20
              ? [
                  "Prior 20-session mean volume: " +
                    Math.round(vol).toLocaleString("en-IN"),
                ]
              : []),
          ],
          formula:
            vol > 0 && prev.length === 20
              ? "Relative volume = latestVolume / mean20Volume"
              : undefined,
          dates:
            prev.length === 20
              ? prev[0].date + " → " + b.date
              : b.date,
          freshness: freshChart,
        },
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
      const unit = row[0] === "EPS in Rs" ? "" : t(" cr", " करोड़", " కోట్లు");
      return (
        (
          {
            Sales: t("Sales", "बिक्री", "అమ్మకాలు"),
            Revenue: t("Revenue", "राजस्व", "ఆదాయం"),
            Expenses: t("Expenses", "खर्च", "వ్యయాలు"),
            Interest: t("Interest", "ब्याज", "వడ్డీ"),
            "Net Profit": t("Net profit", "शुद्ध लाभ", "నికర లాభం"),
            "EPS in Rs": "EPS",
          } as Record<string, string>
        )[row[0]] +
        " " +
        cash(a) +
        unit +
        " → " +
        cash(b) +
        unit +
        (a > 0 ? " (" + pct((b / a - 1) * 100) + ")" : "")
      );
    })
    .filter(Boolean);
  const periodLabels = rows[0]?.slice(-2) || [];
  const rawInputs = rows
    .filter((row) => labels.includes(row[0]))
    .map((row) => row[0] + ": " + row.slice(-2).join(" → "));
  return {
    title: t(
      "Consolidated quarterly results",
      "समेकित तिमाही परिणाम",
      "ఏకీకృత త్రైమాసిక ఫలితాలు",
    ),
    text: values.length
      ? periodLabels.join(" → ") + " · " + values.join(" · ")
      : t(
          "No comparable quarters available.",
          "तुलनीय तिमाहियाँ उपलब्ध नहीं हैं।",
          "పోల్చదగిన త్రైమాసికాలు లేవు.",
        ),
    source: "Screener.in · Quarterly statements",
    href: report?.url || "/stocks",
    calculation:
      values.length && periodLabels.length === 2
        ? {
            inputs: rawInputs,
            formula: "Sequential change = ((latest / prior) − 1) × 100",
            dates: periodLabels.join(" → "),
            freshness: "Screener.in · Archived consolidated snapshot",
          }
        : undefined,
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
  const t = language(lang),
    report = reportFor(s);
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
    <section className="pane stack ask-orion" lang={lang}>
      <div className="flexrow">
        <div>
          <small>
            {t("Research assistant", "शोध सहायक", "పరిశోధన సహాయకుడు")} ·{" "}
            {last(s).date}
          </small>
          <h2>Ask ORION</h2>
        </div>
        <select
          disabled={listening || busy}
          value={lang}
          onChange={(e) => select(e.target.value)}
          aria-label="Voice language"
        >
          <option value="en-IN">English</option>
          <option value="hi-IN">हिन्दी</option>
          <option value="te-IN">తెలుగు</option>
        </select>
        <button onClick={search}>
          <Search />
          {s.name}
        </button>
      </div>
      <div className="flexrow tools">
        {[
          t("What changed?", "क्या बदला?", "ధరలో మార్పు"),
          t("Compare peers", "कंपनियों की तुलना", "కంపెనీలను పోల్చండి"),
          t("Chart trend", "चार्ट का रुझान", "చార్ట్ ధోరణి"),
          t("Quarterly results", "तिमाही परिणाम", "త్రైమాసిక ఫలితాలు"),
          t("Trading volume", "कारोबार की मात्रा", "ట్రేడింగ్ వాల్యూమ్"),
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
          {s.symbol} ·{" "}
          {t(
            "Ask about the chart or quarterly statements",
            "चार्ट या तिमाही विवरण के बारे में पूछें",
            "చార్ట్ లేదా త్రైమాసిక నివేదికల గురించి అడగండి",
          )}
        </label>
        <input
          id="orion-q"
          disabled={busy || listening}
          maxLength={400}
          value={question}
          onChange={(e) => ask(e.target.value)}
          placeholder={t(
            "How has profit changed?",
            "लाभ कैसे बदला?",
            "లాభం ఎలా మారింది?",
          )}
          autoComplete="off"
        />
        <div className="flexrow">
          <button
            type="button"
            disabled={busy}
            aria-pressed={live}
            onClick={() => enable(!live)}
          >
            {live
              ? t("Gemini on", "Gemini चालू", "Gemini ఆన్")
              : t("Use Gemini", "Gemini चुनें", "Gemini వాడండి")}
          </button>
          <button
            className="primary"
            type="submit"
            disabled={!question.trim() || busy || listening}
          >
            <Send />
            {busy
              ? t("Matching…", "मिलान हो रहा है…", "పోల్చుతున్నాము…")
              : live
                ? t("Send to Gemini", "Gemini को भेजें", "Geminiకి పంపండి")
                : t("Ask locally", "यहीं पूछें", "ఇక్కడే అడగండి")}
          </button>
        </div>
        <small>
          {live
            ? t(
                "Send only your typed question and previous topic labels to Gemini. Keep private details out. Quick questions stay local.",
                "Gemini को केवल सवाल और पिछले विषयों के नाम भेजे जाते हैं। निजी जानकारी न लिखें। त्वरित प्रश्न यहीं रहते हैं।",
                "ప్రశ్న, గత అంశాల పేర్లు మాత్రమే Geminiకి పంపుతాం. వ్యక్తిగత సమాచారం ఇవ్వకండి. త్వరిత ప్రశ్నలు ఇక్కడే ఉంటాయి.",
              )
            : t(
                "Local matching · Prices, reports and calculations stay on this device.",
                "स्थानीय खोज · कीमतें, रिपोर्ट और गणनाएँ इसी डिवाइस पर रहती हैं।",
                "స్థానిక శోధన · ధరలు, నివేదికలు, లెక్కలు ఈ పరికరంలోనే ఉంటాయి.",
              )}
        </small>
      </form>
      {report?.sections.quarters && (
        <AssistantStatement
          lang={lang}
          symbol={s.symbol}
          rows={report.sections.quarters}
          url={report.url}
        />
      )}
      <details>
        <summary>{t("Voice input", "बोलकर पूछें", "మాట్లాడి అడగండి")}</summary>
        <small>
          {t(
            "Your browser may send audio to its speech provider. Review the transcript before submitting.",
            "आपका ब्राउज़र आवाज़ पहचानने वाली सेवा को ऑडियो भेज सकता है। भेजने से पहले लिखा हुआ प्रश्न जाँच लें।",
            "మీ బ్రౌజర్ ఆడియోను వాయిస్ సేవకు పంపవచ్చు. ప్రశ్న పంపే ముందు వచనాన్ని చూసుకోండి.",
          )}
        </small>
        <div className="flexrow">
          <button disabled={busy} aria-pressed={listening} onClick={dictate}>
            <Mic />
            {listening
              ? t("Stop", "रोकें", "ఆపండి")
              : t("Dictate", "बोलें", "మాట్లాడండి")}
          </button>
        </div>
      </details>
      {error && <p role="alert">{error}</p>}
      {turns.length > 0 && (
        <div className="flexrow">
          <small>
            {t(
              "Recent questions · This session",
              "इस सत्र के सवाल",
              "ఈ సెషన్‌లోని ప్రశ్నలు",
            )}
          </small>
          <button disabled={busy} onClick={() => setTurns([])}>
            {t("Clear conversation", "बातचीत मिटाएँ", "సంభాషణ తొలగించండి")}
          </button>
        </div>
      )}
      <div aria-live="polite" className="stack">
        {turns.map((turn, index) => {
          const facts = turn.topics.map((topic) => explain(s, topic, lang));
          return (
            <article key={index} className="stack">
              <div className="flexrow">
                <b>{turn.question}</b>
                <small>{turn.method}</small>
              </div>
              {!facts.length && (
                <p>
                  {t(
                    "I can explain recorded prices, volumes, comparisons and company results. Try a quick question above.",
                    "दर्ज भाव, कारोबार, तुलना या कंपनी के नतीजों पर ऊपर दिए सवालों में से कोई चुनें।",
                    "ధరలు, ట్రేడింగ్ పరిమాణం, పోలికలు లేదా కంపెనీ ఫలితాల గురించి పై ప్రశ్నల్లో ఒకటి ఎంచుకోండి.",
                  )}
                </p>
              )}
              {facts.map((fact, i) => {
                const internal = /^\/(?:terminal|stocks|screener)(?:[/?#]|$)/.test(
                  fact.href,
                );
                return (
                  <div key={i}>
                    <h3>{fact.title}</h3>
                    <p>{fact.text}</p>
                    {fact.calculation && (
                      <details className="calc-ledger">
                        <summary>
                          {t(
                            "Show calculation & dates",
                            "गणना और तारीखें दिखाएँ",
                            "లెక్కలు మరియు తేదీలు చూపండి",
                          )}
                        </summary>
                        <small>
                          {t("Dates", "तारीखें", "తేదీలు")}:{" "}
                          {fact.calculation.dates}
                        </small>
                        <small>
                          {t("Source", "स्रोत", "మూలం")}:{" "}
                          {fact.calculation.freshness}
                        </small>
                        {fact.calculation.formula && (
                          <small>
                            {t("Formula", "सूत्र", "సూత్రం")}:{" "}
                            {fact.calculation.formula}
                          </small>
                        )}
                        {fact.calculation.inputs.map((line, j) => (
                          <small key={j}>{line}</small>
                        ))}
                      </details>
                    )}
                    {internal ? (
                      <a href={fact.href}>{fact.source} →</a>
                    ) : (
                      <a
                        href={fact.href}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        {fact.source} ↗
                      </a>
                    )}
                  </div>
                );
              })}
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
                  {turn.saved
                    ? t("Saved to notes", "नोट्स में सहेजा गया", "నోట్స్‌లో భద్రపరిచాం")
                    : t("Save to notes", "नोट्स में सहेजें", "నోట్స్‌లో భద్రపరచండి")}
                </button>
              )}
            </article>
          );
        })}
      </div>
      <small>
        {t(
          "Calculated from recorded data · Verify topic matches and sources. No advice or trade execution.",
          "दर्ज आँकड़ों पर आधारित। विषय और स्रोत जाँचें। यहाँ सलाह या ट्रेड की सुविधा नहीं है।",
          "నమోదైన గణాంకాల ఆధారంగా లెక్కించాం. అంశం, మూలాలను పరిశీలించండి. సలహా లేదా ట్రేడింగ్ సదుపాయం లేదు.",
        )}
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
