"use server";

import { revalidatePath } from "next/cache";

import { requireRole } from "@/lib/auth/session";
import {
  archiveForm,
  assignForm,
  classForm,
  endAssignmentForm,
  moveStudentForm,
  reassignHomeworkForm,
  replaceTeacherForm,
  sectionForm,
  subjectForm,
  transferForm,
} from "@/lib/contracts/allocation";
import type { ActionResult } from "@/lib/contracts/result";
import { t } from "@/lib/copy";
import { failed, parseForm, type ActionState } from "@/lib/forms";
import { createClient } from "@/lib/supabase/server";

import { allocationErrorText, duplicateNameText, isUniqueViolation } from "./errors";
import { leftText } from "./texts";

/** What a finished action tells the screen. `warning` is a second line shown beside the message. */
export type Done = { message: string; warning?: string };
export type AllocationState = ActionState<Done>;
type Result = ActionResult<Done>;

type Client = Awaited<ReturnType<typeof createClient>>;

const done = (message: string, warning?: string): Result => ({ ok: true, data: { message, warning } });

/** The allocation screens all show the same lists, so any change refreshes them together. */
function refresh() {
  revalidatePath("/admin/classes", "layout");
}

async function nameOf(supabase: Client, id: string, fallback: string): Promise<string> {
  const { data } = await supabase.from("profiles").select("full_name").eq("id", id).maybeSingle();
  return data?.full_name ?? fallback;
}

/** "Moved" and "left" from the functions that return both. */
function counts(rows: { moved: number; left_without_teacher: number }[] | null) {
  const row = rows?.[0];
  return { moved: row?.moved ?? 0, left: row?.left_without_teacher ?? 0 };
}

const duplicate = (kind: "class" | "section" | "subject"): Result => ({
  ok: false,
  message: duplicateNameText(kind),
  fields: { name: duplicateNameText(kind) },
});

// Classes, sections, subjects -------------------------------------------------------------------

export async function createClass(_: AllocationState, form: FormData): Promise<Result> {
  await requireRole("admin");
  const input = parseForm(classForm, form);
  if (!input.ok) return input;
  const supabase = await createClient();
  const { error } = await supabase
    .from("classes")
    .insert({ name: input.data.name, academic_year: input.data.academicYear })
    .select("id")
    .single();
  if (error) return isUniqueViolation(error) ? duplicate("class") : failed(allocationErrorText("create", error));
  refresh();
  return done(`${input.data.name} was added.`);
}

export async function createSection(_: AllocationState, form: FormData): Promise<Result> {
  await requireRole("admin");
  const input = parseForm(sectionForm, form);
  if (!input.ok) return input;
  const supabase = await createClient();
  const { error } = await supabase
    .from("sections")
    .insert({ class_id: input.data.classId, name: input.data.name })
    .select("id")
    .single();
  if (error) return isUniqueViolation(error) ? duplicate("section") : failed(allocationErrorText("create", error));
  refresh();
  return done(`Section ${input.data.name} was added.`);
}

export async function createSubject(_: AllocationState, form: FormData): Promise<Result> {
  await requireRole("admin");
  const input = parseForm(subjectForm, form);
  if (!input.ok) return input;
  const supabase = await createClient();
  const { error } = await supabase.from("subjects").insert({ name: input.data.name }).select("id").single();
  if (error) return isUniqueViolation(error) ? duplicate("subject") : failed(allocationErrorText("create", error));
  refresh();
  return done(`${input.data.name} was added.`);
}

/** Archive or bring back. Nothing is ever deleted. */
export async function setArchived(_: AllocationState, form: FormData): Promise<Result> {
  await requireRole("admin");
  const input = parseForm(archiveForm, form);
  if (!input.ok) return input;
  const { kind, id, archived } = input.data;
  const table = ({ class: "classes", section: "sections", subject: "subjects" } as const)[kind];
  const supabase = await createClient();
  const { error } = await supabase
    .from(table)
    .update({ archived_at: archived ? new Date().toISOString() : null })
    .eq("id", id)
    .select("id")
    .single();
  if (error) return failed(allocationErrorText("archive", error));
  refresh();
  return done(archived ? "Archived. It is hidden, and its history is kept." : "Brought back.");
}

// Assignments ------------------------------------------------------------------------------------

async function targetName(
  supabase: Client,
  data: { classId: string | null; sectionId: string | null; studentId: string | null },
) {
  if (data.studentId) return nameOf(supabase, data.studentId, "the student");
  if (data.sectionId) {
    const { data: section } = await supabase
      .from("sections")
      .select("name, classes(name)")
      .eq("id", data.sectionId)
      .maybeSingle();
    return section ? `${section.classes?.name}-${section.name}` : "the section";
  }
  const { data: klass } = await supabase
    .from("classes")
    .select("name")
    .eq("id", data.classId ?? "")
    .maybeSingle();
  return klass?.name ?? "the class";
}

