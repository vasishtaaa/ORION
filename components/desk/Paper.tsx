import Link from "next/link";
import { useState, useSyncExternalStore, useRef, useEffect, useId } from "react";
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
import { getSessionToken } from "./auth";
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
      const token = await getSessionToken();
      if (!token) {
        fail("Sign in required to validate paper orders.");
        return;
      }
      const result = await fetch("/api/paper", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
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
  const sideLabel = side > 0 ? "Buy" : "Sell";
  const maxByBudget = Math.floor((limits.cap - fee) / price);
  const canUseBudget =
    limits.cap > price + fee && maxByBudget >= 1 && (side > 0 || held >= 1);
  const budgetHint =
    limits.cap === 0
      ? "Set an order cap above 1 share + fees to use budget."
      : limits.cap <= price + fee
        ? `Cap must exceed 1 share + fees (${cash(price + fee)}).`
        : side < 0 && held < 1
          ? "No shares held to sell."
          : "";
  const remainingCap = limits.cap - (Math.abs(qty) * price + fee);
  const formatCap = (v: number) =>
    v >= 0 ? cash(v) : "−" + cash(Math.abs(v));
  const orderNotional = price * (qty || 0);
  const starterCaps = [
    { label: "₹10k", value: 10000 },
    { label: "₹25k", value: 25000 },
    { label: "₹50k", value: 50000 },
    { label: "₹1L", value: 100000 },
  ];
  return (
    <div className="stack ticket">
      <small>
        Paper only · {s.symbol} · BSE {session}
      </small>
      {review ? (
        <h3>
          {sideLabel} {qty} × {s.symbol}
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
          {limits.cap === 0 && (
            <div className="cap-chips" role="group" aria-label="Starter order caps">
              {starterCaps.map((chip) => (
                <button
                  key={chip.value}
                  type="button"
                  className="cap-chip"
                  onClick={() => setLimit("cap", chip.value)}
                >
                  {chip.label}
                </button>
              ))}
            </div>
          )}
          <div className="flexrow">
            <button
              disabled={!canUseBudget}
              onClick={() =>
                count(
                  Math.max(
                    1,
                    Math.min(side < 0 ? held : Infinity, maxByBudget),
                  ),
                )
              }
            >
              Use budget
            </button>
            {emergency}
          </div>
          {budgetHint && <small>{budgetHint}</small>}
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
        <div className="ticket-recap">
          <span className={`side-badge ${side > 0 ? "buy" : "sell"}`}>
            {sideLabel}
          </span>
          <span className="recap-line">
            <strong>{s.symbol}</strong> · {sideLabel} · {qty || 0} ×{" "}
            {cash(price)} = <strong>{cash(orderNotional)}</strong>
          </span>
        </div>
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
            <div className="review-meta">
              <div className="flexrow">
                <span>Order type</span>
                <strong>Daily close (paper only)</strong>
              </div>
              <div className="flexrow">
                <span>Remaining cap</span>
                <strong className={remainingCap < 0 ? "pnl-loss" : ""}>
                  {formatCap(remainingCap)}
                </strong>
              </div>
            </div>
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
      {hidden && (
        <p role="status">
          Privacy mode masks balances, prices and activity amounts.
        </p>
      )}
      <PortfolioDetails {...data} hidden={hidden} />
    </section>
  );
}

function PortfolioDetails({
  book,
  rows,
  gross,
  hidden,
}: PortfolioData & { hidden: boolean }) {
  const [exit, sell] = useState<Stock | null>(null),
    [interval, period] = useState(20);
  const curveGrad = useId();
  const money = (v: number) => (hidden ? "••••" : cash(v));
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
  const curvePoints = values.map((v, i) => ({
    x: (800 * i) / (values.length - 1),
    y: span ? 114 - (100 * (v - min)) / span : 62,
  }));
  const linePoints = curvePoints.map((p) => `${p.x},${p.y}`).join(" ");
  const areaPoints =
    curvePoints.length > 1 ? `0,122 ${linePoints} 800,122` : "";
  const baselineY = curvePoints[0]?.y ?? 62;
  const endPoint = curvePoints.at(-1);
  const sessionTotal = rows.reduce((t, r) => t + r.day, 0);
  const unrealisedTotal = rows.reduce((t, r) => t + r.pnl, 0);
  const realisedTotal = rows.reduce((t, r) => t + r.realised, 0);
  return (
    <>
      <h1>{money(gross)}</h1>
      <div className="flexrow">
        <span className={sessionTotal < 0 ? "pnl-loss" : ""}>
          Session {money(sessionTotal)}
        </span>
        <span className={unrealisedTotal < 0 ? "pnl-loss" : ""}>
          Unrealised {money(unrealisedTotal)}
        </span>
        <span className={realisedTotal < 0 ? "pnl-loss" : ""}>
          Realised {money(realisedTotal)}
        </span>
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
                  <defs>
                    <linearGradient id={curveGrad} x1="0" y1="0" x2="0" y2="1">
                      <stop stopColor="var(--gold)" stopOpacity="0.28" />
                      <stop
                        offset="1"
                        stopColor="var(--gold)"
                        stopOpacity="0.01"
                      />
                    </linearGradient>
                  </defs>
                  <line
                    x1="0"
                    y1={baselineY}
                    x2="800"
                    y2={baselineY}
                    stroke="rgba(255, 255, 255, 0.28)"
                    strokeDasharray="6 6"
                    strokeWidth="1.2"
                    vectorEffect="non-scaling-stroke"
                  />
                  <polygon points={areaPoints} fill={`url(#${curveGrad})`} />
                  <polyline
                    fill="none"
                    stroke="var(--gold)"
                    strokeWidth="2"
                    vectorEffect="non-scaling-stroke"
                    points={linePoints}
                  />
                  {endPoint && (
                    <>
                      <circle
                        cx={curvePoints[0].x}
                        cy={curvePoints[0].y}
                        r="3"
                        fill="rgba(255, 255, 255, 0.65)"
                      />
                      <circle
                        cx={endPoint.x}
                        cy={endPoint.y}
                        r="4"
                        fill="var(--gold)"
                      />
                    </>
                  )}
                </svg>
                <div className="flexrow">
                  <small>
                    {first.date} · {money(first.value)}
                  </small>
                  <strong>Interval P&L {money(end.pnl - first.pnl)}</strong>
                  <small>
                    {end.date} · {money(end.value)}
                  </small>
                </div>
                <small>
                  Holdings include purchases and sales. Dashed line marks the
                  opening close in this window. Interval P&L excludes cash
                  flows.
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
          {rows.map((r) => {
            const basis = r.qty * r.cost;
            const returnPct = basis > 0 ? (100 * r.pnl) / basis : 0;
            const returnDown = returnPct < 0;
            return (
              <div className="record" key={r.s.symbol}>
                <strong>{r.s.symbol}</strong>
                {r.qty ? (
                  <>
                    <span>
                      {r.qty} × {money(r.cost)}
                    </span>
                    <span>Value {money(r.value)}</span>
                    <span className={returnDown ? "pnl-loss" : "pnl-gain"}>
                      Total P&L {money(r.pnl + r.realised)}{" "}
                      <small className="return-pct">
                        <span aria-hidden="true">
                          {returnDown ? "▼" : "▲"}{" "}
                        </span>
                        <span className="sr-only">
                          {returnDown ? "down " : "up "}
                        </span>
                        {returnPct >= 0 ? "+" : "−"}
                        {Math.abs(returnPct).toFixed(2)}%
                      </small>
                    </span>
                    {!!r.stop && (
                      <small className={last(r.s).c <= r.stop ? "loss" : ""}>
                        {last(r.s).c <= r.stop ? "Below or at stop" : "Stop"}{" "}
                        {money(r.stop)}
                      </small>
                    )}
                    {!!r.target && (
                      <small>
                        {last(r.s).c >= r.target ? "Target reached" : "Target"}{" "}
                        {money(r.target)}
                      </small>
                    )}
                    <button onClick={() => sell(r.s)}>Review exit</button>
                  </>
                ) : (
                  <>
                    <small>Closed</small>
                    <span className={r.realised < 0 ? "pnl-loss" : "pnl-gain"}>
                      Realised {money(r.realised)}
                    </span>
                  </>
                )}
              </div>
            );
          })}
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
                        P&L {money(r.pnl + r.realised)}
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
                <span>{money(t.price)} per share</span>
                {!!t.fee && <small>Estimated fees {money(t.fee)}</small>}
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
