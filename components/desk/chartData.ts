import type { Bar } from "./market";

// Keep these keys stable. Saved preferences contain layer indices.
export const layers = [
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
  "Money flow 14",
  "On-balance volume",
];
const avg = (a: number[]) => a.reduce((sum, v) => sum + v, 0) / a.length;
const typical = (b: Bar) => (b.h + b.l + b.c) / 3;
function ratio(moves: number[]) {
  const total = moves.reduce((sum, v) => sum + Math.abs(v), 0);
  return total
    ? (100 * moves.reduce((sum, v) => sum + Math.max(v, 0), 0)) / total
    : 50;
}
function ema(values: number[], period: number) {
  let current = values[0];
  return values.map(
    (value) => (current += ((value - current) * 2) / (period + 1)),
  );
}

export function chartData(
  all: Bar[],
  n: number,
  heikin: boolean,
  active: number[],
) {
  const raw = all.slice(-n),
    start = all.length - raw.length;
  const bars = heikin
    ? all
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
  const windows = raw.map((_, i) =>
    all.slice(Math.max(0, start + i - 19), start + i + 1),
  );
  const closes = all.map((b) => b.c);
  const slow = ema(closes, 26);
  const macd = ema(closes, 12).map((v, i) => v - slow[i]);
  const signal = ema(macd.slice(25), 9);
  let cumulative = 0;
  const obv = all.map(
    (b, i) => (cumulative += i ? Math.sign(b.c - all[i - 1].c) * b.v : 0),
  );
  const atr = all.map((b, i) => {
    const prev = all[i - 1]?.c ?? b.o;
    return Math.max(b.h, prev) - Math.min(b.l, prev);
  });
  const skip = (period: number) => Math.max(0, period - 1 - start);
  const studies = [
    {
      layer: 7,
      period: 15,
      values: windows.map((w) => {
        const bars = w.slice(-15);
        return ratio(bars.slice(1).map((b, i) => b.c - bars[i].c));
      }),
    },
    {
      layer: 8,
      period: 26,
      values: macd.slice(-n),
      signal: raw.map((_, i) => signal[start + i - 25]),
      signalSkip: skip(34),
    },
    {
      layer: 10,
      period: 15,
      values: raw.map((_, i) =>
        avg(atr.slice(Math.max(0, start + i - 13), start + i + 1)),
      ),
    },
    {
      layer: 11,
      period: 11,
      values: raw.map(
        (b, i) => 100 * (b.c / (all[start + i - 10]?.c ?? b.c) - 1),
      ),
    },
    {
      layer: 12,
      period: 14,
      values: windows.map((w) => {
        const tail = w.slice(-14),
          lo = Math.min(...tail.map((b) => b.l)),
          hi = Math.max(...tail.map((b) => b.h));
        return hi === lo ? 50 : (100 * (tail.at(-1)!.c - lo)) / (hi - lo);
      }),
    },
    {
      layer: 13,
      period: 15,
      values: windows.map((w) => {
        const bars = w.slice(-15);
        return ratio(
          bars
            .slice(1)
            .map(
              (b, i) =>
                Math.sign(typical(b) - typical(bars[i])) * typical(b) * b.v,
            ),
        );
      }),
    },
    { layer: 14, period: 1, values: obv.slice(-n) },
  ]
    .filter((study) => active.includes(study.layer))
    .map((study) => ({ ...study, skip: skip(study.period) }));

  const overlays: {
    layer: number;
    values: number[];
    stroke: string;
    dash?: string;
    skip: number;
  }[] = [];
  const add = (
    layer: number,
    period: number,
    values: number[],
    stroke: string,
    dash?: string,
  ) => {
    if (active.includes(layer))
      overlays.push({ layer, values, stroke, dash, skip: skip(period) });
  };
  add(
    0,
    10,
    windows.map((w) => avg(w.slice(-10).map((b) => b.c))),
    "var(--gold)",
  );
  add(
    1,
    1,
    raw.map(() => raw.at(-1)!.o),
    "#99b4d9",
    "5 6",
  );
  add(
    3,
    20,
    windows.map((w) => Math.min(...w.map((b) => b.l))),
    "#8ca4d3",
  );
  add(
    3,
    20,
    windows.map((w) => Math.max(...w.map((b) => b.h))),
    "#8ca4d3",
  );
  let turnover = 0,
    quantity = 0;
  const vwap = raw.map((b) => {
    turnover += b.v * typical(b);
    quantity += b.v;
    return quantity ? turnover / quantity : NaN;
  });
  const firstVolume = vwap.findIndex(Number.isFinite);
  if (active.includes(5) && firstVolume >= 0)
    overlays.push({
      layer: 5,
      values: vwap,
      stroke: "#d49fe4",
      skip: firstVolume,
    });
  for (const sign of [-1, 1]) {
    add(
      6,
      20,
      windows.map((w) => {
        const a = w.map((b) => b.c),
          m = avg(a);
        return m + sign * 2 * Math.sqrt(avg(a.map((v) => (v - m) ** 2)));
      }),
      "#a799de",
      "3 4",
    );
  }
  add(9, 20, ema(closes, 20).slice(-n), "#6fd8ff");
  const lines = overlays.flatMap((a) => a.values.slice(a.skip));
  const min = Math.min(...bars.map((b) => b.l), ...lines),
    max = Math.max(...bars.map((b) => b.h), ...lines);
  const diff = max - min || 1;
  const profile = Array<number>(16).fill(0);
  for (const bar of raw)
    profile[Math.min(15, Math.floor(((bar.c - min) / diff) * 16))] += bar.v;
  return { raw, bars, min, max, diff, profile, overlays, studies };
}
