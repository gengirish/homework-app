"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import { requireRole } from "@/lib/auth/session";
import { id } from "@/lib/contracts/fields";
import {
  addMembersForm,
  archiveForm,
  classForm,
  editGroupForm,
  groupForm,
  removeMemberForm,
  restoreForm,
  subjectForm,
} from "@/lib/contracts/groups";
import type { ActionResult } from "@/lib/contracts/result";
import { t } from "@/lib/copy";
import { failed, parseForm, type ActionState } from "@/lib/forms";
import { createClient } from "@/lib/supabase/server";

import { failText } from "./errors";
import { labelTexts } from "./texts";

type Failure = Extract<ActionResult, { ok: false }>;

/** Every Groups page shows something these change, so they are all read again. */
const refresh = () => revalidatePath("/admin/groups", "layout");

/** Creates the group, then goes to the page that adds its members. */
export async function createGroup(_: ActionState, form: FormData): Promise<ActionResult> {
  await requireRole("admin");
  const input = parseForm(groupForm, form);
  if (!input.ok) return input;
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("create_group", {
    p_name: input.data.name,
    p_subject_id: input.data.subjectId,
    p_class_id: input.data.classId,
  });
  if (error || !data) return groupFailure(error, "agroups.form.err.save");
  refresh();
  redirect(`/admin/groups/${data}/add?done=created`);
}

export async function updateGroup(_: ActionState, form: FormData): Promise<ActionResult> {
  await requireRole("admin");
  const input = parseForm(editGroupForm, form);
  if (!input.ok) return input;
  const supabase = await createClient();
  const { error } = await supabase.rpc("update_group", {
    p_group_id: input.data.groupId,
    p_name: input.data.name,
    p_subject_id: input.data.subjectId,
    p_class_id: input.data.classId,
  });
  if (error) return groupFailure(error, "agroups.form.err.save");
  refresh();
  return { ok: true, data: undefined };
}

/** A taken name is a mistake in the name box, so it is shown there. */
function groupFailure(error: { code?: string; message: string } | null, fallback: "agroups.form.err.save"): Failure {
  if (!error) return failed(t(fallback));
  const message = failText(error, fallback);
  return message === t("agroups.form.err.name_taken")
    ? { ok: false, message, fields: { name: message } }
    : { ok: false, message };
}

/**
 * Adds the people picked and the parents still ticked. "Students only" sends no parents at all, whatever
 * is ticked (MC16).
 */
export async function addMembers(_: ActionState, form: FormData): Promise<ActionResult> {
  await requireRole("admin");
  const studentsOnly = form.get("mode") === "students_only";
  const input = parseForm(addMembersForm, form);
  if (!input.ok) return input;
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("add_members", {
    p_group_id: input.data.groupId,
    p_person_ids: input.data.personIds,
    p_parent_ids: studentsOnly ? [] : input.data.parentIds,
  });
  if (error) {
    return failed(
      failText(error, "agroups.members.add_err", {
        not_allowed: "agroups.members.add_err",
        group_archived: "agroups.members.add_err_archived",
      }),
    );
  }
  refresh();
  const added = data.filter((row) => row.added);
  const who = added.length === 1 ? `&who=${added[0]?.person_id}` : "";
  redirect(`/admin/groups/${input.data.groupId}?done=added&n=${added.length}${who}`);
}

/** Removes the member and the parents still ticked. The database ends their access in the same step. */
export async function removeMember(_: ActionState, form: FormData): Promise<ActionResult> {
  await requireRole("admin");
  const input = parseForm(removeMemberForm, form);
  if (!input.ok) return input;
  const supabase = await createClient();
  const { error } = await supabase.rpc("remove_member", {
    p_group_id: input.data.groupId,
    p_person_id: input.data.personId,
    p_parent_ids: input.data.parentIds,
  });
  if (error) return failed(failText(error, "agroups.members.remove_err", { not_allowed: "agroups.members.remove_err" }));
  refresh();
  redirect(`/admin/groups/${input.data.groupId}?done=removed&who=${input.data.personId}`);
}

export async function archiveGroup(_: ActionState, form: FormData): Promise<ActionResult> {
  await requireRole("admin");
  const input = parseForm(archiveForm, form);
  if (!input.ok) return input;
  const supabase = await createClient();
  const { error } = await supabase.rpc("archive_group", {
    p_group_id: input.data.groupId,
    ...(input.data.reason ? { p_reason: input.data.reason } : {}),
  });
  if (error) return failed(failText(error, "agroups.archive.err"));
  refresh();
  redirect(`/admin/groups?done=archived&g=${input.data.groupId}`);
}

