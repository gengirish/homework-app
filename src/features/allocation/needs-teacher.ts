import type { Database } from "@/lib/supabase/types";

export type NeedsTeacherRow = Database["public"]["Functions"]["needs_teacher"]["Returns"][number];

export type NeedsTeacherStudent = {
  studentId: string;
  studentName: string;
  /** "Class 8-B", or null when the student is in no section. */
  placeLabel: string | null;
  /** Only "submitted" gets its own wording; everything else is "not handed in yet". */
  handedIn: boolean;
  submittedAt: string | null;
};

export type NeedsTeacherGroup = {
  homeworkId: string;
  title: string;
  subjectId: string;
  subjectName: string;
  dueAt: string;
  students: NeedsTeacherStudent[];
};

type Extras = {
  placeLabels?: ReadonlyMap<string, string>;
  /** Key: `${homeworkId}:${studentId}`, value: when the latest version was handed in. */
  submittedAt?: ReadonlyMap<string, string>;
};

/**
 * One group per homework, in the order the database gave them (by deadline), so that several students
 * can be given to one teacher at once. The same student never appears twice in one group.
 */
export function groupNeedsTeacher(rows: readonly NeedsTeacherRow[], extras: Extras = {}): NeedsTeacherGroup[] {
  const groups = new Map<string, NeedsTeacherGroup>();
  for (const row of rows) {
    let group = groups.get(row.homework_id);
    if (!group) {
      group = {
        homeworkId: row.homework_id,
        title: row.title,
        subjectId: row.subject_id,
        subjectName: row.subject_name,
        dueAt: row.due_at,
        students: [],
      };
      groups.set(row.homework_id, group);
    }
    if (group.students.some((s) => s.studentId === row.student_id)) continue;
    group.students.push({
      studentId: row.student_id,
      studentName: row.student_name,
      placeLabel: extras.placeLabels?.get(row.student_id) ?? null,
      handedIn: row.latest_status === "submitted",
      submittedAt: extras.submittedAt?.get(`${row.homework_id}:${row.student_id}`) ?? null,
    });
  }
  return [...groups.values()];
}

/** How many students are waiting, over all groups. */
export const countWaiting = (groups: readonly NeedsTeacherGroup[]) =>
  groups.reduce((total, group) => total + group.students.length, 0);

/** The newest version of each student's work, from rows in any order. */
export function latestVersions<T extends { homework_id: string; student_id: string; version: number }>(
  rows: readonly T[],
): Map<string, T> {
  const latest = new Map<string, T>();
  for (const row of rows) {
    const key = `${row.homework_id}:${row.student_id}`;
    const seen = latest.get(key);
    if (!seen || seen.version < row.version) latest.set(key, row);
  }
  return latest;
}
