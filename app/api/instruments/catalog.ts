import { gunzip } from "node:zlib";
import { promisify } from "node:util";
const source =
  "https://assets.upstox.com/market-quote/instruments/exchange/NSE.json.gz";
export type Listing = {
  symbol: string;
  name: string;
  id: string;
  type: string;
  expiry?: number;
  lot?: number;
};
type Catalog = { time: number; items: Listing[] };
let cached: Catalog | undefined, pending: Promise<Catalog> | undefined;
async function refresh() {
  const response = await fetch(source, {
    cache: "no-store",
    redirect: "error",
    signal: AbortSignal.timeout(12000),
  });
  if (!response.ok) throw Error();
  const bytes = await promisify(gunzip)(
    Buffer.from(await response.arrayBuffer()),
    { maxOutputLength: 100_000_000 },
  );
  const items: Listing[] = [];
  for (const row of JSON.parse(bytes.toString())) {
    const {
      segment,
      trading_symbol: symbol,
      instrument_type,
      expiry,
      lot_size: lot,
      instrument_key: id,
    } = row;
    const name = row.short_name || row.name;
    if (
      typeof symbol !== "string" ||
      typeof id !== "string" ||
      typeof name !== "string" ||
      !id.startsWith(segment + "|")
    )
      continue;
    if (segment === "NSE_INDEX")
      items.push({ id, name, symbol, type: "Index" });
    else if (segment === "NSE_EQ" && /\bETF\b/i.test(name + " " + row.name))
      items.push({ id, name, symbol, type: "ETF" });
    else if (
      segment === "NSE_FO" &&
      ["FUT", "CE", "PE"].includes(instrument_type) &&
      Number.isSafeInteger(expiry) &&
      expiry > Date.now() &&
      Number.isSafeInteger(lot) &&
      lot > 0
    )
      items.push({ id, name, symbol, type: instrument_type, expiry, lot });
  }
  if (!items.length) throw Error();
  cached = {
    time: Date.now(),
    items: items.sort(
      (a, b) =>
        (a.expiry || 0) - (b.expiry || 0) || a.symbol.localeCompare(b.symbol),
    ),
  };
  return cached;
}
export async function catalog() {
  if (cached && Date.now() - cached.time < 3600_000) return cached;
  pending ??= refresh().finally(() => {
    pending = undefined;
  });
  return pending;
}
