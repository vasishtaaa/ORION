"use client";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Star, ArrowUpRight, ChevronRight, ChevronLeft } from "lucide-react";
import {
  type Stock,
  type Story,
  news,
  stocks,
  publishStocks,
  last,
  date,
  cash,
  trustedStory,
  sources,
} from "./market";
import { useLocal, flip } from "./state";
import "./wire.css";
import { LivePaper } from "./LivePaper";

const stamp = (time: number) =>
  new Date(time).toLocaleTimeString("en-IN", {
    timeZone: "Asia/Kolkata",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  }) + " IST";
const listeners = new Set<() => void>();
const subscribe = (fn: () => void) => {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
};
let checked = 0;
let readAt = 0;
// During hydration, useSyncExternalStore first returns the server default.
function storedLite() {
  try {
    return localStorage.getItem("desk.lite") === "true";
  } catch {
    return false;
  }
}
async function updateMarket(signal: AbortSignal) {
  if (signal.aborted || document.hidden || Date.now() - readAt < 300000) return;
  try {
    const response = await fetch("/api/market", { signal });
    if (!response.ok || signal.aborted) return;
    const payload = await response.json();
    if (signal.aborted) return;
    readAt = Date.now();
    if (
      !payload.checked ||
      payload.checked <= checked ||
      payload.stocks.length !== stocks.length
    )
      return;
    if (
      !stocks.every(
        (s, i) =>
          payload.stocks[i].symbol === s.symbol &&
          last(payload.stocks[i]).date >= last(s).date,
      )
    )
      return;
    publishStocks(payload.stocks);
    checked = payload.checked;
    listeners.forEach((fn) => fn());
  } catch {
    // Keep the dated snapshot and retry on the next visibility change.
  }
}
export function useMarket() {
  const [lite] = useLocal("lite", false);
  const changed = useSyncExternalStore(
    subscribe,
    () => checked,
    () => 0,
  );
  useEffect(() => {
    if (lite || storedLite()) return;
    const controller = new AbortController();
    const refresh = () => void updateMarket(controller.signal);
    // Avoid starting a full refresh for a workspace that is immediately replaced.
    const first = setTimeout(refresh, 200);
    const timer = setInterval(refresh, 300000);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      controller.abort();
      clearTimeout(first);
      clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [lite]);
  if (lite) return "Daily bars · Refresh paused";
  return changed
    ? "Daily · checked " + date(changed) + " " + stamp(changed)
    : "Cached daily bars";
}

type Quote = {
  state: string;
  instrument?: string;
  price?: number;
  time?: number;
  market?: "open" | "closed" | "unknown";
};
export function QuotePanel({ s }: { s: Stock }) {
  const [lite] = useLocal("lite", false);
  if (lite) return null;
  return <QuoteReader key={s.symbol} symbol={s.symbol} />;
}
export function QuoteReader({
  symbol,
  instrument,
}: {
  symbol: string;
  instrument?: string;
}) {
  const [quote, set] = useState<Quote>({ state: "loading" });
  const [paused, pause] = useState(false);
  const [hidden] = useLocal("privacy", false);
  const [now, tick] = useState(0);
  useEffect(() => {
    if (paused || storedLite()) return;
    let channel: EventSource | undefined;
    let retry: ReturnType<typeof setTimeout>;
    let request: AbortController | undefined;
    const query = new URLSearchParams(instrument ? { instrument } : { symbol });
    const stop = () => {
      clearTimeout(retry);
      request?.abort();
      channel?.close();
    };
    const start = async () => {
      stop();
      if (document.hidden) {
        set({ state: "loading" });
        return;
      }
      const controller = new AbortController();
      request = controller;
      const fallback = () => {
        channel?.close();
        if (controller.signal.aborted) return;
        set((prev) => ({ ...prev, market: undefined }));
        retry = setTimeout(start, 10000);
      };
      try {
        const response = await fetch("/api/upstox/quote?" + query, {
          cache: "no-store",
          signal: controller.signal,
        });
        const data: Quote = await response.json();
        if (controller.signal.aborted) return;
        set(data);
        if (data.state === "unconfigured" || data.state === "disconnected")
          return;
        if (
          !data.instrument ||
          data.state !== "connected" ||
          !window.EventSource
        )
          return fallback();
        channel = new EventSource("/api/upstox/stream?" + query);
        channel.onerror = fallback;
        channel.onmessage = (e) => {
          if (controller.signal.aborted) return;
          try {
            const next = JSON.parse(e.data);
            if (next.price > 0 && Number.isSafeInteger(next.time)) {
              tick(Date.now());
              set({ ...next, instrument: data.instrument });
            }
          } catch {
            fallback();
          }
        };
      } catch {
        if (!controller.signal.aborted) {
          set({ state: "unavailable" });
          fallback();
        }
      }
    };
    void start();
    document.addEventListener("visibilitychange", start);
    return () => {
      stop();
      document.removeEventListener("visibilitychange", start);
    };
  }, [symbol, instrument, paused]);
  const { state, time, price, market } = quote;
  useEffect(() => {
    if (!market) return;
    const timer = setInterval(() => tick(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [market]);
  if (state === "loading") return <small>Checking quote access…</small>;
  if (state === "unconfigured")
    return (
      <small>
        Upstox unavailable · Live prices and live paper trading are off.
      </small>
    );
  if (state === "disconnected")
    return (
      <details>
        <summary>Connect Upstox quotes</summary>
        <p>
          Read-only access for up to one hour. Live paper trades stay on this
          device.
        </p>
        <form action="/api/upstox/connect">
          <button type="submit">Continue to Upstox ↗</button>
        </form>
      </details>
    );
  const fresh = time && now >= time && now - time <= 15000;
  return (
    <section className="pane stack">
      <div className="flexrow">
        <div>
          {quote.instrument?.split("_")[0]} · {symbol} · Upstox{" "}
          {price && time ? (
            <>
              <strong>{cash(price)}</strong>
              <small>
                {market === "closed"
                  ? "Market closed"
                  : market === "open" && fresh
                    ? "Streaming · Market open"
                    : "Last trade · May be delayed"}{" "}
                · {date(time)} · {stamp(time)}
              </small>
            </>
          ) : (
            "Quote unavailable"
          )}
        </div>
        <button
          onClick={async () => {
            pause(true);
            try {
              const res = await fetch("/api/upstox/quote", {
                method: "DELETE",
              });
              if (!res.ok) throw Error();
              set(await res.json());
            } catch {
              set({ state: "unavailable" });
              pause(false);
            }
          }}
        >
          Disconnect
        </button>
      </div>
      {hidden ? (
        <small>Live paper ticket hidden by privacy mode.</small>
      ) : price && time && quote.instrument ? (
        <LivePaper
          instrument={quote.instrument}
          symbol={symbol}
          price={price}
          time={time}
          market={market ?? "unknown"}
        />
      ) : null}
    </section>
  );
}

function tone(title: string) {
  const up =
    /\b(gains?|rall(?:y|ies)|surge[sd]?|rises?|jumps?|growth|climbs?)\b/i.test(
      title,
    );
  const down =
    /\b(loss(?:es)?|falls?|drops?|slips?|declines?|cuts?|slumps?)\b/i.test(
      title,
    );
  return up === down
    ? "Mixed or neutral"
    : up
      ? "Positive wording"
      : "Negative wording";
}
function dedupe(items: Story[]) {
  const seen = new Set<string>();
  return items
    .filter(trustedStory)
    .filter((n) => {
      const key = n.title.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
      if (seen.has(n.link) || seen.has(key)) return false;
      seen.add(n.link);
      seen.add(key);
      return true;
    })
    .sort((a, b) => b.date - a.date);
}
export function Wire({ s, search }: { s: Stock; search: () => void }) {
  const [lite] = useLocal("lite", false);
  const [fresh, update] = useState<Story[]>([]),
    [filter, section] = useState("All"),
    [q, query] = useState(""),
    [source, choose] = useState("");
  const [saved, bookmark] = useLocal<string[]>("stories", []),
    [archive, keep] = useLocal<Story[]>("clippings", []);
  const [feeds, setFeeds] = useState<Set<string> | null>(null);
  // Hold the reading order steady across RSS updates and bookmark changes.
  const [reader, open] = useState<{ queue: Story[]; index: number } | null>(
    null,
  );
  const wire = useRef<HTMLElement>(null);
  const returnTo = useRef<string | null>(null);
  useEffect(() => {
    const root = wire.current;
    if (!root) return;
    if (reader) {
      root
        .querySelector<HTMLElement>("article")
        ?.focus({ preventScroll: true });
      root.scrollIntoView({ block: "start" });
    } else if (returnTo.current) {
      const row = Array.from(
        root.querySelectorAll<HTMLElement>(".headline"),
      ).find((el) => el.dataset.story === returnTo.current);
      const target = row ?? root.querySelector<HTMLElement>("h2");
      target?.focus({ preventScroll: true });
      target?.scrollIntoView({ block: "center" });
      returnTo.current = null;
    }
  }, [reader]);
  useEffect(() => {
    if (lite || storedLite()) return;
    const controller = new AbortController();
    async function refresh() {
      if (document.hidden) return;
      try {
        const response = await fetch("/api/news", {
          signal: controller.signal,
        });
        if (!response.ok) throw Error("RSS unavailable");
        const result = await response.json();
        const valid: Story[] = Array.isArray(result)
          ? result.filter(trustedStory)
          : [];
        if (controller.signal.aborted) return;
        const publishers = new Set(valid.map((n) => n.source));
        setFeeds(publishers);
        update((previous) => [
          ...valid,
          ...previous.filter((n) => !publishers.has(n.source)),
        ]);
      } catch {
        if (!controller.signal.aborted) setFeeds(new Set());
      }
    }
    void refresh();
    const timer = setInterval(refresh, 300000);
    return () => {
      controller.abort();
      clearInterval(timer);
    };
  }, [lite]);
  const stories = dedupe(
    filter === "Saved"
      ? [...archive, ...fresh, ...news].filter((n) => saved.includes(n.link))
      : [...fresh, ...news],
  );
  const items = stories.filter(
    (n) =>
      (!source || n.source === source) &&
      n.title.toLowerCase().includes(q.toLowerCase().trim()) &&
      (filter !== "Company" ||
        [s.symbol, s.name].some((x) =>
          (" " + n.title + " " + (n.summary || "") + " ")
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, " ")
            .includes(" " + x.toLowerCase().replace(/[^a-z0-9]+/g, " ") + " "),
        )),
  );
  const index = reader?.index ?? 0;
  const active = reader?.queue[index];
  const back = () => {
    returnTo.current = active?.link ?? null;
    open(null);
  };
  const move = (delta: number) => {
    if (reader?.queue[index + delta]) open({ ...reader, index: index + delta });
  };
  const save = (n: Story) => (
    <button
      aria-label="Save story"
      title={
        saved.includes(n.link) ? "Remove from saved stories" : "Save story"
      }
      aria-pressed={saved.includes(n.link)}
      onClick={() => {
        const rest = archive.filter((a) => a.link !== n.link);
        keep(saved.includes(n.link) ? rest : [n, ...rest]);
        bookmark(flip(saved, n.link));
      }}
    >
      <Star fill={saved.includes(n.link) ? "currentColor" : "none"} />
    </button>
  );
  const origin = (n: Story) => (
    <small>
      {n.source} · {date(n.date)} · {stamp(n.date)}{" "}
      {(!feeds?.has(n.source) || !fresh.some((f) => f.link === n.link)) &&
        " · Archive"}
    </small>
  );
  return (
    <section className="pane wire" ref={wire}>
      <div className="flexrow">
        <h2 tabIndex={-1}>Market news</h2>
        <small>
          {lite ? (
            "Low bandwidth · Refresh paused"
          ) : feeds === null ? (
            "Checking RSS feeds…"
          ) : feeds.size === 0 ? (
            "RSS unavailable · Showing cached stories"
          ) : (
            <>
              {feeds.size} / {Object.keys(sources).length} RSS feeds available ·
              Checks every 5 min
            </>
          )}
        </small>
      </div>
      {active && reader ? (
        <article
          tabIndex={-1}
          aria-labelledby="wire-title"
          onKeyDown={(event) => {
            if (
              event.altKey ||
              event.metaKey ||
              event.ctrlKey ||
              event.shiftKey
            )
              return;
            if (event.key === "Escape") back();
            if (event.key === "ArrowLeft") move(-1);
            if (event.key === "ArrowRight") move(1);
          }}
        >
          <div className="flexrow tools">
            <button onClick={back}>← Back to wire</button>
            <button disabled={index === 0} onClick={() => move(-1)}>
              <ChevronLeft />
              Previous
            </button>
            <button
              disabled={index === reader.queue.length - 1}
              onClick={() => move(1)}
            >
              Next
              <ChevronRight />
            </button>
            {save(active)}
            <small>
              {index + 1} of {reader.queue.length}
            </small>
          </div>
          {origin(active)}
          <h2 id="wire-title" aria-live="polite">
            {active.title}
          </h2>
          {active.summary && active.summary !== active.title && (
            <p>
              {active.summary}{" "}
              <small>Publisher excerpt · {active.source}</small>
            </p>
          )}
          <small>{tone(active.title)} · Headline keywords only</small>
          <a target="_blank" rel="noreferrer" href={active.link}>
            Read at {active.source} ↗
          </a>
        </article>
      ) : (
        <>
          <div className="flexrow tools">
            {["All", "Company", "Saved"].map((k) => (
              <button
                key={k}
                aria-pressed={filter === k}
                onClick={() => {
                  section(k);
                  open(null);
                }}
              >
                {k}
              </button>
            ))}
            <button
              onClick={() => {
                section("Company");
                search();
              }}
            >
              {s.symbol} ▾
            </button>
            <select
              aria-label="Publisher"
              value={source}
              onChange={(e) => choose(e.target.value)}
            >
              <option value="">All publishers</option>
              {Object.keys(sources).map((k) => (
                <option key={k}>{k}</option>
              ))}
            </select>
            <input
              type="search"
              aria-label="Filter headlines"
              placeholder="Filter headlines"
              value={q}
              onChange={(e) => query(e.target.value)}
            />
          </div>
          <div className="flexrow">
            <small role="status">
              {items.length} {items.length === 1 ? "headline" : "headlines"}
              {filter === "Company" && " · " + s.name}
            </small>
            {(source || q) && (
              <button
                onClick={() => {
                  query("");
                  choose("");
                }}
              >
                Clear filters
              </button>
            )}
          </div>
          {items.map((n, i) => (
            <div key={n.link}>
              {(!i || date(items[i - 1].date) !== date(n.date)) && (
                <h3>{date(n.date)}</h3>
              )}
              <div className="record">
                <button
                  className="headline"
                  data-story={n.link}
                  onClick={() => open({ queue: items, index: i })}
                >
                  {origin(n)}
                  {n.title}
                </button>
                {save(n)}
                <a
                  aria-label={"Open at " + n.source}
                  target="_blank"
                  rel="noreferrer"
                  href={n.link}
                >
                  <ArrowUpRight size={18} />
                </a>
              </div>
            </div>
          ))}
          {!items.length && (
            <p>
              {filter === "Saved"
                ? "No saved stories match these filters."
                : "No matching headlines in the current wire."}
            </p>
          )}
        </>
      )}
    </section>
  );
}
