import { useState, type PointerEvent } from "react";
import Link from "next/link";
import { stocks, Stock, cash, date, pct, download, spark } from "./market";
import { useLocal, flip } from "./state";
import { reportFor } from "./Research";
const colors = ["#ffbc8d", "#79dcd3", "#afafff", "#ff97ad", "#cae486"];
function Exports({ rows }: { rows: (string | number)[][] }) {
  return (
    <div className="flexrow tools">
      <button onClick={() => download(rows)}>CSV</button>
      <button
        onClick={async () => {
          const { default: write } = await import("write-excel-file/browser");
          await write(
            rows.map((row) => row.map((value) => ({ value: String(value) }))),
          ).toFile("orion.xlsx");
        }}
      >
        Excel
      </button>
      <button onClick={() => window.print()}>Print / PDF</button>
      <button
        onClick={(e) =>
          document.fullscreenElement
            ? document.exitFullscreen()
            : e.currentTarget.closest("section")?.requestFullscreen?.()
        }
      >
        Full screen
      </button>
    </div>
  );
}
export function Compare({
  initial,
  until,
}: {
  initial: string[];
  until?: string;
}) {
  const [ids, set] = useState(initial.slice(0, 5)),
    [range, days] = useState(60),
    [mode, view] = useState("Returns"),
    [pinned, pin] = useState(""),
    [preview, hover] = useState("");
  const [groups, save] = useLocal<string[][]>("groups", []);
  const selected = ids
    .map((id) => stocks.find((s) => s.symbol === id)!)
    .filter(Boolean);
  const dates =
    selected[0]?.bars
      .map((b) => b.date)
      .filter(
        (d) =>
          (!until || d <= until) &&
          selected.every((s) => s.bars.some((b) => b.date === d)),
      )
      .slice(-range) || [];
  const benchmark = dates.map(
    (d) => selected[0].bars.find((b) => b.date === d)!.c,
  );
  const series = selected.map((s) => {
    const bars = dates.map((d) => s.bars.find((b) => b.date === d)!);
    let peak = 0;
    const closes = bars.map((b) => b.c);
    const downs = closes.map((v) => {
      peak = Math.max(v, peak);
      return (v / peak - 1) * 100;
    });
    const returns = closes.map((v) => 100 * (v / closes[0] - 1));
    const gaps = returns.map(
      (v, i) => v - 100 * (benchmark[i] / benchmark[0] - 1),
    );
    const values =
      mode === "Drawdown" ? downs : mode === "Relative" ? gaps : returns;
    return { s, downs, returns, gaps, values };
  });
  const values = series.flatMap((a) => a.values),
    min = Math.min(0, ...values),
    max = Math.max(0, ...values),
    den = Math.max(1, dates.length - 1),
    idx =
      [preview, pinned].map((d) => dates.indexOf(d)).find((i) => i >= 0) ?? den;
  function inspect(e: PointerEvent<Element>, commit: boolean) {
    const r = e.currentTarget.getBoundingClientRect();
    const inset = e.currentTarget.tagName.toLowerCase() === "svg" ? 5 / 700 : 0;
    const fraction = ((e.clientX - r.left) / r.width - inset) / (1 - 2 * inset);
    const position = inset
      ? Math.round(fraction * den)
      : Math.floor(fraction * dates.length);
    const session = dates[Math.max(0, Math.min(den, position))];
    if (commit) {
      hover("");
      pin(session);
    } else if (e.pointerType === "mouse") hover(session);
  }
  const interaction = {
    onPointerMove: (e: PointerEvent<Element>) => inspect(e, false),
    onPointerUp: (e: PointerEvent<Element>) => inspect(e, true),
    onPointerLeave: () => hover(""),
  };
  const x = (i: number) => (i / den) * 690 + 5,
    y = (v: number) => 155 - ((v - min) / (max - min || 1)) * 145;
  const graph = (only = -1) => (
    <svg
      className="comparechart"
      viewBox="0 0 700 170"
      preserveAspectRatio="none"
      aria-label={mode + " over shared sessions"}
      {...interaction}
    >
      <path
        d={"M0 " + y(0) + "H700M" + x(idx) + " 0V166"}
        stroke="#aaa"
        strokeDasharray="3 6"
      />
      {series.map(
        ({ s, values }, i) =>
          (only === -1 || only === i) && (
            <polyline
              key={s.symbol}
              stroke={colors[i]}
              strokeWidth="2"
              fill="none"
              points={values.map((v, k) => x(k) + "," + y(v)).join(" ")}
            />
          ),
      )}
    </svg>
  );
  const rows = [
    [
      "Symbol",
      "Start",
      "End",
      "Return %",
      "Gap vs " + ids[0] + " (pp)",
      "Max drawdown %",
    ],
    ...(dates.length < 2 ? [] : series).map(({ s, downs, returns, gaps }) => [
      s.symbol,
      dates[0],
      dates.at(-1)!,
      returns.at(-1)!.toFixed(2),
      gaps.at(-1)!.toFixed(2),
      Math.min(...downs).toFixed(2),
    ]),
  ];
  return (
    <section className="pane stack compare-export">
      {/* Crisp print-only header for comparison PDF/print exports */}
      <style>{`
        .compare-print-head { display: none; }
        @media print {
          .compare-print-head {
            display: block;
            border-bottom: 1.5px solid #222;
            padding-bottom: 8px;
            margin-bottom: 12px;
            color: #111;
          }
          .compare-print-head h4 {
            margin: 0 0 4px;
            font-size: 14px;
            font-weight: 650;
            color: #111;
          }
          .compare-print-head p {
            margin: 0;
            font-size: 10px;
            color: #444;
          }
          .compare-export {
            background: #fff !important;
            color: #111 !important;
            border: 1px solid #ccc !important;
            box-shadow: none !important;
            break-inside: avoid;
          }
          .compare-export small,
          .compare-export th,
          .compare-export td,
          .compare-export h3 {
            color: #111 !important;
            background: #fff !important;
            border-color: #d4d4d8 !important;
          }
          .compare-export .tools,
          .compare-export input[type="range"],
          .compare-export select {
            display: none !important;
          }
          .compare-export .comparechart {
            border: 1px solid #d4d4d8;
            background: #fff;
            max-height: 240px;
          }
          .compare-export .comparechart polyline {
            stroke-width: 2.2;
            filter: brightness(0.55) saturate(1.4);
          }
        }
      `}</style>
      <div className="compare-print-head">
        <h4>
          ORION Comparison · {ids.join(" / ")} ({mode})
        </h4>
        <p>
          {dates.length >= 2
            ? `${date(dates[0])} – ${date(dates.at(-1)!)} · ${dates.length} shared BSE sessions · Benchmark: ${ids[0]}`
            : "Insufficient overlapping sessions"}
        </p>
      </div>
      <h3>Compare · {ids.length} / 5</h3>
      <div className="flexrow tools">
        {ids.map((id, i) => (
          <button
            key={id}
            style={{ color: colors[i] }}
            disabled={ids.length === 1}
            onClick={() => set(flip(ids, id))}
          >
            {id} ×
          </button>
        ))}
        {ids.length < 5 && (
          <select
            aria-label="Add comparison"
            value=""
            onChange={(e) => set([...ids, e.target.value])}
          >
            <option value="" disabled>
              Add stock
            </option>
            {stocks
              .filter((s) => !ids.includes(s.symbol))
              .map((s) => (
                <option key={s.symbol}>{s.symbol}</option>
              ))}
          </select>
        )}
        <button
          onClick={() =>
            save(
              [ids, ...groups.filter((g) => g.join() !== ids.join())].slice(
                0,
                8,
              ),
            )
          }
        >
          Save group
        </button>
      </div>
      {ids.length > 1 && (
        <label>
          Benchmark{" "}
          <select
            aria-label="Benchmark"
            value={ids[0]}
            onChange={(e) =>
              set([e.target.value, ...ids.filter((x) => x !== e.target.value)])
            }
          >
            {ids.map((id) => (
              <option key={id}>{id}</option>
            ))}
          </select>
        </label>
      )}
      {groups.length > 0 && (
        <select
          aria-label="Load group"
          value=""
          onChange={(e) => set(groups[+e.target.value])}
        >
          <option value="" disabled>
            Saved groups
          </option>
          {groups.map((g, i) => (
            <option key={i} value={i}>
              {g.join(" / ")}
            </option>
          ))}
        </select>
      )}
      <div className="flexrow tools">
        {["Returns", "Split", "Heatmap", "Drawdown", "Relative"].map((k) => (
          <button key={k} onClick={() => view(k)} aria-pressed={mode === k}>
            {k}
          </button>
        ))}
        <select
          aria-label="Shared sessions"
          value={range}
          onChange={(e) => days(+e.target.value)}
        >
          {[20, 60, 100].map((n) => (
            <option key={n} value={n}>
              {n} sessions
            </option>
          ))}
        </select>
      </div>
      {dates.length < 2 ? (
        <p>Insufficient overlapping dates.</p>
      ) : (
        <>
          <small>
            {date(dates[0])} – {date(dates.at(-1)!)} · Benchmark {ids[0]} ·{" "}
            {mode === "Relative"
              ? "Price return minus benchmark return in percentage points"
              : mode === "Drawdown"
                ? "Change from the highest close so far in this range"
                : "Price returns from the first close"}
          </small>
          {mode === "Split"
            ? series.map(({ s }, i) => (
                <div key={s.symbol}>
                  <small>{s.symbol}</small>
                  {graph(i)}
                </div>
              ))
            : mode === "Heatmap"
              ? series.map(({ s, returns }) => (
                  <div key={s.symbol}>
                    {s.symbol}
                    <div
                      {...interaction}
                      style={{
                        display: "flex",
                        cursor: "crosshair",
                        position: "relative",
                      }}
                    >
                      {returns.map((v, i) => (
                        <i
                          key={i}
                          title={dates[i] + " " + pct(v)}
                          style={{
                            height: 32,
                            flex: 1,
                            background: v < 0 ? "var(--down)" : "var(--up)",
                            opacity:
                              0.12 +
                              (0.88 * Math.abs(v)) / Math.max(0.01, max, -min),
                          }}
                        />
                      ))}
                      <i
                        aria-hidden
                        style={{
                          position: "absolute",
                          pointerEvents: "none",
                          top: 0,
                          bottom: 0,
                          left: (idx * 100) / dates.length + "%",
                          width: 100 / dates.length + "%",
                          outline: "1px solid white",
                        }}
                      />
                    </div>
                  </div>
                ))
              : graph()}
          <input
            type="range"
            min={0}
            max={den}
            value={idx}
            aria-label="Comparison session"
            aria-valuetext={date(dates[idx])}
            style={{ accentColor: colors[0], padding: 0, margin: 0 }}
            onChange={(e) => {
              hover("");
              pin(dates[e.currentTarget.valueAsNumber]);
            }}
          />
          <div className="flexrow" aria-live="polite">
            <time dateTime={dates[idx]}>{date(dates[idx])}</time>
            {series.map(({ s, values }, i) => (
              <span key={s.symbol} style={{ color: colors[i] }}>
                {s.symbol}{" "}
                {mode === "Relative"
                  ? pct(values[idx]).replace("%", " pp")
                  : pct(values[idx])}
              </span>
            ))}
            {pinned && <button onClick={() => pin("")}>Clear session</button>}
          </div>
          <small>Full period · {dates.length} shared sessions</small>
          <div className="scrolltable">
            <table>
              <tbody>
                {rows.map((row, i) => (
                  <tr key={i}>
                    {row.map((v, j) =>
                      j === 0 ? <th key={j}>{v}</th> : <td key={j}>{v}</td>,
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Exports rows={rows} />
        </>
      )}
    </section>
  );
}
export function matches(s: Stock, q: string) {
  const key = q.trim().toLowerCase();
  return [s.symbol, s.name, s.sector].some((v) => {
    const t = v.toLowerCase();
    if (t.includes(key)) return true;
    if (key.length < 3) return false;
    return [t, ...t.split(" ")].some((word) => {
      if (Math.abs(key.length - word.length) > 1) return false;
      for (let i = 0; i < key.length; i++) {
        const rest = key.slice(0, i) + key.slice(i + 1),
          other = word.slice(0, i) + word.slice(i + 1);
        if (
          rest === word ||
          key === other ||
          rest === other ||
          (i < key.length - 1 &&
            key.slice(0, i) + key[i + 1] + key[i] + key.slice(i + 2) === word)
        )
          return true;
      }
      return false;
    });
  });
}
const presets = ["All", "Gainers", "Decliners", "High volume", "Above SMA"];
const blank = {
  preset: "All",
  sector: "All sectors",
  move: "",
  volume: "",
  any: false,
};
function screen(rules: typeof blank, input: string, ago: number, sort: string) {
  const session = stocks[0].bars.at(-1 - ago)?.date;
  const keyword = input.toLowerCase().trim();
  const sector = [...new Set(stocks.map((s) => s.sector))];
  const category = sector.find((k) => keyword.includes(k.toLowerCase()));
  const phrase = keyword.match(
    /(?:up|above|over|gain(?:ers)?(?: above)?)\s*(\d+(?:\.\d+)?)\s*%/,
  );
  const decline = keyword.match(/(?:down|fell|lost)\s*(\d+(?:\.\d+)?)\s*%/);
  const volPhrase = keyword.match(
    /volume\s*(?:>|>=|over|above)?\s*(\d+(?:\.\d+)?)\s*[x×]?/,
  );
  const aboveSma = /above\s+sma/.test(keyword);
  const natural =
    phrase ||
    decline ||
    category ||
    volPhrase ||
    aboveSma ||
    /gainers|decliners|high volume/.test(keyword);
  let remainder = keyword;
  if (natural) {
    if (phrase) remainder = remainder.replace(phrase[0], " ");
    if (decline) remainder = remainder.replace(decline[0], " ");
    if (volPhrase) remainder = remainder.replace(volPhrase[0], " ");
    if (category) remainder = remainder.replace(category.toLowerCase(), " ");
    remainder = remainder
      .replace(/\b(?:gainers|decliners|high volume|above sma|and|or)\b/g, " ")
      .replace(/\s+/g, " ")
      .trim();
  }
  return stocks
    .flatMap((s) => {
      // A missing trading day must never shift a stock to a different close.
      const index = s.bars.findIndex((bar) => bar.date === session);
      if (index < 20) return [];
      const b = s.bars[index],
        a = s.bars.slice(index - 20, index);
      const move = (b.c / a.at(-1)!.c - 1) * 100,
        avgVolume = a.reduce((v, z) => v + z.v, 0) / 20,
        relative = avgVolume ? b.v / avgVolume : null,
        mean = a.reduce((v, z) => v + z.c, 0) / 20;
      const ruleset = [
        rules.move !== "" ? move >= +rules.move : null,
        rules.volume !== ""
          ? relative !== null && relative >= +rules.volume
          : null,
      ].filter((x) => x !== null);
      if (
        ruleset.length &&
        !(rules.any ? ruleset.some(Boolean) : ruleset.every(Boolean))
      )
        return [];
      if (
        (!natural && !matches(s, input)) ||
        (natural && remainder && !matches(s, remainder)) ||
        (category && category !== s.sector) ||
        (phrase && move < +phrase[1]) ||
        (decline && move > -Number(decline[1])) ||
        (volPhrase && (relative === null || relative < +volPhrase[1])) ||
        (rules.sector !== "All sectors" && s.sector !== rules.sector)
      )
        return [];
      if (
        ((rules.preset === "Gainers" || keyword.includes("gainers")) &&
          move <= 0) ||
        ((rules.preset === "Decliners" || keyword.includes("decliners")) &&
          move >= 0) ||
        ((rules.preset === "High volume" || keyword.includes("high volume")) &&
          (relative === null || relative < 1.5)) ||
        ((rules.preset === "Above SMA" || aboveSma) && b.c <= mean)
      )
        return [];
      const eps = reportFor(s)
        ?.sections.quarters?.find((r) => r[0] === "EPS in Rs")
        ?.at(-1);
      return [{ s, index, b, move, relative, eps }];
    })
    .sort((a, b) =>
      sort === "Volume"
        ? (b.relative ?? -1) - (a.relative ?? -1)
        : sort === "Price"
          ? b.b.c - a.b.c
          : b.move - a.move,
    );
}
export function ScreenNotice({ hidden }: { hidden: boolean }) {
  const [tracking, track] = useLocal<{
    rules: typeof blank;
    symbols: string[];
  } | null>("tracking", null);
  const [quiet] = useLocal("focus", false);
  if (!tracking || quiet) return null;
  const symbols = screen(tracking.rules, "", 0, "Change").map(
    (r) => r.s.symbol,
  );
  const entered = symbols.filter((id) => !tracking.symbols.includes(id));
  if (!entered.length) return null;
  return (
    <div className="record" role="status">
      <Link href="/screener" prefetch={false}>
        {hidden ? "Screen updated" : entered.join(", ") + " joined your screen"}
      </Link>
      <button onClick={() => track({ ...tracking, symbols })}>Dismiss</button>
    </div>
  );
}
export function Discover({ path, ready }: { path: string; ready: boolean }) {
  const [rules, set] = useState({
      ...blank,
      preset: path === "movers" ? "Gainers" : "All",
    }),
    [input, type] = useState(""),
    [ago, offset] = useState(0),
    [sort, rank] = useState("Change"),
    [compare, show] = useState(false);
  const [saved, save] = useLocal<(typeof blank)[]>("screens", []),
    [pins, pin] = useLocal<string[]>("pins", ["INFY", "TCS"]);
  const [tracking, track] = useLocal<{
    rules: typeof blank;
    symbols: string[];
  } | null>("tracking", null);
  const sector = [...new Set(stocks.map((s) => s.sector))];
  const results = screen(rules, input, ago, sort);
  const bucket = screen(blank, "", ago, "Change");
  return (
    <section className="pane stack discovery">
      <h2>
        {path === "movers"
          ? "Market movers"
          : path === "sectors"
            ? "Sector explorer"
            : path === "markets"
              ? "Market breadth"
              : "Discover"}
      </h2>
      <div className="subnav">
        <Link prefetch={false} href="/markets">
          Breadth
        </Link>
        <Link prefetch={false} href="/movers">
          Movers
        </Link>
        <Link prefetch={false} href="/sectors">
          Sectors
        </Link>
      </div>
      {(path === "markets" || path === "sectors") && (
        <div>
          <small>
            BSE · {bucket[0]?.b.date} · {bucket.length} tracked stocks only ·{" "}
            {bucket.filter((r) => r.move > 0).length} up ·{" "}
            {bucket.filter((r) => r.move < 0).length} down ·{" "}
            {bucket.filter((r) => r.move === 0).length} flat
          </small>
          <div className="sector-matrix">
            {sector.map((k) => {
              const a = bucket.filter((r) => r.s.sector === k);
              if (!a.length)
                return (
                  <button key={k} disabled>
                    {k} · No data
                  </button>
                );
              const ret = a.reduce((t, r) => t + r.move, 0) / a.length;
              return (
                <button
                  key={k}
                  aria-pressed={rules.sector === k}
                  style={{ background: ret < 0 ? "#542831" : "#153d35" }}
                  onClick={() =>
                    set({
                      ...rules,
                      sector: rules.sector === k ? "All sectors" : k,
                    })
                  }
                >
                  {k}
                  <em className={ret < 0 ? "loss" : ""}>
                    {pct(ret)} · {a.length}
                  </em>
                </button>
              );
            })}
          </div>
          <small>
            Equal-weight daily change · Number of stocks per sector. Select a
            sector to filter below.
          </small>
        </div>
      )}
      <div>
        <input
          type="search"
          aria-label="Screen stocks"
          placeholder="Try Banking gainers or down 0.5%"
          value={input}
          onChange={(e) => type(e.target.value)}
        />
        <small style={{ marginTop: 2 }}>
          Try: &ldquo;INFY gainers&rdquo;, &ldquo;Technology above SMA&rdquo;,
          or &ldquo;Volume &gt; 1.5x&rdquo;
        </small>
      </div>
      <div className="flexrow tools">
        {presets.map((k) => (
          <button
            key={k}
            aria-pressed={rules.preset === k}
            onClick={() => set({ ...rules, preset: k })}
          >
            {k}
          </button>
        ))}
        <select
          aria-label="Industry"
          value={rules.sector}
          onChange={(e) => set({ ...rules, sector: e.target.value })}
        >
          {["All sectors", ...sector].map((k) => (
            <option key={k}>{k}</option>
          ))}
        </select>
      </div>
      <details>
        <summary>Advanced filters and saved screens</summary>
        <div className="flexrow">
          <label>
            Min daily change %
            <input
              type="number"
              step="any"
              value={rules.move}
              onChange={(e) => set({ ...rules, move: e.target.value })}
            />
          </label>
          <label>
            Min relative volume
            <input
              type="number"
              step="any"
              min="0"
              value={rules.volume}
              onChange={(e) => set({ ...rules, volume: e.target.value })}
            />
          </label>
          <button onClick={() => set({ ...rules, any: !rules.any })}>
            Match {rules.any ? "any" : "all"}
          </button>
          <button
            onClick={() =>
              save(
                [
                  rules,
                  ...saved.filter(
                    (r) => JSON.stringify(r) !== JSON.stringify(rules),
                  ),
                ].slice(0, 10),
              )
            }
          >
            Save filters
          </button>
        </div>
        <div className="flexrow">
          <button
            disabled={!!ago || !!input}
            onClick={() =>
              track({ rules, symbols: results.map((r) => r.s.symbol) })
            }
          >
            Alert on new matches
          </button>
          {tracking && (
            <>
              <button
                onClick={() => {
                  type("");
                  offset(0);
                  set(tracking.rules);
                }}
              >
                Load tracked screen
              </button>
              <button onClick={() => track(null)}>Stop tracking</button>
            </>
          )}
        </div>
        <small>
          Track one current daily screen without a text query. A banner shows
          additions since setup or dismissal.
        </small>
        {saved.map((r, i) => (
          <div key={i} className="flexrow">
            <button
              onClick={() => {
                type("");
                set(r);
              }}
            >
              {r.preset} · {r.sector} · {r.move || "—"}% {r.any ? "or" : "and"}{" "}
              {r.volume || "—"}×
            </button>
            <button
              aria-label={"Delete screen " + (i + 1)}
              onClick={() => save(saved.filter((_, j) => j !== i))}
            >
              Delete
            </button>
          </div>
        ))}
        <small>
          Relative volume and moving average use the prior 20 sessions. High
          volume starts at 1.5×. Saved filters exclude free text.
        </small>
      </details>
      <div className="flexrow">
        <small>{results.length} results · BSE</small>
        <select
          value={ago}
          aria-label="Screen date"
          disabled={!ready}
          onChange={(e) => offset(+e.target.value)}
        >
          {stocks[0].bars
            .slice(-75)
            .reverse()
            .map((b, i) => (
              <option value={i} key={b.date}>
                {i} sessions ago · {b.date}
              </option>
            ))}
        </select>
        <select
          aria-label="Rank by"
          value={sort}
          onChange={(e) => rank(e.target.value)}
        >
          {["Change", "Volume", "Price"].map((k) => (
            <option key={k}>{k}</option>
          ))}
        </select>
        <button
          disabled={!results.length}
          aria-pressed={compare}
          onClick={() => show(!compare)}
        >
          Compare top five
        </button>
      </div>
      {compare && results.length > 0 && (
        <Compare
          key={results.map((r) => r.s.symbol).join() + ago}
          until={results[0].b.date}
          initial={results.map((r) => r.s.symbol)}
        />
      )}
      {results.map(({ s, index, b, move, relative, eps }) => (
        <div key={s.symbol} className="record result-row">
          <button
            aria-label={"Pin " + s.symbol}
            aria-pressed={pins.includes(s.symbol)}
            onClick={() => pin(flip(pins, s.symbol))}
          >
            {pins.includes(s.symbol) ? "★" : "☆"}
          </button>
          <Link
            prefetch={false}
            style={{ flex: 1 }}
            href={"/terminal?symbol=" + s.symbol}
          >
            <b>{s.symbol}</b>
            <small>
              {s.name} <time dateTime={b.date}>· {b.date}</time>
            </small>
          </Link>
          <svg
            viewBox="0 0 76 26"
            className="result-spark"
            aria-label={"20 sessions through " + b.date}
          >
            <polyline
              points={spark({
                ...s,
                bars: s.bars.slice(0, index + 1),
              })}
              stroke={move < 0 ? "var(--down)" : "var(--up)"}
              strokeWidth="1.6"
              fill="none"
            />
          </svg>
          {!ago && eps && (
            <small className="result-eps">EPS ₹{eps} · last quarter</small>
          )}
          <span>{cash(b.c)}</span>
          <em className={move < 0 ? "loss" : ""}>{pct(move)}</em>
          <small className="result-vol">
            {relative === null
              ? "Vol unavailable"
              : relative.toFixed(2) + "× vol"}
          </small>
        </div>
      ))}
      {!results.length && (
        <p>
          No stocks match these filters.{" "}
          <button
            onClick={() => {
              set(blank);
              type("");
            }}
          >
            Clear filters
          </button>
        </p>
      )}
      <Exports
        rows={[
          ["Stock", "Date", "Close", "Change %", "Relative volume"],
          ...results.map(({ s, b, move, relative }) => [
            s.symbol,
            b.date,
            b.c,
            move,
            relative ?? "",
          ]),
        ]}
      />
    </section>
  );
}
