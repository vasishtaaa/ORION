import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { chartData, layers } from "../components/desk/chartData.ts";
const { stocks } = JSON.parse(
  await readFile(new URL("../public/market.json", import.meta.url), "utf8"),
);
const enabled = layers.map((_, index) => index);
for (const { bars } of stocks) {
  const full = chartData(bars, 100, false, enabled);
  for (const n of [20, 60, 100]) {
    const model = chartData(bars, n, false, enabled);
    const { studies, overlays, profile, raw } = model;
    assert.equal(raw.length, n);
    assert.equal(
      profile.reduce((a, b) => a + b, 0),
      raw.reduce((a, b) => a + b.v, 0),
    );
    for (const series of overlays) {
      for (const v of series.values.slice(series.skip))
        assert(v >= model.min && v <= model.max);
    }
    for (const study of studies) {
      const other = full.studies.find((other) => study.layer === other.layer);
      assert.deepEqual(study.values, other.values.slice(-n));
      assert(study.values.slice(study.skip).every(Number.isFinite));
      if (study.signal)
        assert(study.signal.slice(study.signalSkip).every(Number.isFinite));
    }
    const reading = (id) => studies.find((s) => s.layer === id).values.at(-1);
    const last = bars.at(-1),
      tail = bars.slice(-14);
    const high = Math.max(...tail.map((b) => b.h)),
      low = Math.min(...tail.map((b) => b.l));
    const atr =
      tail.reduce((total, b, i) => {
        const prev = bars.at(i - 15).c;
        return (
          total +
          Math.max(b.h - b.l, Math.abs(b.h - prev), Math.abs(b.l - prev))
        );
      }, 0) / 14;
    assert(Math.abs(reading(10) - atr) < 1e-8);
    assert.equal(reading(11), 100 * (last.c / bars.at(-11).c - 1));
    assert.equal(
      reading(12),
      high === low ? 50 : (100 * (last.c - low)) / (high - low),
    );
    for (const id of [7, 12, 13])
      assert(reading(id) >= 0 && reading(id) <= 100);
    let balance = 0;
    for (let i = 1; i < bars.length; i++)
      balance += Math.sign(bars[i].c - bars[i - 1].c) * bars[i].v;
    assert.equal(reading(14), balance);
    const average = overlays.find((s) => s.layer === 0).values.at(-1);
    assert.equal(average, bars.slice(-10).reduce((v, b) => v + b.c, 0) / 10);
  }
}
console.log(
  "Chart studies checked for",
  stocks.length,
  "BSE stocks and 3 ranges",
);
