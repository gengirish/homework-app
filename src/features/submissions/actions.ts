"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { getUploadLimits } from "@/features/files/queries";
import { requireRole } from "@/lib/auth/session";
import { id } from "@/lib/contracts/fields";
import type { ActionResult } from "@/lib/contracts/result";
import { removeFileForm, submitForm } from "@/lib/contracts/submissions";
import { t } from "@/lib/copy";
import { errorCode, errorText } from "@/lib/errors";
import { failed, type ActionState } from "@/lib/forms";
import { createClient } from "@/lib/supabase/server";

/** This screen's own wording for the codes `submit_submission` raises (docs/copy/ui-copy.md). */
const submitWording = {
  already_submitted: "student.homework.submit_error_already",
  no_files: "student.homework.submit_disabled_no_files",
  too_many_files: "student.homework.error_too_many_files",
  file_missing: "student.homework.submit_error_file_missing",
  not_found: "student.homework.submit_error",
} as const;

export type HandedIn = { alreadyHandedIn: boolean };

async function maxCount(): Promise<number | string> {
  try {
    return (await getUploadLimits()).maxFiles;
  } catch {
    return "";
  }
}

/**
 * Hands the draft in. No time of any kind is sent: the database stamps it (rule 5). A second call
 * on work that is already handed in is not a failure for the person, so it says so and the screen
 * shows the locked page.
 */
export async function submitWork(input: { submissionId: string }): Promise<ActionResult<HandedIn>> {
  await requireRole("student");
  const parsed = submitForm.safeParse(input);
  if (!parsed.success) return failed(t("student.homework.submit_error"));

  const supabase = await createClient();
  const { error } = await supabase.rpc("submit_submission", { p_submission_id: parsed.data.submissionId });
  if (error) {
    const code = errorCode(error);
    if (code === "already_submitted") return { ok: true, data: { alreadyHandedIn: true } };
    if (!code) return failed(t("student.homework.submit_error"));
    return failed(errorText(error, submitWording, code === "too_many_files" ? { max_count: await maxCount() } : {}));
  }
  revalidatePath("/student", "layout");
  return { ok: true, data: { alreadyHandedIn: false } };
}

/** Removes one file from the open draft. The stored object stays: a later sweep removes it. */
export async function removeFile(homeworkId: string, _: ActionState, form: FormData): Promise<ActionResult> {
  await requireRole("student");
  const home = id.safeParse(homeworkId);
  const parsed = removeFileForm.safeParse({ fileId: form.get("fileId") });
  if (!home.success || !parsed.success) return failed(t("common.not_available"));

  const supabase = await createClient();
  const { error } = await supabase.from("submission_files").delete().eq("id", parsed.data.fileId).select("id").single();
  // A locked version, or a file that is not theirs, changes no row: that is the refusal.
  if (error) return failed(t("common.not_available"));
  revalidatePath(`/student/homework/${home.data}`);
  redirect(`/student/homework/${home.data}`);
}
