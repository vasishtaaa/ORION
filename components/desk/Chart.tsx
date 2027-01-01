import { useState, useMemo, useId, useRef, useSyncExternalStore } from "react";
import {
  Maximize,
  Minimize,
  SlidersHorizontal,
  ChevronLeft,
  ChevronRight,
  X,
} from "lucide-react";
import { Stock, date, cash, change, pct, last } from "./market";
import { useLocal } from "./state";
import { layers, chartData } from "./chartData";
import { useLiveQuote } from "./useLiveQuote";
import { formatTickTime, providerLabel } from "@/lib/feeds/adapter";
import styles from "./Chart.module.css";
const types = ["Candles", "Line", "Area", "Hollow", "OHLC", "Heikin-Ashi"];
const primaryTypes = [0, 1, 2];
const advancedTypes = [3, 4, 5];
const layerGroups = [
  { label: "Default", indices: [0, 1, 2] },
  { label: "Overlays", indices: [3, 4, 5, 6, 9] },
  { label: "Advanced studies", indices: [7, 8, 10, 11, 12, 13, 14] },
];
const ranges = [20, 60, 100];
function subscribeFullscreen(update: () => void) {
  document.addEventListener("fullscreenchange", update);
  return () => document.removeEventListener("fullscreenchange", update);
}
export function Chart({
  s,
  order,
}: {
  s: Stock;
  order: (price: number) => void;
}) {
  const [range, setN] = useLocal("days", 60),
    [kind, type] = useLocal("kind", 0),
    [active, set] = useLocal("layers", [0, 1, 2]),
    [edit, toggle] = useState(false),
    [hover, inspect] = useState(""),
    [selected, hold] = useState("");
  const n = ranges.includes(range) ? range : 60;
  const [alerts] = useLocal<Record<string, number>>("alerts", {}),
    [belowAlerts] = useLocal<Record<string, boolean>>("below", {}),
    [hidden] = useLocal("privacy", false),
    [lite] = useLocal("lite", false);
  const { tick: liveTick, state: liveState } = useLiveQuote(s.symbol, lite);
  const threshold = hidden ? 0 : alerts[s.symbol];
  const alertBelow = !!belowAlerts[s.symbol];
  const alertGlyph = alertBelow ? "≤" : "≥";
  const has = (j: number) => active.includes(j);
  const { raw, bars, min, max, diff, profile, overlays, studies } = useMemo(
    () => chartData(s.bars, n, kind === 5, active),
    [s.bars, n, kind, active],
  );
  const pinned = raw.findIndex((b) => b.date === selected);
  const index = selected ? pinned : raw.findIndex((b) => b.date === hover);
  const cursor = index >= 0 ? index : raw.length - 1;
  const focus = raw[cursor],
    expired = !!selected && !s.bars.some((b) => b.date === selected);
  const dx = 700 / raw.length,
    x = (i: number) => dx * (i + 0.5),
    y = (v: number) => 28 + ((max - v) * 274) / diff;
  const vol = Math.max(...raw.map((b) => b.v), 1);
  const green = "var(--up)",
    red = "var(--down)",
    gold = "var(--gold)";
  const prices = bars.map((b) => b.c);
  const periodUp = raw.length > 0 && raw[raw.length - 1].c >= raw[0].c;
  const periodColor = periodUp ? green : red;
  const latest = last(s);
  const quoteDelta = change(s);
  const quoteDown = quoteDelta < 0;
  const sessionSpan = latest.h - latest.l;
  const openPos =
    sessionSpan > 0
      ? Math.min(100, Math.max(0, ((latest.o - latest.l) / sessionSpan) * 100))
      : 50;
  const closePos =
    sessionSpan > 0
      ? Math.min(100, Math.max(0, ((latest.c - latest.l) / sessionSpan) * 100))
      : 50;
  const pts = (a: number[], skip = 0) =>
    a
      .slice(skip)
      .map((v, i) => x(i + skip) + "," + y(v))
      .join(" ");
  const gradient = useId(),
    help = useId();
  const chart = useRef<SVGSVGElement>(null);
  const section = useRef<HTMLElement>(null);
  const [fsError, setFsError] = useState(false);
  const isFullscreen = useSyncExternalStore(
    subscribeFullscreen,
    () =>
      !!document.fullscreenElement &&
      document.fullscreenElement === section.current,
    () => false,
  );
  const gesture = useRef<{
    id: number;
    start: number;
    top: number;
    previous: string;
    dragging: boolean;
  } | null>(null);
  const select = (i: number) => {
    inspect("");
    hold(raw[Math.max(0, Math.min(raw.length - 1, i))].date);
  };
  const reset = () => {
    hold("");
    inspect("");
  };
  const hit = (e: React.PointerEvent<SVGSVGElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    return Math.min(
      raw.length - 1,
      Math.max(0, Math.floor(((e.clientX - r.left) * 790) / r.width / dx)),
    );
  };
  const interaction = {
    onPointerDown: (e: React.PointerEvent<SVGSVGElement>) => {
      if (!e.isPrimary || e.button !== 0) return;
      gesture.current = {
        id: e.pointerId,
        start: e.clientX,
        top: e.clientY,
        previous: selected,
        dragging: false,
      };
      e.currentTarget.setPointerCapture(e.pointerId);
    },
    onPointerMove: (e: React.PointerEvent<SVGSVGElement>) => {
      const g = gesture.current;
      if (g && e.pointerId === g.id) {
        const horizontal = Math.abs(e.clientX - g.start);
        if (horizontal > 5 && horizontal > Math.abs(e.clientY - g.top))
          g.dragging = true;
        if (g.dragging) select(hit(e));
      } else if (!selected && e.pointerType === "mouse")
        inspect(raw[hit(e)].date);
    },
    onPointerUp: (e: React.PointerEvent<SVGSVGElement>) => {
      if (gesture.current?.id !== e.pointerId) return;
      const i = hit(e);
      if (!gesture.current.dragging && i === pinned) reset();
      else select(i);
      gesture.current = null;
    },
    onPointerCancel: (e: React.PointerEvent<SVGSVGElement>) => {
      if (gesture.current?.id !== e.pointerId) return;
      hold(gesture.current.previous);
      gesture.current = null;
      inspect("");
    },
    onPointerLeave: () => inspect(""),
  };
  return (
    <section ref={section} className="pane plot">
      <div className="flexrow">
        <div className={styles.quoteBlock}>
          <small>
            {s.name} ·{" "}
            {liveTick && liveState !== "disconnected"
              ? `${liveTick.exchange} · ${liveState === "live" ? "LIVE" : "STALE"} · ${providerLabel(liveTick.provider)} · ${formatTickTime(liveTick.exchangeTs)}`
              : "BSE"}
          </small>
          <h2>
            {cash(liveTick && liveState === "live" ? liveTick.price : latest.c)}{" "}
            <em className={quoteDown ? "loss" : ""}>
              <span aria-hidden="true">{quoteDown ? "▼" : "▲"} </span>
              <span className="sr-only">{quoteDown ? "down " : "up "}</span>
              {pct(quoteDelta).replace("-", "−")}
            </em>
          </h2>
          <div className={styles.sessionRange}>
            <div className={styles.rangeHead}>
              <span>Session range · BSE close</span>
              <span>Open {cash(latest.o)}</span>
            </div>
            <div
              className={styles.rangeTrackRow}
              role="img"
              aria-label={`Session range from low ${cash(latest.l)} to high ${cash(latest.h)}, open ${cash(latest.o)}, close ${cash(latest.c)}`}
            >
              <span>{cash(latest.l)}</span>
              <div className={styles.rangeTrack} aria-hidden="true">
                <span
                  className={styles.rangeFill}
                  style={{
                    left: `${Math.min(openPos, closePos)}%`,
                    width: `${Math.max(2, Math.abs(closePos - openPos))}%`,
                    background:
                      latest.c >= latest.o ? "var(--up)" : "var(--down)",
                  }}
                />
                <span
                  className={styles.rangeOpen}
                  style={{ left: `${openPos}%` }}
                />
                <span
                  className={styles.rangeClose}
                  style={{ left: `${closePos}%` }}
                />
              </div>
              <span>{cash(latest.h)}</span>
            </div>
          </div>
        </div>
        <div className="flexrow">
          {fsError && <small role="status">Full screen unavailable</small>}
          <button
            aria-label={isFullscreen ? "Exit fullscreen chart" : "Expand chart"}
            onBlur={() => setFsError(false)}
            onClick={async () => {
              setFsError(false);
              const target = section.current;
              try {
                if (document.fullscreenElement === target) {
                  await document.exitFullscreen();
                } else if (
                  document.fullscreenEnabled &&
                  target?.requestFullscreen
                ) {
                  await target.requestFullscreen();
                } else {
                  setFsError(true);
                }
              } catch {
                setFsError(true);
              }
            }}
          >
            {isFullscreen ? <Minimize /> : <Maximize />}
          </button>
        </div>
      </div>
      <div className={"flexrow tools " + styles.tools}>
        <div className={styles.toolGroup} role="group" aria-label="Timeframe">
          {[20, 60, 100].map((v) => (
            <button
              key={v}
              aria-pressed={n === v}
              onClick={() => {
                setN(v);
                inspect("");
              }}
            >
              {v}D
            </button>
          ))}
        </div>
        <div
          className={styles.stylePills}
          role="group"
          aria-label="Primary chart style"
        >
          {primaryTypes.map((i) => (
            <button
              key={types[i]}
              aria-pressed={kind === i}
              onClick={() => type(i)}
            >
              {types[i]}
            </button>
          ))}
        </div>
        <div className={styles.toolEnd}>
          <select
            aria-label="Chart type"
            value={kind}
            onChange={(e) => type(+e.target.value)}
          >
            <optgroup label="Default">
              {primaryTypes.map((i) => (
                <option key={types[i]} value={i}>
                  {types[i]}
                </option>
              ))}
            </optgroup>
            <optgroup label="Advanced">
              {advancedTypes.map((i) => (
                <option key={types[i]} value={i}>
                  {types[i]}
                </option>
              ))}
            </optgroup>
          </select>
          <button aria-expanded={edit} onClick={() => toggle(!edit)}>
            <SlidersHorizontal /> Layers
          </button>
        </div>
      </div>
      {edit && (
        <div className={styles.layers}>
          {layerGroups.map((group) => (
            <div
              key={group.label}
              className={styles.layerGroup}
              role="group"
              aria-label={group.label}
            >
              <span className={styles.layerHeading}>{group.label}</span>
              <div className={styles.layerGrid}>
                {group.indices.map((i) => (
                  <button
                    key={i}
                    aria-pressed={has(i)}
                    onClick={() =>
                      set(
                        has(i) ? active.filter((j) => j !== i) : [...active, i],
                      )
                    }
                  >
                    {layers[i]}
                  </button>
                ))}
              </div>
            </div>
          ))}
          <div className={styles.layerFooter}>
            <button onClick={() => set([0, 1, 2])}>Restore defaults</button>
            <small>
              Indicators use daily BSE bars. VWAP uses daily typical prices from
              the first visible session. The profile assigns each day’s volume
              to its close. EMA starts at the oldest available close. MACD uses
              12 and 26 sessions with a 9-session signal. On-balance volume
              starts at zero at the oldest session.
            </small>
          </div>
        </div>
      )}
      <div className="candle-data" data-session={focus.date}>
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
      <span className="sr-only" id={help}>
        Choose a trading session with arrow keys. Page Up and Page Down move
        forward and back five sessions. Home selects the oldest visible session
        and End the newest. Escape clears the selection.
      </span>
      <svg
        ref={chart}
        className={"chart " + styles.canvas}
        preserveAspectRatio="none"
        tabIndex={0}
        role="slider"
        aria-valuemin={1}
        aria-valuemax={raw.length}
        aria-valuenow={cursor + 1}
        aria-valuetext={`${date(focus.date)}${kind === 5 ? ", raw prices" : ""}, close ${cash(focus.c)}, open ${cash(focus.o)}, high ${cash(focus.h)}, low ${cash(focus.l)}, volume ${focus.v.toLocaleString("en-IN")}`}
        aria-describedby={help}
        data-pinned-date={selected || undefined}
        onKeyDown={(e) => {
          if (e.altKey || e.metaKey || e.ctrlKey) return;
          if (e.key === "Escape") reset();
          else if (e.key === "Home") select(0);
          else if (e.key === "End") select(raw.length - 1);
          else if (e.key === "PageUp") select(cursor + 5);
          else if (e.key === "PageDown") select(cursor - 5);
          else if (e.key === "ArrowLeft" || e.key === "ArrowDown")
            select(cursor - 1);
          else if (e.key === "ArrowRight" || e.key === "ArrowUp")
            select(cursor + 1);
          else return;
          e.preventDefault();
        }}
        {...interaction}
        viewBox="0 0 790 380"
        aria-label={s.symbol + " daily " + types[kind]}
      >
        <defs>
          <linearGradient id={gradient} x1="0" y1="0" x2="0" y2="1">
            <stop stopColor={periodColor} stopOpacity=".35" />
            <stop offset="1" stopColor={periodColor} stopOpacity=".01" />
          </linearGradient>
        </defs>
        {index >= 0 && (
          <rect
            x={x(cursor) - dx / 2}
            width={dx}
            height={352}
            fill="#ffca9212"
          />
        )}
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
            points={
              x(0) +
              ",305 " +
              pts(prices) +
              " " +
              x(prices.length - 1) +
              ",305"
            }
            fill={"url(#" + gradient + ")"}
          />
        )}
        {(kind === 1 || kind === 2) && (
          <polyline
            points={pts(prices)}
            stroke={periodColor}
            fill="none"
            strokeWidth={2}
          />
        )}
        {overlays.map(({ layer, values, stroke, dash, skip }, i) => (
          <g key={i}>
            <polyline
              points={pts(values, skip)}
              stroke={stroke}
              fill="none"
              strokeWidth="1.7"
              strokeDasharray={dash}
            />
            {layer === 1 && values.length > 0 && (
              <text x="8" y={Math.max(20, y(values[0]) - 5)} fill={stroke}>
                Open
              </text>
            )}
          </g>
        ))}
        {[0, 1, 2, 3].map((i) => (
          <text key={i} y="376" x={i * 211}>
            {raw[Math.round((i * (n - 1)) / 3)].date.slice(5)}
          </text>
        ))}
        {threshold > 0 && (() => {
          const above = threshold > max;
          const below = threshold < min;
          const lineY = above ? 28 : below ? 302 : y(threshold);
          const textY = above ? 44 : below ? 296 : lineY < 44 ? lineY + 16 : lineY - 6;
          const markerLabel = above
            ? `▲ Alert ${alertGlyph} ${cash(threshold)} (above view)`
            : below
              ? `▼ Alert ${alertGlyph} ${cash(threshold)} (below view)`
              : `Alert ${alertGlyph} ${cash(threshold)}`;
          return (
            <g>
              <path
                d={"M0 " + lineY + "H700"}
                stroke={gold}
                strokeWidth={above || below ? 1.5 : 1}
                strokeDasharray={above || below ? "2 4" : "4 5"}
              />
              <text x={12} y={textY} fill={gold}>
                {markerLabel}
              </text>
            </g>
          );
        })()}
        {index >= 0 && (
          <g>
            <path
              stroke={selected ? gold : "#ddd"}
              strokeDasharray="4 4"
              d={"M" + x(cursor) + " 0V354M0 " + y(focus.c) + "H700"}
            />
            <circle
              cx={x(cursor)}
              cy={y(focus.c)}
              r={5}
              fill={gold}
              stroke="#16181f"
              strokeWidth="2"
            />
          </g>
        )}
      </svg>
      <div className={styles.selection}>
        <span role="status">
          {selected && pinned < 0 ? (
            <>
              {date(selected)} ·{" "}
              {expired ? "No longer available" : "Outside range"}
            </>
          ) : selected ? (
            <>
              {date(selected)} · {cash(focus.c)}
            </>
          ) : (
            "Tap or drag to inspect"
          )}
        </span>
        <div>
          {selected && pinned < 0 ? (
            !expired && (
              <button
                onClick={() => {
                  setN(100);
                  chart.current?.focus({ preventScroll: true });
                }}
              >
                Reveal session
              </button>
            )
          ) : (
            <>
              <button
                aria-label="Previous session"
                disabled={cursor === 0}
                onClick={() => select(cursor - 1)}
              >
                <ChevronLeft />
              </button>
              <button
                aria-label="Next session"
                disabled={cursor === raw.length - 1}
                onClick={() => select(cursor + 1)}
              >
                <ChevronRight />
              </button>
            </>
          )}
          <button
            aria-label="Clear selection"
            disabled={!selected}
            onClick={() => {
              reset();
              chart.current?.focus({ preventScroll: true });
            }}
          >
            <X />
          </button>
        </div>
      </div>
      {studies.map(({ layer, values, skip, signal, signalSkip }) => {
        const bounded = [7, 12, 13].includes(layer);
        const valid = values.slice(skip);
        const extent = [...valid, ...(signal?.slice(signalSkip) ?? [])];
        const min = bounded ? 0 : Math.min(...extent),
          max = bounded ? 100 : Math.max(...extent);
        const ordinate = (v: number) =>
          60 - (55 * (v - min)) / (max - min || 1);
        const plot = (a: number[], offset: number) =>
          a.map((v, i) => x(i + offset) + "," + ordinate(v)).join(" ");
        const reading = cursor < skip ? undefined : values[cursor];
        return (
          <div
            key={layer}
            className={styles.study}
            data-study={layers[layer]}
            data-value={reading}
          >
            <small>
              {layers[layer]} ·{" "}
              {reading === undefined
                ? "Insufficient history"
                : reading.toFixed(2)}
              {layer === 10 ? " · simple mean" : ""}
              {signal && cursor >= signalSkip && (
                <span> · Signal {signal[cursor].toFixed(2)}</span>
              )}
            </small>
            <svg
              className={styles.canvas}
              {...interaction}
              preserveAspectRatio="none"
              viewBox="0 0 790 68"
              aria-label={layers[layer]}
            >
              {bounded &&
                [30, 70].map((level) => (
                  <line
                    key={level}
                    y1={ordinate(level)}
                    y2={ordinate(level)}
                    x2={700}
                    stroke="#ffffff29"
                    strokeDasharray="5 5"
                  />
                ))}
              <polyline
                points={plot(valid, skip)}
                fill="none"
                stroke={gold}
                strokeWidth={2}
              />
              {signal && (
                <polyline
                  points={plot(signal.slice(signalSkip), signalSkip)}
                  fill="none"
                  stroke="#78c9fb"
                  strokeWidth={2}
                />
              )}
              {reading !== undefined && (
                <g>
                  <line
                    x1={x(cursor)}
                    x2={x(cursor)}
                    y2={65}
                    stroke="#fff6"
                    strokeDasharray="3 4"
                  />
                  <circle
                    cx={x(cursor)}
                    cy={ordinate(reading)}
                    r={4}
                    fill={gold}
                  />
                </g>
              )}
            </svg>
          </div>
        );
      })}
      <div className="flexrow">
        <small>
          {active
            .map((i) => layers[i])
            .filter(Boolean)
            .join(" · ")}
        </small>
        {(!selected || pinned >= 0) && (
          <button
            className={pinned < 0 ? "repeat-order" : undefined}
            onClick={() => order((raw[pinned] || last(s)).c)}
          >
            {pinned < 0 ? "Paper order" : "Review selected close"} ↗
          </button>
        )}
      </div>
    </section>
  );
}
