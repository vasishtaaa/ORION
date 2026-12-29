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
  if (!url || !key || !token) return;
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
    const assurance = await auth.mfa.getAuthenticatorAssuranceLevel(token);
    if (
      assurance.error ||
      (assurance.data.nextLevel === "aal2" &&
        assurance.data.currentLevel !== "aal2")
    )
      return;
    return data.user.id;
  } catch {
    return;
  }
}
