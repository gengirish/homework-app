import "server-only";

import { createClient } from "@/lib/supabase/server";

import { buildItems, sortItems, type DashboardItem, type EvaluationRow, type RecipientRow, type SubmissionRow } from "./items";

/** Throws a plain error so error.tsx shows the general text. Never shows the database message. */
function ok<T>(result: { data: T | null; error: unknown }): T {
  if (result.error || result.data === null) throw new Error("Could not read the dashboard");
  return result.data;
}

// An API response holds 1,000 rows at most. A student has far fewer, and the newest are asked for first.
const limit = 1000;

type RecipientResult = {
  homework_id: string;
  teacher_id: string;
  due_at: string;
  homework: { title: string; max_marks: number | null; subject: { name: string } | null } | null;
};

/**
 * The signed-in student's homework, with the user's own client so that RLS applies. "Overdue" is
 * decided by the database clock: PostgREST hands the literal `now` to Postgres, so the browser and
 * this server's clock never matter (R5.2).
 */
export async function getDashboard(studentId: string): Promise<{ classLabel: string | null; items: DashboardItem[] }> {
  const supabase = await createClient();
  const [recipients, overdue, submissions, membership] = await Promise.all([
    supabase
      .from("homework_recipients")
      .select(
        "homework_id, teacher_id, due_at, " +
          "homework:homework!homework_recipients_homework_id_fkey(title, max_marks, subject:subjects(name))",
      )
      .eq("student_id", studentId)
      .order("due_at", { ascending: false })
      .limit(limit)
      .overrideTypes<RecipientResult[], { merge: false }>(),
    supabase.from("homework_recipients").select("homework_id").eq("student_id", studentId).lt("due_at", "now").limit(limit),
    supabase
      .from("submissions")
      .select("id, homework_id, version, status, is_late, submitted_at")
      .eq("student_id", studentId)
      .order("created_at", { ascending: false })
      .limit(limit),
    supabase.from("class_members").select("class_id, section_id").eq("student_id", studentId).is("ended_at", null).maybeSingle(),
  ]);
  const recipientRows = ok(recipients);
  const submissionRows: SubmissionRow[] = ok(submissions);

  const teacherIds = [...new Set(recipientRows.map((r) => r.teacher_id))];
  const submissionIds = submissionRows.filter((s) => s.status === "evaluated").map((s) => s.id);
  const member = membership.error ? null : membership.data;
  const [teachers, evaluations, klass, section] = await Promise.all([
    teacherIds.length
      ? supabase.from("profiles").select("id, full_name").in("id", teacherIds)
      : Promise.resolve({ data: [], error: null }),
    submissionIds.length
      ? supabase
          .from("evaluations")
          .select("submission_id, marks, grade, published_at")
          .in("submission_id", submissionIds)
          .not("published_at", "is", null)
          .limit(limit)
      : Promise.resolve({ data: [], error: null }),
    member ? supabase.from("classes").select("name").eq("id", member.class_id).maybeSingle() : Promise.resolve(null),
    member
      ? supabase.from("sections").select("name").eq("class_id", member.class_id).eq("id", member.section_id).maybeSingle()
      : Promise.resolve(null),
  ]);

  // A missing teacher name is normal, not an error: the student can read a teacher only while taught by them.
  const teacherNames = new Map((teachers.error ? [] : (teachers.data ?? [])).map((p) => [p.id, p.full_name]));
  const rows: RecipientRow[] = recipientRows.map((r) => ({
    homework_id: r.homework_id,
    teacher_id: r.teacher_id,
    due_at: r.due_at,
    title: r.homework?.title ?? "Homework",
    subject_name: r.homework?.subject?.name ?? null,
    max_marks: r.homework?.max_marks ?? null,
  }));
  const evaluationRows: EvaluationRow[] = ok(evaluations);

  const items = sortItems(
    buildItems({
      recipients: rows,
      submissions: submissionRows,
      evaluations: evaluationRows,
      overdueIds: new Set(ok(overdue).map((r) => r.homework_id)),
      teacherNames,
    }),
  );
  const className = klass?.data?.name;
  const sectionName = section?.data?.name;
  return { classLabel: className ? (sectionName ? `${className}-${sectionName}` : className) : null, items };
}
