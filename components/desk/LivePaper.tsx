"use client";

import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { cash } from "./market";
import { useLocal } from "./state";

type Quote = {
  instrument: string;
  symbol: string;
  price: number;
  time: number;
  market: "open" | "closed" | "unknown";
};
type Fill = { qty: number; price: number; time: number };
type Book = { instrument: string; symbol: string; fills: Fill[] };
const day = (time: number) =>
  new Date(time + 330 * 60000).toISOString().slice(0, 10);
const clock = (time: number) =>
  new Date(time).toLocaleTimeString("en-IN", { timeZone: "Asia/Kolkata" });
const amount = (n: number) => Number.isFinite(n) && n > 0 && n <= 1e12;
const whole = (n: number) =>
  Number.isSafeInteger(n) && n !== 0 && Math.abs(n) <= 1e7;
const fresh = (time: number, now: number) =>
  Number.isSafeInteger(time) &&
  time <= now &&
  now - time <= 15000 &&
  day(time) === day(now);

function subscribe(update: () => void) {
  const events = ["storage", "desk:change", "paper:changed"];
  events.forEach((name) => window.addEventListener(name, update));
  return () =>
    events.forEach((name) => window.removeEventListener(name, update));
}
function read(key: string) {
  try {
    return JSON.stringify(
      [
        key,
        "desk.limit",
        "desk.exposure",
        "desk.loss",
        "desk.locked",
        "desk.privacy",
      ].map((name) => localStorage.getItem(name)),
    );
  } catch {
    return "";
  }
}

function parse(snapshot: string, date: string) {
  try {
    const [raw, cap, exposure, loss, locked, privacy] = (
      JSON.parse(snapshot) as (string | null)[]
    ).map((v, i) =>
      v === null
        ? i === 0
          ? null
          : i < 4
            ? 0
            : false
        : (JSON.parse(v) ?? undefined),
    );
    if (
      ![cap, exposure, loss].every((n) => n === 0 || amount(n)) ||
      typeof locked !== "boolean" ||
      typeof privacy !== "boolean"
    )
      return null;
    const book: Book | null = raw;
    let held = 0,
      prev = 0;
    if (book !== null) {
      if (
        !book ||
        typeof book.instrument !== "string" ||
        !book.instrument ||
        typeof book.symbol !== "string" ||
        !book.symbol ||
        !Array.isArray(book.fills) ||
        !book.fills.length
      )
        return null;
      for (const t of book.fills) {
        if (
          !whole(t.qty) ||
          !amount(t.price) ||
          !Number.isSafeInteger(t.time) ||
          t.time < prev ||
          day(t.time) !== date
        )
          return null;
        held += t.qty;
        if (!Number.isSafeInteger(held) || held < 0) return null;
        prev = t.time;
      }
    }
    return { book, cap, exposure, loss, locked, privacy, held, prev };
  } catch {
    return null;
  }
}

export function LivePaper(quote: Quote) {
  const [hidden] = useLocal("privacy", false);
  const [now, tick] = useState(0);
  useEffect(() => {
    const update = () => tick(Date.now());
    update();
    const timer = setInterval(update, 1000);
    return () => clearInterval(timer);
  }, [quote.time]);
  const date = day(now);
  const storageKey = "desk.livePaper." + date;
  const snapshot = useSyncExternalStore(
    subscribe,
    () => read(storageKey),
    () => "",
  );
  if (!now) return null;
  const state = parse(snapshot, date);
  if (hidden || state?.privacy)
    return <small>Intraday paper trading hidden in privacy mode.</small>;
  if (!state)
    return (
      <small role="alert">
        Cannot verify local limits or history. Intraday paper trading is locked.
      </small>
    );
  if (state.book && state.book.instrument !== quote.instrument)
    return (
      <small>
        Today’s intraday paper book is locked to {state.book.symbol}. One
        instrument per IST day.
      </small>
    );
  return (
    <Ticket
      key={quote.instrument + date}
      {...{ quote, state, snapshot, storageKey, now }}
    />
  );
}

