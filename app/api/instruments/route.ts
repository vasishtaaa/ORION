import { searchEquities } from "./equities";
export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const q = (params.get("q") || "").trim().toUpperCase();
  const group = params.get("group");
  if (group && ["BSE", "NSE", "All"].includes(group) && q.length <= 60)
    return searchEquities(params, group, q);
  return new Response(null, { status: 400 });
}
