import "server-only";
import { createClient } from "@supabase/supabase-js";
export async function verifySession(
  request: Request,
): Promise<string | undefined> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  const token = request.headers
    .get("authorization")
    ?.match(/^Bearer ([^\s]+)$/)?.[1];
  if (
    !url?.startsWith("https://") ||
    !key?.startsWith("sb_publishable_") ||
    !token
  )
    return;
  try {
    const { auth } = createClient(url, key, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false,
      },
    });
    const { data, error } = await auth.getUser(token);
    if (error || !data.user || data.user.is_anonymous) return;
    // auth.getUser(token) already verified this JWT server-side; decode its payload
    // to avoid the redundant second getUser() call inside getAuthenticatorAssuranceLevel(token).
    const parts = token.split(".");
    if (parts.length !== 3 || !parts[1]) return;
    const payload = JSON.parse(
      Buffer.from(parts[1], "base64url").toString("utf8"),
    ) as { aal?: unknown } | null;
    const currentLevel = payload?.aal;
    if (currentLevel !== "aal1" && currentLevel !== "aal2") return;
    const hasVerifiedFactor =
      data.user.factors?.some((factor) => factor.status === "verified") ??
      false;
    const nextLevel = hasVerifiedFactor ? "aal2" : currentLevel;
    if (currentLevel !== nextLevel) return;
    return data.user.id;
  } catch {
    return;
  }
}
