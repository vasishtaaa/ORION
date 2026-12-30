import protobuf from "protobufjs";

// Read only the LTPC and segment status fields. Other V3 messages and
// auction estimates must never be passed off as trades.
// https://assets.upstox.com/feed/market-data-feed/v3/MarketDataFeed.proto
const responseType = protobuf
  .parse(
    `
  syntax = "proto3";
  message LTPC { double ltp = 1; int64 ltt = 2; }
  message Feed { LTPC ltpc = 1; }
  message MarketInfo { map<string, int32> segmentStatus = 1; }
  message FeedResponse {
    map<string, Feed> feeds = 2;
    MarketInfo marketInfo = 4;
  }
`,
  )
  .root.lookupType("FeedResponse");

type Frame = {
  feeds?: Record<string, { ltpc?: { ltp: number; ltt: unknown } }>;
  marketInfo?: { segmentStatus?: Record<string, number> };
};
type Market = "open" | "closed" | "unknown";

const headers = {
  "Cache-Control": "private, no-store, no-transform",
  "Referrer-Policy": "no-referrer",
};

export async function streamQuote(
  token: string,
  instrument: string,
  signal: AbortSignal,
): Promise<Response> {
  const deadline = AbortSignal.any([signal, AbortSignal.timeout(50_000)]);
  const unavailable = () =>
    Response.json({ state: "unavailable" }, { status: 503, headers });
  let socket: WebSocket;
  try {
    const auth = await fetch(
      "https://api.upstox.com/v3/feed/market-data-feed/authorize",
      {
        headers: {
          Accept: "application/json",
          Authorization: "Bearer " + token,
        },
        cache: "no-store",
        redirect: "error",
        signal: AbortSignal.any([deadline, AbortSignal.timeout(6000)]),
      },
    );
    if (auth.status === 401)
      return Response.json({ state: "disconnected" }, { status: 401, headers });
    if (!auth.ok) return unavailable();
    const url = new URL((await auth.json()).data.authorized_redirect_uri);
    if (
      deadline.aborted ||
      url.protocol !== "wss:" ||
      !url.hostname.endsWith(".upstox.com") ||
      url.username ||
      url.password ||
      url.port ||
      url.hash
    )
      return unavailable();
    socket = new WebSocket(url.href);
  } catch {
    // Both the authorization response and socket URL contain credentials.
    return unavailable();
  }

  const encoder = new TextEncoder();
  const segment = instrument.split("|")[0];
  let market: Market = "unknown";
  let last: { price: number; time: number } | undefined;
  let finished = false;
  let controller: ReadableStreamDefaultController<Uint8Array>;
  function finish(cancelled = false) {
    if (finished) return;
    finished = true;
    deadline.removeEventListener("abort", stop);
    socket.onopen = socket.onmessage = socket.onerror = socket.onclose = null;
    if (socket.readyState < WebSocket.CLOSING) socket.close();
    if (!cancelled) controller.close();
  }
  const stop = () => finish();
  const body = new ReadableStream<Uint8Array>({
    start(stream) {
      controller = stream;
      deadline.addEventListener("abort", stop, { once: true });
      socket.binaryType = "arraybuffer";
      socket.onerror = socket.onclose = stop;
      socket.onopen = () => {
        try {
          const request = {
            guid: crypto.randomUUID(),
            method: "sub",
            data: { mode: "ltpc", instrumentKeys: [instrument] },
          };
          socket.send(encoder.encode(JSON.stringify(request)));
        } catch {
          stop();
        }
      };
      socket.onmessage = ({ data }) => {
        try {
          if (!(data instanceof ArrayBuffer) || data.byteLength > 1_048_576)
            return stop();
          const frame = responseType.decode(new Uint8Array(data)) as Frame;
          const previous = market;
          const status = frame.marketInfo?.segmentStatus?.[segment];
          // NORMAL_OPEN, NORMAL_CLOSE, CLOSING_START and CLOSING_END.
          // Pre-open and unrecognized statuses do not imply normal trading.
          if (status !== undefined)
            market =
              status === 2
                ? "open"
                : [3, 4, 5].includes(status)
                  ? "closed"
                  : "unknown";
          const quote = frame.feeds?.[instrument]?.ltpc;
          if (quote) {
            const price = quote.ltp,
              time = Number(quote.ltt);
            if (
              !Number.isFinite(price) ||
              price <= 0 ||
              !Number.isSafeInteger(time) ||
              time <= 0 ||
              time > Date.now() + 5000 ||
              (last && time < last.time)
            )
              return;
            last = { price, time };
          }
          if (!last || (!quote && market === previous)) return;
          const event = { ...last, state: "connected", market };
          stream.enqueue(encoder.encode(`data: ${JSON.stringify(event)}\n\n`));
        } catch {
          stop();
        }
      };
      stream.enqueue(encoder.encode(": waiting for market data\n\n"));
    },
    cancel: () => finish(true),
  });
  return new Response(body, {
    headers: { ...headers, "Content-Type": "text/event-stream; charset=utf-8" },
  });
}
