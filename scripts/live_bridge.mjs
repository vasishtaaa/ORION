/**
 * ORION Read-Only Live Market Bridge (Angel One SmartAPI + Fyers API v3)
 *
 * Strictly READ-ONLY market-data quotes for personal research & paper trading.
 * Zero broker order endpoints, zero automated fills, zero Upstox, zero scraping.
 * Broadcasts validated ticks (>= 1s throttle/symbol) to Supabase Realtime
 * channel `orion-live:<ORION_OWNER_USER_ID>`.
 *
 * Run locally during NSE/BSE market hours:
 *   node --env-file=.env scripts/live_bridge.mjs
 */
import crypto from "node:crypto";
import { createClient } from "@supabase/supabase-js";

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const SUPABASE_KEY = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const OWNER_USER_ID = process.env.ORION_OWNER_USER_ID;
const PREFERRED = (process.env.LIVE_PROVIDER || "angelone").toLowerCase();
const POLL_MS = Math.max(1000, Number(process.env.LIVE_POLL_MS || 1000));
const SYMBOLS = (process.env.LIVE_SYMBOLS || "INFY,TCS,RELIANCE")
  .split(",")
  .map((s) => s.trim().toUpperCase())
  .filter((s) => /^[A-Z0-9&-]{1,20}$/.test(s));

// Static NSE equity symbol-token defaults for Angel One SmartAPI (extend via ANGEL_TOKEN_MAP JSON).
const DEFAULT_ANGEL_TOKENS = {
  RELIANCE: "2885",
  TCS: "11536",
  INFY: "1594",
  HDFCBANK: "1333",
  ICICIBANK: "4963",
  SBIN: "3045",
  ITC: "1660",
  LT: "11483",
  BHARTIARTL: "10604",
  ONGC: "2475",
  WIPRO: "3787",
};

const ANGEL_TOKENS = {
  ...DEFAULT_ANGEL_TOKENS,
  ...(process.env.ANGEL_TOKEN_MAP ? JSON.parse(process.env.ANGEL_TOKEN_MAP) : {}),
};

if (
  !SUPABASE_URL?.startsWith("https://") ||
  !SUPABASE_KEY?.startsWith("sb_publishable_") ||
  !OWNER_USER_ID
) {
  console.error(
    "Missing required env vars: NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, ORION_OWNER_USER_ID",
  );
  process.exit(1);
}

// RFC 6238 TOTP generator (Base32 -> 6-digit code) — zero external dependencies.
function generateTotp(secret) {
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
  const cleaned = secret.replace(/=+$/g, "").replace(/\s+/g, "").toUpperCase();
  let bits = "";
  for (const ch of cleaned) {
    const idx = alphabet.indexOf(ch);
    if (idx < 0) throw new Error("Invalid Base32 TOTP secret");
    bits += idx.toString(2).padStart(5, "0");
  }
  const bytes = [];
  for (let i = 0; i + 8 <= bits.length; i += 8) {
    bytes.push(parseInt(bits.slice(i, i + 8), 2));
  }
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(Math.floor(Date.now() / 30_000)));
  const hmac = crypto
    .createHmac("sha1", Buffer.from(bytes))
    .update(counter)
    .digest();
  const offset = hmac[hmac.length - 1] & 0x0f;
  const code = (hmac.readUInt32BE(offset) & 0x7fffffff) % 1_000_000;
  return String(code).padStart(6, "0");
}

function angelConfigured() {
  return Boolean(
    process.env.ANGEL_API_KEY &&
      process.env.ANGEL_CLIENT_CODE &&
      process.env.ANGEL_MPIN &&
      process.env.ANGEL_TOTP_SECRET,
  );
}

function fyersConfigured() {
  return Boolean(process.env.FYERS_APP_ID && process.env.FYERS_ACCESS_TOKEN);
}

async function loginAngel() {
  const res = await fetch(
    "https://apiconnect.angelone.in/rest/auth/angelbroking/user/v1/loginByPassword",
    {
      method: "POST",
      signal: AbortSignal.timeout(8000),
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
        "X-UserType": "USER",
        "X-SourceID": "WEB",
        "X-ClientLocalIP": "127.0.0.1",
        "X-ClientPublicIP": "127.0.0.1",
        "X-MACAddress": "00:00:00:00:00:00",
        "X-PrivateKey": process.env.ANGEL_API_KEY,
      },
      body: JSON.stringify({
        clientcode: process.env.ANGEL_CLIENT_CODE,
        password: process.env.ANGEL_MPIN,
        totp: generateTotp(process.env.ANGEL_TOTP_SECRET),
      }),
    },
  );
  if (!res.ok) throw new Error(`Angel One login HTTP ${res.status}`);
  const body = await res.json();
  const jwt = body?.data?.jwtToken;
  if (!body?.status || !jwt) throw new Error("Angel One login rejected");
  return jwt;
}

