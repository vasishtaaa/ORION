import { readFile, writeFile } from "node:fs/promises";
import { setTimeout as wait } from "node:timers/promises";
import { load } from "cheerio";
const path = "public/research.json";
const { stocks } = JSON.parse(await readFile("public/market.json", "utf8"));
const data = JSON.parse(
  await readFile(path, "utf8").catch(
    () => '{"reports":{},"calendar":[],"actions":[],"rbi":[]}',
  ),
);
async function get(url) {
  const res = await fetch(url, { signal: AbortSignal.timeout(12000) });
  if (!res.ok) throw Error("Unavailable");
  return res.text();
}
for (const [key, url] of Object.entries({
  calendar: "https://www.nseindia.com/api/event-calendar?index=equities",
  actions:
    "https://www.nseindia.com/api/corporates-corporateActions?index=equities",
  rbi: "https://www.rbi.org.in/pressreleases_rss.xml",
})) {
  try {
    const body = await get(url);
    let items = [];
    if (key === "rbi") {
      const $ = load(body, { xml: true });
      $("item")
        .slice(0, 25)
        .each((_, el) => {
          let link = $(el).find("link").text();
          if (link.startsWith("https://www.rbi.org.in/"))
            items.push({
              link,
              date: $(el).find("pubDate").text(),
              title: $(el).find("title").text(),
            });
        });
    } else {
      items = JSON.parse(body)
        .filter(
          (r) => r.symbol && (r.date || r.exDate) && (r.subject || r.purpose),
        )
        .map((r) => ({
          symbol: r.symbol,
          date: r.date || r.exDate,
          title: r.subject || r.purpose,
        }));
    }
    if (items.length) data[key] = items;
    console.log(key, items.length);
  } catch {
    console.warn("Retained", key);
  }
}
for (const { symbol } of stocks) {
  const url = "https://www.screener.in/company/" + symbol + "/consolidated/";
  try {
    const $ = load(await get(url));
    if (!$("#quarters table").length) throw Error();
    const sections = {};
    for (const id of [
      "quarters",
      "profit-loss",
      "shareholding",
      "balance-sheet",
      "cash-flow",
      "ratios",
    ]) {
      const rows = [];
      $("#" + id + " table")
        .first()
        .find("tr")
        .each((i, tr) => {
          const [label, ...values] = $(tr)
            .children("td,th")
            .toArray()
            .map((e) => $(e).text().replace(/\s+/g, " ").trim());
          if (!i) rows.push(["Period", ...values]);
          else if (
            label &&
            label !== "Raw PDF" &&
            values.length === rows[0].length - 1 &&
            values.some((v) => /\d/.test(v))
          )
            rows.push([label.replace(/ *\+$/, ""), ...values]);
        });
      if (rows.length > 1) sections[id] = rows;
    }
    if (!sections.quarters?.length) throw Error();
    data.reports[symbol] = { url, sections };
    console.log(symbol, sections.quarters[0].at(-1));
  } catch {
    console.warn("No report update", symbol);
  }
  await wait(1200);
}
if (!Object.keys(data.reports).length) throw Error("No company reports");
await writeFile(path, JSON.stringify(data) + "\n");
