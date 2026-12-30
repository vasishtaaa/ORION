import Link from "next/link";
import { useState, useSyncExternalStore, useRef, useEffect } from "react";
import { Stock, stocks, last, cash, download } from "./market";
import {
  positions,
  curve,
  validBook,
  checkOrder,
  Trade,
  Limits,
} from "./paperLedger";
import { Modal, useLocal } from "./state";
import "./paper.css";

function subscribe(update: () => void) {
  window.addEventListener("storage", update);
  window.addEventListener("paper:changed", update);
  return () => {
    window.removeEventListener("storage", update);
    window.removeEventListener("paper:changed", update);
  };
}
function read() {
  try {
    return JSON.stringify(
      ["paper", "limit", "locked", "loss", "exposure"].map((k) =>
        JSON.parse(localStorage.getItem("desk." + k) ?? "null"),
      ),
    );
  } catch {
    return "invalid";
  }
}
function write(key: string, value: unknown) {
  localStorage.setItem("desk." + key, JSON.stringify(value));
  window.dispatchEvent(new Event("paper:changed"));
}
function parse(snapshot: string): { book: Trade[]; limits: Limits } | null {
  if (!snapshot || snapshot === "invalid") return null;
  const [ledger, cap, locked, loss, exposure] = JSON.parse(snapshot);
  if (
    !validBook(ledger ?? []) ||
    ![cap, loss, exposure].every((v) => v === null || Number.isFinite(v)) ||
    !(locked === null || typeof locked === "boolean")
  )
    return null;
  return {
    book: ledger ?? [],
    limits: {
      cap: cap ?? 0,
      locked: locked ?? false,
      loss: loss ?? 0,
      exposure: exposure ?? 0,
    },
  };
}
type Props = {
  s: Stock;
  seed?: number;
  portfolio?: boolean;
  hidden?: boolean;
  close?: () => void;
  sell?: boolean;
};
export function Paper(props: Props) {
  const snapshot = useSyncExternalStore(subscribe, read, () => "");
  const [privacy, mask] = useLocal("privacy", false);
  const stored = parse(snapshot);
  const [error, fail] = useState("");
  if (!snapshot) return <small>Opening paper ledger…</small>;
  if (!stored)
    return (
      <p role="alert">
        Local paper records unavailable. Trading locked to protect existing
        entries.
      </p>
    );
  const { book, limits } = stored;
  if (
    book.some(
      (t) =>
        t.session &&
        t.session >
          last(stocks.find((stock) => stock.symbol === t.symbol)!).date,
    )
  )
    return (
      <p role="alert">
        These closes predate your paper activity. Portfolio and orders paused
        until the latest data is available.
      </p>
    );
  const rows = positions(book);
  const gross = rows.reduce((sum, r) => sum + r.value, 0);
  function setLimit(name: keyof Limits, value: number | boolean) {
    try {
      if (read() !== snapshot && !(name === "locked" && value === true))
        throw new Error();
      write(name === "cap" ? "limit" : name, value);
    } catch {
      fail("Could not update paper limits. Reload to check device storage.");
    }
  }
  const emergency = (
    <button
      aria-pressed={limits.locked}
      onClick={() => setLimit("locked", !limits.locked)}
    >
      {limits.locked ? "Unlock paper trading" : "Lock paper trading"}
    </button>
  );
  return (
    <>
      {error && <span role="alert">{error}</span>}
      {props.portfolio ? (
        <Portfolio
          rows={rows}
          gross={gross}
          book={book}
          hidden={!!props.hidden || privacy}
          togglePrivacy={() => mask(!privacy)}
          emergency={emergency}
        />
      ) : (
        <TicketPrivacy
          key={String(privacy)}
          hidden={privacy}
          emergency={emergency}
        >
          <TicketForm
            {...props}
            emergency={emergency}
            snapshot={snapshot}
            book={book}
            limits={limits}
            setLimit={setLimit}
            gross={gross}
            dayPnl={rows.reduce((n, r) => n + r.day, 0)}
            held={rows.find((r) => r.s.symbol === props.s.symbol)?.qty ?? 0}
            blocked={!!error}
          />
        </TicketPrivacy>
      )}
    </>
  );
}

