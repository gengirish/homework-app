import "server-only";

import { notFound } from "next/navigation";

import { id } from "@/lib/contracts/fields";
import { errorCode } from "@/lib/errors";
import { createClient } from "@/lib/supabase/server";

import { buildPage, type EvaluationRow, type FileRow, type PageView, type SubmissionRow } from "./state";

type Recipient = {
  teacher_id: string;
  due_at: string;
  homework: {
    title: string;
    instructions: string | null;
    max_marks: number | null;
    pdf_size: number | null;
    subject: { name: string } | null;
  } | null;
};

/** A bad, foreign, draft or made-up id all give the same answer (R5.7). */
export function parseHomeworkId(value: string): string {
  const parsed = id.safeParse(value);
  if (!parsed.success) notFound();
  return parsed.data;
}

const fail = () => new Error("Could not read the homework");

/**
 * Everything the page needs, read with the student's own client so that RLS applies. With `open`,
 * the first version is made if there is none (safe to repeat). The deadline is the student's own,
 * and "overdue" is decided by the database clock: PostgREST hands the literal `now` to Postgres.
 */
export async function getHomeworkPage(
  homeworkId: string,
  studentId: string,
  { open }: { open: boolean },
): Promise<PageView & { hasPdf: boolean }> {
  const supabase = await createClient();

  if (open) {
    const started = await supabase.rpc("start_submission", { p_homework_id: homeworkId });
    if (started.error) {
      if (errorCode(started.error) === "not_found") notFound();
      throw fail();
    }
  }

  const [recipient, overdue, submissions] = await Promise.all([
    supabase
      .from("homework_recipients")
      .select(
        "teacher_id, due_at, " +
          "homework:homework!homework_recipients_homework_id_fkey(title, instructions, max_marks, pdf_size, subject:subjects(name))",
      )
      .eq("homework_id", homeworkId)
      .eq("student_id", studentId)
      .maybeSingle()
      .overrideTypes<Recipient, { merge: false }>(),
    supabase
      .from("homework_recipients")
      .select("homework_id")
      .eq("homework_id", homeworkId)
      .eq("student_id", studentId)
      .lt("due_at", "now")
      .maybeSingle(),
    supabase
      .from("submissions")
      .select("id, version, status, due_at, submitted_at, is_late")
      .eq("homework_id", homeworkId)
      .eq("student_id", studentId)
      .order("version", { ascending: true })
      .limit(100),
  ]);
  if (recipient.error || overdue.error || submissions.error) throw fail();
  if (!recipient.data?.homework) notFound();
  const submissionRows: SubmissionRow[] = submissions.data;
  const ids = submissionRows.map((s) => s.id);

  const [teacher, files, evaluations] = await Promise.all([
    supabase.from("profiles").select("full_name").eq("id", recipient.data.teacher_id).maybeSingle(),
    ids.length
      ? supabase
          .from("submission_files")
          .select("id, submission_id, position, mime, size, erased_at")
          .in("submission_id", ids)
          .order("position", { ascending: true })
          .limit(1000)
      : Promise.resolve({ data: [] as FileRow[], error: null }),
    ids.length
      ? supabase
          .from("evaluations")
          .select("submission_id, marks, grade, feedback, published_at, corrected_at, revised_deadline")
          .in("submission_id", ids)
          .not("published_at", "is", null)
      : Promise.resolve({ data: [] as EvaluationRow[], error: null }),
  ]);
  if (files.error || evaluations.error) throw fail();

  const { homework } = recipient.data;
  const view = buildPage({
    homework: {
      title: homework.title,
      instructions: homework.instructions,
      max_marks: homework.max_marks,
      subject_name: homework.subject?.name ?? null,
    },
    // A missing teacher name is normal: a student can read a teacher only while taught by them.
    teacherName: teacher.error ? null : (teacher.data?.full_name ?? null),
    dueAt: recipient.data.due_at,
    overdue: overdue.data !== null,
    submissions: submissionRows,
    files: files.data,
    evaluations: evaluations.data,
  });
  if (!view) notFound();
  return { ...view, hasPdf: (homework.pdf_size ?? 0) > 0 };
}
