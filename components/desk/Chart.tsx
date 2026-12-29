import { useState } from "react";
import { Maximize, SlidersHorizontal } from "lucide-react";
import { Stock, Bar, date, cash, change, pct, last } from "./market";
import { useLocal } from "./state";
const types = ["Candles", "Line", "Area", "Hollow", "OHLC", "Heikin-Ashi"];
const layers = [
  "SMA 10",
  "Opening level",
  "Volume",
  "Channel 20",
  "Volume profile",
  "Anchored VWAP",
  "Bollinger",
  "Cutler RSI 14",
  "MACD",
  "EMA 20",
  "ATR 14",
  "ROC 10",
  "Stochastic %K",
];
export function Chart({
  s,
  order,
}: {
  s: Stock;
  order: (price: number) => void;
}) {
  const [n, setN] = useLocal("days", 60),
    [kind, type] = useLocal("kind", 0),
    [active, set] = useLocal("layers", [0, 1, 2]),
    [edit, toggle] = useState(false),
    [index, inspect] = useState(-1);
  const [pinned, hold] = useState(-1);
  const [alerts] = useLocal<Record<string, number>>("alerts", {});
  const threshold = alerts[s.symbol];
  const has = (j: number) => active.includes(j);
  const raw = s.bars.slice(-n);
  const bars =
    kind === 5
      ? s.bars
          .reduce<Bar[]>((a, b, i) => {
            const p = a[i - 1],
              o = p ? (p.o + p.c) / 2 : (b.o + b.c) / 2,
              c = (b.o + b.h + b.l + b.c) / 4;
            a.push({
              ...b,
              o,
              c,
              h: Math.max(b.h, o, c),
              l: Math.min(b.l, o, c),
            });
            return a;
          }, [])
          .slice(-n)
      : raw;
  const min = Math.min(...bars.map((b) => b.l)),
    max = Math.max(...bars.map((b) => b.h)),
    diff = max - min || 1;
  const dx = 700 / n,
    x = (i: number) => dx * (i + 0.5),
    y = (v: number) => 28 + ((max - v) * 274) / diff;
  const vol = Math.max(...raw.map((b) => b.v), 1);
  const focus = raw[index] || raw[pinned] || last(s);
  const green = "var(--up)",
    red = "var(--down)",
    gold = "var(--gold)";
  const prices = bars.map((b) => b.c);
  const pts = (a: number[], skip = 0) =>
    a.map((v, i) => (i < skip ? "" : x(i) + "," + y(v))).join(" ");
  const windows = s.bars
    .map((_, i) => s.bars.slice(Math.max(0, i - 19), i + 1))
    .slice(-n);
  const avg = (a: number[]) => a.reduce((t, v) => t + v, 0) / a.length;
  const line = (a: number[], stroke: string, dash?: string, period = 1) => (
    <polyline
      points={pts(a, Math.max(0, period - 1 - (s.bars.length - n)))}
      stroke={stroke}
      strokeWidth="1.7"
      strokeDasharray={dash}
      fill="none"
    />
  );
  const ema = (period: number) => {
    let e = s.bars[0].c;
    return s.bars.map((b) => (e += ((b.c - e) * 2) / (period + 1))).slice(-n);
  };
  const slow = ema(26);
  const macd = ema(12).map((v, i) => v - slow[i]);
  const atr = s.bars.map((bar, i) => {
    const prev = s.bars[i - 1]?.c ?? bar.o;
    return Math.max(bar.h, prev) - Math.min(bar.l, prev);
  });
  const studies: { layer: number; period: number; values: number[] }[] = [
    {
      layer: 10,
      period: 15,
      values: raw.map((_, i) => {
        const end = s.bars.length - n + i + 1;
        return avg(atr.slice(Math.max(0, end - 14), end));
      }),
    },
    {
      layer: 11,
      period: 11,
      values: raw.map(
        (b, i) =>
          100 * (b.c / (s.bars[s.bars.length - n + i - 10]?.c || b.c) - 1),
      ),
    },
    {
      layer: 12,
      period: 14,
      values: windows.map((w) => {
        const lo = Math.min(...w.slice(-14).map((b) => b.l)),
          hi = Math.max(...w.slice(-14).map((b) => b.h));
        return hi === lo ? 50 : (100 * (w.at(-1)!.c - lo)) / (hi - lo);
      }),
    },
  ];
  const rsi = windows.map((w) => {
    const a = w.slice(-15),
      moves = a.slice(1).map((b, i) => b.c - a[i].c);
    if (!moves.some(Boolean)) return 50;
    return (
      (100 * moves.reduce((t, d) => t + Math.max(0, d), 0)) /
      (moves.reduce((t, d) => t + Math.abs(d), 0) || 1)
    );
  });
  studies.unshift(
    { layer: 7, period: 15, values: rsi },
    { layer: 8, period: 26, values: macd },
  );
  const profile = Array.from({ length: 16 }, (_, i) =>
    raw.reduce(
      (t, b) =>
        t +
        (Math.min(15, Math.floor(((b.c - min) / diff) * 16)) === i ? b.v : 0),
      0,
    ),
  );
  return (
    <section className="pane plot">
      <div className="flexrow">
        <div>
          <small>{s.name} · BSE</small>
          <h2>
            {cash(last(s).c)}{" "}
            <em className={change(s) < 0 ? "loss" : ""}>{pct(change(s))}</em>
          </h2>
        </div>
        <button
          aria-label="Expand chart"
          onClick={(e) =>
            document.fullscreenElement
              ? document.exitFullscreen()
              : e.currentTarget.closest("section")?.requestFullscreen?.()
          }
        >
          <Maximize />
        </button>
      </div>
      <div className="flexrow tools">
        {[20, 60, 100].map((v) => (
          <button
            key={v}
            aria-pressed={n === v}
            onClick={() => {
              setN(v);
              hold(-1);
              inspect(-1);
            }}
          >
            {v}D
          </button>
        ))}
        <select
          aria-label="Chart type"
          value={kind}
          onChange={(e) => type(+e.target.value)}
        >
          {types.map((v, i) => (
            <option key={v} value={i}>
              {v}
            </option>
          ))}
        </select>
        <button aria-expanded={edit} onClick={() => toggle(!edit)}>
          <SlidersHorizontal /> Layers
        </button>
      </div>
      {edit && (
        <div className="flexrow">
          {layers.map((l, i) => (
            <button
              key={i}
              aria-pressed={has(i)}
              onClick={() =>
                set(has(i) ? active.filter((j) => j !== i) : [...active, i])
              }
            >
              {l}
            </button>
          ))}
          <small>
            Indicators use daily BSE bars. VWAP uses daily typical prices from
            the first visible session. The profile assigns each day’s volume to
            its close. EMA starts at the oldest available close.
          </small>
        </div>
      )}
      <div className="candle-data">
        <small>
          {date(focus.date)}
          {kind === 5 ? " · Raw prices" : ""}
        </small>
        {(["o", "h", "l", "c"] as const).map((k) => (
          <small key={k}>
            {k.toUpperCase()} <b>{focus[k]}</b>
          </small>
        ))}
        <small>
          Vol <b>{focus.v.toLocaleString("en-IN")}</b>
        </small>
      </div>
      <svg
        className="chart"
        preserveAspectRatio="none"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === "Escape") {
            hold(-1);
            inspect(-1);
          } else if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
            e.preventDefault();
            inspect(-1);
            hold(
              Math.max(
                0,
                Math.min(
                  n - 1,
                  (pinned < 0 ? n - 1 : pinned) +
                    (e.key === "ArrowLeft" ? -1 : 1),
                ),
              ),
            );
          }
        }}
        onClick={(e) => {
          const r = e.currentTarget.getBoundingClientRect();
          hold(
            Math.min(
              n - 1,
              Math.floor(((e.clientX - r.left) * 790) / r.width / dx),
            ),
          );
        }}
        viewBox="0 0 790 380"
        aria-label={s.symbol + " daily " + types[kind]}
        onPointerLeave={() => inspect(-1)}
        onPointerMove={(e) => {
          const r = e.currentTarget.getBoundingClientRect();
          inspect(
            Math.min(
              n - 1,
              Math.floor(((e.clientX - r.left) * 790) / r.width / dx),
            ),
          );
        }}
      >
        {Array.from({ length: 6 }, (_, i) => (
          <g key={i} transform={"translate(0," + (28 + i * 54.8) + ")"}>
            <path d="M0 0H700" stroke="var(--line)" />
            <text
              x="786"
              y="5"
              textAnchor="end"
              textLength={72}
              lengthAdjust="spacingAndGlyphs"
            >
              {(max - (diff * i) / 5).toFixed(2)}
            </text>
          </g>
        ))}
        {has(4) &&
          profile.map((v, i) => (
            <rect
              key={i}
              x={700 - (120 * v) / (Math.max(...profile) || 1)}
              y={302 - ((i + 1) * 274) / 16}
              width={(120 * v) / (Math.max(...profile) || 1)}
              height="15"
              fill={gold}
              opacity=".24"
            />
          ))}
        {has(1) &&
          line(
            raw.map(() => last(s).o),
            "#99b4d9",
            "5 6",
          )}
        {bars.map((b, i) => {
          const color = b.c >= b.o ? green : red,
            w = dx * 0.62;
          return (
            <g key={i} stroke={color}>
              {has(2) && (
                <path
                  d={"M" + x(i) + " 352v-" + (raw[i].v * 41) / vol}
                  opacity=".55"
                  strokeWidth={w}
                />
              )}
              {kind !== 1 && kind !== 2 && (
                <>
                  <path d={"M" + x(i) + " " + y(b.h) + "V" + y(b.l)} />
                  {kind === 4 ? (
                    <path
                      d={
                        "M" +
                        x(i) +
                        " " +
                        y(b.o) +
                        "h-" +
                        w / 2 +
                        "M" +
                        x(i) +
                        " " +
                        y(b.c) +
                        "h" +
                        w / 2
                      }
                    />
                  ) : (
                    <rect
                      x={x(i) - w / 2}
                      y={y(Math.max(b.c, b.o))}
                      width={w}
                      height={Math.max(1, Math.abs(y(b.o) - y(b.c)))}
                      fill={kind === 3 && b.c > b.o ? "#121419" : color}
                    />
                  )}
                </>
              )}
            </g>
          );
        })}
        {kind === 2 && (
          <polygon
            points={"0,305 " + pts(prices) + " 700,305"}
            fill={green}
            opacity=".13"
          />
        )}
        {(kind === 1 || kind === 2) && line(prices, green)}
        {has(9) && line(ema(20), "#6fd8ff", undefined, 20)}
        {has(0) &&
          line(
            windows.map((w) => avg(w.slice(-10).map((b) => b.c))),
            gold,
            undefined,
            10,
          )}
        {has(3) &&
          line(
            windows.map((w) => Math.max(...w.map((b) => b.h))),
            "#8ca4d3",
            undefined,
            20,
          )}
        {has(3) &&
          line(
            windows.map((w) => Math.min(...w.map((b) => b.l))),
            "#8ca4d3",
            undefined,
            20,
          )}
        {has(5) &&
          line(
            raw.map((b, i) => {
              const a = raw.slice(0, i + 1);
              return (
                a.reduce((t, d) => t + (d.v * (d.c + d.h + d.l)) / 3, 0) /
                  a.reduce((t, d) => t + d.v, 0) || b.c
              );
            }),
            "#d49fe4",
          )}
        {has(6) &&
          [-1, 1].map((sign) => (
            <g key={sign}>
              {line(
                windows.map((w) => {
                  const a = w.map((b) => b.c),
                    m = avg(a);
                  return (
                    m + sign * 2 * Math.sqrt(avg(a.map((v) => (v - m) ** 2)))
                  );
                }),
                "#a799de",
                "3 4",
                20,
              )}
            </g>
          ))}
        {[0, 1, 2, 3].map((i) => (
          <text key={i} y="376" x={i * 211}>
            {raw[Math.round((i * (n - 1)) / 3)].date.slice(5)}
          </text>
        ))}
        {threshold >= min && threshold <= max && (
          <g>
            <path
              d={"M0 " + y(threshold) + "H700"}
              stroke={gold}
              strokeDasharray="4 5"
            />
            <text x={15} y={y(threshold) - 6}>
              Alert ₹{threshold}
            </text>
          </g>
        )}
        {(raw[index] || raw[pinned]) && (
          <path
            stroke="#ddd"
            strokeDasharray="4 4"
            d={
              "M" +
              x(index < 0 ? pinned : index) +
              " 0V354M0 " +
              y(focus.c) +
              "H700"
            }
          />
        )}
      </svg>
      {studies
        .filter((study) => has(study.layer))
        .map(({ layer, period, values }) => {
          const skip = Math.max(0, period - 1 - (s.bars.length - n)),
            valid = values.slice(skip),
            min = Math.min(...valid),
            max = Math.max(...valid);
          const cursor = index >= 0 ? index : pinned >= 0 ? pinned : n - 1;
          return (
            <div key={layer}>
              <small>
                {layers[layer]} ·{" "}
                {cursor < skip
                  ? "Insufficient history"
                  : values[cursor].toFixed(2)}
                {layer === 10 ? " · simple mean" : ""}
              </small>
              <svg viewBox="0 0 700 55" aria-label={layers[layer]}>
                <polyline
                  fill="none"
                  stroke={gold}
                  strokeWidth="2"
                  points={valid
                    .map(
                      (v, i) =>
                        x(i + skip) +
                        "," +
                        (52 - (49 * (v - min)) / (max - min || 1)),
                    )
                    .join(" ")}
                />
                {cursor >= skip && (
                  <line
                    x1={x(cursor)}
                    x2={x(cursor)}
                    y2={55}
                    stroke="#fff6"
                    strokeDasharray="3 4"
                  />
                )}
              </svg>
            </div>
          );
        })}
      <div className="flexrow">
        <small>{active.map((i) => layers[i]).join(" · ")}</small>
        <button
          className={pinned < 0 ? "repeat-order" : undefined}
          onClick={() => order((raw[pinned] || last(s)).c)}
        >
          {pinned < 0 ? "Paper order" : "Review selected close"} ↗
        </button>
      </div>
    </section>
  );
}
