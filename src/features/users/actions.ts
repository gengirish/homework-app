"use server";

import type { AuthError } from "@supabase/supabase-js";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import { requireRole } from "@/lib/auth/session";
import {
  consentForm,
  contactsForm,
  createUserForm,
  emailChangeForm,
  statusForm,
  temporaryPasswordForm,
  userForm,
  userNamesForm,
} from "@/lib/contracts/users";
import type { ActionResult } from "@/lib/contracts/result";
import { t } from "@/lib/copy";
import { errorText } from "@/lib/errors";
import { failed, parseForm, type ActionState } from "@/lib/forms";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

import { generateTemporaryPassword } from "./temporary-password";
import type { CreateDone, Done, PasswordDone } from "./types";

type Supabase = Awaited<ReturnType<typeof createClient>>;

const done = (message: string): { ok: true; data: Done } => ({ ok: true, data: { message } });
const refresh = (id?: string) => {
  revalidatePath("/admin/users");
  if (id) revalidatePath(`/admin/users/${id}`);
};

/** The temporary-password form has no password box: the server makes the password. */
const temporaryPasswordRequest = temporaryPasswordForm.omit({ password: true });

/** A missing row and one we may not read look the same (C38), so the person gets one text for both. */
async function readProfile(supabase: Supabase, id: string) {
  const { data, error } = await supabase
    .from("profiles")
    .select("id, role, full_name, first_name, status")
    .eq("id", id)
    .maybeSingle();
  return error ? ({ error: true } as const) : ({ error: false, profile: data } as const);
}

async function profileExists(supabase: Supabase, id: string): Promise<boolean | "unknown"> {
  const { data, error } = await supabase.from("profiles").select("id").eq("id", id).maybeSingle();
  if (error) return "unknown";
  return data !== null;
}

/** What the Auth admin API told us when it refused to make or invite a login. */
function loginErrorText(error: AuthError): string {
  const code = error.code ?? "";
  if (code === "email_exists" || code === "user_already_exists") return t("admin.users.create_error_exists");
  if (code === "email_address_invalid" || code === "validation_failed") return t("admin.users.create_error_email");
  if (code.includes("rate_limit")) return t("error.rate_limited");
  return t("common.error_generic");
}

async function adminUserFlags(supabase: Supabase, id: string) {
  const { data, error } = await supabase.rpc("admin_user_flags");
  if (error) return null;
  return data.find((row) => row.user_id === id) ?? null;
}

/** Not accepted yet: the invite is the only way in, and no password has been chosen. */
function invitePending(user: { email_confirmed_at?: string; last_sign_in_at?: string }): boolean {
  return !user.email_confirmed_at && !user.last_sign_in_at;
}

// Add a user -----------------------------------------------------------------------------------

