const sources = [
  "https://api.bseindia.com/BseIndiaAPI/api/ListofScripData/w?Group=&Scripcode=&industry=&segment=Equity&status=Active",
  "https://nsearchives.nseindia.com/content/equities/EQUITY_L.csv",
  "https://nsearchives.nseindia.com/emerge/corporates/content/SME_EQUITY_L.csv",
];

async function readSource(url, index) {
  const response = await fetch(url, {
    headers: {
      "User-Agent": "Mozilla/5.0",
      Referer: index
        ? "https://www.nseindia.com/"
        : "https://www.bseindia.com/",
    },
    signal: AbortSignal.timeout(30000),
    cache: "no-store",
  });
  if (!response.ok)
    throw Error(`Listing source ${index + 1}: HTTP ${response.status}`);
  return response.text();
}

// The SME file uses underscores and has a trailing empty column. Both files
// can quote names containing commas, line breaks or escaped double quotes.
function csv(text) {
  const rows = [];
  let row = [],
    field = "",
    quoted = false,
    closed = false;
  for (let i = 0; i <= text.length; i++) {
    const ch = text[i] ?? "\n";
    if (quoted) {
      if (ch !== '"') field += ch;
      else if (text[i + 1] === '"') {
        field += '"';
        i++;
      } else {
        quoted = false;
        closed = true;
      }
    } else if (ch === "," || ch === "\n" || ch === "\r") {
      row.push(field.trim());
      field = "";
      closed = false;
      if (ch !== ",") {
        if (row.length > 1 || row[0]) rows.push(row);
        row = [];
      }
    } else if (ch === '"' && !field.trim() && !closed) quoted = true;
    else if (ch === '"' || (closed && !/\s/.test(ch)))
      throw Error("Malformed NSE CSV");
    else field += ch;
  }
  if (quoted) throw Error("Incomplete NSE CSV");
  return rows;
}

function nse(text) {
  const [header, ...rows] = csv(text);
  const fields = header.map((s) => s.replaceAll("_", " ").toUpperCase());
  const [symbol, name, series, isin, face] = [
    "SYMBOL",
    "NAME OF COMPANY",
    "SERIES",
    "ISIN NUMBER",
    "FACE VALUE",
  ].map((key) => {
    const index = fields.indexOf(key);
    if (index < 0) throw Error("Missing NSE column " + key);
    return index;
  });
  return rows.map((r, i) => {
    if (r.length !== header.length || !r[face])
      throw Error(`Incomplete NSE row ${i + 2}`);
    return {
      symbol: r[symbol],
      name: r[name],
      exchange: "NSE",
      isin: r[isin],
      series: r[series],
      code: "",
    };
  });
}

function bse(text) {
  return JSON.parse(text).map((row) => {
    const code = String(row.SCRIP_CD).trim();
    if (row.Status !== "Active" || !/^\d{6}$/.test(code))
      throw Error("Invalid BSE record");
    const isin = row.ISIN_NUMBER?.trim() ?? "";
    return {
      symbol: row.scrip_id.trim(),
      name: row.Scrip_Name.trim(),
      exchange: "BSE",
      isin: isin === "NA" ? "" : isin,
      series: row.GROUP.trim(),
      code,
    };
  });
}

export async function fetchListings() {
  const [active, main, sme] = await Promise.all(sources.map(readSource));
  const lists = [bse(active), nse(main), nse(sme)];
  // Check each feed independently against the December 2026 snapshot.
  // Losing the SME feed must not look like ordinary main-board growth.
  const minima = [5090, 2615, 580];
  const names = ["BSE", "NSE main", "NSE SME"];
  const unique = new Map();
  const missing = [];
  for (const [index, rows] of lists.entries()) {
    const before = unique.size;
    for (const item of rows) {
      const { symbol, name, exchange, isin, series, code } = item;
      const validIsin =
        (exchange === "BSE" && !isin) || /^[A-Z]{2}[A-Z0-9]{9}\d$/.test(isin);
      if (!symbol || !name || !series || !validIsin)
        throw Error(`Invalid ${names[index]} listing at ${code || symbol}`);
      // Preserve cross-listed instruments and distinct trading series.
      const key = code || symbol + ":" + series;
      const previous = unique.get(key);
      if (previous && JSON.stringify(previous) !== JSON.stringify(item))
        throw Error("Conflicting listing for " + key);
      if (!previous && !isin) missing.push(code);
      unique.set(key, item);
    }
    const added = unique.size - before;
    if (added < minima[index])
      throw Error(`Incomplete ${names[index]} feed: ${added} unique rows`);
    if (import.meta.main)
      console.log(
        `${names[index]}: ${added} listings, ${rows.length - added} duplicates`,
      );
  }
  if (missing.length > 10)
    throw Error("Unusually many BSE records missing ISIN");
  if (import.meta.main && missing.length)
    console.warn("BSE codes without ISIN:", missing.join(", "));
  return { time: Date.now(), sources, items: [...unique.values()] };
}

if (import.meta.main) {
  const { mkdir, rename, writeFile } = await import("node:fs/promises");
  const snapshot = await fetchListings();
  await mkdir("data", { recursive: true });
  const temp = `data/listings.${process.pid}.tmp`;
  await writeFile(temp, JSON.stringify(snapshot) + "\n");
  await rename(temp, "data/listings.json");
  console.log("Saved", snapshot.items.length, "listings");
}
