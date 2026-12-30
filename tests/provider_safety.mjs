import assert from "node:assert/strict";
const base = process.env.ORION_TEST_URL || "http://127.0.0.1:4173";
if (!["localhost", "127.0.0.1"].includes(new URL(base).hostname))
  throw Error("Run only against a local test server");
const submit = async (path, body, origin = base) =>
  fetch(base + "/api/" + path, {
    method: "POST",
    headers: { "Content-Type": "application/json", Origin: origin },
    body: JSON.stringify(body),
  });
const snapshot = await (await fetch(base + "/api/market")).json();
const { stocks } = snapshot.checked
  ? snapshot
  : await (await fetch(base + "/market.json")).json();
assert(stocks.length > 0);
for (const stock of stocks) {
  const close = stock.bars.at(-1);
  assert(close.c > 0 && stock.bars.length >= 100);
  const order = {
    symbol: stock.symbol,
    session: close.date,
    qty: 1,
    price: close.c,
    cap: close.c * 2,
    held: 0,
    gross: 0,
    fee: 0,
    stop: 0,
    target: 0,
    locked: false,
    exposure: 0,
    dayPnl: 0,
    loss: 0,
  };
  const ok = await submit("paper", order);
  assert.equal(ok.status, 200);
  assert.equal((await ok.json()).issue, "");
  for (const update of [
    { locked: true },
    { qty: -1 },
    { cap: close.c / 2 },
    { exposure: close.c / 2 },
    { price: null },
    { session: stock.bars.at(-2).date },
    { qty: 0.5 },
    { loss: 1, dayPnl: -1 },
    { stop: close.c },
    { target: close.c },
  ]) {
    const rejected = await submit("paper", { ...order, ...update });
    assert.equal(
      rejected.status,
      422,
      stock.symbol + " " + Object.keys(update).join(),
    );
    assert((await rejected.json()).issue);
  }
}
assert.equal(
  (await submit("assistant", { consent: false, question: "Chart trend" }))
    .status,
  400,
);
assert.equal(
  (
    await submit(
      "assistant",
      { consent: true, question: "Chart trend" },
      "https://example.org",
    )
  ).status,
  403,
);
assert(
  [401, 503].includes(
    (await submit("assistant", { consent: true, question: "Chart trend" }))
      .status,
  ),
);
for (const group of ["BSE", "NSE", "All"]) {
  const lookup = async (query) =>
    (await fetch(base + "/api/instruments?group=" + group + query)).json();
  const page = await lookup("");
  assert(page.total > 2500 && page.items.length === 25);
  const next = await lookup("&offset=25");
  const ids = [...page.items, ...next.items].map(
    (x) => x.exchange + ":" + (x.isin || x.code),
  );
  assert.equal(new Set(ids).size, 50);
  const pinned = await lookup("&pins=" + ids[0]);
  assert.equal(pinned.total, 1);
  assert.deepEqual(pinned.items[0], page.items[0]);
}
assert.equal(
  (await fetch(base + "/api/instruments?group=invalid")).status,
  400,
);
for (const route of ["/quote", "/status", "/login", "/callback", "/stream"]) {
  assert.equal(
    (await fetch(base + "/api/upstox" + route)).status,
    404,
    "/api/upstox" + route,
  );
}
console.log(
  "Verified paper and provider safeguards for",
  stocks.length,
  "real instruments",
);
