import { checkOrder } from "@/components/desk/paperLedger";
import { getDailyMarket } from "../market/daily";

// Stateless verification only. No broker, credentials, persistent account or order dispatch.
export async function POST(request: Request) {
  const reply = (issue: string, status: number) =>
    Response.json(
      { issue },
      { status, headers: { "Cache-Control": "no-store" } },
    );
  if (!request.headers.get("content-type")?.startsWith("application/json"))
    return reply("Expected JSON", 415);
  if (Number(request.headers.get("content-length")) > 4096)
    return reply("Request too large", 413);
  try {
    const raw = await request.text();
    if (raw.length > 4096) return reply("Request too large", 413);
    const ticket = JSON.parse(raw);
    const { stocks } = await getDailyMarket();
    const issue = checkOrder(ticket, stocks);
    return reply(issue, issue ? 422 : 200);
  } catch {
    return reply("Invalid paper request", 400);
  }
}
