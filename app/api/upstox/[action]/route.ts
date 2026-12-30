import { catalog } from "../../instruments/catalog";
import { equity } from "../../instruments/equities";
import { sessionOpen } from "../../sessions/status";
import { streamQuote } from "../stream";
import { checkRisk } from "@/components/desk/paperLedger";
import {
  createCipheriv,
  createDecipheriv,
  randomBytes,
  createHash,
} from "node:crypto";
import { NextRequest, NextResponse } from "next/server";

// BSE_EQ instruments verified in assets.upstox.com/market-quote/instruments/exchange/BSE.json.gz.
const isin = new Map([
  ["RELIANCE", "INE002A01018"],
  ["INFY", "INE009A01021"],
  ["ONGC", "INE213A01029"],
  ["NTPC", "INE733E01010"],
  ["HDFCBANK", "INE040A01034"],
  ["TCS", "INE467B01029"],
  ["BHARTIARTL", "INE397D01024"],
  ["ICICIBANK", "INE090A01021"],
  ["LT", "INE018A01030"],
  ["ITC", "INE154A01025"],
  ["WIPRO", "INE075A01022"],
  ["SBIN", "INE062A01020"],
]);
const api = "https://api.upstox.com/v2/";
const headers = {
  "Cache-Control": "private, no-store",
  "Referrer-Policy": "no-referrer",
};
const options = {
  secure: true,
  httpOnly: true,
  sameSite: "lax",
  path: "/",
} as const;
const auth = "__Host-orion-quote",
  nonce = "__Host-orion-state";
const status = (state: string) => NextResponse.json({ state }, { headers });
const ttl = 3600;

function seal(token: string, key: Buffer) {
  const iv = randomBytes(12),
    cipher = createCipheriv("aes-256-gcm", key, iv);
  const encrypted = Buffer.concat([
    cipher.update(JSON.stringify({ token, expiry: Date.now() + ttl * 1000 })),
    cipher.final(),
  ]);
  return Buffer.concat([iv, cipher.getAuthTag(), encrypted]).toString(
    "base64url",
  );
}
function open(value: string, key: Buffer) {
  try {
    const data = Buffer.from(value, "base64url");
    const decipher = createDecipheriv("aes-256-gcm", key, data.subarray(0, 12));
    decipher.setAuthTag(data.subarray(12, 28));
    const { token, expiry } = JSON.parse(
      Buffer.concat([
        decipher.update(data.subarray(28)),
        decipher.final(),
      ]).toString(),
    );
    return expiry > Date.now() ? token : null;
  } catch {
    return null;
  }
}
type Context = { params: Promise<{ action: string }> };
export async function GET(request: NextRequest, { params }: Context) {
  const { action } = await params;
  const client_id = process.env.UPSTOX_CLIENT_ID,
    client_secret = process.env.UPSTOX_CLIENT_SECRET,
    redirect_uri = process.env.UPSTOX_REDIRECT_URI;
  const { origin, searchParams } = request.nextUrl;
  if (
    !client_id ||
    !client_secret ||
    !origin.startsWith("https://") ||
    redirect_uri !== origin + "/api/upstox/callback"
  )
    return status("unconfigured");
  const key = createHash("sha256")
    .update("orion:upstox:" + origin + ":" + client_secret)
    .digest();
  if (action === "connect") {
    if (request.headers.get("sec-fetch-site") !== "same-origin")
      return status("denied");
    const state = randomBytes(32).toString("base64url");
    const login = new URL(api + "login/authorization/dialog");
    login.search = new URLSearchParams({
      response_type: "code",
      client_id,
      redirect_uri,
      state,
    }).toString();
    const response = NextResponse.redirect(login, { headers });
    response.cookies.set(nonce, state, { ...options, maxAge: 300 });
    return response;
  }
  if (action === "callback") {
    const code = searchParams.get("code"),
      state = searchParams.get("state");
    const response = NextResponse.redirect(origin + "/terminal", { headers });
    response.cookies.set(nonce, "", { ...options, maxAge: 0 });
    if (!code || !state || state !== request.cookies.get(nonce)?.value)
      return response;
    try {
      const result = await fetch(api + "login/authorization/token", {
        method: "POST",
        body: new URLSearchParams({
          code,
          client_id,
          client_secret,
          redirect_uri,
          grant_type: "authorization_code",
        }),
        headers: { Accept: "application/json" },
        signal: AbortSignal.timeout(8000),
        redirect: "error",
        cache: "no-store",
      });
      if (result.ok) {
        const { access_token } = await result.json();
        if (typeof access_token === "string" && access_token)
          response.cookies.set(auth, seal(access_token, key), {
            ...options,
            maxAge: ttl,
          });
      }
    } catch {
      /* Never return provider errors, credentials, or raw account fields. */
    }
    return response;
  }
  const id = isin.get(searchParams.get("symbol") || "");
  if (action !== "quote" && action !== "stream") return status("unsupported");
  const token = open(request.cookies.get(auth)?.value || "", key);
  if (!token) return status("disconnected");
  try {
    const listing = searchParams.get("instrument");
    let instrument = id ? "BSE_EQ|" + id : undefined;
    if (!instrument && listing) {
      if (
        /^(NSE|BSE)_EQ\|[A-Z0-9]{12}$/.test(listing) &&
        (await equity(listing))
      )
        instrument = listing;
      else if (action === "quote")
        instrument = (await catalog()).items.find(
          (x) => x.id === listing && (!x.expiry || x.expiry > Date.now()),
        )?.id;
    }
    if (!instrument) return status("unsupported");
    if (action === "stream")
      return streamQuote(token, instrument, request.signal);
    return await readQuote(instrument, token);
  } catch {
    return status("unavailable");
  }
}

