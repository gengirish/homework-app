"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { requireRole } from "@/lib/auth/session";
import {
  createPersonForm,
  editPersonForm,
  leadForm,
  linkForm,
  loginChangeForm,
  resetPasswordForm,
  statusForm,
} from "@/lib/contracts/people";
import { isAdminPassword, loginEmail } from "@/lib/contracts/fields";
import type { ActionResult } from "@/lib/contracts/result";
import { t } from "@/lib/copy";
import { errorCode, errorText } from "@/lib/errors";
import { failed, parseForm, type ActionState } from "@/lib/forms";
import { loginEmailDomain } from "@/lib/server-env";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

import { showLogin } from "./format";
import { getPeople, getPerson } from "./queries";
import { canEditNames, canManage, isSelf } from "./rules";
import { looksLikeNumber, matchesSearch } from "./search";
import type { Created, PasswordReset } from "./types";

const PEOPLE = "/admin/people";

/** Auth says the address exists when the login ID is taken. Same answer to the admin as the database gives. */
function authSaysTaken(error: { code?: string; status?: number } | null): boolean {
  return error?.code === "email_exists" || error?.code === "user_already_exists";
}

const phoneTaken = (): ActionResult<never> => ({
  ok: false,
  message: t("people.form.err.phone_taken"),
  fields: { phone: t("people.form.err.phone_taken") },
});

const fieldError = (field: string, message: string): ActionResult<never> => ({
  ok: false,
  message,
  fields: { [field]: message },
});

const gone = (): ActionResult<never> => failed(t("err.not_available"));

// Create ----------------------------------------------------------------------------------------

/**
 * Makes the login, then the records, in that order (design 6.2). If the records fail, the login is
 * deleted again, so nothing is left that could reach data (R2.5). The password goes back once, to the
 * form's own state, and nowhere else.
 */
export async function createPerson(_: ActionState<Created>, form: FormData): Promise<ActionResult<Created>> {
  const account = await requireRole("admin");
  const input = parseForm(createPersonForm, form);
  if (!input.ok) return input;
  const { role, fullName, displayName, email, password, phone, suffix, loginId, studentIds } = input.data;
  const isLead = input.data.isLead && role === "admin";

  // Only a lead makes an admin or a lead. The database checks this again.
  if ((role === "admin" || isLead) && !account.is_lead) return fieldError("role", t("people.form.err.role_not_allowed"));
  if (role === "admin" && !isAdminPassword(password)) return fieldError("password", t("people.form.password.admin_rule"));

  const admin = createAdminClient();
  const made = await admin.auth.admin.createUser({
    email: loginEmail(loginId, loginEmailDomain()),
    password,
    email_confirm: true,
  });
  if (made.error || !made.data.user) return authSaysTaken(made.error) ? phoneTaken() : failed(t("people.form.err.save"));
  const userId = made.data.user.id;

  const records = await admin.rpc("create_user_records", {
    p_actor: account.id,
    p_user_id: userId,
    p_role: role,
    p_full_name: fullName,
    p_display_name: displayName,
    p_is_lead: isLead,
    p_phone: phone,
    // The database takes null for "none"; the generated types don't say so.
    p_login_suffix: suffix as string,
    p_email: email as string,
  });
  if (records.error) {
    // A login with no profile has no access, so even if this fails the person can reach nothing.
    await admin.auth.admin.deleteUser(userId);
    const code = errorCode(records.error);
    if (code === "phone_taken") return phoneTaken();
    return failed(
      errorText(records.error, { not_allowed: "people.form.err.role_not_allowed", invalid_value: "people.form.err.save" }),
    );
  }

  let linkFailed = 0;
  if (role === "parent" && studentIds.length > 0) {
    const supabase = await createClient();
    for (const studentId of studentIds) {
      const linked = await supabase.rpc("link_parent", { p_parent_id: userId, p_student_id: studentId });
      if (linked.error) linkFailed += 1;
    }
  }

  revalidatePath(PEOPLE);
  return { ok: true, data: { personId: userId, name: displayName, role, phoneShown: showLogin(phone, suffix), password, linkFailed } };
}

// Edit names and email ----------------------------------------------------------------------------

