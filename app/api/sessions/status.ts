const market = "https://api.upstox.com/v2/market/";
const nseUrl = "https://www.nseindia.com/api/marketStatus";
type Exchange = "BSE" | "NSE";
type Window = { exchange: Exchange; start_time: number; end_time: number };
const day = (time: number) =>
  new Date(time + 330 * 60000).toISOString().slice(0, 10);

async function read(url: string, token?: string): ReturnType<Response["json"]> {
  try {
    const res = await fetch(url, {
      signal: AbortSignal.timeout(5000),
      redirect: url === nseUrl ? "manual" : "error",
      cache: "no-store",
      headers: {
        Accept: "application/json",
        ...(token ? { Authorization: "Bearer " + token } : {}),
      },
    });
    // NSE redirects its Indian traffic to nseindia.in. Restrict this exception
    // to the public status endpoint, without forwarding any headers or token.
    const regional = "https://www.nseindia.in/api/marketStatus";
    if (url === nseUrl && !token && res.headers.get("location") === regional)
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

async function schedule(today: string): Promise<Window[] | null> {
  const result = await read(market + "timings/" + today);
  if (result?.status !== "success" || !Array.isArray(result.data)) return null;
  const rows: Window[] = result.data;
  if (
    !rows.every(
      (r) =>
        typeof r?.exchange === "string" &&
        Number.isSafeInteger(r.start_time) &&
        Number.isSafeInteger(r.end_time) &&
        r.start_time > 0 &&
        r.start_time < r.end_time &&
        r.end_time < 8640000000000000 &&
        day(r.start_time) === today,
    )
  )
    return null;
  return rows.filter((r) => r.exchange === "BSE" || r.exchange === "NSE");
}

// A schedule is never sufficient to approve a live-quote paper fill.
export async function sessionOpen(
  exchange: Exchange,
  token: string,
): Promise<boolean> {
  if (!token || (exchange !== "BSE" && exchange !== "NSE")) return false;
  const [windows, result] = await Promise.all([
    schedule(day(Date.now())),
    read(market + "status/" + exchange, token),
  ]);
  const now = Date.now();
  const data = result?.data;
  if (
    result?.status !== "success" ||
    data?.exchange !== exchange ||
    data.status !== "NORMAL_OPEN" ||
    !Number.isSafeInteger(data.last_updated) ||
    data.last_updated > now ||
    (data.cas_eligible_status &&
      data.cas_eligible_status.status !== "NORMAL_OPEN")
  )
    return false;
  // last_updated marks a status transition and can be hours old within a session.
  return !!windows?.some(
    (row) =>
      row.exchange === exchange &&
      row.start_time <= data.last_updated &&
      now < row.end_time,
  );
}

export async function sessions() {
  const today = day(Date.now());
  const [windows, result] = await Promise.all([schedule(today), read(nseUrl)]);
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
  return {
    checked: now,
    exchanges: (["BSE", "NSE"] as const).map((exchange) => {
      const rows =
        day(now) === today
          ? windows?.filter((r) => r.exchange === exchange)
          : undefined;
      const active = rows?.some((r) => r.start_time <= now && now < r.end_time);
      const verified =
        exchange === "NSE" &&
        fresh &&
        (capital.marketStatus === "Open" || capital.marketStatus === "Closed");
      const state = verified
        ? capital.marketStatus === "Closed"
          ? "Market closed"
          : active === false
            ? "Status unknown"
            : "Market open"
        : active === false
          ? "Market closed"
          : active
            ? "Scheduled session"
            : "Status unknown";
      return {
        exchange,
        state,
        verifiedAt: verified ? stamp : null,
        hours:
          rows?.map(({ start_time, end_time }) => [start_time, end_time]) ??
          null,
      };
    }),
  };
}