async function readQuote(instrument: string, token: string) {
  try {
    const result = await fetch(
      api +
        "market-quote/quotes?instrument_key=" +
        encodeURIComponent(instrument),
      {
        headers: {
          Accept: "application/json",
          Authorization: "Bearer " + token,
        },
        redirect: "error",
        signal: AbortSignal.timeout(6000),
        cache: "no-store",
      },
    );
    if (result.status === 401) return status("disconnected");
    if (!result.ok) return status("unavailable");
    const { data } = await result.json();
    for (const item of Object.values<Record<string, unknown>>(data)) {
      const price = item.last_price,
        time = Number(item.last_trade_time);
      if (
        item.instrument_token === instrument &&
        typeof price === "number" &&
        Number.isFinite(price) &&
        price > 0 &&
        Number.isSafeInteger(time) &&
        time > 0 &&
        time <= Date.now() + 5000
      )
        return NextResponse.json(
          { state: "connected", instrument, price, time },
          { headers },
        );
    }
  } catch {
    /* Only return normalized quote data. */
  }
  return status("unavailable");
}
// Quote verification only. This endpoint has no order-placement capability.
export async function POST(request: NextRequest, { params }: Context) {
  if ((await params).action !== "paper")
    return new Response(null, { status: 405 });
  const { origin } = request.nextUrl;
  const secret = process.env.UPSTOX_CLIENT_SECRET;
  if (
    !secret ||
    !process.env.UPSTOX_CLIENT_ID ||
    !origin.startsWith("https://") ||
    request.headers.get("origin") !== origin ||
    process.env.UPSTOX_REDIRECT_URI !== origin + "/api/upstox/callback" ||
    !request.headers.get("content-type")?.startsWith("application/json") ||
    Number(request.headers.get("content-length")) > 4096
  )
    return status("unavailable");
  try {
    const key = createHash("sha256")
      .update("orion:upstox:" + origin + ":" + secret)
      .digest();
    const token = open(request.cookies.get(auth)?.value || "", key);
    if (!token) return status("unavailable");
    const raw = await request.text();
    if (raw.length > 4096) return status("unavailable");
    const ticket = JSON.parse(raw);
    const { instrument, price, time } = ticket;
    if (
      typeof instrument !== "string" ||
      !/^(NSE|BSE)_EQ\|[A-Z0-9]{12}$/.test(instrument) ||
      !Number.isSafeInteger(time) ||
      time > Date.now() ||
      Date.now() - time > 15000 ||
      checkRisk({ ...ticket, fee: 0, stop: 0, target: 0 }) ||
      !(await equity(instrument))
    )
      return status("unavailable");
    const exchange = instrument.startsWith("BSE_") ? "BSE" : "NSE";
    const [active, response] = await Promise.all([
      sessionOpen(exchange, token),
      readQuote(instrument, token),
    ]);
    const quote = await response.json();
    const now = Date.now();
    if (
      !active ||
      quote.state !== "connected" ||
      quote.price !== price ||
      quote.time < time ||
      quote.time > now ||
      now - time > 15000
    )
      return status("unavailable");
    return NextResponse.json(
      { state: "verified", price, time: quote.time },
      { headers },
    );
  } catch {
    return status("unavailable");
  }
}
export async function DELETE(request: NextRequest, { params }: Context) {
  if (
    (await params).action !== "quote" ||
    request.headers.get("origin") !== request.nextUrl.origin
  )
    return status("denied");
  const response = status("disconnected");
  response.cookies.set(auth, "", { ...options, maxAge: 0 });
  return response;
}
