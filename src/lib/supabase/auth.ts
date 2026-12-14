import "server-only";

import { createServerClient } from "@supabase/ssr";
import { createClient } from "@supabase/supabase-js";
import { cookies, headers } from "next/headers";

import { env } from "@/lib/env";

/*
 * Only for signing in, checking a password and using email links. Never for tables, so both
 * functions return just the Auth part of the client.
 *
 * Supabase Auth limits tries per IP address. Without the visitor's own address, the whole school
 * would share our server's limit. Auth accepts a forwarded address only with the secret key, and only
 * when "IP address forwarding" is on for the project.
 */
async function connection() {
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!key) throw new Error("SUPABASE_SECRET_KEY is not set");
  // Vercel sets this header itself, so a visitor can't choose it.
  const address = (await headers()).get("x-forwarded-for")?.split(",")[0].trim();
  return { key, global: { headers: address ? { "sb-forwarded-for": address } : undefined } };
}

/** Signs this browser in: the new session goes into its cookies. */
export async function createAuthClient() {
  const { key, global } = await connection();
  const cookieStore = await cookies();
  return createServerClient(env.NEXT_PUBLIC_SUPABASE_URL, key, {
    global,
    cookies: {
      getAll: () => cookieStore.getAll(),
      setAll(cookiesToSet) {
        for (const { name, value, options } of cookiesToSet) cookieStore.set(name, value, options);
      },
    },
  }).auth;
}

/** Keeps nothing: for password checks, email links, and calls made after the answer has been sent. */
export async function createOneOffAuthClient() {
  const { key, global } = await connection();
  return createClient(env.NEXT_PUBLIC_SUPABASE_URL, key, {
    global,
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  }).auth;
}
