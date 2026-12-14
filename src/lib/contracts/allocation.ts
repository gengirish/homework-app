import { z } from "zod";

import { id, name, rollNumber, tick } from "./fields";

export const classForm = z.object({
  name: name("a class name", 50),
  academicYear: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}$/, "Write the year like 2026-27.")
    .refine((year) => Number(year.slice(5)) === (Number(year.slice(0, 4)) + 1) % 100, "Write the year like 2026-27."),
});
export const sectionForm = z.object({ classId: id, name: name("a section name", 20) });
export const subjectForm = z.object({ name: name("a subject name", 50) });

export const archiveForm = z.object({
  kind: z.enum(["class", "section", "subject"]),
  id,
  archived: z.enum(["yes", "no"]).transform((value) => value === "yes"),
});

/** One subject, and exactly one of a whole class, a section or a single student (R3.5). */
export const assignForm = z
  .object({
    teacherId: id,
    subjectId: id,
    target: z.enum(["class", "section", "student"]),
    /** Needed for "class" and "section". */
    classId: id.optional(),
    sectionId: id.optional(),
    studentId: id.optional(),
  })
  .transform(({ teacherId, subjectId, target, classId, sectionId, studentId }, context) => {
    const needed = { class: classId, section: classId && sectionId, student: studentId }[target];
    if (!needed) {
      context.addIssue({ code: "custom", path: [`${target}Id`], message: "Choose one from the list." });
      return z.NEVER;
    }
    return {
      teacherId,
      subjectId,
      classId: target === "student" ? null : classId!,
      sectionId: target === "section" ? sectionId! : null,
      studentId: target === "student" ? studentId! : null,
    };
  });
export const endAssignmentForm = z.object({ assignmentId: id });

/** An empty section takes the student out of their class. */
export const moveStudentForm = z.object({
  studentId: id,
  sectionId: z.union([z.literal(""), id]).transform((value) => value || null),
  rollNumber,
  moveOpen: tick,
});
export const transferForm = z.object({ studentId: id, subjectId: id, toTeacherId: id, moveOpen: tick });
export const replaceTeacherForm = z.object({ assignmentId: id, toTeacherId: id, moveOpen: tick });
export const reassignHomeworkForm = z.object({
  homeworkId: id,
  studentIds: z.array(id).min(1, "Choose at least one student."),
  toTeacherId: id,
});
