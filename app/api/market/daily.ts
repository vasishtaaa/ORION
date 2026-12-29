import { get } from "node:https";
import { unstable_cache } from "next/cache";
import { stocks, last, type Stock } from "@/components/desk/market";

export type DailyMarket = { stocks: Stock[]; checked: number | null };
const fallback: DailyMarket = { stocks, checked: null };

// Keep the provider's query-string credential out of Next fetch traces and cache entries.
function history(symbol: string, key: string, signal: AbortSignal) {
  const url = new URL("https://www.alphavantage.co/query");
  url.search = new URLSearchParams({
    function: "TIME_SERIES_DAILY",
    symbol,
    apikey: key,
  }).toString();
  return new Promise<string>((resolve, reject) => {
    const req = get(url, { signal }, (res) => {
      let body = "";
      res.setEncoding("utf8");
      res.on("error", reject);
      res.on("data", (chunk) => {
        body += chunk;
        if (body.length > 256000) req.destroy(new Error("Response too large"));
      });
      res.on("end", () => (res.statusCode === 200 ? resolve(body) : reject()));
    });
    req.on("error", reject);
  });
}

export function parseDaily(stock: Stock, body: string, day: string): Stock {
  const raw = JSON.parse(body);
  if (raw["Meta Data"]?.["2. Symbol"] !== stock.symbol + ".BSE")
    throw Error("Unavailable series");
  const series = raw["Time Series (Daily)"];
  const bars = Object.keys(series)
    .sort()
    .slice(-100)
    .map((date) => {
      const row = series[date];
      const [o, h, l, c, v] = [
        "1. open",
        "2. high",
        "3. low",
        "4. close",
        "5. volume",
      ].map((k) => (row[k] == null || row[k] === "" ? NaN : Number(row[k])));
      if (
        !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
        date > day ||
        new Date(date).toISOString().slice(0, 10) !== date ||
        ![o, h, l, c, v].every(Number.isFinite) ||
        !Number.isSafeInteger(v) ||
        v < 0 ||
        l <= 0 ||
        l > Math.min(c, o) ||
        h < Math.max(c, o)
      )
        throw Error("Invalid bar");
      return { date, o, h, l, c, v };
    });
  if (bars.length !== 100 || bars[99].date < last(stock).date)
    throw Error("Incomplete history");
  return { ...stock, bars };
}

// Cache one complete exchange session, including failed attempts, to bound provider use.
// A partial refresh must never silently change comparison dates or paper fills.
const loadSession = unstable_cache(
  async (day: string): Promise<DailyMarket> => {
    const key = process.env.ALPHA_VANTAGE_API_KEY;
    if (!key) return fallback;
    try {
      const signal = AbortSignal.timeout(28000);
      const next: Stock[] = [];
      for (const stock of stocks) {
        const body = await history(stock.symbol + ".BSE", key, signal);
        const updated = parseDaily(stock, body, day);
        if (next.length && last(next[0]).date !== last(updated).date)
          throw Error("Partial refresh");
        next.push(updated);
      }
      return { stocks: next, checked: Date.now() };
    } catch {
      return fallback;
    }
  },
  ["bse-daily-v1", last(stocks[0]).date],
  { revalidate: 86400 },
);

let pending: Promise<DailyMarket> | undefined;
export async function getDailyMarket(): Promise<DailyMarket> {
  if (!process.env.ALPHA_VANTAGE_API_KEY) return fallback;
  // Check on first demand after 18:00 IST. Carry Friday through the weekend.
  const day = new Date(Date.now() - (12 * 60 + 30) * 60000);
  while ([0, 6].includes(day.getUTCDay())) day.setUTCDate(day.getUTCDate() - 1);
  const date = day.toISOString().slice(0, 10);
  if (last(stocks[0]).date >= date) return fallback;
  pending ??= loadSession(date).finally(() => {
    pending = undefined;
  });
  return pending;
}