export async function createUser(_: ActionState<CreateDone>, form: FormData): Promise<ActionState<CreateDone>> {
  const actor = await requireRole("admin");
  const input = parseForm(createUserForm, form);
  if (!input.ok) return input;
  const data = input.data;
  const supabase = await createClient();
  const admin = createAdminClient();
  const invite = data.firstPassword === "invite";
  const isStudent = data.role === "student";

  // A student's address is in student_contacts. If it is there, stop before Auth can touch that person.
  const taken = await supabase.from("student_contacts").select("student_id").eq("email", data.email).limit(1);
  if (taken.error) return failed();
  if (taken.data.length > 0) return failed(t("admin.users.create_error_exists"));

  // 1. The login. The email template greets with first_name, so that is all we put in the metadata.
  const password = invite ? undefined : generateTemporaryPassword();
  const login = invite
    ? await admin.auth.admin.inviteUserByEmail(data.email, { data: { first_name: data.firstName } })
    : await admin.auth.admin.createUser({
        email: data.email,
        password,
        email_confirm: true,
        user_metadata: { first_name: data.firstName },
      });
  if (login.error || !login.data.user) return failed(login.error ? loginErrorText(login.error) : undefined);
  const userId = login.data.user.id;

  // An invite also succeeds for someone invited earlier who has not accepted. If they already have
  // a profile they are an existing person: change nothing and delete nothing.
  const existing = await profileExists(supabase, userId);
  if (existing === "unknown") return failed();
  if (existing) return failed(t("admin.users.create_error_exists"));

  // 2. The profile, and for a student the contact record.
  const records = await admin.rpc("create_user_records", {
    p_actor: actor.id,
    p_user_id: userId,
    p_role: data.role,
    p_full_name: data.fullName,
    p_first_name: data.firstName,
    p_contacts: isStudent
      ? {
          phone: data.phone,
          address: data.address,
          guardian_name: data.guardianName,
          guardian_phone: data.guardianPhone,
        }
      : null,
    p_email_deliverable: invite,
    p_must_change_password: !invite,
  });
  if (records.error) {
    // The login can do nothing without a profile. Delete it, but never one that has a profile.
    // If we can't tell, leave it: a login with no profile has no access either way.
    if ((await profileExists(supabase, userId)) === false) await admin.auth.admin.deleteUser(userId);
    return failed(t("admin.users.create_error_not_made"));
  }

  // 3. The invite goes in the audit log. The account is made either way, so a failure here isn't shown.
  if (invite) await supabase.rpc("log_admin_event", { p_action: "user.invite_sent", p_target_user: userId });

  // 4. The class. The account exists now, so a failure here is a warning, not a failure.
  let classMissing = false;
  if (isStudent && data.sectionId) {
    const moved = await supabase.rpc("move_student", {
      p_student_id: userId,
      p_to_section: data.sectionId,
      p_roll_number: data.rollNumber ?? undefined,
    });
    classMissing = Boolean(moved.error);
  }

  refresh();
  const made = t("admin.users.create_success", { name: data.fullName });
  const message = classMissing
    ? `${made} ${t("admin.users.create_class_missing", { name: data.fullName })}`
    : invite
      ? `${made} ${t("admin.users.invite_sent", { name: data.fullName })}`
      : made;
  return {
    ok: true,
    data: { message, userId, name: data.fullName, mode: invite ? "invite" : "temporary", password, classMissing },
  };
}

// Invites, resets, temporary passwords -----------------------------------------------------------

export async function resendInvite(_: ActionState<Done>, form: FormData): Promise<ActionState<Done>> {
  await requireRole("admin");
  const input = parseForm(userForm, form);
  if (!input.ok) return input;
  const supabase = await createClient();
  const found = await readProfile(supabase, input.data.userId);
  if (found.error) return failed();
  if (!found.profile) return failed(t("common.not_available"));
  const flags = await adminUserFlags(supabase, found.profile.id);
  if (!flags) return failed();
  if (!flags.email_deliverable) return failed(t("admin.users.error_no_mail"));

  const admin = createAdminClient();
  const auth = await admin.auth.admin.getUserById(found.profile.id);
  if (auth.error || !auth.data.user?.email) return failed();
  if (!invitePending(auth.data.user)) return failed(t("admin.users.invite_not_pending", { name: found.profile.full_name }));

  // A new invite cancels the old link.
  const sent = await admin.auth.admin.inviteUserByEmail(auth.data.user.email, {
    data: { first_name: found.profile.first_name },
  });
  if (sent.error) return failed(loginErrorText(sent.error));
  await supabase.rpc("log_admin_event", { p_action: "user.invite_sent", p_target_user: found.profile.id });
  refresh(found.profile.id);
  return done(t("admin.users.invite_sent", { name: found.profile.full_name }));
}

