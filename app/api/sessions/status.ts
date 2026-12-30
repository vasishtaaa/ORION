const nseUrl = "https://www.nseindia.com/api/marketStatus";
const day = (time: number) =>
  new Date(time + 330 * 60000).toISOString().slice(0, 10);
const months: Record<string, string> = {
  jan: "01",
  feb: "02",
  mar: "03",
  apr: "04",
  may: "05",
  jun: "06",
  jul: "07",
  aug: "08",
  sep: "09",
  oct: "10",
  nov: "11",
  dec: "12",
};

function parseTradeDate(value: unknown): number {
  if (typeof value !== "string") return NaN;
  const match = /^(\d{2})-([A-Za-z]{3})-(\d{4}) (\d{2}):(\d{2})$/.exec(value);
  if (!match) return NaN;
  const [, dd, mon, yyyy, hh, mm] = match;
  const month = months[mon.toLowerCase()];
  if (!month) return NaN;
  const iso = `${yyyy}-${month}-${dd}`;
  const stamp = Date.parse(`${iso}T${hh}:${mm}:00+05:30`);
  if (!Number.isFinite(stamp)) return NaN;
  const ist = new Date(stamp + 330 * 60000).toISOString();
  return ist.slice(0, 10) === iso && ist.slice(11, 16) === `${hh}:${mm}`
    ? stamp
    : NaN;
}

async function read(url: string): ReturnType<Response["json"]> {
  try {
    const res = await fetch(url, {
      signal: AbortSignal.timeout(5000),
      redirect: url === nseUrl ? "manual" : "error",
      cache: "no-store",
      headers: {
        Accept: "application/json",
      },
    });
    // NSE redirects its Indian traffic to nseindia.in. Restrict this exception
    // to the public status endpoint, without forwarding any headers or token.
    const regional = "https://www.nseindia.in/api/marketStatus";
    if (
      url === nseUrl &&
      res.status >= 300 &&
      res.status < 400 &&
      res.headers.get("location") === regional
    ) {
      void res.body?.cancel().catch(() => {});
      return read(regional);
    }
    if (!res.ok) {
      void res.body?.cancel().catch(() => {});
      return null;
    }
    const stamp = Date.parse(res.headers.get("date") ?? "");
    if (!Number.isFinite(stamp) || Math.abs(Date.now() - stamp) > 60000) {
      void res.body?.cancel().catch(() => {});
      return null;
    }
    return await res.json();
  } catch {
    return null;
  }
}

export async function sessions() {
  const result = await read(nseUrl);
  const now = Date.now();
  const today = day(now);
  const capital = Array.isArray(result?.marketState)
    ? result.marketState.find(
        (r: { market?: string }) => r?.market === "Capital Market",
      )
    : null;
  const stamp = parseTradeDate(capital?.tradeDate);
  const fresh = stamp <= now && now - stamp < 180000 && day(stamp) === today;
  const state =
    fresh && capital.marketStatus === "Open"
      ? "Market open"
      : fresh && capital.marketStatus === "Closed"
        ? "Market closed"
        : "Status unknown";
  return { checked: now, state, verifiedAt: fresh ? stamp : null };
}