async function pollAngel(jwt) {
  const exchangeTokens = {
    NSE: SYMBOLS.map((s) => ANGEL_TOKENS[s]).filter(Boolean),
  };
  if (!exchangeTokens.NSE.length) return [];
  const res = await fetch(
    "https://apiconnect.angelone.in/rest/secure/angelbroking/market/v1/quote/",
    {
      method: "POST",
      signal: AbortSignal.timeout(5000),
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
        Authorization: `Bearer ${jwt}`,
        "X-UserType": "USER",
        "X-SourceID": "WEB",
        "X-ClientLocalIP": "127.0.0.1",
        "X-ClientPublicIP": "127.0.0.1",
        "X-MACAddress": "00:00:00:00:00:00",
        "X-PrivateKey": process.env.ANGEL_API_KEY,
      },
      body: JSON.stringify({ mode: "OHLC", exchangeTokens }),
    },
  );
  if (res.status === 401 || res.status === 403)
    throw new Error("ANGEL_AUTH_EXPIRED");
  if (!res.ok) throw new Error(`Angel One quote HTTP ${res.status}`);
  const body = await res.json();
  const fetched = body?.data?.fetched;
  if (!Array.isArray(fetched)) return [];
  const reverse = Object.fromEntries(
    Object.entries(ANGEL_TOKENS).map(([sym, tok]) => [tok, sym]),
  );
  const now = Date.now();
  return fetched
    .map((q) => {
      const symbol = reverse[String(q.symbolToken)];
      const price = Number(q.ltp);
      if (!symbol || !Number.isFinite(price) || price <= 0) return null;
      return {
        symbol,
        exchange: "NSE",
        price,
        prevClose: Number.isFinite(Number(q.close)) ? Number(q.close) : undefined,
        open: Number.isFinite(Number(q.open)) ? Number(q.open) : undefined,
        high: Number.isFinite(Number(q.high)) ? Number(q.high) : undefined,
        low: Number.isFinite(Number(q.low)) ? Number(q.low) : undefined,
        exchangeTs: now,
        provider: "angelone",
        delayed: false,
      };
    })
    .filter(Boolean);
}

async function pollFyers() {
  const fyersSymbols = SYMBOLS.map((s) => `NSE:${s}-EQ`).join(",");
  const url = `https://api-t1.fyers.in/data/quotes?symbols=${encodeURIComponent(fyersSymbols)}`;
  const res = await fetch(url, {
    signal: AbortSignal.timeout(5000),
    headers: {
      Authorization: `${process.env.FYERS_APP_ID}:${process.env.FYERS_ACCESS_TOKEN}`,
    },
  });
  if (!res.ok) throw new Error(`Fyers quote HTTP ${res.status}`);
  const body = await res.json();
  const rows = body?.d;
  if (body?.s !== "ok" || !Array.isArray(rows)) return [];
  const now = Date.now();
  return rows
    .map((item) => {
      const v = item?.v;
      const match = String(item?.n || "").match(/^NSE:([A-Z0-9&-]+)-EQ$/);
      const price = Number(v?.lp);
      if (!match || !Number.isFinite(price) || price <= 0) return null;
      const ts = Number(v?.tt);
      return {
        symbol: match[1],
        exchange: "NSE",
        price,
        prevClose: Number.isFinite(Number(v?.prev_close_price))
          ? Number(v.prev_close_price)
          : undefined,
        open: Number.isFinite(Number(v?.open_price))
          ? Number(v.open_price)
          : undefined,
        high: Number.isFinite(Number(v?.high_price))
          ? Number(v.high_price)
          : undefined,
        low: Number.isFinite(Number(v?.low_price))
          ? Number(v.low_price)
          : undefined,
        volume: Number.isFinite(Number(v?.volume)) ? Number(v.volume) : undefined,
        exchangeTs: Number.isFinite(ts) && ts > 0 ? ts * 1000 : now,
        provider: "fyers",
        delayed: false,
      };
    })
    .filter(Boolean);
}

const providers = [
  PREFERRED === "fyers" ? "fyers" : "angelone",
  PREFERRED === "fyers" ? "angelone" : "fyers",
].filter((p) => (p === "angelone" ? angelConfigured() : fyersConfigured()));

if (!providers.length) {
  console.error(
    "No live read-only provider configured. Set Angel One (ANGEL_API_KEY, ANGEL_CLIENT_CODE, ANGEL_MPIN, ANGEL_TOTP_SECRET) and/or Fyers (FYERS_APP_ID, FYERS_ACCESS_TOKEN) in local .env.",
  );
  process.exit(1);
}

const supabase = createClient(SUPABASE_URL, SUPABASE_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
});
const channel = supabase.channel(`orion-live:${OWNER_USER_ID}`);
await new Promise((resolve, reject) => {
  const timeout = setTimeout(() => reject(new Error("Realtime timeout")), 10_000);
  channel.subscribe((status) => {
    if (status === "SUBSCRIBED") {
      clearTimeout(timeout);
      resolve();
    } else if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") {
      clearTimeout(timeout);
      reject(new Error(`Realtime channel ${status}`));
    }
  });
});

console.log(
  `[ORION live bridge] Read-only quotes active | providers=${providers.join("->")} | symbols=${SYMBOLS.join(",")} | interval=${POLL_MS}ms`,
);

let angelJwt = null;
const lastSent = new Map();

async function cycle() {
  let ticks = [];
  for (const p of providers) {
    try {
      if (p === "angelone") {
        if (!angelJwt) angelJwt = await loginAngel();
        ticks = await pollAngel(angelJwt);
      } else {
        ticks = await pollFyers();
      }
      if (ticks.length) break;
    } catch (err) {
      if (p === "angelone" && String(err?.message) === "ANGEL_AUTH_EXPIRED") {
        angelJwt = null;
      }
      console.warn(`[ORION live bridge] ${p} unavailable: ${err?.message || "error"}`);
    }
  }
  const now = Date.now();
  for (const tick of ticks) {
    if (now - (lastSent.get(tick.symbol) || 0) < 950) continue;
    lastSent.set(tick.symbol, now);
    await channel.send({
      type: "broadcast",
      event: "tick",
      payload: tick,
    });
  }
}

process.on("SIGINT", async () => {
  await supabase.removeChannel(channel);
  process.exit(0);
});

while (true) {
  await cycle();
  await new Promise((r) => setTimeout(r, POLL_MS));
}
