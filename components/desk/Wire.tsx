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

type Quote = { state: string; price?: number; time?: number };
export function QuotePanel({ s }: { s: Stock }) {
  const [lite] = useLocal("lite", false);
  if (lite) return null;
  return <QuoteReader key={s.symbol} symbol={s.symbol} />;
}
function QuoteReader({ symbol }: { symbol: string }) {
  const [quote, set] = useState<Quote>({ state: "loading" });
  const disconnected = quote.state === "disconnected";
  useEffect(() => {
    if (disconnected || storedLite()) return;
    const controller = new AbortController();
    let active = true;
    let timer: ReturnType<typeof setTimeout>;
    async function poll() {
      if (!document.hidden) {
        try {
          const next = await (
            await fetch(
              "/api/upstox/quote?symbol=" + encodeURIComponent(symbol),
              { cache: "no-store", signal: controller.signal },
            )
          ).json();
          if (!active) return;
          set(next);
          if (next.state === "unconfigured" || next.state === "disconnected")
            return;
        } catch {
          if (active) set({ state: "unavailable" });
        }
      }
      if (active) timer = setTimeout(poll, 15000);
    }
    void poll();
    return () => {
      active = false;
      controller.abort();
      clearTimeout(timer);
    };
  }, [symbol, disconnected]);
  const { state, time, price } = quote;
  if (state === "loading") return null;
  if (state === "unconfigured")
    return (
      <small>
        Upstox unavailable · Charts and paper orders use daily closes.
      </small>
    );
  if (state === "disconnected")
    return (
      <details>
        <summary>Connect Upstox quotes</summary>
        <p>
          Optional sign-in for BSE quotes only. ORION reads the last trade every
          15 seconds for up to one hour. Paper orders still use daily closes.
        </p>
        <form method="get" action="/api/upstox/connect">
          <button type="submit">Continue to Upstox ↗</button>
        </form>
      </details>
    );
  return (
    <div className="flexrow pane">
      <div>
        Upstox · BSE · {symbol}{" "}
        {time && price ? (
          <>
            <strong>{cash(price)}</strong>
            <small>
              Last trade {date(time)} · {stamp(time)} · May be delayed
            </small>
          </>
        ) : (
          "Quote unavailable"
        )}
        <small>Chart and paper orders use daily closes.</small>
      </div>
      <button
        onClick={async () => {
          try {
            set(
              await (
                await fetch("/api/upstox/quote", { method: "DELETE" })
              ).json(),
            );
          } catch {
            set({ state: "unavailable" });
          }
        }}
      >
        Disconnect
      </button>
    </div>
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
