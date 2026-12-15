import "server-only";

import { createClient } from "@supabase/supabase-js";

import type { Account } from "@/lib/auth/session";
import { env } from "@/lib/env";
import type { Database } from "@/lib/supabase/types";

/**
 * Reads `my_account()` as the holder of this access token. Needed straight after signing in, when the
 * cookie store of the same request may still hold the old session. Null when there is no profile.
 */
export async function readAccountWithToken(accessToken: string): Promise<Account | null> {
  const client = createClient<Database>(env.NEXT_PUBLIC_SUPABASE_URL, env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    global: { headers: { Authorization: `Bearer ${accessToken}` } },
  });
  const { data, error } = await client.rpc("my_account").maybeSingle();
  if (error) throw new Error("Could not read the account");
  return data;
}
