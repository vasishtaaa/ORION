"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowLeft, ChevronRight, RotateCcw } from "lucide-react";
import snapshot from "@/public/market.json";
import { cash, date, pct } from "./market";
import styles from "./Playground.module.css";

// Use one immutable calendar for the entire replay, including company switches.
const series = snapshot.stocks.map(({ symbol, name, bars }) => ({
  symbol,
  name,
  prices: new Map(
    bars
      .filter((b) => Number.isFinite(b.c) && b.c > 0)
      .map((b) => [b.date, b.c]),
  ),
}));
const dates = [...series[0].prices.keys()]
  .filter((d) => series.every((s) => s.prices.has(d)))
  .sort();
const start = Math.min(19, dates.length - 1);
const price = (n: number) =>
  "₹" +
  n.toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 4,
  });
type Fill = { symbol: string; session: number; shares: number; close: number };

function positions(book: Fill[], day: string) {
  return series.flatMap(({ symbol, prices }) => {
    let held = 0,
      average = 0,
      realised = 0;
    for (const fill of book) {
      if (fill.symbol !== symbol) continue;
      if (fill.shares > 0) {
        average =
          (held * average + fill.shares * fill.close) / (held + fill.shares);
      } else {
        realised += -fill.shares * (fill.close - average);
      }
      held += fill.shares;
    }
    if (!held && !book.some((fill) => fill.symbol === symbol)) return [];
    const close = prices.get(day)!;
    return [
      {
        symbol,
        held,
        average,
        realised,
        open: held * (close - average),
        value: held * close,
      },
    ];
  });
}

function History({ prices, fills }: { prices: number[]; fills: Fill[] }) {
  const low = Math.min(...prices),
    high = Math.max(...prices);
  const x = (i: number) => 10 + (780 * i) / (prices.length - 1);
  const y = (n: number) =>
    high === low ? 110 : 197 - (174 * (n - low)) / (high - low);
  const line = prices.map((p, i) => x(i) + "," + y(p)).join(" ");
  return (
    <figure>
      <div className={styles.row}>
        <small>High {price(high)}</small>
        <small>Low {price(low)}</small>
      </div>
      <svg
        className={styles.plot}
        viewBox="0 0 800 220"
        preserveAspectRatio="none"
        role="img"
        aria-label={`Historical closes from ${price(prices[0])} to ${price(prices.at(-1)!)}. Triangles indicate simulated buys and sells.`}
      >
        <defs>
          <linearGradient id="replayFill" x1="0" x2="0" y1="0" y2="1">
            <stop stopColor="#ffc18f" stopOpacity=".26" />
            <stop offset="1" stopColor="#ffc18f" stopOpacity="0" />
          </linearGradient>
        </defs>
        <polygon points={`10,220 ${line} 790,220`} fill="url(#replayFill)" />
        <polyline
          points={line}
          stroke="#ffc18f"
          fill="none"
          strokeWidth="2"
          vectorEffect="non-scaling-stroke"
        />
        {fills.map((f, i) => (
          <path
            key={i}
            transform={`translate(${x(f.session)} ${y(f.close)})`}
            d={f.shares > 0 ? "M0 5L-9 18H9Z" : "M0 -5L-9 -18H9Z"}
            fill={f.shares > 0 ? "#77ebcb" : "#ff9999"}
          />
        ))}
      </svg>
      <figcaption className={styles.row}>
        <small>{date(dates[0])}</small>
        <small>{date(dates[prices.length - 1])}</small>
      </figcaption>
    </figure>
  );
}

