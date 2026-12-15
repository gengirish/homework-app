"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import { requireRole } from "@/lib/auth/session";
import { id } from "@/lib/contracts/fields";
import { createGroupForm, editGroupForm, homeworkForm, homeworkIdForm } from "@/lib/contracts/homework";
import type { ActionResult } from "@/lib/contracts/result";
import { t } from "@/lib/copy";
import { failed, parseForm, type ActionState } from "@/lib/forms";
import { createClient } from "@/lib/supabase/server";

import { groupErrorText, isTakenName, publishErrorText, saveErrorText } from "./errors";

/**
 * Every action asks for the teacher role first. None of them decides who may do what: the database
 * does, and its refusals come back as texts from `errors.ts`.
 */

const archiveGroupForm = z.object({ groupId: id });

const taken = (): ActionResult => ({
  ok: false,
  message: t("teacher.homework_create.group_name_taken"),
  fields: { name: t("teacher.homework_create.group_name_taken") },
});

function refresh() {
  revalidatePath("/teacher/homework", "layout");
}

// Homework ---------------------------------------------------------------------------------------

/**
 * Creates or changes a draft, with all its targets, in one database call. Called straight from the
 * form (not through `useActionState`), because the form keeps what was typed and goes on to add the PDF.
 */
export async function saveHomework(form: FormData): Promise<ActionResult<{ id: string }>> {
  await requireRole("teacher");
  const input = parseForm(homeworkForm, form);
  if (!input.ok) return input;
  const { homeworkId, title, subjectId, instructions, deadline, maxMarks, targets } = input.data;
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("save_homework", {
    p_subject_id: subjectId,
    p_title: title,
    p_targets: targets,
    // Left out when empty: the function treats a missing value as nothing recorded.
    ...(homeworkId ? { p_homework_id: homeworkId } : {}),
    ...(instructions ? { p_instructions: instructions } : {}),
    ...(deadline ? { p_deadline: deadline } : {}),
    ...(maxMarks !== null ? { p_max_marks: maxMarks } : {}),
  });
  if (error || !data) return failed(error ? saveErrorText(error) : t("common.error_generic"));
  refresh();
  return { ok: true, data: { id: data } };
}

/** `count` is null when it was already published (a double tap): the person is taken to the published page. */
export async function publishHomework(form: FormData): Promise<ActionResult<{ count: number | null }>> {
  await requireRole("teacher");
  const input = parseForm(homeworkIdForm, form);
  if (!input.ok) return failed(t("common.not_available"));
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("publish_homework", { p_homework_id: input.data.homeworkId });
  if (error) {
    if (error.code === "P0001" && error.message.startsWith("already_published")) {
      return { ok: true, data: { count: null } };
    }
    return failed(publishErrorText(error));
  }
  // No revalidatePath here: it would draw the publish page again, which sends a published homework to its
  // own page, and that would race with the button going to the list. Every page reads fresh data anyway.
  return { ok: true, data: { count: data } };
}

export async function deleteDraft(_: ActionState, form: FormData): Promise<ActionResult> {
  await requireRole("teacher");
  const input = parseForm(homeworkIdForm, form);
  if (!input.ok) return failed(t("common.not_available"));
  const supabase = await createClient();
  // Zero rows (not yours, or already published) makes `.single()` fail, so it is never reported as done.
  const { error } = await supabase.from("homework").delete().eq("id", input.data.homeworkId).select("id").single();
  if (error) return failed(error.code === "PGRST116" ? t("common.not_available") : t("common.error_generic"));
  refresh();
  redirect("/teacher/homework?show=drafts&deleted=1");
}

// Groups -----------------------------------------------------------------------------------------

export async function createGroup(_: ActionState, form: FormData): Promise<ActionResult> {
  await requireRole("teacher");
  const input = parseForm(createGroupForm, form);
  if (!input.ok) return input;
  const { subjectId, name, studentIds } = input.data;
  const supabase = await createClient();
  const made = await supabase.from("groups").insert({ subject_id: subjectId, name }).select("id").single();
  if (made.error) return isTakenName(made.error) ? taken() : failed(groupErrorText(made.error));
  const groupId = made.data.id;
  const members = await supabase
    .from("group_members")
    .insert(studentIds.map((studentId) => ({ group_id: groupId, student_id: studentId })));
  if (members.error) {
    // No group is left behind with nobody in it.
    await supabase.from("groups").delete().eq("id", groupId);
    return failed(groupErrorText(members.error));
  }
  refresh();
  redirect("/teacher/homework/groups?saved=1");
}

/** Renames, then adds and removes only the members that differ. */
export async function updateGroup(_: ActionState, form: FormData): Promise<ActionResult> {
  await requireRole("teacher");
  const input = parseForm(editGroupForm, form);
  if (!input.ok) return input;
  const { groupId, name, studentIds } = input.data;
  const supabase = await createClient();
  const [group, current] = await Promise.all([
    supabase.from("groups").select("name, archived_at").eq("id", groupId).maybeSingle(),
    supabase.from("group_members").select("student_id").eq("group_id", groupId),
  ]);
  if (group.error || current.error) return failed(t("common.error_generic"));
  if (!group.data || group.data.archived_at) return failed(t("common.not_available"));

  if (group.data.name !== name) {
    const renamed = await supabase.from("groups").update({ name }).eq("id", groupId).select("id").single();
    if (renamed.error) return isTakenName(renamed.error) ? taken() : failed(groupErrorText(renamed.error));
  }
  const had = new Set(current.data.map((row) => row.student_id));
  const wanted = new Set(studentIds);
  const add = studentIds.filter((studentId) => !had.has(studentId));
  const remove = [...had].filter((studentId) => !wanted.has(studentId));
  if (add.length > 0) {
    const added = await supabase.from("group_members").insert(add.map((studentId) => ({ group_id: groupId, student_id: studentId })));
    if (added.error) return failed(groupErrorText(added.error));
  }
  if (remove.length > 0) {
    const removed = await supabase.from("group_members").delete().eq("group_id", groupId).in("student_id", remove);
    if (removed.error) return failed(groupErrorText(removed.error));
  }
  refresh();
  redirect("/teacher/homework/groups?saved=1");
}

/** A group is archived, not deleted, because a homework may still refer to it. */
export async function archiveGroup(_: ActionState, form: FormData): Promise<ActionResult> {
  await requireRole("teacher");
  const input = parseForm(archiveGroupForm, form);
  if (!input.ok) return failed(t("common.not_available"));
  const supabase = await createClient();
  const { error } = await supabase
    .from("groups")
    .update({ archived_at: new Date().toISOString() })
    .eq("id", input.data.groupId)
    .select("id")
    .single();
  if (error) return failed(error.code === "PGRST116" ? t("common.not_available") : t("common.error_generic"));
  refresh();
  redirect("/teacher/homework/groups?removed=1");
}
