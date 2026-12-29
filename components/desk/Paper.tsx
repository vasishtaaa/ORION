import { useState } from "react";
import { cash, last, stocks, Stock, download } from "./market";
import { useLocal } from "./state";
type Trade = { symbol: string; qty: number; price: number; at: string };
const amounts = (entries: Trade[]) =>
  stocks
    .map((s) => {
      const trades = entries.filter((t) => t.symbol === s.symbol);
      let qty = 0,
        cost = 0,
        realised = 0;
      for (const t of trades) {
        if (t.qty > 0) cost = (qty * cost + t.qty * t.price) / (qty + t.qty);
        else realised += -t.qty * (t.price - cost);
        qty += t.qty;
      }
      return {
        s,
        qty,
        cost,
        realised,
        value: qty * last(s).c,
        pnl: qty * (last(s).c - cost),
      };
    })
    .filter((a) => a.qty || a.realised);
export function Paper({
  s,
  seed,
  portfolio = false,
  hidden = false,
  close,
}: {
  s: Stock;
  seed?: number;
  portfolio?: boolean;
  hidden?: boolean;
  close?: () => void;
}) {
  const [book, save] = useLocal<Trade[]>("paper", []),
    [cap, limit] = useLocal("limit", 0),
    [locked, lock] = useLocal("locked", false);
  const [side, choose] = useState(1),
    [qty, count] = useState(1),
    [check, review] = useState(false),
    [error, fail] = useState("");
  const price = last(s).c,
    value = price * qty,
    rows = amounts(book),
    position = rows.find((a) => a.s.symbol === s.symbol)?.qty || 0;
  const total = rows.reduce((t, r) => t + r.value, 0);
  const money = (n: number) => (hidden ? "••••" : cash(n));
  if (portfolio)
    return (
      <section className="pane">
        <div className="flexrow">
          <h2>Paper portfolio</h2>
          <button
            onClick={(e) =>
              e.currentTarget.closest("section")?.requestFullscreen?.()
            }
          >
            Full screen
          </button>
        </div>
        <small>Holdings at latest daily close · Local to this browser</small>
        <h1>{money(total)}</h1>
        <div className="flexrow">
          <span>Unrealised {money(rows.reduce((t, r) => t + r.pnl, 0))}</span>
          <span>
            Realised {money(rows.reduce((t, r) => t + r.realised, 0))}
          </span>
        </div>
        {!book.length && (
          <p>
            No paper trades yet. Open a stock in Terminal to practise at its
            last close.
          </p>
        )}
        {rows.map((r) => (
          <div className="record" key={r.s.symbol}>
            <strong>{r.s.symbol}</strong>
            <span>
              {r.qty} × {money(r.cost)}
            </span>
            <span>{money(r.value)}</span>
            <span>{money(r.pnl)}</span>
          </div>
        ))}
        {total > 0 && (
          <details>
            <summary>Allocation and contribution</summary>
            {rows.map((r) => (
              <div key={r.s.symbol}>
                <div className="flexrow">
                  {r.s.sector} · {r.s.symbol}
                  <span>
                    {((100 * r.value) / total).toFixed(1)}% ·{" "}
                    {money(r.pnl + r.realised)}
                  </span>
                </div>
                <progress value={r.value} max={total} />
              </div>
            ))}
          </details>
        )}
        <div className="flexrow">
          <h3>Activity</h3>
          <button
            disabled={hidden || !book.length}
            onClick={() =>
              download(
                [
                  ["Time", "Symbol", "Signed quantity", "Paper fill"],
                  ...book.map((t) => [t.at, t.symbol, t.qty, t.price]),
                ],
                "paper",
              )
            }
          >
            Export CSV
          </button>
        </div>
        {book
          .slice()
          .reverse()
          .map((t) => (
            <div key={t.at} className="record">
              <small>{new Date(t.at).toLocaleString("en-IN")}</small>
              <span>
                {t.symbol} · {t.qty > 0 ? "Buy" : "Sell"} {Math.abs(t.qty)}
              </span>
              {money(t.price)}
            </div>
          ))}
      </section>
    );
  const issue = locked
    ? "Trading locked"
    : !Number.isSafeInteger(qty) || qty < 1
      ? "Enter whole shares"
      : !Number.isFinite(cap) || cap <= 0
        ? "Choose a personal order cap"
        : value > cap
          ? "Above your order cap"
          : side < 0 && qty > position
            ? "Insufficient paper shares"
            : "";
  function confirm() {
    if (!check || issue) return;
    try {
      const saved = localStorage.getItem("desk.paper");
      if (
        (saved && saved !== JSON.stringify(book)) ||
        localStorage.getItem("desk.locked") !== "false" ||
        Number(localStorage.getItem("desk.limit")) !== cap
      ) {
        fail("Settings or holdings changed. Reload before continuing.");
        return;
      }
      const next = [
        ...book,
        {
          symbol: s.symbol,
          qty: side * qty,
          price,
          at: new Date().toISOString(),
        },
      ];
      localStorage.setItem("desk.paper", JSON.stringify(next));
      save(next);
      review(false);
      close?.();
    } catch {
      fail("Storage unavailable. No paper order recorded.");
    }
  }
  return (
    <div className="stack">
      <small>
        SIMULATION ONLY · {s.symbol} · {last(s).date}
      </small>
      {!check ? (
        <>
          <div className="flexrow">
            {[1, -1].map((d) => (
              <button
                key={d}
                aria-pressed={side === d}
                onClick={() => choose(d)}
              >
                {d === 1 ? "Buy" : "Sell"}
              </button>
            ))}
            <span>Held {position}</span>
          </div>
          <label>
            Shares
            <input
              type="number"
              min="1"
              step="1"
              value={qty || ""}
              onChange={(e) => count(+e.target.value)}
            />
          </label>
          <div className="flexrow">
            <button onClick={() => count(Math.max(1, qty - 1))}>−1</button>
            <button onClick={() => count(qty + 1)}>+1</button>
            <button onClick={() => count(Math.floor(cap / price))}>
              Use budget
            </button>
          </div>
          <label>
            Order cap in ₹
            <input
              type="number"
              min="0"
              value={cap || ""}
              placeholder="Set your limit"
              onChange={(e) => limit(+e.target.value)}
            />
          </label>
          <button aria-pressed={locked} onClick={() => lock(!locked)}>
            {locked ? "Unlock paper trading" : "Lock paper trading"}
          </button>
          {seed !== undefined && seed !== price && (
            <small>
              Selected close {cash(seed)}. Paper fills use the most recent
              close.
            </small>
          )}
        </>
      ) : (
        <h3>
          {side === 1 ? "Buy" : "Sell"} {qty} × {s.symbol}
        </h3>
      )}
      <div className="flexrow">
        Close {cash(price)}
        <strong>{cash(value)}</strong>
      </div>
      <small>Before fees · No money moves. Live orders locked.</small>
      {(issue || error) && <span role="alert">{issue || error}</span>}
      {check && <button onClick={() => review(false)}>Edit</button>}
      <button
        className="primary"
        disabled={!!issue || !!error}
        onClick={() => (check ? confirm() : review(true))}
      >
        {check ? "Confirm paper trade" : "Review paper trade"}
      </button>
    </div>
  );
}