export async function editPerson(_: ActionState, form: FormData): Promise<ActionResult> {
  const account = await requireRole("admin");
  const input = parseForm(editPersonForm, form);
  if (!input.ok) return input;
  const { personId, fullName, displayName, email } = input.data;

  const person = await getPerson(personId);
  if (!person || !canEditNames(account, person)) return gone();

  const supabase = await createClient();
  const names = await supabase
    .from("profiles")
    .update({ full_name: fullName, display_name: displayName })
    .eq("id", personId)
    .select("id")
    .single();
  if (names.error) return failed(t("people.form.err.save"));

  // Only a lead changes an admin's email; for a coordinator's own row the box is switched off.
  if (canManage(account, person) && email !== (person.email || null)) {
    const contact = await supabase.from("person_contacts").update({ email }).eq("person_id", personId).select("person_id").single();
    if (contact.error) return failed(t("people.form.err.save"));
  }

  revalidatePath(PEOPLE);
  revalidatePath(`${PEOPLE}/${personId}`);
  return { ok: true, data: undefined };
}

// Login ID --------------------------------------------------------------------------------------

/**
 * Approves the change in the database, then changes the Auth address. The database trigger ends
 * every session of that login (R2.8, MC8). Lands on the person's page.
 */
export async function changeLoginId(_: ActionState, form: FormData): Promise<ActionResult> {
  const account = await requireRole("admin");
  const input = parseForm(loginChangeForm, form);
  if (!input.ok) return input;
  const { personId, phone, suffix, loginId } = input.data;

  const person = await getPerson(personId);
  if (!person || !canManage(account, person)) return gone();

  const admin = createAdminClient();
  const approved = await admin.rpc("approve_login_change", {
    p_actor: account.id,
    p_user_id: personId,
    p_new_phone: phone,
    p_new_suffix: suffix as string,
  });
  if (approved.error) {
    return errorCode(approved.error) === "phone_taken" ? phoneTaken() : failed(errorText(approved.error));
  }

  const changed = await admin.auth.admin.updateUserById(personId, { email: loginEmail(loginId, loginEmailDomain()) });
  if (changed.error) return authSaysTaken(changed.error) ? phoneTaken() : failed(t("people.form.err.save"));

  revalidatePath(PEOPLE);
  redirect(`${PEOPLE}/${personId}?done=login`);
}

// Password --------------------------------------------------------------------------------------

/**
 * approve_password_change first (it ends their sessions and allows one change), then the new
 * password, then their push subscriptions go, so a lost phone stops showing previews (R2.6, MC7).
 * The password goes back once, to the form's own state.
 */
export async function resetPassword(_: ActionState<PasswordReset>, form: FormData): Promise<ActionResult<PasswordReset>> {
  const account = await requireRole("admin");
  const input = parseForm(resetPasswordForm, form);
  if (!input.ok) return input;
  const { personId, password } = input.data;

  const person = await getPerson(personId);
  if (!person) return gone();
  if (isSelf(account, person)) return failed(t("people.reset.err_own"));
  if (!canManage(account, person)) return failed(t("people.reset.err_admin_by_coordinator"));
  if (person.role === "admin" && !isAdminPassword(password)) return fieldError("password", t("people.form.password.admin_rule"));

  const admin = createAdminClient();
  const approved = await admin.rpc("approve_password_change", { p_actor: account.id, p_user_id: personId });
  if (approved.error) return failed(t("people.reset.err"));

  const changed = await admin.auth.admin.updateUserById(personId, { password });
  if (changed.error) {
    // Close the approval at once, so nobody holding the old password can use it through Auth (B.9).
    await admin.rpc("withdraw_password_change", { p_user_id: personId });
    return failed(t("people.reset.err"));
  }

  const dropped = await admin.rpc("drop_push_subscriptions", { p_actor: account.id, p_user_id: personId });
  // The old password is already dead. Asking the admin to reset again is safe and finishes the job.
  if (dropped.error) return failed(t("people.reset.err"));

  revalidatePath(`${PEOPLE}/${personId}`);
  return { ok: true, data: { personId, name: person.display_name, password } };
}

// Status ----------------------------------------------------------------------------------------

