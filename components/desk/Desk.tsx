"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState, useEffect } from "react";
import {
  PanelLeft,
  PanelRight,
  Link2,
  Unlink,
  ExternalLink,
  Star,
  Search,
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
  download,
} from "./market";
import { useDevice } from "./Device";
import { Modal, useLocal, flip } from "./state";
import { Wire, useMarket } from "./Wire";
import { StockDirectory } from "./StockDirectory";
import { SessionStatus } from "./SessionStatus";
import { Assistant, ContextBrief } from "./Assistant";
import { Alerts } from "./Alerts";
import { Account } from "./Account";
import { AuthGate } from "./AuthGate";
import { Paper } from "./Paper";
import { Chart } from "./Chart";
import { Research, Calendar, Sources } from "./Research";
import { Discover, Compare, matches, ScreenNotice } from "./Analysis";
import "./desk.css";
import { WorkspaceNav, workspacePaths } from "./WorkspaceNav";
export default function Desk() {
  const router = useRouter();
  const [recent, remember] = useLocal<string[]>("recent", []);
  const [basket, selectStocks] = useState<string[]>([]);
  const [cursor, point] = useState(0);
  const feedStatus = useMarket();
  const path = usePathname().split("/")[1];
  const [shared, setShared] = useLocal("symbol", "INFY"),
    [pins, pin] = useLocal("pins", ["INFY", "TCS"]),
    [hide, mask] = useLocal("privacy", false),
    [compact, density] = useLocal("compact", false);
  const [layout, arrange] = useLocal("layout", "Studio"),
    [panel, place] = useLocal("panel", "Side"),
    [haptics, vibrate] = useLocal("haptics", false),
    [lite, bandwidth] = useLocal("lite", false);
  const device = useDevice(path, workspacePaths, lite);
  const [collapsed, collapse] = useLocal("railClosed", false);
  const [independent, detach] = useState("");
  const id = independent || shared;
  const sidebar = layout !== "Focus" && !device.small && !collapsed;
  const [style, styleRail] = useLocal("rail", "Compact");
  const [modal, show] = useState(""),
    [q, query] = useState(""),
    [group, chooseGroup] = useState("History"),
    [seed, price] = useState(0),
    [orderSymbol, lockSymbol] = useState(""),
    [receipt, record] = useState(""),
    [view, tab] = useState("Overview");
  const [notes, note] = useLocal<Record<string, string>>("notes", {});
  const [alertLevels] = useLocal<Record<string, number>>("alerts", {});
  const [alertBelow] = useLocal<Record<string, boolean>>("below", {});
  const [alertSeen] = useLocal<string[]>("dismissed", []);
  const alertCount = stocks.reduce((count, stockItem) => {
    const limit = alertLevels[stockItem.symbol];
    if (!(limit > 0)) return count;
    const low = alertBelow[stockItem.symbol];
    const latestBar = last(stockItem);
    const hit = low ? latestBar.c <= limit : latestBar.c >= limit;
    const key = [stockItem.symbol, limit, low, latestBar.date].join("/");
    return hit && !alertSeen.includes(key) ? count + 1 : count;
  }, 0);
  const s = stocks.find((x) => x.symbol === id) || stocks[0],
    bar = last(s);
  const [warning, warn] = useState(false);
  const [ready, hydrated] = useState(false);
  useEffect(() => {
    hydrated(true);
    const onkey = (e: KeyboardEvent) => {
      if (
        (e.ctrlKey || e.metaKey) &&
        !e.altKey &&
        !e.shiftKey &&
        e.key.toLowerCase() === "k"
      ) {
        e.preventDefault();
        if (!e.repeat && !document.querySelector("dialog[open]")) show("Search");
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
    lockSymbol(s.symbol);
    record("");
    show("Paper order");
  };
  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const sym = params.get("symbol");
    const valid = sym && stocks.some((a) => a.symbol === sym) ? sym : "";
    if (params.get("independent") === "1" && valid) {
      queueMicrotask(() => detach(valid));
    } else if (valid) {
      setShared(valid);
      // Consume deep links so refreshing a linked screen never resets another one.
      params.delete("symbol");
      const next = params.toString();
      history.replaceState(
        null,
        "",
        location.pathname + (next ? "?" + next : "") + location.hash,
      );
    }
  }, [setShared]);
  const linkScreen = (symbol: string) => {
    const url = new URL(location.href);
    if (symbol) {
      url.searchParams.set("symbol", symbol);
      url.searchParams.set("independent", "1");
    } else {
      url.searchParams.delete("symbol");
      url.searchParams.delete("independent");
    }
    history.replaceState(null, "", url);
    detach(symbol);
  };
  const priority = (a: Stock) => {
    const word = q.trim().toUpperCase();
    if (word)
      return a.symbol === word
        ? 100
        : a.symbol.startsWith(word)
          ? 80
          : a.name.toUpperCase().startsWith(word)
            ? 60
            : 0;
    if (!hide && recent.includes(a.symbol))
      return 30 - recent.indexOf(a.symbol);
    return pins.includes(a.symbol) ? 10 : 0;
  };
  const picks = stocks
    .filter((a) => matches(a, q))
    .sort((a, b) => priority(b) - priority(a));
  const watch = path === "watchlist",
    discover = ["markets", "movers", "sectors", "screener"].includes(path);
  const pick = (a: Stock) => {
    if (!hide)
      remember(
        [a.symbol, ...recent.filter((id) => id !== a.symbol)].slice(0, 5),
      );
    if (independent) linkScreen(a.symbol);
    else setShared(a.symbol);
    point(0);
    selectStocks([]);
    if (!["terminal", "watchlist", "stocks", "news", "analyst"].includes(path))
      router.push("/terminal?symbol=" + a.symbol);
    show("");
    query("");
  };
  const list = (items: Stock[], searchResults = false) =>
    items.map((a, i) => {
      const delta = change(a);
      const isDown = delta < 0;
      const heatAlpha = (0.14 + Math.min(1, Math.abs(delta) / 4) * 0.44).toFixed(
        2,
      );
      return (
        <div
          key={a.symbol}
          className="stock"
          data-heatmap={style === "Heatmap" ? "true" : undefined}
          style={
            style === "Heatmap"
              ? {
                  background: isDown
                    ? `rgba(182, 54, 72, ${heatAlpha})`
                    : `rgba(20, 138, 114, ${heatAlpha})`,
                }
              : undefined
          }
          data-active={searchResults ? i === cursor : a === s}
          data-result={searchResults ? i : undefined}
        >
          <button
            aria-label={"Pin " + a.symbol}
            aria-pressed={pins.includes(a.symbol)}
            onClick={() => pin(flip(pins, a.symbol))}
          >
            <Star fill={pins.includes(a.symbol) ? "currentColor" : "none"} />
          </button>
          <button className="pick-stock" onClick={() => pick(a)}>
            <b>
              {a.symbol}
              {style === "Details" && (
                <small>
                  <span className="stock-name">{a.name}</span>
                  {a.sector} · Vol {last(a).v.toLocaleString("en-IN")}
                </small>
              )}
            </b>
            <svg
              viewBox="0 0 76 26"
              aria-hidden="true"
              style={{ color: isDown ? "var(--down)" : "var(--up)" }}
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
              <em className={isDown ? "loss" : ""}>
                <span aria-hidden="true">{isDown ? "▼ " : "▲ "}</span>
                <span className="sr-only">{isDown ? "down " : "up "}</span>
                {pct(delta).replace("-", "−")}
              </em>
            </span>
          </button>
          {searchResults && (
            <button
              className="compare-pick"
              aria-label={"Compare " + a.symbol}
              aria-pressed={basket.includes(a.symbol)}
              disabled={basket.length >= 5 && !basket.includes(a.symbol)}
              onClick={() => selectStocks(flip(basket, a.symbol))}
            >
              {basket.includes(a.symbol) ? "✓" : "+"}
            </button>
          )}
        </div>
      );
    });
  const rail = (
    <aside className="pane rail" aria-label="Tracked stocks">
      <div className="flexrow">
        {modal !== "Watchlist" && <h3>Watchlist</h3>}
        {watch && (
          <Link prefetch={false} href={"/terminal?symbol=" + id}>
            Open {id} ↗
          </Link>
        )}
        <button
          aria-label="Find stock"
          aria-haspopup="dialog"
          onClick={() => show("Search")}
        >
          <Search />
        </button>
      </div>
      <select
        aria-label="Watchlist view"
        value={style}
        onChange={(e) => styleRail(e.target.value)}
      >
        {["Compact", "Details", "Heatmap", "Sector", "Pinned"].map((v) => (
          <option key={v}>{v}</option>
        ))}
      </select>
      {style === "Pinned" && !pins.length && (
        <small>Pin symbols with the star in Compact view or Search.</small>
      )}
      {style === "Sector"
        ? [...new Set(stocks.map((a) => a.sector))].map((k) => (
            <div key={k}>
              <small>{k}</small>
              {list(stocks.filter((a) => a.sector === k))}
            </div>
          ))
        : list(
            [...stocks]
              .filter((a) => style !== "Pinned" || pins.includes(a.symbol))
              .sort(
                (a, b) =>
                  Number(pins.includes(b.symbol)) -
                  Number(pins.includes(a.symbol)),
              ),
          )}
    </aside>
  );
  const desk = (
    <div className="deskgrid" data-rail={sidebar ? "open" : "closed"}>
      {sidebar && rail}
      <div className="stack">
        <div className="flexrow">
          <div className="flexrow symbol-tools">
            <button
              className="rail-switch"
              aria-label={sidebar ? "Collapse watchlist" : "Show watchlist"}
              title={sidebar ? "Collapse watchlist" : "Show watchlist"}
              aria-expanded={sidebar || modal === "Watchlist"}
              onClick={() => {
                if (device.small || layout === "Focus") show("Watchlist");
                else collapse(!collapsed);
              }}
            >
              {layout === "Watchlist right" ? <PanelRight /> : <PanelLeft />}
            </button>
            <button aria-haspopup="dialog" onClick={() => show("Search")}>
              <b>{s.symbol}</b> ▾
            </button>
            <small>BSE · {s.sector}</small>
            {independent && (
              <button
                aria-label="Link this screen"
                onClick={() => linkScreen("")}
              >
                <Unlink /> <span className="wide-label">Independent</span>
              </button>
            )}
          </div>
          <button className="primary" onClick={() => order(bar.c)}>
            Paper trade
          </button>
        </div>
        {layout === "Guided" && (
          <small>
            Each bar shows one trading session. Select a bar to inspect its
            price and volume. Paper orders use the latest available close.
          </small>
        )}
        <Chart key={id} s={s} order={order} />
        <ContextBrief s={s} hidden={hide} topic="trend" />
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
          ) : view === "Notes" && hide ? (
            <small>Notes hidden by privacy mode.</small>
          ) : view === "Notes" ? (
            <textarea
              aria-label="Research notes"
              placeholder="Private notes on this device"
              value={notes[id] || ""}
              onChange={(e) => note({ ...notes, [id]: e.target.value })}
            />
          ) : view === "Compare" ? (
            <Compare key={id} initial={[id, ...pins.filter((v) => v !== id)]} />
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
      autoFocus
      maxLength={60}
      placeholder={
        group === "History"
          ? "Symbol, company or sector"
          : "Symbol, name, code or ISIN"
      }
      aria-label="Find by symbol, company or sector"
      aria-controls={group === "History" ? "search-results" : undefined}
      value={q}
      onChange={(e) => {
        point(0);
        query(e.target.value);
      }}
      onKeyDown={(e) => {
        if (group !== "History" || !picks.length || e.nativeEvent.isComposing)
          return;
        if (e.key === "Enter" && picks[cursor]) {
          e.preventDefault();
          pick(picks[cursor]);
        }
        if (e.key === "ArrowDown" || e.key === "ArrowUp") {
          e.preventDefault();
          const row =
            (cursor + (e.key === "ArrowDown" ? 1 : -1) + picks.length) %
            picks.length;
          point(row);
          document
            .querySelector("dialog [data-result='" + row + "']")
            ?.scrollIntoView({ block: "nearest" });
        }
      }}
    />
  );
  return (
    <AuthGate>
    <main
      id="main-content"
      data-ready={ready}
      data-layout={layout}
      data-lite={lite}
      data-panel={modal === "Paper order" ? panel : undefined}
      onClickCapture={(e) => {
        if (!haptics) return;
        const control = (e.target as Element).closest("button,a");
        if (control && !control.matches(":disabled,[aria-disabled='true']"))
          navigator.vibrate?.(10);
      }}
      className={"od " + (compact ? "tight" : "")}
    >
      <WorkspaceNav
        path={path}
        swipe={device.swipe}
        show={show}
        alertCount={alertCount}
      />
      <div className="shell">
        <div className="flexrow status">
          <Link className="source-stamp" prefetch={false} href="/telemetry">
            <small>
              Alpha Vantage · BSE · {date(bar.date)}
              <span className="feed-detail"> · {feedStatus}</span>
            </small>
          </Link>
          <SessionStatus />
          <span>Paper only</span>
        </div>
        <Alerts symbol={id} hidden={hide} open={() => show("Alerts")} />
        <ScreenNotice hidden={hide} />
        {receipt && (
          <div className="record" role="status">
            <Link prefetch={false} href="/dashboard">
              {hide
                ? "Paper order recorded"
                : receipt + " paper order recorded"}{" "}
              · View holdings ↗
            </Link>
            <button onClick={() => record("")}>Dismiss</button>
          </div>
        )}
        {warning && (
          <p role="alert">
            Local storage unavailable. Changes may not persist.
          </p>
        )}
        {path === "stocks" ? (
          <>
            <Research
              key={id}
              s={s}
              pick={pick}
              search={() => show("Search")}
            />
            <ContextBrief s={s} hidden={hide} topic="profit" />
          </>
        ) : path === "telemetry" ? (
          <>
            <small>{feedStatus}</small>
            <Sources />
          </>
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
          <>
            <Discover path={path} ready={ready} />
            <ContextBrief s={s} hidden={hide} topic="peers" />
          </>
        ) : path === "news" ? (
          <Wire s={s} search={() => show("Search")} />
        ) : path === "analyst" ? (
          <Assistant
            key={s.symbol + "-" + hide}
            s={s}
            hidden={hide}
            search={() => show("Search")}
            saveNote={(text) =>
              note({
                ...notes,
                [s.symbol]: [notes[s.symbol], text]
                  .filter(Boolean)
                  .join("\n\n"),
              })
            }
          />
        ) : watch ? (
          rail
        ) : (
          desk
        )}
      </div>
      {modal && (
        <Modal
          title={modal}
          close={() => {
            show("");
            query("");
            chooseGroup("History");
            point(0);
            selectStocks([]);
          }}
        >
          {modal === "Search" ? (
            <>
              {search}
              <div className="flexrow tools">
                {Object.entries({
                  History: "Charts",
                  All: "All stocks",
                  BSE: "BSE",
                  NSE: "NSE",
                }).map(([g, label]) => (
                  <button
                    key={g}
                    aria-pressed={group === g}
                    onClick={() => chooseGroup(g)}
                  >
                    {label}
                  </button>
                ))}
              </div>
              {group === "History" ? (
                <>
                  <div className="flexrow basket">
                    <small>
                      {basket.length
                        ? basket.join(" · ")
                        : q
                          ? picks.length + " results"
                          : hide
                            ? "Pinned first"
                            : "Recent and pinned first"}
                    </small>
                    <button
                      disabled={basket.length < 2}
                      onClick={() => show("Compare stocks")}
                    >
                      Compare {basket.length}/5
                    </button>
                  </div>
                  {picks[cursor] && (
                    <span
                      className="sr-only"
                      aria-live="polite"
                      aria-atomic="true"
                    >
                      {`${picks[cursor].symbol}, ${picks[cursor].name}, ${cash(last(picks[cursor]).c)}, ${cursor + 1} of ${picks.length}`}
                    </span>
                  )}
                  <div id="search-results">{list(picks, true)}</div>
                  {!picks.length && (
                    <p>No matching daily chart. Search all listings below.</p>
                  )}
                  {q.trim() && <StockDirectory exchange="All" q={q} />}
                </>
              ) : (
                <StockDirectory
                  exchange={group === "BSE" || group === "NSE" ? group : "All"}
                  q={q}
                />
              )}
            </>
          ) : modal === "Watchlist" ? (
            rail
          ) : modal === "Compare stocks" ? (
            <Compare initial={basket} />
          ) : modal === "Settings" ? (
            <div className="stack">
              <small
                className="settings-summary"
                role="status"
                aria-live="polite"
              >
                {layout} · {compact ? "Compact" : "Standard"} ·{" "}
                {hide ? "Hidden" : "Visible"}
              </small>
              <button aria-pressed={compact} onClick={() => density(!compact)}>
                Compact spacing
              </button>
              <button aria-pressed={hide} onClick={() => mask(!hide)}>
                Hide portfolio values
              </button>
              <label>
                Workspace{" "}
                <select
                  value={layout}
                  onChange={(e) => arrange(e.target.value)}
                >
                  {["Studio", "Focus", "Watchlist right", "Guided"].map((v) => (
                    <option key={v}>{v}</option>
                  ))}
                </select>
              </label>
              <label>
                Order window{" "}
                <select value={panel} onChange={(e) => place(e.target.value)}>
                  {["Side", "Floating", "Bottom", "Full screen"].map((v) => (
                    <option key={v}>{v}</option>
                  ))}
                </select>
              </label>
              <button onClick={() => show("Quick tour")}>Quick tour</button>
              {["terminal", "stocks", "watchlist"].includes(path) && (
                <details className="screen-link">
                  <summary>Multiple screens</summary>
                  <p>
                    {independent
                      ? "This page keeps its own company until you navigate away. Reconnect to follow the shared selection."
                      : "Linked tabs follow the same company. Use an independent chart to follow two companies at once."}
                  </p>
                  <button
                    onClick={() => linkScreen(independent ? "" : s.symbol)}
                  >
                    {independent ? <Link2 /> : <Unlink />}
                    {independent
                      ? "Link to shared selection"
                      : "Make this page independent"}
                  </button>
                  <a
                    target="_blank"
                    rel="noopener"
                    href={"/terminal?independent=1&symbol=" + s.symbol}
                  >
                    Open independent chart <ExternalLink size={14} />
                  </a>
                  <a href="/watchlist" target="_blank" rel="noopener">
                    Open linked watchlist <ExternalLink size={14} />
                  </a>
                </details>
              )}
              <details>
                <summary>Advanced</summary>
                {device.prompt}
                <small>Swipe the mobile dock to switch workspaces.</small>
                <button
                  aria-pressed={haptics}
                  onClick={() => vibrate(!haptics)}
                >
                  Haptic feedback
                </button>
                <button aria-pressed={lite} onClick={() => bandwidth(!lite)}>
                  Low bandwidth
                </button>
              </details>
              <details>
                <summary>Account & security</summary>
                <Account />
              </details>
            </div>
          ) : modal === "Alerts" ? (
            <Alerts key={id} symbol={id} hidden={hide} />
          ) : modal === "Quick tour" ? (
            <div className="stack">
              <p>
                1 · Choose a company with Ctrl + K or pin it to the watchlist.
              </p>
              <p>
                2 · Tap a candle for the closing price. Layers opens the
                indicator library.
              </p>
              <p>
                3 · Set a rehearsal limit before reviewing a paper order. No
                money moves.
              </p>
              <button
                className="primary"
                onClick={() => {
                  arrange("Guided");
                  show("");
                }}
              >
                Use guided layout
              </button>
              <button onClick={() => show("")}>Skip</button>
            </div>
          ) : (
            <Paper
              seed={seed}
              s={stocks.find((a) => a.symbol === orderSymbol)!}
              close={() => {
                record(orderSymbol);
                show("");
              }}
            />
          )}
        </Modal>
      )}
    </main>
    </AuthGate>
  );
}
