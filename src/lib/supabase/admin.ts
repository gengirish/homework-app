import "server-only";

import { createClient } from "@supabase/supabase-js";

import { env } from "@/lib/env";

import type { Database } from "./types";

/**
 * Uses the secret key, which skips every row policy. Only the modules in design.md section 1.2 may
 * import this, and ESLint enforces it: accounts, files, the push sender and scheduled jobs.
 * Check the caller first, and take their id from the verified session, never from the request.
 */
export function createAdminClient() {
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!key) throw new Error("SUPABASE_SECRET_KEY is not set");
  return createClient<Database>(env.NEXT_PUBLIC_SUPABASE_URL, key, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
}