export async function restoreGroup(_: ActionState, form: FormData): Promise<ActionResult> {
  await requireRole("admin");
  const input = parseForm(restoreForm, form);
  if (!input.ok) return input;
  const supabase = await createClient();
  const { error } = await supabase.rpc("restore_group", { p_group_id: input.data.groupId });
  if (error) return failed(failText(error, "agroups.restore.err"));
  refresh();
  redirect(`/admin/groups?done=restored&g=${input.data.groupId}`);
}

// Labels (R3.2): written directly under row policies, admins only ---------------------------------

type Table = "subjects" | "classes";

function labelFailure(error: { code?: string; message: string }): Failure {
  // 23505 is a name that is already used (a unique index); in_use comes from the archive guard.
  if (error.code === "23505") return { ok: false, message: labelTexts.taken, fields: { name: labelTexts.taken } };
  if (error.message.startsWith("in_use")) return { ok: false, message: labelTexts.inUse };
  return failed(failText(error, "err.generic"));
}

async function createLabel(table: Table, values: { name: string; academic_year?: string }): Promise<ActionResult> {
  const supabase = await createClient();
  const { error } =
    table === "subjects"
      ? await supabase.from("subjects").insert({ name: values.name }).select("id").single()
      : await supabase
          .from("classes")
          .insert({ name: values.name, academic_year: values.academic_year ?? "" })
          .select("id")
          .single();
  if (error) return labelFailure(error);
  refresh();
  return { ok: true, data: undefined };
}

async function changeLabel(
  table: Table,
  labelId: string,
  values: { name?: string; academic_year?: string; archived_at?: string | null },
): Promise<ActionResult> {
  const supabase = await createClient();
  const { error } =
    table === "subjects"
      ? await supabase
          .from("subjects")
          .update({ name: values.name, archived_at: values.archived_at })
          .eq("id", labelId)
          .select("id")
          .single()
      : await supabase.from("classes").update(values).eq("id", labelId).select("id").single();
  if (error) return labelFailure(error);
  refresh();
  return { ok: true, data: undefined };
}

export async function createSubject(_: ActionState, form: FormData): Promise<ActionResult> {
  await requireRole("admin");
  const input = parseForm(subjectForm, form);
  if (!input.ok) return input;
  return createLabel("subjects", { name: input.data.name });
}

export async function createClass(_: ActionState, form: FormData): Promise<ActionResult> {
  await requireRole("admin");
  const input = parseForm(classForm, form);
  if (!input.ok) return input;
  return createLabel("classes", { name: input.data.name, academic_year: input.data.academicYear });
}

export async function renameSubject(_: ActionState, form: FormData): Promise<ActionResult> {
  await requireRole("admin");
  const input = parseForm(subjectForm.extend({ labelId: id }), form);
  if (!input.ok) return input;
  return changeLabel("subjects", input.data.labelId, { name: input.data.name });
}

export async function renameClass(_: ActionState, form: FormData): Promise<ActionResult> {
  await requireRole("admin");
  const input = parseForm(classForm.extend({ labelId: id }), form);
  if (!input.ok) return input;
  return changeLabel("classes", input.data.labelId, { name: input.data.name, academic_year: input.data.academicYear });
}

const archiveLabelForm = z.object({ labelId: id, archive: z.enum(["yes", "no"]) });

/** The archive time is the server's; the table has no database function for it. */
export async function setSubjectArchived(_: ActionState, form: FormData): Promise<ActionResult> {
  await requireRole("admin");
  const input = parseForm(archiveLabelForm, form);
  if (!input.ok) return input;
  return changeLabel("subjects", input.data.labelId, {
    archived_at: input.data.archive === "yes" ? new Date().toISOString() : null,
  });
}

export async function setClassArchived(_: ActionState, form: FormData): Promise<ActionResult> {
  await requireRole("admin");
  const input = parseForm(archiveLabelForm, form);
  if (!input.ok) return input;
  return changeLabel("classes", input.data.labelId, {
    archived_at: input.data.archive === "yes" ? new Date().toISOString() : null,
  });
}
