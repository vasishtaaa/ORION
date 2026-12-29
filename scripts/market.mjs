import { readFile, writeFile } from "node:fs/promises";
import { XMLParser } from "fast-xml-parser";
import { setTimeout as pause } from "node:timers/promises";
const instruments = [
  ["INFY", "Infosys", "Technology"],
  ["TCS", "Tata Consultancy Services", "Technology"],
  ["RELIANCE", "Reliance Industries", "Energy"],
  ["HDFCBANK", "HDFC Bank", "Banking"],
  ["ICICIBANK", "ICICI Bank", "Banking"],
  ["SBIN", "State Bank of India", "Banking"],
  ["ITC", "ITC", "Consumer"],
  ["LT", "Larsen & Toubro", "Industrials"],
  ["BHARTIARTL", "Bharti Airtel", "Telecom"],
  ["ONGC", "Oil and Natural Gas Corp", "Energy"],
  ["WIPRO", "Wipro", "Technology"],
  ["NTPC", "NTPC", "Energy"],
];
const file = "public/market.json";
const cache = JSON.parse(
  await readFile(file, "utf8").catch(() => '{"stocks":[],"news":[]}'),
);
const stocks = new Map(cache.stocks.map((s) => [s.symbol, s]));
const key = process.env.ALPHA_VANTAGE_API_KEY;
const feeds = [
  [
    "Business Standard",
    "https://www.business-standard.com/rss/companies-101.rss",
  ],
  [
    "Economic Times",
    "https://economictimes.indiatimes.com/markets/rssfeeds/1977021501.cms",
  ],
];
async function get(url) {
  const res = await fetch(url, { signal: AbortSignal.timeout(15000) });
  if (!res.ok) throw Error("Provider unavailable");
  return res;
}
const news = new Map(cache.news.map((n) => [n.title, n]));
for (const [source, url] of feeds) {
  try {
    const xml = await (await get(url)).text();
    if (/<!DOCTYPE/i.test(xml)) throw Error();
    const items = new XMLParser({ parseTagValue: false }).parse(xml).rss.channel
      .item;
    for (const item of items.slice(0, 30)) {
      const date = Date.parse(item.pubDate);
      const title = String(item.title)
        .replace(/<[^>]*>/g, "")
        .trim();
      const link = new URL(item.link);
      if (
        !title ||
        !Number.isFinite(date) ||
        link.origin !== new URL(url).origin
      )
        continue;
      news.set(title, { source, title, link: link.href, date });
    }
  } catch {
    console.warn("Retaining cached stories for", source);
  }
}
if (key && !process.argv.includes("--news-only"))
  for (const [symbol, name, sector] of instruments) {
    try {
      const url = new URL("https://www.alphavantage.co/query");
      url.search = new URLSearchParams({
        function: "TIME_SERIES_DAILY",
        symbol: symbol + ".BSE",
        apikey: key,
      });
      const res = await (await get(url)).json();
      if (res.Information || res.Note) {
        console.warn("Provider limit reached, retaining remaining symbols");
        break;
      }
      if (res["Meta Data"]?.["2. Symbol"] !== symbol + ".BSE") throw Error();
      const bars = Object.entries(res["Time Series (Daily)"])
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([date, v]) => ({
          date,
          o: +v["1. open"],
          h: +v["2. high"],
          l: +v["3. low"],
          c: +v["4. close"],
          v: +v["5. volume"],
        }));
      if (
        bars.length < 100 ||
        bars.some(
          ({ date, o, h, l, c, v }) =>
            !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
            ![o, h, l, c, v].every(Number.isFinite) ||
            l <= 0 ||
            v < 0 ||
            h < Math.max(c, o) ||
            l > Math.min(c, o),
        )
      )
        throw Error();
      if ((stocks.get(symbol)?.bars.at(-1).date || "") <= bars.at(-1).date)
        stocks.set(symbol, { symbol, name, sector, bars });
      console.log(symbol, bars.length, bars.at(-1).date);
    } catch {
      console.warn("No new daily series for", symbol);
    }
    await pause(1200);
  }
if (!stocks.size) throw Error("No valid provider history available");
const stories = [...news.values()].sort((a, b) => b.date - a.date).slice(0, 60);
console.log(stocks.size, "series,", stories.length, "headlines");
await writeFile(
  file,
  JSON.stringify({ stocks: [...stocks.values()], news: stories }) + "\n",
);
