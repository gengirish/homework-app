import "server-only";

import { loginEmail, isAdminPassword } from "@/lib/contracts/fields";
import type { Role } from "@/lib/auth/session";
import { createAdminClient } from "@/lib/supabase/admin";
import { createAuthClient, createOneOffAuthClient } from "@/lib/supabase/auth";
import { loginEmailDomain } from "@/lib/server-env";

import { authFailure } from "./auth-failure";
import { failureKey } from "./failure-key";

export type SetPasswordFailure = "admin_short" | "weak" | "same" | "refused" | "error";
export type SetPasswordResult = { ok: true } | { ok: false; reason: SetPasswordFailure };

/**
 * The only way to set a password. The database refuses any other (K5, design.md 6.1).
 *
 * `actorId` is the person themselves (own change) or the admin making a reset; the database checks
 * that. `role` is the role of the person whose password is set: admins need 12 characters (M1), and
 * that is checked here, before the approval, so a refused password ends no sessions.
 * The approval ends EVERY session of the person. Callers that reset someone else's password must also
 * call `drop_push_subscriptions` (task B.7).
 */
export async function setPassword(input: {
  actorId: string;
  userId: string;
  role: Role;
  password: string;
}): Promise<SetPasswordResult> {
  if (input.role === "admin" && !isAdminPassword(input.password)) return { ok: false, reason: "admin_short" };

  const admin = createAdminClient();
  const approved = await admin.rpc("approve_password_change", { p_actor: input.actorId, p_user_id: input.userId });
  if (approved.error) return { ok: false, reason: approved.error.message === "not_found" ? "refused" : "error" };

  const { error } = await admin.auth.admin.updateUserById(input.userId, { password: input.password });
  if (!error) return { ok: true };
  // Close the approval at once, so nobody holding the old password can use it through Auth (B.9).
  await admin.rpc("withdraw_password_change", { p_user_id: input.userId });
  const kind = authFailure(error);
  return { ok: false, reason: kind === "weak" ? "weak" : kind === "same" ? "same" : "error" };
}

export type ChangeOwnPasswordResult =
  | { ok: true; signedIn: boolean }
  | { ok: false; reason: SetPasswordFailure | "current_wrong" | "rate_limited" };

/**
 * A person's own change (R1.10, MC6): checks the current password by signing in with a client that
 * keeps nothing, sets the new one, then signs THIS device in again. Their other devices stay signed out,
 * because the approval ended every session. `signedIn` is false when that last step failed, and the
 * caller sends the person to the sign-in page.
 */
export async function changeOwnPassword(input: {
  id: string;
  role: Role;
  loginId: string;
  current: string;
  password: string;
}): Promise<ChangeOwnPasswordResult> {
  const email = loginEmail(input.loginId, loginEmailDomain());

  // Wrong current passwords count towards the same lockout as sign-in, so a signed-in session on a
  // shared phone can't be used to guess the password (B.9).
  const key = failureKey(input.loginId);
  const admin = createAdminClient();
  const blocked = await admin.rpc("sign_in_blocked", { p_key: key });
  if (blocked.error) return { ok: false, reason: "error" };
  if (blocked.data) return { ok: false, reason: "rate_limited" };

  const check = await (await createOneOffAuthClient()).signInWithPassword({ email, password: input.current });
  if (check.error) {
    const kind = authFailure(check.error);
    if (kind === "credentials") {
      await admin.rpc("note_sign_in_failure", { p_key: key });
      return { ok: false, reason: "current_wrong" };
    }
    return { ok: false, reason: kind === "rate_limited" ? "rate_limited" : "error" };
  }

  const set = await setPassword({ actorId: input.id, userId: input.id, role: input.role, password: input.password });
  const auth = await createAuthClient();
  if (!set.ok) {
    // A refusal before the approval left every session alone. After it, they have all ended, so this
    // device is signed in again with the password the person still has.
    if (set.reason !== "admin_short") await auth.signInWithPassword({ email, password: input.current });
    return set;
  }

  const again = await auth.signInWithPassword({ email, password: input.password });
  return { ok: true, signedIn: !again.error };
}
