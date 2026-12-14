import { z } from "zod";

import { t } from "@/lib/copy";

import { id, name, optionalText } from "./fields";

const emptyToNull = (value: string | undefined) => value?.trim() || null;

/**
 * One choice of who gets a homework, as the form sends it: "class:<id>", "section:<class>:<section>",
 * "group:<id>" or "student:<id>". A homework can have any mix of them (R4.6).
 */
const target = z.string().transform((value, context) => {
  const [kind, first, second, ...rest] = value.split(":");
  const ids = z.array(z.uuid()).safeParse(kind === "section" ? [first, second] : [first]);
  const extra = rest.length > 0 || (kind !== "section" && second !== undefined);
  if (ids.success && !extra) {
    const row = { class_id: null, section_id: null, group_id: null, student_id: null };
    if (kind === "class") return { ...row, class_id: first };
    if (kind === "section") return { ...row, class_id: first, section_id: second };
    if (kind === "group") return { ...row, group_id: first };
    if (kind === "student") return { ...row, student_id: first };
  }
  context.addIssue({ code: "custom", message: t("teacher.homework_create.target_required") });
  return z.NEVER;
});

export type HomeworkTarget = z.output<typeof target>;

/** The value a target's input sends. The opposite of the contract above. */
export function targetValue(row: HomeworkTarget): string {
  if (row.section_id) return `section:${row.class_id}:${row.section_id}`;
  if (row.class_id) return `class:${row.class_id}`;
  return row.group_id ? `group:${row.group_id}` : `student:${row.student_id}`;
}

/**
 * Saving a draft. Only the title and the subject are needed (R4.1); `publish_homework` checks the rest.
 * The deadline is typed as India time, whatever the device's own time zone is (R4.19).
 */
export const homeworkForm = z
  .object({
    /** Empty for a new homework. */
    homeworkId: z
      .union([z.literal(""), id])
      .optional()
      .transform((value) => value || null),
    title: z
      .string()
      .trim()
      .min(1, t("teacher.homework_create.title_required"))
      .max(120, "Use 120 characters or fewer."),
    subjectId: id,
    instructions: optionalText(5000),
    deadlineDate: z.string().optional().transform(emptyToNull).pipe(z.iso.date("Choose a date.").nullable()),
    deadlineTime: z
      .string()
      .optional()
      .transform(emptyToNull)
      .pipe(z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Choose a time.").nullable()),
    maxMarks: z
      .string()
      .optional()
      .transform(emptyToNull)
      .pipe(
        z.coerce
          .number<string>("Enter a number.")
          .gt(0, "Enter more than 0.")
          .max(999.99, "Enter 999.99 or less.")
          .refine((value) => Number(value.toFixed(2)) === value, "Use two decimal places or fewer.")
          .nullable(),
      ),
    targets: z.array(target).max(500).default([]),
  })
  .transform(({ deadlineDate, deadlineTime, ...rest }, context) => {
    if (Boolean(deadlineDate) !== Boolean(deadlineTime)) {
      context.addIssue({
        code: "custom",
        path: [deadlineDate ? "deadlineTime" : "deadlineDate"],
        message: deadlineDate ? "Choose a time." : "Choose a date.",
      });
      return z.NEVER;
    }
    return { ...rest, deadline: deadlineDate && new Date(`${deadlineDate}T${deadlineTime}:00+05:30`).toISOString() };
  });

/** For publishing a draft and for deleting one. */
export const homeworkIdForm = z.object({ homeworkId: id });

/** Tabs on the teacher's list, from the address bar. Anything odd counts as the first tab. */
export const homeworkFilters = z.object({
  show: z.enum(["active", "evaluate", "drafts", "closed"]).catch("active").default("active"),
});

/** A group belongs to one subject for good, so its subject is sent only when it is made. */
export const createGroupForm = z.object({
  subjectId: id,
  name: name("a group name", 50),
  studentIds: z.array(id).min(1, "Choose at least one student."),
});
export const editGroupForm = z.object({
  groupId: id,
  name: name("a group name", 50),
  studentIds: z.array(id).min(1, "Choose at least one student."),
});