export async function sendPasswordReset(_: ActionState<Done>, form: FormData): Promise<ActionState<Done>> {
  await requireRole("admin");
  const input = parseForm(userForm, form);
  if (!input.ok) return input;
  const supabase = await createClient();
  const found = await readProfile(supabase, input.data.userId);
  if (found.error) return failed();
  if (!found.profile) return failed(t("common.not_available"));
  const flags = await adminUserFlags(supabase, found.profile.id);
  if (!flags) return failed();
  // R2.5: nothing is sent to an address that can't receive mail.
  if (!flags.email_deliverable) return failed(t("admin.users.error_no_mail"));

  const admin = createAdminClient();
  const auth = await admin.auth.admin.getUserById(found.profile.id);
  if (auth.error || !auth.data.user?.email) return failed();
  const name = found.profile.full_name;
  if (invitePending(auth.data.user)) return failed(t("admin.users.reset_invite_pending", { name: name }));

  const sent = await admin.auth.resetPasswordForEmail(auth.data.user.email);
  if (sent.error) return failed(loginErrorText(sent.error));
  return done(t("admin.users.reset_sent", { name: name }));
}

export async function setTemporaryPassword(
  _: ActionState<PasswordDone>,
  form: FormData,
): Promise<ActionState<PasswordDone>> {
  const actor = await requireRole("admin");
  const input = parseForm(temporaryPasswordRequest, form);
  if (!input.ok) return input;
  // The person is locked out until they choose a new password, and an admin must not lock themselves out.
  if (input.data.userId === actor.id) return failed(t("admin.users.temp_password_error_own"));
  const supabase = await createClient();
  const found = await readProfile(supabase, input.data.userId);
  if (found.error) return failed();
  if (!found.profile) return failed(t("common.not_available"));
  const name = found.profile.full_name;
  const admin = createAdminClient();
  const password = generateTemporaryPassword();

  // First the flag, so that there is never a moment when this password gives access.
  const flagged = await admin.rpc("require_password_change", {
    p_actor: actor.id,
    p_user_id: found.profile.id,
    p_email_deliverable: input.data.cannotReceiveMail ? false : undefined,
  });
  if (flagged.error) return failed(errorText(flagged.error));

  // Setting a password through the Auth admin API ends all of the person's sessions.
  const changed = await admin.auth.admin.updateUserById(found.profile.id, {
    password,
    // Someone who never used their invite has an unconfirmed address, and Auth would refuse this password.
    email_confirm: true,
  });
  if (changed.error) return failed(t("admin.users.temp_password_error", { name: name }));

  refresh(found.profile.id);
  return { ok: true, data: { message: t("admin.users.temp_password_success", { name }), password } };
}

// Login email ------------------------------------------------------------------------------------

export async function changeLoginEmail(_: ActionState<Done>, form: FormData): Promise<ActionState<Done>> {
  const actor = await requireRole("admin");
  const input = parseForm(emailChangeForm, form);
  if (!input.ok) return input;
  const supabase = await createClient();
  const found = await readProfile(supabase, input.data.userId);
  if (found.error) return failed();
  if (!found.profile) return failed(t("common.not_available"));
  const admin = createAdminClient();

  // The database refuses any email change that has no approval, even one from the Auth server itself (C33).
  const approved = await admin.rpc("approve_email_change", {
    p_actor: actor.id,
    p_user_id: found.profile.id,
    p_new_email: input.data.email,
  });
  if (approved.error) return failed(errorText(approved.error));

  const changed = await admin.auth.admin.updateUserById(found.profile.id, {
    email: input.data.email,
    email_confirm: true,
  });
  if (changed.error) {
    const error = changed.error;
    if (error.code === "email_exists") return failed(t("admin.users.create_error_exists"));
    // Our trigger's refusal reaches us as a failed call with status 500 and no code.
    if (!error.code && (error.status === 500 || error.name === "AuthRetryableFetchError")) {
      return failed(t("admin.users.email_change_refused"));
    }
    return failed();
  }
  // The trigger has copied a student's new address to student_contacts. Addresses are never logged.
  refresh(found.profile.id);
  return done(t("admin.users.email_change_success", { name: found.profile.full_name }));
}

