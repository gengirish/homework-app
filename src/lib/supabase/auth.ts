import "server-only";

import { createServerClient } from "@supabase/ssr";
import { cookies, headers } from "next/headers";

import { env } from "@/lib/env";

/**
 * Only for signing in and asking for a password reset. Never read or write tables with it.
 *
 * Supabase Auth limits tries per IP address. Without the visitor's own address, the whole school
 * would share our server's limit. Auth accepts a forwarded address only with the secret key, and only
 * when "IP address forwarding" is on for the project.
 */
export async function createAuthClient() {
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!key) throw new Error("SUPABASE_SECRET_KEY is not set");
  const [cookieStore, requestHeaders] = await Promise.all([cookies(), headers()]);
  // Vercel sets this header itself, so a visitor can't choose it.
  const address = requestHeaders.get("x-forwarded-for")?.split(",")[0].trim();
  const client = createServerClient(env.NEXT_PUBLIC_SUPABASE_URL, key, {
    global: { headers: address ? { "sb-forwarded-for": address } : {} },
    cookies: {
      getAll: () => cookieStore.getAll(),
      setAll(cookiesToSet) {
        for (const { name, value, options } of cookiesToSet) cookieStore.set(name, value, options);
      },
    },
  });
  // Only the Auth part leaves this function, so nobody can query tables with the secret key by mistake.
  return client.auth;
}
