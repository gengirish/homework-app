"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import { homePath, requireRole } from "@/lib/auth/session";
import { changePasswordForm, signInForm } from "@/lib/contracts/auth";
import { loginEmail } from "@/lib/contracts/fields";
import type { ActionResult } from "@/lib/contracts/result";
import { t } from "@/lib/copy";
import { failed, parseForm, type ActionState } from "@/lib/forms";
import { loginEmailDomain } from "@/lib/server-env";
import { createAdminClient } from "@/lib/supabase/admin";
import { createAuthClient } from "@/lib/supabase/auth";

import { authFailure } from "./auth-failure";
import { failureKey } from "./failure-key";
import { readAccountWithToken } from "./read-account";
import { safeNextPath } from "./safe-next";
import { changeOwnPassword } from "./set-password";

const ONBOARDED_COOKIE = "cc_onboarded";
const credentialsError = () => failed(t("signin.err.credentials"));
const genericError = () => failed(t("signin.err.generic"));

/**
 * Signs in with a country, a mobile number and a password (R1.1). Returns only when it failed: on
 * success it redirects. A wrong number and a wrong password give the same answer (K1), and "paused" is
 * shown only after the right password, so nobody can find out that an account exists by guessing.
 */
export async function signIn(_: ActionState, form: FormData): Promise<ActionResult> {
  const input = parseForm(signInForm, form);
  if (!input.ok) return input;
  const { loginId, password } = input.data;

  // Failures are counted against an HMAC of the login ID, never the number itself (MC9).
  const key = failureKey(loginId);
  const admin = createAdminClient();
  const blocked = await admin.rpc("sign_in_blocked", { p_key: key });
  if (blocked.error) return genericError();
  if (blocked.data) return failed(t("signin.err.too_many"));

  const auth = await createAuthClient();
  const { data, error } = await auth.signInWithPassword({
    email: loginEmail(loginId, loginEmailDomain()),
    password,
  });
  if (error || !data.session) {
    const kind = error ? authFailure(error) : "credentials";
    if (kind === "credentials") {
      await admin.rpc("note_sign_in_failure", { p_key: key });
      return credentialsError();
    }
    return kind === "rate_limited" ? failed(t("signin.err.too_many")) : genericError();
  }

  // Read with the new access token: the cookie store of this request may still hold the old session.
  let account;
  try {
    account = await readAccountWithToken(data.session.access_token);
  } catch {
    await auth.signOut({ scope: "local" });
    return genericError();
  }
  if (!account) {
    // A login without a profile is treated as not active (R1.7).
    await auth.signOut({ scope: "local" });
    return credentialsError();
  }

  if (account.status !== "active") redirect("/account-paused");
  const next = safeNextPath(form.get("next"));
  if (!next && account.role !== "admin") {
    // First sign-in on this device: show the notifications screen once, whatever the person taps there (R12.2, MC48).
    const jar = await cookies();
    if (!jar.has(ONBOARDED_COOKIE)) {
      jar.set(ONBOARDED_COOKIE, "1", {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        path: "/",
        maxAge: 400 * 24 * 60 * 60,
      });
      redirect("/notifications?first=1");
    }
  }
  redirect(next ?? homePath[account.role]);
}

const fieldError = (field: string, message: string) => ({ ok: false as const, message, fields: { [field]: message } });

/** The change on the profile page (R1.10). The person stays signed in on this device only. */
export async function changePassword(_: ActionState, form: FormData): Promise<ActionResult> {
  const account = await requireRole();
  const input = parseForm(changePasswordForm, form);
  if (!input.ok) return input;

  const result = await changeOwnPassword({
    id: account.id,
    role: account.role,
    loginId: account.login_id,
    current: input.data.current,
    password: input.data.password,
  });
  if (!result.ok) {
    switch (result.reason) {
      case "current_wrong":
        return fieldError("current", t("signin.change_password.err_current"));
      case "admin_short":
        return fieldError("password", t("signin.err.admin_password_short"));
      case "weak":
        return fieldError("password", t("signin.change_password.err_weak"));
      case "same":
        return fieldError("password", t("signin.change_password.err_same"));
      case "rate_limited":
        return failed(t("signin.err.too_many"));
      default:
        return failed();
    }
  }
  if (!result.signedIn) redirect("/login?password-saved=1");
  return { ok: true, data: undefined };
}
