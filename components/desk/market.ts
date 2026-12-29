import data from "@/public/market.json";
export const { stocks, news } = data;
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
export function download(rows: (string | number)[][], name = "orion") {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(
    new Blob([rows.map((row) => row.join(",")).join("\r\n")], {
      type: "text/csv",
    }),
  );
  link.download = name + ".csv";
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 5000);
}
