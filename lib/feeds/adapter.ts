export type LiveProvider = "angelone" | "fyers";
export type FeedState = "live" | "stale" | "disconnected";

export type LiveTick = {
  symbol: string;
  exchange: "NSE" | "BSE";
  price: number;
  prevClose?: number;
  open?: number;
  high?: number;
  low?: number;
  volume?: number;
  exchangeTs: number;
  provider: LiveProvider;
  delayed: false;
};

export const LIVE_FRESH_MS = 5_000;
export const LIVE_STALE_MS = 30_000;

export function isValidLiveTick(value: unknown): value is LiveTick {
  if (!value || typeof value !== "object") return false;
  const t = value as Record<string, unknown>;
  return (
    typeof t.symbol === "string" &&
    /^[A-Z0-9&-]{1,20}$/.test(t.symbol) &&
    (t.exchange === "NSE" || t.exchange === "BSE") &&
    typeof t.price === "number" &&
    Number.isFinite(t.price) &&
    t.price > 0 &&
    typeof t.exchangeTs === "number" &&
    Number.isFinite(t.exchangeTs) &&
    t.exchangeTs > 0 &&
    (t.provider === "angelone" || t.provider === "fyers") &&
    t.delayed === false
  );
}

export function evaluateTickState(
  tick: LiveTick | null | undefined,
  now = Date.now(),
): FeedState {
  if (!tick) return "disconnected";
  const age = now - tick.exchangeTs;
  if (!Number.isFinite(age) || age < -10_000 || age > LIVE_STALE_MS)
    return "disconnected";
  return age <= LIVE_FRESH_MS ? "live" : "stale";
}

export function providerLabel(provider: LiveProvider): string {
  return provider === "angelone" ? "Angel One" : "Fyers";
}

export function formatTickTime(ms: number): string {
  return (
    new Date(ms).toLocaleTimeString("en-IN", {
      timeZone: "Asia/Kolkata",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: false,
    }) + " IST"
  );
}
