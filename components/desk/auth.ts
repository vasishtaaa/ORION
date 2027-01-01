"use client";
import { createClient } from "@supabase/supabase-js";
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
export const accountsEnabled = Boolean(
  url?.startsWith("https://") && key?.startsWith("sb_publishable_"),
);
export const supabaseClient =
  typeof window !== "undefined" && accountsEnabled
    ? createClient(url!, key!, { auth: { flowType: "pkce" } })
    : null;
export const account = supabaseClient ? supabaseClient.auth : null;
export async function getSessionToken() {
  return (await account?.getSession())?.data.session?.access_token;
}
