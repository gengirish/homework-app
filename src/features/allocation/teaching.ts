/**
 * Who teaches a student a subject now. This is design.md section 4.1, steps 2 and 3, written once
 * for the screens; the database applies the same rule in `private.assigned_as`. Screens only explain
 * it, so a mistake here shows the wrong name but never opens or closes any access.
 */

export type AssignmentRow = {
  id: string;
  teacherId: string;
  subjectId: string;
  classId: string | null;
  sectionId: string | null;
  studentId: string | null;
  endedAt: string | null;
};

/** Where the student is now. Null when they are in no section. */
export type Placement = { classId: string; sectionId: string } | null;

type Query = {
  assignments: readonly AssignmentRow[];
  studentId: string;
  subjectId: string;
  placement: Placement;
  /** When given, teachers outside this set are left out (step 1: only active teachers teach). */
  activeTeachers?: ReadonlySet<string>;
};

/**
 * The teachers who teach this student this subject now. A direct assignment wins over every class
 * and section assignment for that subject (C2). Several teachers can share a subject. Ended rows
 * count for nothing.
 */
export function teachersFor({ assignments, studentId, subjectId, placement, activeTeachers }: Query): string[] {
  const current = assignments.filter((a) => a.endedAt === null && a.subjectId === subjectId);
  const direct = current.filter((a) => a.studentId === studentId);
  const chosen =
    direct.length > 0
      ? direct
      : placement
        ? current.filter(
            (a) =>
              a.studentId === null &&
              a.classId === placement.classId &&
              (a.sectionId === null || a.sectionId === placement.sectionId),
          )
        : [];
  const teachers = [...new Set(chosen.map((a) => a.teacherId))];
  return activeTeachers ? teachers.filter((id) => activeTeachers.has(id)) : teachers;
}

/** Every subject in `assignments` that has at least one current row that could reach this student. */
export function subjectsFor(
  assignments: readonly AssignmentRow[],
  studentId: string,
  placement: Placement,
): string[] {
  const subjects = new Set<string>();
  for (const a of assignments) {
    if (a.endedAt !== null) continue;
    if (a.studentId === studentId || (placement && a.studentId === null && a.classId === placement.classId)) {
      subjects.add(a.subjectId);
    }
  }
  return [...subjects];
}

/**
 * What a move between sections changes for one student: the teachers who stop teaching them, and
 * those who start. A teacher who teaches them any subject before and after changes nothing.
 */
export function accessAfterMove({
  assignments,
  studentId,
  from,
  to,
  activeTeachers,
}: {
  assignments: readonly AssignmentRow[];
  studentId: string;
  from: Placement;
  to: Placement;
  activeTeachers?: ReadonlySet<string>;
}): { lose: string[]; gain: string[] } {
  const before = new Set<string>();
  const after = new Set<string>();
  for (const subjectId of new Set(assignments.filter((a) => a.endedAt === null).map((a) => a.subjectId))) {
    for (const id of teachersFor({ assignments, studentId, subjectId, placement: from, activeTeachers })) before.add(id);
    for (const id of teachersFor({ assignments, studentId, subjectId, placement: to, activeTeachers })) after.add(id);
  }
  return { lose: [...before].filter((id) => !after.has(id)), gain: [...after].filter((id) => !before.has(id)) };
}
