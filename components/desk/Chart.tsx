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
  const pts = (a: number[]) => a.map((v, i) => x(i) + "," + y(v)).join(" ");
  const windows = s.bars
    .map((_, i) => s.bars.slice(Math.max(0, i - 19), i + 1))
    .slice(-n);
  const avg = (a: number[]) => a.reduce((t, v) => t + v, 0) / a.length;
  const line = (a: number[], stroke: string, dash?: string) => (
    <polyline
      points={pts(a)}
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
  const rsi = windows.map((w) => {
    const a = w.slice(-15),
      moves = a.slice(1).map((b, i) => b.c - a[i].c);
    return (
      (100 * moves.reduce((t, d) => t + Math.max(0, d), 0)) /
      (moves.reduce((t, d) => t + Math.abs(d), 0) || 1)
    );
  });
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
        </div>
      )}
      <small>
        {kind === 5 ? "Raw prices · " : ""}
        {date(focus.date)} · O {focus.o}　H {focus.h}　L {focus.l}　C {focus.c}
      </small>
      <svg
        className="chart"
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
            <text x="712" y="5">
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
        {has(0) &&
          line(
            windows.map((w) => avg(w.slice(-10).map((b) => b.c))),
            gold,
          )}
        {has(3) &&
          line(
            windows.map((w) => Math.max(...w.map((b) => b.h))),
            "#8ca4d3",
          )}
        {has(3) &&
          line(
            windows.map((w) => Math.min(...w.map((b) => b.l))),
            "#8ca4d3",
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
      {[
        [7, rsi],
        [8, macd],
      ].map(
        ([j, a]) =>
          has(Number(j)) && (
            <div key={String(j)}>
              <small>
                {layers[Number(j)]} ·{" "}
                {(
                  (a as number[])[index < 0 ? pinned : index] ??
                  (a as number[]).at(-1)!
                ).toFixed(2)}
              </small>
              <svg viewBox="0 0 700 55">
                <polyline
                  fill="none"
                  stroke={gold}
                  strokeWidth="2"
                  points={(a as number[])
                    .map(
                      (v, i, all) =>
                        x(i) +
                        "," +
                        (52 -
                          (49 * (v - Math.min(...all))) /
                            (Math.max(...all) - Math.min(...all) || 1)),
                    )
                    .join(" ")}
                />
              </svg>
            </div>
          ),
      )}
      <div className="flexrow">
        <small>{active.map((i) => layers[i]).join(" · ")}</small>
        <button onClick={() => order((raw[pinned] || last(s)).c)}>
          {pinned < 0 ? "Paper order" : "Review selected close"} ↗
        </button>
      </div>
    </section>
  );
}