/** Suspend, deactivate or switch back on. set_user_status ends their sessions in the same transaction (rule 8). */
export async function changeStatus(_: ActionState, form: FormData): Promise<ActionResult> {
  const account = await requireRole("admin");
  const input = parseForm(statusForm, form);
  if (!input.ok) return input;
  const { personId, status, reason } = input.data;

  const person = await getPerson(personId);
  if (!person) return gone();
  const own = status === "deactivated" ? "people.deactivate.err_self" : "people.suspend.err_self";
  if (isSelf(account, person)) return failed(t(own));
  if (!canManage(account, person)) return failed(t("people.suspend.err_lead"));

  const supabase = await createClient();
  const { error } = await supabase.rpc("set_user_status", {
    p_user_id: personId,
    p_status: status,
    p_reason: reason ?? undefined,
  });
  if (error) {
    const fallback = status === "deactivated" ? "people.deactivate.err" : "people.suspend.err";
    return failed(errorText(error, { not_allowed: fallback, invalid_value: fallback }));
  }

  revalidatePath(PEOPLE);
  redirect(`${PEOPLE}/${personId}?done=${status}`);
}

// Lead ------------------------------------------------------------------------------------------

export async function changeLead(_: ActionState, form: FormData): Promise<ActionResult> {
  const account = await requireRole("admin");
  const input = parseForm(leadForm, form);
  if (!input.ok) return input;
  const { personId, isLead } = input.data;

  if (!account.is_lead) return failed(t("people.admin.err_lead_only"));
  const person = await getPerson(personId);
  if (!person || person.role !== "admin") return gone();

  const supabase = await createClient();
  const { error } = await supabase.rpc("set_lead", { p_user_id: personId, p_is_lead: isLead });
  if (error) return failed(errorText(error, { not_allowed: "people.admin.err_last_lead" }));

  revalidatePath(PEOPLE);
  redirect(`${PEOPLE}/${personId}?done=${isLead ? "lead" : "unlead"}`);
}

// Parents and students ----------------------------------------------------------------------------

export async function linkStudent(_: ActionState, form: FormData): Promise<ActionResult> {
  await requireRole("admin");
  const input = parseForm(linkForm, form);
  if (!input.ok) return input;
  const supabase = await createClient();
  const { error } = await supabase.rpc("link_parent", {
    p_parent_id: input.data.parentId,
    p_student_id: input.data.studentId,
  });
  if (error) return failed(errorText(error, { not_allowed: "people.link.err_not_parent", invalid_value: "people.link.err" }));
  revalidatePath(`${PEOPLE}/${input.data.parentId}`);
  revalidatePath(`${PEOPLE}/${input.data.studentId}`);
  revalidatePath(PEOPLE);
  return { ok: true, data: undefined };
}

export async function unlinkStudent(_: ActionState, form: FormData): Promise<ActionResult> {
  await requireRole("admin");
  const input = parseForm(linkForm, form);
  if (!input.ok) return input;
  const supabase = await createClient();
  const { error } = await supabase.rpc("unlink_parent", {
    p_parent_id: input.data.parentId,
    p_student_id: input.data.studentId,
  });
  if (error) return failed(errorText(error, { invalid_value: "people.link.err" }));
  revalidatePath(`${PEOPLE}/${input.data.parentId}`);
  revalidatePath(`${PEOPLE}/${input.data.studentId}`);
  revalidatePath(PEOPLE);
  return { ok: true, data: undefined };
}

// Search ----------------------------------------------------------------------------------------

/**
 * The search form. A name goes in the address bar; anything that looks like a number does not
 * (rule 2): the people it found go there instead, as ids.
 */
export async function searchPeople(form: FormData): Promise<void> {
  await requireRole("admin");
  const q = String(form.get("q") ?? "").trim().slice(0, 100);
  const role = String(form.get("role") ?? "");
  const status = String(form.get("status") ?? "");
  const params = new URLSearchParams();
  if (role) params.set("role", role);
  if (status) params.set("status", status);
  if (q && looksLikeNumber(q)) {
    const found = (await getPeople()).filter((person) => matchesSearch(person, q)).slice(0, 50);
    params.set("ids", found.map((person) => person.person_id).join(","));
  } else if (q) {
    params.set("q", q);
  }
  redirect(params.size > 0 ? `${PEOPLE}?${params}` : PEOPLE);
}
