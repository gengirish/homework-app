import "server-only";

import { createClient as createClientWithToken } from "@supabase/supabase-js";

import type { ActionResult } from "@/lib/contracts/result";
import { t } from "@/lib/copy";
import { env } from "@/lib/env";
import { failed } from "@/lib/forms";
import { createAdminClient } from "@/lib/supabase/admin";
import { createAuthClient, createOneOffAuthClient } from "@/lib/supabase/auth";
import { createClient } from "@/lib/supabase/server";
import type { Account } from "@/lib/auth/session";
import type { Database } from "@/lib/supabase/types";

import { setPassword } from "./set-password";

/** What went wrong in a call to Auth, read from `error.code`. Never from the message text. */
export type AuthFailure = "rate_limited" | "captcha" | "credentials" | "weak" | "same" | "link" | "other";

export function authFailure(error: { code?: string; status?: number }): AuthFailure {
  switch (error.code) {
    case "over_request_rate_limit":
    case "over_email_send_rate_limit":
      return "rate_limited";
    case "captcha_failed":
      return "captcha";
    case "invalid_credentials":
      return "credentials";
    case "weak_password":
      return "weak";
    case "same_password":
      return "same";
    case "otp_expired":
    case "otp_disabled":
    case "validation_failed":
    case "user_not_found":
    case "bad_json":
      return "link";
    default:
      return error.status === 429 ? "rate_limited" : "other";
  }
}

/**
 * Reads `my_account()` as the holder of this access token. Needed straight after signing in, when the
 * cookie store of the same request may still hold the old session. Null when there is no profile.
 */
export async function readAccountWithToken(accessToken: string): Promise<Account | null> {
  const client = createClientWithToken<Database>(
    env.NEXT_PUBLIC_SUPABASE_URL,
    env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
      global: { headers: { Authorization: `Bearer ${accessToken}` } },
    },
  );
  const { data, error } = await client.rpc("my_account").maybeSingle();
  if (error) throw new Error("Could not read the account");
  return data;
}

/** Checks a password by signing in with a client that stores nothing, so no session is replaced. */
export async function checkPassword(email: string, password: string): Promise<"ok" | "wrong" | "rate_limited" | "error"> {
  const { error } = await (await createOneOffAuthClient()).signInWithPassword({ email, password });
  if (!error) return "ok";
  const kind = authFailure(error);
  if (kind === "credentials") return "wrong";
  return kind === "rate_limited" ? "rate_limited" : "error";
}

const fieldError = (field: string, message: string) => ({
  ok: false as const,
  message,
  fields: { [field]: message },
});

/**
 * Shared by the forced change and the profile. The caller has already checked the form and the
 * account. Order matters: the admin client sets the new password, which ends ALL sessions of the
 * person, then the flag is cleared, then the person signs in again so that they carry on.
 * `signedIn` is false when that last step failed, and the caller sends them to sign in.
 */
export async function changeOwnPassword(input: {
  userId: string;
  email: string;
  current: string;
  password: string;
  clearFlag: boolean;
}): Promise<ActionResult<{ signedIn: boolean }>> {
  const check = await checkPassword(input.email, input.current);
  if (check === "wrong") return fieldError("current", t("auth.password.error_current"));
  if (check === "rate_limited") return failed(t("auth.login.error_too_many"));
  if (check === "error") return failed();

  const admin = createAdminClient();
  const updated = await setPassword(input.userId, input.password);
  if (updated.error) {
    // Every session has ended by now, so sign this person in again with the password they still have.
    await (await createAuthClient()).signInWithPassword({ email: input.email, password: input.current });
    const kind = authFailure(updated.error);
    if (kind === "weak") return fieldError("password", t("auth.reset.new_error_weak"));
    if (kind === "same") return fieldError("password", t("auth.force_change.error_same"));
    return failed();
  }

  if (input.clearFlag) {
    // If this fails the person is asked again after signing in, which is safe.
    const cleared = await admin.rpc("clear_must_change_password", { p_user_id: input.userId });
    if (cleared.error) return failed();
  }

  const again = await (await createAuthClient()).signInWithPassword({ email: input.email, password: input.password });
  return { ok: true, data: { signedIn: !again.error } };
}

/**
 * Uses up an invite or reset token and sets the password. The person is taken from the result of
 * `verifyOtp`, never from the browser's own session, so a visitor already signed in as someone else
 * can't set the wrong person's password.
 */
export async function setPasswordFromLink(input: {
  tokenHash: string;
  type: "invite" | "recovery";
  password: string;
}): Promise<{ ok: true } | { ok: false; failure: AuthFailure }> {
  const verified = await (await createOneOffAuthClient()).verifyOtp({
    token_hash: input.tokenHash,
    type: input.type,
  });
  if (verified.error || !verified.data.user) {
    return { ok: false, failure: verified.error ? authFailure(verified.error) : "link" };
  }
  const userId = verified.data.user.id;
  const admin = createAdminClient();

  // The school has said that this address can't receive its mail, so it may be a stranger's. Anyone can
  // ask Auth to send a link there, so it is refused here, where it would be used.
  const person = await admin.from("profiles").select("email_deliverable").eq("id", userId).maybeSingle();
  if (person.error) return { ok: false, failure: "other" };
  if (!person.data?.email_deliverable) return { ok: false, failure: "link" };

  // Also ends the session that the link has just made.
  const updated = await setPassword(userId, input.password);
  if (updated.error) return { ok: false, failure: authFailure(updated.error) };

  // Best effort: the password is saved, and a stale flag only means one more forced change.
  await admin.rpc("clear_must_change_password", { p_user_id: userId });
  // Whoever was signed in in this browser is signed out, so the next sign-in is a clean one.
  const supabase = await createClient();
  await supabase.auth.signOut({ scope: "local" }).catch(() => undefined);
  return { ok: true };
}