export async function assignTeacher(_: AllocationState, form: FormData): Promise<Result> {
  await requireRole("admin");
  const input = parseForm(assignForm, form);
  if (!input.ok) return input;
  const { teacherId, subjectId, classId, sectionId, studentId } = input.data;
  const supabase = await createClient();
  const { error } = await supabase
    .from("teacher_assignments")
    .insert({
      teacher_id: teacherId,
      subject_id: subjectId,
      class_id: classId,
      section_id: sectionId,
      student_id: studentId,
    })
    .select("id")
    .single();
  if (error) {
    return failed(allocationErrorText("assign", error, { teacher: await nameOf(supabase, teacherId, "That teacher") }));
  }
  const [teacher, subject, target] = await Promise.all([
    nameOf(supabase, teacherId, "The teacher"),
    supabase.from("subjects").select("name").eq("id", subjectId).maybeSingle(),
    targetName(supabase, input.data),
  ]);
  refresh();
  return done(t("admin.classes.assign_success", { teacher, subject: subject.data?.name ?? "this subject", target }));
}

export async function endAssignment(_: AllocationState, form: FormData): Promise<Result> {
  await requireRole("admin");
  const input = parseForm(endAssignmentForm, form);
  if (!input.ok) return input;
  const supabase = await createClient();
  // The database replaces this time with its own clock.
  const { data, error } = await supabase
    .from("teacher_assignments")
    .update({ ended_at: new Date().toISOString() })
    .eq("id", input.data.assignmentId)
    .is("ended_at", null)
    .select("teacher_id")
    .single();
  if (error) return failed(allocationErrorText("end", error));
  const teacher = await nameOf(supabase, data.teacher_id, "The teacher");
  refresh();
  return done(t("admin.classes.unassign_success", { teacher }));
}

// Moves, transfers and replacements: one database function each --------------------------------

export async function moveStudent(_: AllocationState, form: FormData): Promise<Result> {
  await requireRole("admin");
  const input = parseForm(moveStudentForm, form);
  if (!input.ok) return input;
  const { studentId, sectionId, rollNumber, moveOpen } = input.data;
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("move_student", {
    p_student_id: studentId,
    // An empty section takes the student out of their class: the function reads null as that.
    p_to_section: sectionId as string,
    p_roll_number: rollNumber ?? undefined,
    p_move_open: moveOpen,
  });
  const student = await nameOf(supabase, studentId, "The student");
  if (error) return failed(allocationErrorText("move", error, { student }));
  const { moved, left } = counts(data);
  let message: string = t("admin.classes.remove_success", { student });
  if (sectionId) {
    const { data: section } = await supabase
      .from("sections")
      .select("name, classes(name)")
      .eq("id", sectionId)
      .maybeSingle();
    message = t("admin.classes.move_success", {
      student,
      section: section ? `${section.classes?.name}-${section.name}` : "the new section",
    });
  }
  refresh();
  return done(message, left > 0 ? leftText(moved, left) : undefined);
}

export async function transferStudent(_: AllocationState, form: FormData): Promise<Result> {
  await requireRole("admin");
  const input = parseForm(transferForm, form);
  if (!input.ok) return input;
  const { studentId, subjectId, toTeacherId, moveOpen } = input.data;
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("transfer_student", {
    p_student_id: studentId,
    p_subject_id: subjectId,
    p_to_teacher_id: toTeacherId,
    p_move_open: moveOpen,
  });
  const [student, teacher] = await Promise.all([
    nameOf(supabase, studentId, "The student"),
    nameOf(supabase, toTeacherId, "That teacher"),
  ]);
  if (error) return failed(allocationErrorText("transfer", error, { student, teacher }));
  const { moved, left } = counts(data);
  refresh();
  return done(
    t("admin.classes.transfer_success", { student, new_teacher: teacher }),
    left > 0 ? leftText(moved, left) : undefined,
  );
}

export async function replaceTeacher(_: AllocationState, form: FormData): Promise<Result> {
  await requireRole("admin");
  const input = parseForm(replaceTeacherForm, form);
  if (!input.ok) return input;
  const { assignmentId, toTeacherId, moveOpen } = input.data;
  const supabase = await createClient();
  // Read first: once the function has run, the old row has ended.
  const before = await supabase.from("teacher_assignments").select("teacher_id").eq("id", assignmentId).maybeSingle();
  const { data, error } = await supabase.rpc("replace_teacher", {
    p_assignment_id: assignmentId,
    p_to_teacher_id: toTeacherId,
    p_move_open: moveOpen,
  });
  const teacher = await nameOf(supabase, toTeacherId, "That teacher");
  if (error) return failed(allocationErrorText("replace", error, { teacher }));
  const oldTeacher = before.data ? await nameOf(supabase, before.data.teacher_id, "the old teacher") : "the old teacher";
  const { moved, left } = counts(data);
  refresh();
  return done(t("admin.classes.replace_success", { old_teacher: oldTeacher, new_teacher: teacher }), left > 0 ? leftText(moved, left) : undefined);
}

export async function reassignHomework(_: AllocationState, form: FormData): Promise<Result> {
  await requireRole("admin");
  const input = parseForm(reassignHomeworkForm, form);
  if (!input.ok) return input;
  const { homeworkId, studentIds, toTeacherId } = input.data;
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("reassign_homework", {
    p_homework_id: homeworkId,
    p_student_ids: studentIds,
    p_to_teacher_id: toTeacherId,
  });
  const teacher = await nameOf(supabase, toTeacherId, "That teacher");
  if (error) return failed(allocationErrorText("give", error, { teacher }));
  refresh();
  return done(t("admin.classes.reassign_success", { teacher, count: data ?? studentIds.length }));
}
