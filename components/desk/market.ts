import data from "@/public/market.json";
export let stocks = data.stocks;
export const { news } = data;
export type Story = (typeof news)[number] & { summary?: string };
export const sources = {
  "Business Standard":
    "https://www.business-standard.com/rss/companies-101.rss",
  "Economic Times":
    "https://economictimes.indiatimes.com/markets/rssfeeds/1977021501.cms",
} as const;
export function trustedStory(item: Story) {
  try {
    const url = new URL(item.link);
    return Boolean(
      item.title &&
      Number.isFinite(item.date) &&
      !url.username &&
      !url.password &&
      url.origin ===
        new URL(sources[item.source as keyof typeof sources]).origin,
    );
  } catch {
    return false;
  }
}
export function publishStocks(next: typeof stocks) {
  if (typeof window === "undefined") throw Error("Browser snapshots only");
  stocks = next;
}
export type Stock = (typeof stocks)[number];
export type Bar = Stock["bars"][number];
export const last = (s: Stock) => s.bars[s.bars.length - 1];
export const change = (s: Stock, n = 1) =>
  100 * (last(s).c / s.bars[s.bars.length - 1 - n].c - 1);
export const cash = (n: number) =>
  "₹" +
  n.toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
export const pct = (n: number) => (n >= 0 ? "+" : "") + n.toFixed(2) + "%";
export const date = (s: string | number) =>
  new Date(s).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Kolkata",
  });
export function spark(s: Stock) {
  const a = s.bars.slice(-20).map((b) => b.c),
    min = Math.min(...a);
  return a
    .map(
      (c, i) =>
        i * 4 + "," + (24 - ((c - min) * 22) / (Math.max(...a) - min || 1)),
    )
    .join(" ");
}
function csvCell(value: string | number) {
  if (typeof value === "number")
    return Number.isFinite(value) ? String(value) : "";
  const numericSigned =
    /^[+-](?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?%?$/i.test(value) &&
    Number.isFinite(Number(value.replace(/%$/, "")));
  const safe =
    /^[=@\t\r]/.test(value) || (/^[+-]/.test(value) && !numericSigned)
      ? "'" + value
      : value;
  return /[",\r\n]/.test(safe) ? '"' + safe.replaceAll('"', '""') + '"' : safe;
}
export function download(rows: (string | number)[][], name = "orion") {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(
    new Blob([rows.map((row) => row.map(csvCell).join(",")).join("\r\n")], {
      type: "text/csv;charset=utf-8",
    }),
  );
  link.download = name + ".csv";
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 5000);
}
