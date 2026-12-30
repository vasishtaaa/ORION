import { catalog } from "./catalog";
import { searchEquities } from "./equities";
export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const q = (params.get("q") || "").trim().toUpperCase();
  const group = params.get("group");
  if (group && ["BSE", "NSE", "All"].includes(group) && q.length <= 60)
    return searchEquities(params, group, q);
  if (
    !group ||
    !["Index", "ETF", "FUT", "CE", "PE"].includes(group) ||
    q.length > 60
  )
    return new Response(null, { status: 400 });
  const terms = q.split(/\s+/).slice(0, 8);
  try {
    const { items, time } = await catalog();
    const matches = items.filter(
      (x) =>
        x.type === group &&
        (!x.expiry || x.expiry > Date.now()) &&
        terms.every((t) => (x.symbol + " " + x.name).toUpperCase().includes(t)),
    );
    matches.sort(
      (a, b) =>
        Number(b.symbol.toUpperCase() === q || b.name.toUpperCase() === q) -
          Number(a.symbol.toUpperCase() === q || a.name.toUpperCase() === q) ||
        Number(b.symbol.startsWith(q)) - Number(a.symbol.startsWith(q)),
    );
    return Response.json(
      { time, items: matches.slice(0, 25), total: matches.length },
      { headers: { "Cache-Control": "private, max-age=30" } },
    );
  } catch {
    return new Response(null, { status: 503 });
  }
}
