import { sessions } from "./status";

export async function GET() {
  return Response.json(await sessions(), {
    headers: { "Cache-Control": "public, max-age=10, s-maxage=15" },
  });
}