function TicketPrivacy({
  hidden,
  emergency,
  children,
}: {
  hidden: boolean;
  emergency: React.ReactNode;
  children: React.ReactNode;
}) {
  const [revealed, reveal] = useState(false);
  if (!hidden || revealed) return children;
  return (
    <div className="stack ticket">
      <p>
        Privacy mode is on. Opening this paper ticket shows holdings, limits and
        portfolio totals until you close it.
      </p>
      <button className="primary" onClick={() => reveal(true)}>
        Show this ticket only
      </button>
      {emergency}
    </div>
  );
}

function TicketForm({
  s,
  seed,
  close,
  sell,
  held,
  dayPnl,
  gross,
  snapshot,
  limits,
  book,
  setLimit,
  emergency,
  blocked,
}: Props & {
  held: number;
  dayPnl: number;
  gross: number;
  snapshot: string;
  limits: Limits;
  book: Trade[];
  setLimit: (name: keyof Limits, value: number) => void;
  emergency: React.ReactNode;
  blocked: boolean;
}) {
  const [side, choose] = useState(sell ? -1 : 1),
    [qty, count] = useState(sell ? held : 1),
    [fee, charge] = useState(0),
    [stop, protect] = useState(0),
    [target, aim] = useState(0);
  const [review, verify] = useState(""),
    [error, fail] = useState(""),
    [pending, wait] = useState(false);
  const busy = useRef(false),
    controller = useRef<AbortController | null>(null);
  useEffect(() => () => controller.current?.abort(), []);
  const { c: price, date: session } = last(s);
  const ticket = {
    ...limits,
    held,
    gross,
    dayPnl,
    symbol: s.symbol,
    qty: qty * side,
    price,
    session,
    fee,
    stop: side > 0 ? stop : 0,
    target: side > 0 ? target : 0,
  };
  const issue = checkOrder(ticket);
  const signature = JSON.stringify([snapshot, ticket]);
  const changed = !!review && review !== signature;
  useEffect(() => {
    if (changed) controller.current?.abort();
  }, [changed]);
  async function confirm() {
    if (busy.current || !review || changed || blocked || issue) return;
    busy.current = true;
    wait(true);
    const abort = new AbortController();
    controller.current = abort;
    const timer = setTimeout(() => abort.abort(), 35000);
    try {
      const result = await fetch("/api/paper", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(ticket),
        signal: abort.signal,
      });
      const response = await result.json();
      if (!result.ok || response.issue !== "") {
        fail(response.issue || "Could not verify this order.");
        return;
      }
      const commit = () => {
        if (abort.signal.aborted || read() !== snapshot || checkOrder(ticket))
          throw new Error();
        write("paper", [
          ...book,
          {
            symbol: s.symbol,
            price,
            session,
            qty: ticket.qty,
            fee,
            stop: ticket.stop,
            target: ticket.target,
            at: new Date().toISOString(),
          },
        ]);
      };
      if (navigator.locks) await navigator.locks.request("desk.paper", commit);
      else commit();
      verify("");
      close?.();
    } catch {
      fail(
        "Verification or storage failed. No entry saved. Reload to recheck limits.",
      );
    } finally {
      clearTimeout(timer);
      busy.current = false;
      wait(false);
    }
  }
  const field = (
    label: string,
    value: number,
    set: (n: number) => void,
    placeholder?: string,
  ) => (
    <label>
      {label}
      <input
        type="number"
        step="0.01"
        min="0"
        value={value || ""}
        placeholder={placeholder}
        onChange={(e) => set(Number(e.target.value))}
      />
    </label>
  );
  const risk = (price - stop) * qty + fee;
  return (
    <div className="stack ticket">
      <small>
        Paper only · {s.symbol} · BSE {session}
      </small>
      {review ? (
        <h3>
          {side === 1 ? "Buy" : "Sell"} {qty} × {s.symbol}
        </h3>
      ) : (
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
            <span>Held {held}</span>
          </div>
          <div className="ticket-step">
            <button
              aria-label="Decrease shares"
              onClick={() => count(Math.max(1, qty - 1))}
            >
              −1
            </button>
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
            <button aria-label="Increase shares" onClick={() => count(qty + 1)}>
              +1
            </button>
          </div>
          {field(
            "Order cap in ₹",
            limits.cap,
            (v) => setLimit("cap", v),
            "Set your limit",
          )}
          <div className="flexrow">
            <button
              onClick={() =>
                count(
                  Math.max(
                    0,
                    Math.min(
                      side < 0 ? held : Infinity,
                      Math.floor((limits.cap - fee) / price),
                    ),
                  ),
                )
              }
            >
              Use budget
            </button>
            {emergency}
          </div>
          <details>
            <summary>Risk limits & estimated charges</summary>
            <small>
              Optional INR amounts. Zero disables each limit. Exposure and daily
              loss limits block new purchases only.
            </small>
            {field("Maximum total exposure", limits.exposure, (v) =>
              setLimit("exposure", v),
            )}
            {field("Maximum loss this session", limits.loss, (v) =>
              setLimit("loss", v),
            )}
            {field("Your estimated fees for this order", fee, charge)}
            {side > 0 && (
              <>
                {field("Stop-loss close", stop, protect)}
                {field("Target close", target, aim)}
                <div className="flexrow">
                  {last(s).l < price && (
                    <button onClick={() => protect(last(s).l)}>
                      Use session low · {cash(last(s).l)}
                    </button>
                  )}
                  {last(s).h > price && (
                    <button onClick={() => aim(last(s).h)}>
                      Use session high · {cash(last(s).h)}
                    </button>
                  )}
                </div>
                {seed !== undefined && seed !== price && (
                  <button
                    onClick={() => (seed < price ? protect(seed) : aim(seed))}
                  >
                    Use selected {cash(seed)} as{" "}
                    {seed < price ? "stop" : "target"}
                  </button>
                )}
              </>
            )}
          </details>
          {seed !== undefined && seed !== price && (
            <small>
              Selected {cash(seed)}. Paper fills use the latest close.
            </small>
          )}
        </>
      )}
      <div className="ticket-summary">
        <div className="flexrow">
          <span>Closing price</span>
          <strong>{cash(price)}</strong>
        </div>
        <div className="flexrow">
          <span>{side > 0 ? "Cash required" : "Net proceeds"}</span>
          <strong>{cash(price * qty + side * fee)}</strong>
        </div>
        <small>
          {fee ? "Estimated charges " + cash(fee) : "Fees excluded"} · No
          leverage or broker connection
        </small>
        {side > 0 && (stop > 0 || target > 0) && (
          <small>
            {stop > 0 && "Stop " + cash(stop) + " · "}
            {target > 0 && "Target " + cash(target) + " · "}
            {risk > 0 &&
              stop > 0 &&
              target > price &&
              "Reward / risk " +
                (((target - price) * qty - fee) / risk).toFixed(2) +
                "× · "}
            This plan replaces prior levels for this position. Check closes in
            Portfolio. Exits are manual.
          </small>
        )}
        {review && (
          <>
            <small>
              Cap {cash(limits.cap)} · Exposure after{" "}
              {cash(gross + side * price * qty)} · Session P&L before{" "}
              {cash(dayPnl)}
            </small>

            <small>
              {issue || changed
                ? "Review required"
                : "✓ Order cap · ✓ Holdings · ✓ Risk limits"}
            </small>
            <small>
              ORION checks this ticket and portfolio totals on the server.
              History stays in this browser.
            </small>
          </>
        )}
      </div>
      {(changed || issue || error) && (
        <span role="alert">
          {changed ? "Details changed. Edit and review again." : issue || error}
        </span>
      )}
      {review && emergency}
      {review && (
        <button
          disabled={pending}
          onClick={() => {
            verify("");
            fail("");
          }}
        >
          Edit
        </button>
      )}
      <button
        className="primary"
        disabled={blocked || !!issue || !!error || changed || pending}
        onClick={() => (review ? confirm() : verify(signature))}
      >
        {pending
          ? "Verifying…"
          : review
            ? "Confirm paper trade"
            : "Review paper trade"}
      </button>
    </div>
  );
}