export default function Playground() {
  const [session, advance] = useState(start);
  const [symbol, choose] = useState(series[0].symbol);
  const [qty, change] = useState("1");
  const [book, record] = useState<Fill[]>([]);
  if (dates.length < 2)
    return (
      <main id="main-content" className={styles.page}>
        No shared closes available.{" "}
        <Link href="/terminal">Return to terminal</Link>
      </main>
    );
  const stock = series.find((s) => s.symbol === symbol)!;
  const day = dates[session];
  const prices = dates.slice(0, session + 1).map((d) => stock.prices.get(d)!);
  const close = prices.at(-1)!;
  const move = 100 * (close / prices.at(-2)! - 1);
  const rows = positions(book, day);
  const held = rows.find((r) => r.symbol === symbol)?.held ?? 0;
  const total = (key: "realised" | "open" | "value") =>
    rows.reduce((n, row) => n + row[key], 0);
  const shares = Number(qty);
  const valid =
    Number.isSafeInteger(shares) && shares > 0 && shares <= 1_000_000;
  const left = dates.length - session - 1;
  function fill(side: 1 | -1) {
    if (!valid || (side < 0 && shares > held)) return;
    record([...book, { symbol, session, shares: side * shares, close }]);
  }
  function reset() {
    if (
      book.length &&
      !window.confirm("Clear all simulated positions and restart the replay?")
    )
      return;
    record([]);
    advance(start);
    change("1");
  }
  return (
    <main id="main-content" className={styles.page}>
      <div className={styles.shell}>
        <header className={styles.row}>
          <Link prefetch={false} href="/terminal">
            <ArrowLeft size={16} /> Terminal
          </Link>
          <button onClick={reset}>
            <RotateCcw size={15} /> Reset replay
          </button>
        </header>
        <div>
          <h1>Simulation playground</h1>
          <p>
            Advance through historical closes and practise trades. Leaving
            clears this replay. Your paper portfolio stays separate.
          </p>
        </div>
        <div className={styles.grid}>
          <section className={styles.panel}>
            <div className={styles.row}>
              <select
                aria-label="Replay company"
                value={symbol}
                onChange={(e) => choose(e.target.value)}
              >
                {series.map((s) => (
                  <option key={s.symbol} value={s.symbol}>
                    {s.name}
                  </option>
                ))}
              </select>
              <small>BSE · {symbol}</small>
            </div>
            <div className={styles.row} aria-live="polite">
              <h2>
                {price(close)}{" "}
                <span className={move < 0 ? styles.down : styles.up}>
                  {pct(move)}
                </span>
              </h2>
              <time dateTime={day}>{date(day)}</time>
            </div>
            <History
              prices={prices}
              fills={book.filter((f) => f.symbol === symbol)}
            />
            <div className={styles.row}>
              <small>
                {left ? left + " sessions left" : "Replay complete"}
              </small>
              <div className={styles.actions}>
                <button
                  disabled={left < 5}
                  onClick={() => advance(session + 5)}
                >
                  +5 sessions
                </button>
                <button
                  disabled={!left}
                  className={styles.primary}
                  onClick={() => advance(session + 1)}
                >
                  Next session <ChevronRight size={16} />
                </button>
              </div>
            </div>
          </section>
          <section className={styles.panel}>
            <h2>Simulated trade</h2>
            <div className={styles.row}>
              <span>{symbol} held</span>
              <strong>{held} shares</strong>
            </div>
            <label>
              Shares
              <input
                type="number"
                min="1"
                max="1000000"
                step="1"
                inputMode="numeric"
                value={qty}
                onChange={(e) => change(e.target.value)}
              />
            </label>
            {valid ? (
              <div className={styles.row}>
                <span>At this close</span>
                <strong>{cash(shares * close)}</strong>
              </div>
            ) : (
              <small role="alert">Enter 1 to 10,00,000 whole shares.</small>
            )}
            <div className={styles.trade}>
              <button
                disabled={!valid}
                className={styles.up}
                onClick={() => fill(1)}
              >
                Simulate buy
              </button>
              <button
                disabled={!valid || shares > held}
                className={styles.down}
                onClick={() => fill(-1)}
              >
                Simulate sell
              </button>
            </div>
            <small>
              Sell only shares you hold. No real orders, cash balance, fees or
              dividends.
            </small>
          </section>
        </div>
        <section className={styles.panel}>
          <div className={styles.row}>
            <h2>Replay portfolio</h2>
            <strong aria-live="polite">
              Total P&amp;L {cash(total("realised") + total("open"))}
            </strong>
          </div>
          <div className={styles.row}>
            <span>Holdings {cash(total("value"))}</span>
            <span>Unrealised {cash(total("open"))}</span>
            <span>Realised {cash(total("realised"))}</span>
          </div>
          {!book.length && (
            <small>
              Simulate a buy, then advance the replay to see how your position
              changes.
            </small>
          )}
          {rows.map((r) => (
            <div className={styles.position} key={r.symbol}>
              <button
                onClick={() => choose(r.symbol)}
                aria-pressed={r.symbol === symbol}
              >
                {r.symbol}
              </button>
              <span>
                {r.held ? r.held + " × " + price(r.average) + " avg" : "Closed"}
              </span>
              <span>Value {cash(r.value)}</span>
              <span>P&amp;L {cash(r.realised + r.open)}</span>
            </div>
          ))}
          {book.length > 0 && (
            <details>
              <summary>Simulated trades ({book.length})</summary>
              {book
                .slice()
                .reverse()
                .map((f, i) => (
                  <div className={styles.row} key={i}>
                    <small>{date(dates[f.session])}</small>
                    <span>
                      {f.shares > 0 ? "Bought" : "Sold"} {Math.abs(f.shares)}{" "}
                      {f.symbol} at {price(f.close)}
                    </span>
                  </div>
                ))}
            </details>
          )}
        </section>
        <small>
          Alpha Vantage · Unadjusted BSE closes on dates shared by all{" "}
          {series.length} companies. Corporate actions can affect results.
        </small>
      </div>
    </main>
  );
}
