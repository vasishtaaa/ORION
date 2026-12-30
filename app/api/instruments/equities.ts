import snapshot from "@/data/listings.json";
import { fetchListings } from "@/scripts/listings.mjs";

const interval = 6 * 3600_000;
let directory: typeof snapshot = snapshot;
let retry = snapshot.time + interval;
let refresh: Promise<void> | undefined;

function listings() {
  if (Date.now() >= retry) {
    refresh ??= fetchListings()
      .then((next) => {
        directory = next;
        retry = next.time + interval;
      })
      .catch(() => {
        retry = Date.now() + 600_000;
      })
      .finally(() => {
        refresh = undefined;
      });
  }
  return directory;
}

export async function equity(key: string) {
  return listings().items.find(
    (x) => x.isin && x.exchange + "_EQ|" + x.isin === key,
  );
}

export async function searchEquities(
  params: URLSearchParams,
  group: string,
  query: string,
) {
  const rawOffset = params.get("offset") ?? "0";
  const offset = /^\d+$/.test(rawOffset) ? Number(rawOffset) : NaN;
  const pins = params.get("pins")?.split(",");
  if (
    !Number.isSafeInteger(offset) ||
    offset > 100000 ||
    (pins &&
      (pins.length > 50 ||
        pins.some(
          (x) => !/^(BSE:([A-Z0-9]{12}|\d{6})|NSE:[A-Z0-9]{12})$/.test(x),
        )))
  )
    return new Response(null, { status: 400 });
  const { time, items, sources } = listings();
  const terms = query.split(/\s+/);
  const matches = items.filter((x) => {
    if (group !== "All" && x.exchange !== group) return false;
    if (pins && !pins.includes(x.exchange + ":" + (x.isin || x.code)))
      return false;
    const text = [x.symbol, x.name, x.isin, x.code, x.exchange]
      .join(" ")
      .toUpperCase();
    return terms.every((t) => text.includes(t));
  });
  const rank = (x: (typeof items)[number]) => {
    const symbol = x.symbol.toUpperCase();
    return !query
      ? 0
      : [symbol, x.code, x.isin].includes(query)
        ? 2
        : Number(symbol.startsWith(query));
  };
  matches.sort(
    (a, b) =>
      rank(b) - rank(a) ||
      a.symbol.localeCompare(b.symbol) ||
      a.exchange.localeCompare(b.exchange) ||
      a.code.localeCompare(b.code),
  );
  return Response.json(
    {
      time,
      sources,
      stale: Date.now() - time >= interval,
      total: matches.length,
      items: matches.slice(offset, offset + 25),
    },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}
