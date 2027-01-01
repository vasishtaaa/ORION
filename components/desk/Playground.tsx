"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowLeft, ChevronRight, RotateCcw } from "lucide-react";
import snapshot from "@/public/market.json";
import { AuthGate } from "./AuthGate";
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
type Fill = {
  symbol: string;
  session: number;
  shares: number;
  close: number;
  fee: number;
};

const round2 = (n: number) => Math.round(n * 100) / 100 || 0;

function positions(book: Fill[], day: string) {
  return series.flatMap(({ symbol, prices }) => {
    let held = 0,
      cost = 0,
      realised = 0,
      fees = 0;
    for (const fill of book) {
      if (fill.symbol !== symbol) continue;
      fees = round2(fees + fill.fee);
      const notional = round2(fill.shares * fill.close);
      if (fill.shares > 0) {
        cost = round2(cost + notional);
      } else {
        const qtySold = -fill.shares;
        const basis =
          qtySold === held ? cost : round2((cost * qtySold) / held);
        realised = round2(realised + -notional - basis);
        cost = round2(cost - basis);
      }
      held += fill.shares;
    }
    if (!held && !book.some((fill) => fill.symbol === symbol)) return [];
    const average = held ? cost / held : 0;
    const close = prices.get(day)!;
    const value = held ? round2(held * close) : 0;
    return [
      {
        symbol,
        held,
        average,
        realised,
        fees,
        open: held ? round2(value - cost) : 0,
        value,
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
  return (
    <AuthGate>
      <PlaygroundInner />
    </AuthGate>
  );
}

function PlaygroundInner() {
  const [session, advance] = useState(start);
  const [symbol, choose] = useState(series[0].symbol);
  const [qty, change] = useState("1");
  const [budgetInput, setBudgetInput] = useState("");
  const [feeInput, setFeeInput] = useState("");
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
  const total = (key: "realised" | "open" | "value" | "fees") =>
    round2(rows.reduce((n, row) => n + row[key], 0));
  const shares = Number(qty);
  const valid =
    Number.isSafeInteger(shares) && shares > 0 && shares <= 1_000_000;
  const budgetText = budgetInput.trim();
  const parsedBudget = budgetText === "" ? null : Number(budgetText);
  const budgetValid =
    parsedBudget === null ||
    (Number.isFinite(parsedBudget) &&
      parsedBudget >= 1 &&
      parsedBudget <= 1e10);
  const budget = budgetValid ? parsedBudget : null;
  const feeText = feeInput.trim();
  const parsedFee = feeText === "" ? 0 : Number(feeText);
  const feeValid =
    Number.isFinite(parsedFee) && parsedFee >= 0 && parsedFee <= 10;
  const feeRate = feeValid ? parsedFee : 0;
  const tradeValue = valid ? round2(shares * close) : 0;
  const estFee = valid && feeValid ? round2((tradeValue * feeRate) / 100) : 0;
  const totalFees = round2(total("fees"));
  const cashFlow = round2(
    book.reduce((sum, f) => sum - round2(f.shares * f.close) - f.fee, 0),
  );
  const cashRemaining = budget === null ? null : round2(budget + cashFlow);
  const buyCost = round2(tradeValue + estFee);
  const overBudget = cashRemaining !== null && buyCost > cashRemaining;
  const netPnl = round2(total("realised") + total("open") - totalFees);
  const left = dates.length - session - 1;
  function fill(side: 1 | -1) {
    if (!valid || !feeValid || !budgetValid) return;
    if (side < 0 && shares > held) return;
    if (side > 0 && overBudget) return;
    record([
      ...book,
      { symbol, session, shares: side * shares, close, fee: estFee },
    ]);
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
                aria-invalid={!valid || undefined}
                aria-describedby={!valid ? "playground-shares-error" : undefined}
                onChange={(e) => change(e.target.value)}
              />
            </label>
            <div className={styles.options}>
              <label>
                Starting budget (₹, optional)
                <input
                  type="number"
                  min="1"
                  max="10000000000"
                  step="any"
                  inputMode="decimal"
                  placeholder="Uncapped"
                  disabled={book.length > 0}
                  value={budgetInput}
                  aria-invalid={!budgetValid || undefined}
                  aria-describedby={
                    !budgetValid ? "playground-budget-error" : undefined
                  }
                  onChange={(e) => setBudgetInput(e.target.value)}
                />
              </label>
              <label>
                Est. fee per trade (%, optional)
                <input
                  type="number"
                  min="0"
                  max="10"
                  step="0.01"
                  inputMode="decimal"
                  placeholder="0.00"
                  value={feeInput}
                  aria-invalid={!feeValid || undefined}
                  aria-describedby={
                    !feeValid ? "playground-fee-error" : undefined
                  }
                  onChange={(e) => setFeeInput(e.target.value)}
                />
              </label>
            </div>
            {book.length > 0 && budget !== null && (
              <small>Reset replay to change the starting budget.</small>
            )}
            {!budgetValid && (
              <small id="playground-budget-error" role="alert">
                Enter a budget between ₹1 and ₹1,000 cr, or leave blank.
              </small>
            )}
            {!feeValid && (
              <small id="playground-fee-error" role="alert">
                Enter an estimated fee between 0% and 10%.
              </small>
            )}
            {valid && feeValid ? (
              <div className={styles.stack}>
                <div className={styles.row}>
                  <span>At this close</span>
                  <strong>{cash(tradeValue)}</strong>
                </div>
                {estFee > 0 && (
                  <div className={styles.row}>
                    <span>Est. fee ({feeRate}%)</span>
                    <strong>{cash(estFee)}</strong>
                  </div>
                )}
              </div>
            ) : !valid ? (
              <small id="playground-shares-error" role="alert">
                Enter 1 to 10,00,000 whole shares.
              </small>
            ) : null}
            {overBudget && valid && feeValid && (
              <small role="alert">
                Order total ({cash(buyCost)}) exceeds remaining cash (
                {cash(cashRemaining!)}).
              </small>
            )}
            <div className={styles.trade}>
              <button
                disabled={!valid || !feeValid || !budgetValid || overBudget}
                className={styles.up}
                onClick={() => fill(1)}
              >
                Simulate buy
              </button>
              <button
                disabled={!valid || !feeValid || !budgetValid || shares > held}
                className={styles.down}
                onClick={() => fill(-1)}
              >
                Simulate sell
              </button>
            </div>
            <small>
              Sell only shares you hold. Fee % is an illustrative all-in user
              estimate per leg, not an exchange tariff. No real orders,
              slippage or dividends.
            </small>
          </section>
        </div>
        <section className={styles.panel}>
          <div className={styles.row}>
            <h2>Replay portfolio</h2>
            <strong aria-live="polite">
              {totalFees > 0 ? "Net P&L" : "Total P&L"} {cash(netPnl)}
            </strong>
          </div>
          <div className={styles.row}>
            <span>Holdings {cash(total("value"))}</span>
            {cashRemaining !== null && (
              <span>Cash {cash(cashRemaining)}</span>
            )}
            <span>Unrealised {cash(total("open"))}</span>
            <span>Realised {cash(total("realised"))}</span>
            {totalFees > 0 && <span>Est. fees {cash(totalFees)}</span>}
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
              <span>
                P&amp;L {cash(round2(r.realised + r.open - r.fees))}
              </span>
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
                      {f.fee > 0 ? ` · fee ${cash(f.fee)}` : ""}
                    </span>
                  </div>
                ))}
            </details>
          )}
        </section>
        <small>
          Alpha Vantage · Unadjusted BSE closes on dates shared by all{" "}
          {series.length} companies. No corporate-action adjustments, dividends,
          slippage or synthetic engine data. Fees are user-entered estimates.
        </small>
      </div>
    </main>
  );
}