type PortfolioData = {
  book: Trade[];
  rows: ReturnType<typeof positions>;
  gross: number;
};

function Portfolio({
  hidden,
  togglePrivacy,
  emergency,
  ...data
}: PortfolioData & {
  hidden: boolean;
  togglePrivacy: () => void;
  emergency: React.ReactNode;
}) {
  const [full, expand] = useState(false);
  useEffect(() => {
    if (!full) return;
    const escape = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !document.querySelector("dialog[open]"))
        expand(false);
    };
    window.addEventListener("keydown", escape);
    return () => window.removeEventListener("keydown", escape);
  }, [full]);
  return (
    <section className={"pane stack paper-book" + (full ? " expanded" : "")}>
      <div className="flexrow paper-heading">
        <h2>Paper portfolio</h2>
        {emergency}
        {full && (
          <button onClick={togglePrivacy}>
            {hidden ? "Show" : "Hide"} portfolio values
          </button>
        )}
        <button aria-pressed={full} onClick={() => expand(!full)}>
          {full ? "Exit full screen" : "Full screen"}
        </button>
      </div>
      <small>BSE daily closes · Local to this browser</small>
      {hidden ? (
        <p role="status">
          Privacy mode hides balances, positions and activity.
        </p>
      ) : (
        <PortfolioDetails {...data} />
      )}
    </section>
  );
}

