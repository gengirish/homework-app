"use server";

import { redirect } from "next/navigation";
import { after } from "next/server";

import { changePasswordForm, linkPasswordForm, resetRequestForm, signInForm } from "@/lib/contracts/auth";
import type { ActionResult } from "@/lib/contracts/result";
import { t } from "@/lib/copy";
import { failed, parseForm, type ActionState } from "@/lib/forms";
import { getAccount, homePath, requireRole } from "@/lib/auth/session";
import { createAuthClient, createOneOffAuthClient } from "@/lib/supabase/auth";
import { createClient } from "@/lib/supabase/server";

import {
  authFailure,
  changeOwnPassword,
  readAccountWithToken,
  setPasswordFromLink,
} from "./passwords";
import { safeNextPath } from "./safe-next";

const credentialsError = () => failed(t("auth.login.error_credentials"));

/** Signs in. Returns only when it failed: on success it redirects. */
export async function signIn(_: ActionState, form: FormData): Promise<ActionResult> {
  const input = parseForm(signInForm, form);
  if (!input.ok) return input;

  const auth = await createAuthClient();
  const { data, error } = await auth.signInWithPassword(input.data);
  if (error || !data.session) {
    const kind = error ? authFailure(error) : "credentials";
    if (kind === "rate_limited") return failed(t("auth.login.error_too_many"));
    if (kind === "captcha") return failed(t("auth.login.error_captcha"));
    // Unknown email and wrong password give this same message (R1.2).
    return kind === "credentials" ? credentialsError() : failed();
  }

  // Read with the new access token: the cookie store of this request may still hold the old session.
  let account;
  try {
    account = await readAccountWithToken(data.session.access_token);
  } catch {
    await auth.signOut({ scope: "local" });
    return failed();
  }
  if (!account) {
    await auth.signOut({ scope: "local" });
    return credentialsError();
  }

  if (account.status !== "active") redirect("/account-paused");
  if (account.must_change_password) redirect("/set-password");
  redirect(safeNextPath(form.get("next")) ?? homePath[account.role]);
}

/**
 * Always answers the same for a well-formed email, and just as fast: the request to Auth is sent
 * after the answer, so neither the text nor the timing shows whether the account exists (R1.6, K1).
 * Nothing about the address is logged.
 */
export async function requestReset(_: ActionState, form: FormData): Promise<ActionResult> {
  const input = parseForm(resetRequestForm, form);
  if (!input.ok) return input;
  const { email } = input.data;
  after(async () => {
    try {
      // Cookies can't be set any more at this point, so this must be the client that keeps nothing.
      const auth = await createOneOffAuthClient();
      await auth.resetPasswordForEmail(email);
    } catch {
      // Nothing to say: the screen has already given its answer.
    }
  });
  return { ok: true, data: undefined };
}

/** From an invite or reset email. Checks the passwords first, and only then uses up the token. */
export async function choosePasswordFromLink(_: ActionState, form: FormData): Promise<ActionResult> {
  const input = parseForm(linkPasswordForm, form);
  if (!input.ok) return input;
  const { tokenHash, type, password } = input.data;

  const result = await setPasswordFromLink({ tokenHash, type, password });
  if (!result.ok) {
    if (result.failure === "rate_limited") return failed(t("auth.login.error_too_many"));
    if (result.failure === "weak") {
      // The token is already used up, so the person needs a new link.
      return { ok: false, message: t("auth.reset.new_error_weak"), fields: { link: "used" } };
    }
    if (result.failure === "link") {
      return { ok: false, message: t("auth.reset.link_expired"), fields: { link: "expired" } };
    }
    return failed();
  }
  redirect("/login?password-saved=1");
}

/** The forced change after a temporary password. */
export async function changeTemporaryPassword(_: ActionState, form: FormData): Promise<ActionResult> {
  const account = await getAccount();
  if (!account) redirect("/login");
  if (account.status !== "active") redirect("/account-paused");
  if (!account.must_change_password) redirect(homePath[account.role]);

  const input = parseForm(changePasswordForm, form);
  if (!input.ok) return input;

  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user?.email) redirect("/login");

  const result = await changeOwnPassword({
    userId: account.id,
    email: data.user.email,
    current: input.data.current,
    password: input.data.password,
    clearFlag: true,
  });
  if (!result.ok) return result;
  redirect(result.data.signedIn ? "/" : "/login?password-saved=1");
}

/** The change on the profile page. */
export async function changeProfilePassword(_: ActionState, form: FormData): Promise<ActionResult> {
  const account = await requireRole();
  const input = parseForm(changePasswordForm, form);
  if (!input.ok) return input;

  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user?.email) redirect("/login");

  const result = await changeOwnPassword({
    userId: account.id,
    email: data.user.email,
    current: input.data.current,
    password: input.data.password,
    clearFlag: false,
  });
  if (!result.ok) return result;
  if (!result.data.signedIn) redirect("/login?password-saved=1");
  return { ok: true, data: undefined };
}
