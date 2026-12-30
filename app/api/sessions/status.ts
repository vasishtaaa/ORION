const nseUrl = "https://www.nseindia.com/api/marketStatus";
const day = (time: number) =>
  new Date(time + 330 * 60000).toISOString().slice(0, 10);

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
    if (url === nseUrl && res.headers.get("location") === regional)
      return read(regional);
    if (!res.ok) return null;
    const stamp = Date.parse(res.headers.get("date") ?? "");
    if (!Number.isFinite(stamp) || Math.abs(Date.now() - stamp) > 60000)
      return null;
    return await res.json();
  } catch {
    return null;
  }
}

export async function sessions() {
  const today = day(Date.now());
  const result = await read(nseUrl);
  const now = Date.now();
  const capital = Array.isArray(result?.marketState)
    ? result.marketState.find(
        (r: { market?: string }) => r?.market === "Capital Market",
      )
    : null;
  const stamp = /^\d{2}-[A-Za-z]{3}-\d{4} \d{2}:\d{2}$/.test(capital?.tradeDate)
    ? Date.parse(capital.tradeDate.replaceAll("-", " ") + ":00 GMT+0530")
    : NaN;
  const fresh = stamp <= now && now - stamp < 180000 && day(stamp) === today;
  const state =
    fresh && capital.marketStatus === "Open"
      ? "Market open"
      : fresh && capital.marketStatus === "Closed"
        ? "Market closed"
        : "Status unknown";
  return { checked: now, state, verifiedAt: fresh ? stamp : null };
}
