"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, useEffect } from "react";
import {
  Star,
  Search,
  Bell,
  Settings,
  ChartCandlestick,
  Compass,
  Wallet,
  Newspaper,
  Sparkles,
  EyeOff,
  Eye,
} from "lucide-react";
import {
  stocks,
  Stock,
  date,
  change,
  last,
  cash,
  pct,
  spark,
  news,
  download,
} from "./market";
import { Modal, useLocal, flip } from "./state";
import { Paper } from "./Paper";
import { Chart } from "./Chart";
import { Research, Calendar, Sources } from "./Research";
import "./desk.css";
const routes = [
  ["terminal", "Terminal", ChartCandlestick],
  ["screener", "Discover", Compass],
  ["dashboard", "Portfolio", Wallet],
  ["news", "News", Newspaper],
  ["analyst", "Ask", Sparkles],
] as const;
export default function Desk() {
  const path = usePathname().split("/")[1];
  const [id, set] = useLocal("symbol", "INFY"),
    [pins, pin] = useLocal("pins", ["INFY", "TCS"]),
    [hide, mask] = useLocal("privacy", false),
    [compact, density] = useLocal("compact", false);
  const [modal, show] = useState(""),
    [q, query] = useState(""),
    [seed, price] = useState(0),
    [view, tab] = useState("Overview"),
    [filter, screen] = useState(path === "movers" ? "Gainers" : "All");
  const [saved, bookmark] = useLocal<string[]>("stories", []),
    [notes, note] = useLocal<Record<string, string>>("notes", {}),
    [alerts, alert] = useLocal<Record<string, number>>("alerts", {});
  const s = stocks.find((x) => x.symbol === id) || stocks[0],
    bar = last(s);
  const [warning, warn] = useState(false);
  useEffect(() => {
    const onkey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        show("Search");
      }
    };
    const quota = () => warn(true);
    window.addEventListener("keydown", onkey);
    window.addEventListener("desk:quota", quota);
    return () => {
      window.removeEventListener("keydown", onkey);
      window.removeEventListener("desk:quota", quota);
    };
  }, []);
  const order = (p: number) => {
    price(p);
    show("Paper order");
  };
  const picks = stocks.filter((a) =>
    [a.symbol, a.name, a.sector].some((v) =>
      v.toLowerCase().includes(q.trim().toLowerCase()),
    ),
  );
  const watch = path === "watchlist",
    discover = ["markets", "movers", "sectors", "screener"].includes(path);
  const selected =
    routes.find(([r]) => r === path)?.[1] ||
    (discover ? "Discover" : watch ? "Watchlist" : "Terminal");
  const pick = (a: Stock) => {
    set(a.symbol);
    show("");
    query("");
  };
  const list = (items: Stock[]) =>
    items.map((a) => (
      <div key={a.symbol} className="stock" data-active={a === s}>
        <button
          aria-label={"Pin " + a.symbol}
          aria-pressed={pins.includes(a.symbol)}
          onClick={() => pin(flip(pins, a.symbol))}
        >
          <Star fill={pins.includes(a.symbol) ? "currentColor" : "none"} />
        </button>
        <button onClick={() => pick(a)}>
          <b>{a.symbol}</b>
          <svg
            viewBox="0 0 76 26"
            aria-hidden="true"
            style={{ color: change(a) < 0 ? "var(--down)" : "var(--up)" }}
          >
            <polyline
              points={spark(a)}
              stroke="currentColor"
              strokeWidth="1.7"
              fill="none"
            />
          </svg>
          <span>
            {cash(last(a).c)}
            <em className={change(a) < 0 ? "loss" : ""}>{pct(change(a))}</em>
          </span>
        </button>
      </div>
    ));
  const rail = (
    <aside className="pane rail">
      <div className="flexrow">
        <h3>Watchlist</h3>
        <button aria-label="Find stock" onClick={() => show("Search")}>
          <Search />
        </button>
      </div>
      {list(
        [...stocks].sort(
          (a, b) =>
            Number(pins.includes(b.symbol)) - Number(pins.includes(a.symbol)),
        ),
      )}
    </aside>
  );
  const desk = (
    <div className="deskgrid">
      {rail}
      <div className="stack">
        <div className="flexrow">
          <div className="flexrow">
            <button onClick={() => show("Search")}>
              <b>{s.symbol}</b> ▾
            </button>
            <small>BSE · {s.sector}</small>
          </div>
          <button className="primary" onClick={() => order(bar.c)}>
            Paper trade
          </button>
        </div>
        <Chart key={id} s={s} order={order} />
        <section className="pane">
          <div className="flexrow tools">
            {["Overview", "Research", "Compare", "Notes"].map((k) => (
              <button key={k} aria-pressed={view === k} onClick={() => tab(k)}>
                {k}
              </button>
            ))}
          </div>
          {view === "Overview" ? (
            <div className="record">
              {[
                ["Open", cash(bar.o)],
                ["High", cash(bar.h)],
                ["Low", cash(bar.l)],
                ["Volume", bar.v.toLocaleString("en-IN")],
              ].map(([k, v]) => (
                <div key={k}>
                  <small>{k}</small>
                  <b>{v}</b>
                </div>
              ))}
            </div>
          ) : view === "Notes" ? (
            <textarea
              aria-label="Research notes"
              placeholder="Private notes on this device"
              value={notes[id] || ""}
              onChange={(e) => note({ ...notes, [id]: e.target.value })}
            />
          ) : view === "Compare" ? (
            stocks
              .filter((a) => a === s || pins.includes(a.symbol))
              .slice(0, 5)
              .map((a) => (
                <div className="record" key={a.symbol}>
                  {a.symbol}
                  <span>20 sessions {pct(change(a, 20))}</span>
                  <span>60 sessions {pct(change(a, 60))}</span>
                </div>
              ))
          ) : (
            <>
              <p>
                {s.name} · {s.sector}
              </p>
              <p>
                100-session low {cash(Math.min(...s.bars.map((b) => b.l)))} ·
                high {cash(Math.max(...s.bars.map((b) => b.h)))}
              </p>
              <button
                onClick={() =>
                  download(
                    [
                      ["Date", "Open", "High", "Low", "Close", "Volume"],
                      ...s.bars.map((b) => [b.date, b.o, b.h, b.l, b.c, b.v]),
                    ],
                    id,
                  )
                }
              >
                Export history
              </button>
              <Link href="/stocks" prefetch={false}>
                Financial statements ↗
              </Link>
            </>
          )}
        </section>
      </div>
    </div>
  );
  const search = (
    <input
      type="search"
      placeholder="Symbol, company or sector"
      aria-label="Find by symbol, company or sector"
      value={q}
      onChange={(e) => query(e.target.value)}
    />
  );
  const matches = picks
    .filter(
      (a) =>
        filter === "All" ||
        (filter === "Gainers"
          ? change(a) > 0
          : filter === "Decliners"
            ? change(a) < 0
            : a.sector === filter),
    )
    .sort((a, b) => change(b) - change(a));
  const discovery = (
    <section className="pane stack">
      <h2>Discover</h2>
      {search}
      <div className="flexrow tools">
        {[
          "All",
          "Gainers",
          "Decliners",
          ...new Set(stocks.map((a) => a.sector)),
        ].map((f) => (
          <button key={f} aria-pressed={filter === f} onClick={() => screen(f)}>
            {f}
          </button>
        ))}
      </div>
      <small>{matches.length} matches · ranked by daily change</small>
      {matches.map((a) => (
        <Link
          prefetch={false}
          className="record"
          href="/terminal"
          key={a.symbol}
          onClick={() =>
            localStorage.setItem("desk.symbol", JSON.stringify(a.symbol))
          }
        >
          <b>{a.symbol}</b>
          <small>{a.name}</small>
          <span>{cash(last(a).c)}</span>
          <em className={change(a) < 0 ? "loss" : ""}>{pct(change(a))}</em>
        </Link>
      ))}
    </section>
  );
  const feed = (
    <section className="pane">
      <h2>Market news</h2>
      <div className="flexrow tools">
        {["All", "Company", "Saved"].map((k) => (
          <button key={k} aria-pressed={filter === k} onClick={() => screen(k)}>
            {k}
          </button>
        ))}
        <button onClick={() => show("Search")}>{id} ▾</button>
      </div>
      {news
        .filter(
          (n) =>
            filter === "All" ||
            (filter === "Saved"
              ? saved.includes(n.link)
              : [id, s.name].some((v) =>
                  n.title.toLowerCase().includes(v.toLowerCase()),
                )),
        )
        .map((n) => (
          <div className="record" key={n.link}>
            <a
              style={{ flex: 1 }}
              target="_blank"
              rel="noreferrer"
              href={n.link}
            >
              <small>
                {n.source} ·{" "}
                {new Date(n.date).toLocaleString("en-IN", {
                  timeZone: "Asia/Kolkata",
                })}{" "}
                IST
              </small>
              {n.title} ↗
            </a>
            <button
              aria-label="Save story"
              aria-pressed={saved.includes(n.link)}
              onClick={() => bookmark(flip(saved, n.link))}
            >
              <Star />
            </button>
          </div>
        ))}
      <small className="empty">
        No stories in this snapshot match the filter.
      </small>
    </section>
  );
  return (
    <main id="main-content" className={"od " + (compact ? "tight" : "")}>
      <header>
        <Link prefetch={false} className="word" href="/">
          ORION
        </Link>
        <nav>
          {routes.map(([url, title, Icon]) => (
            <Link
              prefetch={false}
              key={url}
              href={"/" + url}
              aria-current={selected === title ? "page" : undefined}
            >
              <Icon />
              {title}
            </Link>
          ))}
        </nav>
        <div className="flexrow">
          <button aria-label="Search" onClick={() => show("Search")}>
            <Search />
          </button>
          <button aria-label="Alerts" onClick={() => show("Alerts")}>
            <Bell />
          </button>
          <button aria-label="Settings" onClick={() => show("Settings")}>
            <Settings />
          </button>
        </div>
      </header>
      <div className="shell">
        <div className="flexrow status">
          <small>Alpha Vantage · BSE · {date(bar.date)} · Daily snapshot</small>
          <span>Paper only</span>
        </div>
        <div className="subnav">
          {[
            ["stocks", "Companies"],
            ["watchlist", "Watchlist"],
            ["earnings", "Earnings"],
            ["economic-events", "Calendar"],
            ["telemetry", "Data status"],
          ].map(([url, label]) => (
            <Link
              key={url}
              prefetch={false}
              href={"/" + url}
              aria-current={path === url ? "page" : undefined}
            >
              {label}
            </Link>
          ))}
        </div>
        {warning && (
          <p role="alert">
            Local storage unavailable. Changes may not persist.
          </p>
        )}
        {path === "stocks" ? (
          <Research s={s} search={() => show("Search")} />
        ) : path === "telemetry" ? (
          <Sources />
        ) : path === "economic-events" || path === "earnings" ? (
          <Calendar earnings={path === "earnings"} />
        ) : path === "dashboard" ? (
          <>
            <button onClick={() => mask(!hide)}>
              {hide ? <Eye /> : <EyeOff />}
              {hide ? "Show" : "Hide"} values
            </button>
            <Paper s={s} portfolio hidden={hide} />
          </>
        ) : discover ? (
          discovery
        ) : path === "news" ? (
          feed
        ) : path === "analyst" ? (
          <section className="pane stack">
            <h2>Ask ORION</h2>
            <button onClick={() => show("Search")}>{s.name} ▾</button>
            <details open>
              <summary>What changed?</summary>
              {id} closed at {cash(bar.c)}, {pct(change(s))} from its previous
              close. The data cannot establish a cause.
            </details>
            <details>
              <summary>How does that compare?</summary>
              {stocks.filter((a) => change(a) > change(s)).length} of{" "}
              {stocks.length} tracked stocks gained more or lost less.
            </details>
            <small>
              Calculated from daily BSE closes · Alpha Vantage · {bar.date}
            </small>
          </section>
        ) : watch ? (
          <>
            {rail}
            <Link prefetch={false} href="/terminal">
              Open {id}
            </Link>
          </>
        ) : (
          desk
        )}
      </div>
      {modal && (
        <Modal title={modal} close={() => show("")}>
          {modal === "Search" ? (
            <>
              {search}
              {list(picks)}
              {!picks.length && <p>No matching BSE history</p>}
            </>
          ) : modal === "Settings" ? (
            <div className="stack">
              <button aria-pressed={compact} onClick={() => density(!compact)}>
                Compact spacing
              </button>
              <button aria-pressed={hide} onClick={() => mask(!hide)}>
                Hide portfolio values
              </button>
              <small>Guest · Stored on this device</small>
            </div>
          ) : modal === "Alerts" ? (
            <>
              <label>
                {id} · Alert at or above ₹
                <input
                  type="number"
                  min="0"
                  value={alerts[id] || ""}
                  onChange={(e) =>
                    alert({ ...alerts, [id]: Number(e.target.value) })
                  }
                />
              </label>
              <small>Checked against daily snapshots on this device</small>
              {stocks
                .filter((a) => alerts[a.symbol] > 0)
                .map((a) => (
                  <div className="record" key={a.symbol}>
                    {a.symbol} {cash(alerts[a.symbol])} ·{" "}
                    {last(a).c >= alerts[a.symbol] ? "Reached" : "Waiting"}
                    <button onClick={() => alert({ ...alerts, [a.symbol]: 0 })}>
                      Remove
                    </button>
                  </div>
                ))}
            </>
          ) : (
            <Paper seed={seed} s={s} close={() => show("")} />
          )}
        </Modal>
      )}
    </main>
  );
}
