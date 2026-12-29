import { getDailyMarket } from "./daily";
export async function GET() {
  const snapshot = await getDailyMarket();
  return Response.json(snapshot.checked ? snapshot : { checked: null }, {
    headers: { "Cache-Control": "private, max-age=300" },
  });
}