function PortfolioDetails({ book, rows, gross }: PortfolioData) {
  const [exit, sell] = useState<Stock | null>(null),
    [interval, period] = useState(20);
  const history = curve(book).slice(-interval);
  const values = history.map((r) => r.value);
  const min = Math.min(...values),
    span = Math.max(...values) - min;
  const sectors = new Map<string, number>();
  for (const r of rows)
    if (r.qty)
      sectors.set(r.s.sector, (sectors.get(r.s.sector) ?? 0) + r.value);
  const first = history[0],
    end = history.at(-1);
  return (
    <>
      <h1>{cash(gross)}</h1>
      <div className="flexrow">
        <span>Session {cash(rows.reduce((t, r) => t + r.day, 0))}</span>
        <span>Unrealised {cash(rows.reduce((t, r) => t + r.pnl, 0))}</span>
        <span>Realised {cash(rows.reduce((t, r) => t + r.realised, 0))}</span>
      </div>
      {!book.length ? (
        <div className="first-position">
          <h3>No paper positions yet</h3>
          <p>
            Pick a stock, set your order cap, then review a paper trade using
            the latest daily close.
          </p>
          <Link prefetch={false} href="/terminal">
            Choose a stock ↗
          </Link>
        </div>
      ) : (
        <>
          <div className="ticket-summary">
            <div className="flexrow">
              <h3>Holdings value</h3>
              <select
                aria-label="Portfolio sessions"
                value={interval}
                onChange={(e) => period(+e.target.value)}
              >
                {[5, 20, 60, 100].map((n) => (
                  <option key={n} value={n}>
                    Last {n} sessions
                  </option>
                ))}
              </select>
            </div>
            {end && history.length > 1 ? (
              <>
                <svg
                  viewBox="0 0 800 128"
                  preserveAspectRatio="none"
                  role="img"
                  aria-label="Holdings at each available close"
                >
                  <polyline
                    fill="none"
                    stroke="var(--gold)"
                    strokeWidth="2"
                    vectorEffect="non-scaling-stroke"
                    points={values
                      .map((v, i) =>
                        [
                          (800 * i) / (values.length - 1),
                          span ? 120 - (112 * (v - min)) / span : 64,
                        ].join(","),
                      )
                      .join(" ")}
                  />
                </svg>
                <div className="flexrow">
                  <small>
                    {first.date} · {cash(first.value)}
                  </small>
                  <strong>Interval P&L {cash(end.pnl - first.pnl)}</strong>
                  <small>
                    {end.date} · {cash(end.value)}
                  </small>
                </div>
                <small>
                  Holdings include purchases and sales. Interval P&L measures
                  change after the first close, excluding cash flows.
                </small>
              </>
            ) : (
              <small>
                {end
                  ? "History appears after the next shared close."
                  : "Legacy fills lack a session date. Treated as opening balances, with no reconstructed history."}
              </small>
            )}
          </div>
          <h3>Positions</h3>
          {rows.map((r) => (
            <div className="record" key={r.s.symbol}>
              <strong>{r.s.symbol}</strong>
              {r.qty ? (
                <>
                  <span>
                    {r.qty} × {cash(r.cost)}
                  </span>
                  <span>Value {cash(r.value)}</span>
                  <span>Total P&L {cash(r.pnl + r.realised)}</span>
                  {!!r.stop && (
                    <small className={last(r.s).c <= r.stop ? "loss" : ""}>
                      {last(r.s).c <= r.stop ? "Below or at stop" : "Stop"}{" "}
                      {cash(r.stop)}
                    </small>
                  )}
                  {!!r.target && (
                    <small>
                      {last(r.s).c >= r.target ? "Target reached" : "Target"}{" "}
                      {cash(r.target)}
                    </small>
                  )}
                  <button onClick={() => sell(r.s)}>Review exit</button>
                </>
              ) : (
                <>
                  <small>Closed</small>
                  <span>Realised {cash(r.realised)}</span>
                </>
              )}
            </div>
          ))}
          {gross > 0 && (
            <details>
              <summary>Sector allocation & contribution</summary>
              {[...sectors].map(([sector, value]) => (
                <div key={sector}>
                  <div className="flexrow">
                    <strong>{sector}</strong>
                    <span>{((100 * value) / gross).toFixed(1)}%</span>
                  </div>
                  <progress aria-label={sector} value={value} max={gross} />
                  {rows
                    .filter((r) => r.qty && r.s.sector === sector)
                    .map((r) => (
                      <small key={r.s.symbol}>
                        {r.s.symbol} · {((100 * r.value) / gross).toFixed(1)}% ·
                        P&L {cash(r.pnl + r.realised)}
                      </small>
                    ))}
                </div>
              ))}
            </details>
          )}
          <div className="flexrow">
            <h3>Activity</h3>
            <button
              onClick={() =>
                download(
                  [
                    [
                      "Time",
                      "Close date",
                      "Symbol",
                      "Signed quantity",
                      "Paper fill",
                      "Estimated fees",
                    ],
                    ...book.map((t) => [
                      t.at,
                      t.session ?? "",
                      t.symbol,
                      t.qty,
                      t.price,
                      t.fee ?? 0,
                    ]),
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
            .map((t, i) => (
              <div key={i} className="record">
                <small>
                  {new Date(t.at).toLocaleString("en-IN")} · close{" "}
                  {t.session ?? "unrecorded"}
                </small>
                <span>
                  {t.symbol} · {t.qty > 0 ? "Bought" : "Sold"} {Math.abs(t.qty)}
                </span>
                <span>{cash(t.price)} per share</span>
                {!!t.fee && <small>Estimated fees {cash(t.fee)}</small>}
              </div>
            ))}
        </>
      )}
      {exit && (
        <Modal title="Paper exit" close={() => sell(null)}>
          <Paper
            s={stocks.find((x) => x.symbol === exit.symbol) ?? exit}
            close={() => sell(null)}
            sell
          />
        </Modal>
      )}
    </>
  );
}
