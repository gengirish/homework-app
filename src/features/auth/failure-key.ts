import "server-only";

import { createHmac } from "node:crypto";

/**
 * The key under which failed sign-ins are counted (design.md 6.1, MC9): an HMAC-SHA256 of the login ID,
 * in hex, so the number itself is never stored or logged. The secret key is the HMAC key.
 */
export function failureKey(loginId: string): string {
  const secret = process.env.SUPABASE_SECRET_KEY;
  if (!secret) throw new Error("SUPABASE_SECRET_KEY is not set");
  return createHmac("sha256", secret).update(loginId).digest("hex");
}