// Names, contacts, consent -----------------------------------------------------------------------

export async function renameUser(_: ActionState<Done>, form: FormData): Promise<ActionState<Done>> {
  await requireRole("admin");
  const input = parseForm(userNamesForm, form);
  if (!input.ok) return input;
  const supabase = await createClient();
  const { error } = await supabase
    .from("profiles")
    .update({ full_name: input.data.fullName, first_name: input.data.firstName })
    .eq("id", input.data.userId)
    .select("id")
    .single();
  if (error) return failed(t("admin.users.save_error"));
  refresh(input.data.userId);
  return done(t("admin.users.save_success"));
}

export async function saveContacts(_: ActionState<Done>, form: FormData): Promise<ActionState<Done>> {
  await requireRole("admin");
  const input = parseForm(contactsForm, form);
  if (!input.ok) return input;
  const supabase = await createClient();
  const { error } = await supabase
    .from("student_contacts")
    .update({
      phone: input.data.phone,
      address: input.data.address,
      guardian_name: input.data.guardianName,
      guardian_phone: input.data.guardianPhone,
    })
    .eq("student_id", input.data.studentId)
    .select("student_id")
    .single();
  if (error) {
    // 23514 is a check in the database: with alerts on, the guardian's number can't be removed.
    if (error.code === "23514") return failed(t("admin.users.error_phone_in_use"));
    return failed(t("admin.users.save_error"));
  }
  refresh(input.data.studentId);
  return done(t("admin.users.save_success"));
}

export async function saveConsent(_: ActionState<Done>, form: FormData): Promise<ActionState<Done>> {
  await requireRole("admin");
  const input = parseForm(consentForm, form);
  if (!input.ok) return input;
  const supabase = await createClient();
  const { error } = await supabase.rpc("set_guardian_consent", {
    p_student_id: input.data.studentId,
    p_given: input.data.given,
    p_method: input.data.method,
    p_language: input.data.language,
    p_opt_in: input.data.optIn,
  });
  if (error) return failed(errorText(error, { phone_required: "admin.users.error_phone_required" }));
  refresh(input.data.studentId);
  return done(t("admin.users.save_success"));
}

// Status -----------------------------------------------------------------------------------------

async function applyStatus(input: z.output<typeof statusForm>): Promise<ActionResult<Done>> {
  const supabase = await createClient();
  const found = await readProfile(supabase, input.userId);
  if (found.error) return failed();
  if (!found.profile) return failed(t("common.not_available"));
  // Not banned in Auth (F3): profiles.status alone blocks them, on their very next request.
  const { error } = await supabase.rpc("set_user_status", {
    p_user_id: input.userId,
    p_status: input.status,
    p_reason: input.reason ?? undefined,
  });
  if (error) return failed(errorText(error));
  refresh(input.userId);
  const key =
    input.status === "suspended"
      ? "admin.users.suspend_success"
      : input.status === "deactivated"
        ? "admin.users.deactivate_success"
        : "admin.users.unsuspend_success";
  return done(t(key, { name: found.profile.full_name }));
}

/** From the Pause and Close pages. On success, goes to the person's page, which says what happened. */
export async function changeStatus(_: ActionState<Done>, form: FormData): Promise<ActionState<Done>> {
  await requireRole("admin");
  const input = parseForm(statusForm, form);
  if (!input.ok) return input;
  const result = await applyStatus(input.data);
  if (!result.ok) return result;
  redirect(`/admin/users/${input.data.userId}?done=${input.data.status}`);
}

/** The Turn back on button, in the list and on the person's page. Stays where it is. */
export async function turnBackOn(_: ActionState<Done>, form: FormData): Promise<ActionState<Done>> {
  await requireRole("admin");
  const input = parseForm(userForm, form);
  if (!input.ok) return input;
  return applyStatus({ userId: input.data.userId, status: "active", reason: null });
}
