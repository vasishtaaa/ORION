import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import snapshot from "@/public/research.json";
import {
  Stock,
  stocks,
  cash,
  date,
  pct,
  last,
  change,
  news,
  download,
} from "./market";
import styles from "./Research.module.css";

function statementCell(cell = "") {
  const value = cell.trim();
  if (/^[+-]?[\d,]+(?:\.\d+)?%?$/.test(value)) return value.replaceAll(",", "");
  return value;
}

const sections = {
  quarters: "Quarterly",
  "profit-loss": "Income",
  "balance-sheet": "Balance sheet",
  "cash-flow": "Cash flow",
  shareholding: "Ownership",
  ratios: "Ratios",
};
type Report = { url: string; sections: Record<string, string[][]> };
const reports: Record<string, Report> = snapshot.reports;
export const reportFor = (s: Stock) => reports[s.symbol];
function shortPeriod(label = "") {
  return label.trim().replace(/^(\w{3})\w*\s+20(\d{2})$/, "$1 $2");
}
function shortValue(raw = "", percent = false) {
  const clean = raw.trim().replaceAll(",", "");
  const num = Number(clean.replace(/%$/, ""));
  if (!Number.isFinite(num)) return "—";
  if (percent) return num.toFixed(0) + "%";
  const abs = Math.abs(num);
  if (abs >= 1000) return (num / 1000).toFixed(1) + "k";
  return Number.isInteger(num) ? String(num) : num.toFixed(1);
}
function escapeRegex(text: string) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
function companyEvents(s: Stock) {
  const sym = s.symbol.toLowerCase();
  const name = s.name.toLowerCase();
  const symPattern = new RegExp("\\b" + escapeRegex(sym) + "\\b", "i");
  const matchesCompany = (a: { symbol: string; title: string }) =>
    a.symbol.toLowerCase() === sym ||
    a.title.toLowerCase().includes(name) ||
    symPattern.test(a.title);
  const cal = snapshot.calendar
    .filter(matchesCompany)
    .map((a) => ({
      ...a,
      kind: /result/i.test(a.title) ? "Results" : "Board meeting",
    }));
  const act = snapshot.actions
    .filter(matchesCompany)
    .map((a) => ({ ...a, kind: "Corporate action" }));
  return [...cal, ...act];
}
export function Research({
  s,
  search,
  pick,
}: {
  s: Stock;
  search: () => void;
  pick: (a: Stock) => void;
}) {
  const [quarter, inspect] = useState(-1);
  const [section, open] = useState("quarters"),
    [years, range] = useState(5),
    [metric, choose] = useState("Net Profit");
  const report = reportFor(s),
    rows = report?.sections[section] || [];
  const q = report?.sections.quarters || [],
    series = q.find((r) => r[0] === metric) || q[1];
  const percent = series?.slice(1).some((cell) => cell.endsWith("%"));
  const vals =
    series
      ?.slice(1)
      .map((n) =>
        n.trim() ? Number(n.replaceAll(",", "").replace(/%$/, "")) : NaN,
      ) || [];
  const amount = (value: string) =>
    percent ? value : "₹" + value + (series[0] === "EPS in Rs" ? "" : " cr");
  const selected = quarter < 0 ? vals.length - 1 : quarter;
  const peak = Math.max(0, ...vals.filter(Number.isFinite).map(Math.abs)) || 1;
  const quarterly = section === "quarters";
  const annual = !quarterly && section !== "shareholding";
  const cols =
    rows[0]
      ?.map((_, i) => i)
      .slice(1)
      .reverse()
      .filter((i) => rows[0][i] !== "TTM")
      .slice(0, annual ? years : undefined) || [];
  const table = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const view = table.current;
    if (!view) return;
    const cell = view.querySelector("td[aria-current]");
    const label = view.querySelector("th");
    if (!cell || !label) {
      view.scrollLeft = 0;
      return;
    }
    const { left, right } = cell.getBoundingClientRect();
    const start = label.getBoundingClientRect().right;
    const end = view.getBoundingClientRect().right;
    if (left < start || right > end) view.scrollLeft += left - start;
  }, [selected, section, metric]);
  return (
    <section className="pane stack">
      <div className="flexrow">
        <div>
          <small>Company research · {s.sector}</small>
          <h2>{s.name}</h2>
        </div>
        <button onClick={search}>Change company</button>
      </div>
      <div className="record">
        <b>
          {cash(last(s).c)} · {date(last(s).date)}
        </b>{" "}
        <span>20 sessions {pct(change(s, 20))}</span>
        <span>60 sessions {pct(change(s, 60))}</span>
        <button onClick={() => window.print()}>Print / PDF</button>
      </div>
      {report && series ? (
        <>
          <div className="flexrow">
            <h3>Quarterly trend</h3>
            <select
              aria-label="Measure"
              value={series[0]}
              onChange={(e) => choose(e.target.value)}
            >
              {q.slice(1).map((r) => (
                <option key={r[0]}>{r[0]}</option>
              ))}
            </select>
          </div>
          <div
            className="trend"
            style={{ position: "relative", overflow: "hidden" }}
          >
            <span
              aria-hidden
              style={{
                position: "absolute",
                top: "50%",
                left: 2,
                transform: "translateY(-50%)",
                font: '10px/1 "IBM Plex Mono", monospace',
                color: "#8b92a3",
                pointerEvents: "none",
                zIndex: 1,
              }}
            >
              0
            </span>
            {vals.map((v, i) => {
              const showMicro =
                selected === i ||
                ((i === 0 || i === vals.length - 1) &&
                  Math.abs(i - selected) > 1);
              const align =
                i === 0
                  ? { left: 0, right: "auto", transform: "none" }
                  : i === vals.length - 1
                    ? { right: 0, left: "auto", transform: "none" }
                    : { left: "50%", transform: "translateX(-50%)" };
              const barPct = (Math.abs(v) / peak) * 34;
              return (
                <button
                  key={i}
                  aria-pressed={selected === i}
                  aria-label={
                    q[0][i + 1] +
                    " · " +
                    (Number.isFinite(v) ? amount(series[i + 1]) : "Unavailable")
                  }
                  onClick={() => inspect(i)}
                  title={q[0][i + 1] + " · " + series[i + 1]}
                >
                  {Number.isFinite(v) && (
                    <i
                      style={{
                        height: barPct + "%",
                        background: v < 0 ? "var(--down)" : "var(--gold)",
                        bottom: v < 0 ? "auto" : "50%",
                        top: v < 0 ? "50%" : "auto",
                      }}
                    />
                  )}
                  {showMicro && Number.isFinite(v) && (
                    <span
                      aria-hidden
                      style={{
                        position: "absolute",
                        ...(v < 0
                          ? { top: `calc(50% + ${barPct}% + 3px)` }
                          : { bottom: `calc(50% + ${barPct}% + 3px)` }),
                        ...align,
                        font: '10px/1 "IBM Plex Mono", monospace',
                        color: selected === i ? "var(--gold)" : "#b0b3c0",
                        whiteSpace: "nowrap",
                        pointerEvents: "none",
                      }}
                    >
                      {shortValue(series[i + 1], percent)}
                    </span>
                  )}
                  {showMicro && (
                    <span
                      aria-hidden
                      style={{
                        position: "absolute",
                        ...(v < 0 ? { top: 2 } : { bottom: 2 }),
                        ...align,
                        font: '9px/1 "IBM Plex Mono", monospace',
                        color: selected === i ? "var(--gold)" : "#8b92a3",
                        whiteSpace: "nowrap",
                        pointerEvents: "none",
                      }}
                    >
                      {shortPeriod(q[0][i + 1])}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
          <div className="flexrow">
            <small>{q[0][1]}</small>
            <b aria-live="polite">
              {q[0][selected + 1]} ·{" "}
              {Number.isFinite(vals[selected])
                ? amount(series[selected + 1])
                : "Unavailable"}
            </b>
            <small>{q[0].at(-1)}</small>
          </div>
          {[1, 4].map((period) => {
            const last = vals[selected],
              base = vals[selected - period];
            if (!Number.isFinite(last) || !Number.isFinite(base)) return null;
            return (
              <small key={period}>
                {series[0]} vs {q[0][selected + 1 - period]} ·{" "}
                {percent
                  ? (last >= base ? "+" : "") +
                    (last - base).toFixed(2) +
                    " percentage points"
                  : base > 0
                    ? pct((last / base - 1) * 100)
                    : "Change of " + amount((last - base).toFixed(2))}
              </small>
            );
          })}
          <div className="flexrow tools">
            {Object.entries(sections).map(([id, label]) => (
              <button
                key={id}
                aria-pressed={section === id}
                onClick={() => open(id)}
              >
                {label}
              </button>
            ))}
          </div>
          <div className="flexrow">
            <small>
              Consolidated · ₹ crore except EPS, percentages, counts and ratios
            </small>
            {annual && (
              <button onClick={() => range(years === 5 ? 10 : 5)}>
                {years} periods ⇄
              </button>
            )}
            {!!cols.length && (
              <button
                onClick={() =>
                  download(
                    rows.map((r) =>
                      [0, ...cols].map((i) => statementCell(r[i])),
                    ),
                    s.symbol + "-" + section,
                  )
                }
              >
                Statement CSV
              </button>
            )}
          </div>
          {cols.length ? (
            <div
              ref={table}
              className={"scrolltable " + styles.statement}
              role="region"
              aria-label="Financial statements"
              tabIndex={0}
            >
              <table>
                <tbody>
                  {rows.map((r, j) => (
                    <tr key={j}>
                      <th scope={j ? "row" : "col"}>
                        {quarterly && j ? (
                          <button
                            aria-label={"Plot " + r[0]}
                            aria-pressed={r === series}
                            onClick={() => choose(r[0])}
                          >
                            {r[0]}
                          </button>
                        ) : (
                          r[0]
                        )}
                      </th>
                      {cols.map((i) =>
                        j === 0 ? (
                          <th key={i} scope="col">
                            {quarterly ? (
                              <button
                                aria-pressed={selected === i - 1}
                                onClick={() => inspect(i - 1)}
                              >
                                {r[i]}
                              </button>
                            ) : (
                              r[i]
                            )}
                          </th>
                        ) : (
                          <td
                            key={i}
                            aria-current={
                              (quarterly &&
                                r === series &&
                                selected === i - 1) ||
                              undefined
                            }
                          >
                            {r[i] || "—"}
                          </td>
                        ),
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p>No verified values for this section.</p>
          )}
          <details>
            <summary>How to read the figures</summary>EPS is profit per share.
            Operating margin measures operating profit as a share of sales. ROCE
            compares operating earnings with capital employed. Ownership shows
            reported shareholder categories.
          </details>
          <div className="flexrow">
            <a
              href={report.url + "#" + section}
              target="_blank"
              rel="noreferrer"
            >
              Source · Screener.in ↗
            </a>
            <a
              href={report.url + "#documents"}
              target="_blank"
              rel="noreferrer"
            >
              Filings and reports ↗
            </a>
          </div>
        </>
      ) : (
        <p>Consolidated statements unavailable.</p>
      )}
      <h3>Events &amp; actions</h3>
      {(() => {
        const events = companyEvents(s);
        if (!events.length)
          return <small>No upcoming events in current snapshot.</small>;
        return events.map((ev, i) => (
          <div className="record" key={ev.kind + "-" + ev.date + "-" + i}>
            <small>{ev.date}</small>
            <span>{ev.kind}</span>
            <span>{ev.title}</span>
          </div>
        ));
      })()}
      <h3>Sector peers</h3>
      {stocks
        .filter((x) => x.sector === s.sector && x !== s)
        .map((x) => (
          <button key={x.symbol} onClick={() => pick(x)}>
            {x.name} · {pct(change(x))}
          </button>
        ))}
      {!stocks.some((x) => x.sector === s.sector && x !== s) && (
        <small>No other companies tracked in this sector.</small>
      )}
    </section>
  );
}
export function Calendar({ earnings }: { earnings: boolean }) {
  const [filter, set] = useState(earnings ? "Results" : "RBI"),
    [q, search] = useState("");
  const items =
    filter === "RBI"
      ? snapshot.rbi.map((a) => ({ ...a, symbol: "RBI" }))
      : filter === "Actions"
        ? snapshot.actions
        : snapshot.calendar.filter(
            (a) => filter !== "Results" || /result/i.test(a.title),
          );
  const visible = items.filter((a) =>
    (a.symbol + " " + a.title).toLowerCase().includes(q.toLowerCase()),
  );
  return (
    <section className="pane stack">
      <h2>{earnings ? "Earnings and board meetings" : "Economic calendar"}</h2>
      <div className="flexrow tools">
        {["Results", "Meetings", "Actions", "RBI"].map((k) => (
          <button key={k} aria-pressed={k === filter} onClick={() => set(k)}>
            {k}
          </button>
        ))}
      </div>
      <input
        type="search"
        placeholder="Filter by company or event"
        aria-label="Filter events"
        value={q}
        onChange={(e) => search(e.target.value)}
      />
      <small>
        {filter === "RBI"
          ? "Reserve Bank of India · Press releases"
          : filter === "Actions"
            ? "NSE · Corporate actions · Ex-date"
            : "NSE · Scheduled board meetings"}{" "}
        · Archived schedule
      </small>
      {visible.map((a, i) => (
        <div className="record" key={i}>
          <small>{a.date}</small>
          <b>{a.symbol}</b>
          {"link" in a ? (
            <a href={String(a.link)} target="_blank" rel="noreferrer">
              {a.title} ↗
            </a>
          ) : (
            <span>{a.title}</span>
          )}
        </div>
      ))}
      {!visible.length && <p>No matching records in this snapshot.</p>}
      <a
        href={
          filter === "RBI"
            ? "https://www.rbi.org.in/pressreleases_rss.xml"
            : "https://www.nseindia.com/api/" +
              (filter === "Actions"
                ? "corporates-corporateActions"
                : "event-calendar") +
              "?index=equities"
        }
      >
        Provider records ↗
      </a>
    </section>
  );
}
export function Sources() {
  return (
    <section className="pane stack">
      <h2>Data status</h2>
      <p>
        Alpha Vantage supplies the unadjusted BSE daily closes below. Search
        includes separate BSE and NSE equity lists. Paper trades never reach a
        broker.
      </p>
      {stocks.map((s) => (
        <div key={s.symbol} className="record">
          <b>{s.symbol}.BSE</b>
          <span>{s.bars.length} sessions</span>
          <small>
            {date(s.bars[0].date)} – {date(last(s).date)}
          </small>
        </div>
      ))}
      <small>
        {news.length} archived stories · {news[0] && date(news[0].date)} ·{" "}
        {Object.keys(reports).length} company reports
      </small>
      <Link prefetch={false} href="/economic-events">
        Economic calendar →
      </Link>
    </section>
  );
}
