import { checkOrder } from "@/components/desk/paperLedger";
import { verifySession } from "@/components/desk/verifySession";
import { getDailyMarket } from "../market/daily";

const MAX_BODY_BYTES = 4096;
const LOOPBACK_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]"]);

function isAllowedOrigin(request: Request, origin: string) {
  let parsed: URL;
  try {
    parsed = new URL(origin);
  } catch {
    return false;
  }
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return false;
  const hostHeader = request.headers.get("host")?.trim().toLowerCase();
  if (!hostHeader) return false;
  const requestUrl = new URL(request.url);
  const forwardedProto = request.headers
    .get("x-forwarded-proto")
    ?.split(",", 1)[0]
    ?.trim()
    .toLowerCase();
  const effectiveProto = forwardedProto || requestUrl.protocol.slice(0, -1);
  const originHost = parsed.host.toLowerCase();
  if (originHost === hostHeader) {
    if (parsed.protocol === "https:") return true;
    return effectiveProto === "http" || LOOPBACK_HOSTS.has(parsed.hostname);
  }
  // Allow localhost <-> 127.0.0.1 on the same port for local dev/tests.
  if (parsed.protocol === "http:" && LOOPBACK_HOSTS.has(parsed.hostname)) {
    try {
      const target = new URL("http://" + hostHeader);
      return (
        LOOPBACK_HOSTS.has(target.hostname) && parsed.port === target.port
      );
    } catch {
      return false;
    }
  }
  return false;
}

function isJsonContentType(value: string | null) {
  if (!value) return false;
  return value.split(";", 1)[0].trim().toLowerCase() === "application/json";
}

async function readBoundedUtf8(
  request: Request,
): Promise<{ ok: true; text: string } | { ok: false; issue: string; status: number }> {
  const header = request.headers.get("content-length");
  if (header !== null) {
    const trimmed = header.trim();
    const size = Number(trimmed);
    if (!/^\d+$/.test(trimmed) || !Number.isSafeInteger(size))
      return { ok: false, issue: "Invalid paper request", status: 400 };
    if (size > MAX_BODY_BYTES)
      return { ok: false, issue: "Request too large", status: 413 };
  }
  if (!request.body) return { ok: true, text: "" };
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > MAX_BODY_BYTES) {
      await reader.cancel().catch(() => {});
      return { ok: false, issue: "Request too large", status: 413 };
    }
    chunks.push(value);
  }
  const merged = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    merged.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return {
    ok: true,
    text: new TextDecoder("utf-8", { fatal: true }).decode(merged),
  };
}

// Stateless verification only. No broker, credentials, persistent account or order dispatch.
export async function POST(request: Request) {
  const reply = (issue: string, status: number) =>
    Response.json(
      { issue },
      { status, headers: { "Cache-Control": "no-store" } },
    );
  const origin = request.headers.get("origin");
  if (origin !== null && !isAllowedOrigin(request, origin))
    return reply("Origin not allowed", 403);
  if (!(await verifySession(request)))
    return reply("Sign in required", 401);
  if (!isJsonContentType(request.headers.get("content-type")))
    return reply("Expected JSON", 415);
  try {
    const body = await readBoundedUtf8(request);
    if (!body.ok) return reply(body.issue, body.status);
    const ticket = JSON.parse(body.text);
    const { stocks } = await getDailyMarket();
    const issue = checkOrder(ticket, stocks);
    return reply(issue, issue ? 422 : 200);
  } catch {
    return reply("Invalid paper request", 400);
  }
}