function Ticket({
  quote,
  state,
  snapshot,
  storageKey,
  now,
}: {
  quote: Quote;
  state: NonNullable<ReturnType<typeof parse>>;
  snapshot: string;
  storageKey: string;
  now: number;
}) {
  const { instrument, symbol, price, time, market } = quote;
  const { book, held, exposure, loss, locked } = state;
  const fills = book?.fills ?? [];
  const [side, setSide] = useState(1);
  const [units, setUnits] = useState("1");
  const [limit, setLimit] = useState(state.cap ? String(state.cap) : "");
  const [review, setReview] = useState<{
    signature: string;
    time: number;
  } | null>(null);
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState("");
  const active = useRef<AbortController | null>(null);
  const cap = Number(limit);
  const qty = side * Number(units);
  const total = Math.abs(qty) * price;
  const gross = held * price;
  const dayPnl =
    Math.round(
      fills.reduce((sum, t) => sum + t.qty * (price - t.price), 0) * 100,
    ) / 100;
  const ticket = {
    instrument,
    price,
    qty,
    cap,
    held,
    locked,
    gross,
    dayPnl,
    exposure,
    loss,
  };
  const signature = JSON.stringify([snapshot, ticket, symbol]);
  function issue() {
    if (locked) return "Paper trading is locked.";
    if (!navigator.locks)
      return "Requires browser support for safe cross-tab updates.";
    if (market !== "open") return "Waiting for a confirmed open market.";
    // A new tick can arrive between timer updates. Review, confirmation and
    // commit independently compare timestamps with the actual clock.
    if (
      !amount(price) ||
      time > now + 1000 ||
      !fresh(time, Math.max(now, time)) ||
      time < state.prev
    )
      return "Waiting for a fresh quote within 15 seconds.";
    if (!whole(qty) || Number(units) <= 0) return "Enter whole shares.";
    if (held + qty < 0) return "Insufficient paper shares.";
    if (!Number.isSafeInteger(held + qty)) return "Cannot verify quantity.";
    if (!amount(cap)) return "Set an order cap in rupees.";
    if (state.cap && cap > state.cap)
      return "Cap exceeds your paper order limit.";
    if (total > cap + 1e-7) return "Order exceeds your cap.";
    if (!(gross >= 0 && gross <= 1e12 && Math.abs(dayPnl) <= 1e12))
      return "Cannot verify risk totals.";
    if (qty > 0 && exposure && gross + total > exposure + 1e-7)
      return "Exposure limit exceeded.";
    if (qty > 0 && loss && dayPnl <= -loss) return "Daily loss limit reached.";
    return "";
  }
  const problem = issue();
  const reviewed =
    !!review &&
    signature === review.signature &&
    fresh(review.time, now) &&
    time >= review.time &&
    !problem;
  useLayoutEffect(() => () => active.current?.abort(), [signature, reviewed]);
  if (review && !reviewed) {
    setReview(null);
    setMessage("Quote or limits changed. Review again.");
  }

  async function confirm() {
    if (
      !reviewed ||
      !review ||
      active.current ||
      !fresh(review.time, Date.now()) ||
      !fresh(time, Date.now()) ||
      read(storageKey) !== snapshot
    )
      return;
    const abort = new AbortController();
    active.current = abort;
    setPending(true);
    const signal = AbortSignal.any([abort.signal, AbortSignal.timeout(8000)]);
    try {
      const response = await fetch("/api/upstox/paper", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...ticket, time: review.time }),
        redirect: "error",
        cache: "no-store",
        signal,
      });
      const verified = await response.json();
      if (
        !response.ok ||
        verified.state !== "verified" ||
        verified.price !== price ||
        verified.time < review.time
      )
        throw Error();
      await navigator.locks.request("desk.livePaper", { signal }, () => {
        const at = Date.now();
        if (
          signal.aborted ||
          read(storageKey) !== snapshot ||
          !fresh(review.time, at) ||
          !fresh(verified.time, at)
        )
          throw Error();
        const next: Book = {
          symbol,
          instrument,
          fills: [...fills, { qty, price, time: verified.time }],
        };
        localStorage.setItem(storageKey, JSON.stringify(next));
        window.dispatchEvent(new Event("paper:changed"));
      });
      setMessage("Paper fill saved on this device.");
    } catch {
      setMessage(
        "Unable to verify the quote, limits or local book. Review again.",
      );
    } finally {
      active.current = null;
      setPending(false);
      setReview(null);
    }
  }

  return (
    <details>
      <summary>Intraday paper · {symbol}</summary>
      <div className="stack ticket">
        <small>
          Local simulation only. Separate from daily paper holdings. One
          instrument per IST day. No carryover, fees or broker orders.
        </small>
        <div className="ticket-summary">
          <b>
            {held} shares held · {fills.length} paper fills
          </b>
          {amount(price) && Number.isSafeInteger(time) && time > 0 && (
            <small>
              Marked at {cash(price)} · {clock(time)} IST · Value {cash(gross)}{" "}
              · Day P&amp;L {cash(dayPnl)}
            </small>
          )}
          <small>
            Exposure limit {exposure ? cash(exposure) : "off"} · Daily loss
            limit {loss ? cash(loss) : "off"}
          </small>
        </div>
        <div className="flexrow">
          {[1, -1].map((s) => (
            <button
              type="button"
              key={s}
              disabled={pending}
              aria-pressed={side === s}
              onClick={() => {
                setReview(null);
                setSide(s);
                setMessage("");
              }}
            >
              {s === 1 ? "Paper buy" : "Paper sell"}
            </button>
          ))}
        </div>
        <label>
          Shares
          <input
            type="number"
            min="1"
            step="1"
            disabled={pending}
            value={units}
            onChange={(e) => {
              setReview(null);
              setUnits(e.target.value);
              setMessage("");
            }}
          />
        </label>
        <label>
          Order cap ₹
          <input
            type="number"
            min="0.01"
            step="0.01"
            disabled={pending}
            value={limit}
            placeholder="Required"
            onChange={(e) => {
              setReview(null);
              setLimit(e.target.value);
              setMessage("");
            }}
          />
        </label>
        {problem && <small>{problem}</small>}
        {reviewed && review ? (
          <div className="ticket-summary">
            <b>
              {qty > 0 ? "Buy" : "Sell"} {Math.abs(qty)} {symbol} at{" "}
              {cash(price)} · {cash(total)}
            </b>
            <small>
              {clock(review.time)} IST · {held + qty} shares after fill · Cap{" "}
              {cash(cap)}
            </small>
            <button
              type="button"
              className="primary"
              onClick={confirm}
              disabled={pending}
            >
              {pending ? "Verifying…" : "Confirm paper fill"}
            </button>
            <button
              type="button"
              onClick={() => {
                active.current?.abort();
                setReview(null);
              }}
            >
              Cancel review
            </button>
          </div>
        ) : (
          <button
            type="button"
            disabled={!!problem || pending}
            onClick={() => {
              setMessage("");
              if (fresh(time, Date.now())) setReview({ signature, time });
            }}
          >
            Review intraday paper order
          </button>
        )}
        <small role="status">{message}</small>
        {fills.length > 0 && (
          <details>
            <summary>Today’s paper fills</summary>
            {fills.map((t, i) => (
              <div key={i}>
                {clock(t.time)} IST · {t.qty > 0 ? "Buy" : "Sell"}{" "}
                {Math.abs(t.qty)} at {cash(t.price)}
              </div>
            ))}
          </details>
        )}
      </div>
    </details>
  );
}
