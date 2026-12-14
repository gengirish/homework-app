import { t } from "@/lib/copy";

/**
 * Words this module needs that docs/copy/ui-copy.md does not have yet. They sit here so the lead can
 * move them into the copy file in one go. Everything else comes from `t()`.
 */
export const texts = {
  moveSuccess: (student: string, section: string) => `${student} is now in ${section}.`,
  removedFromSection: (student: string) => `${student} is now in no section.`,
  replaceSuccess: (oldTeacher: string, newTeacher: string) => `${newTeacher} now takes over from ${oldTeacher}.`,
  moveOpenLabel: (count: number) =>
    count === 0
      ? "Also move open homework to the new teachers, where one teacher takes over."
      : `Also move up to ${count} open homework ${count === 1 ? "item" : "items"} to the new teachers, where one teacher takes over.`,
  replaceOpenLabel: (count: number, teacher: string) =>
    count === 0
      ? `Also move open homework to ${teacher}.`
      : `Also move ${count} open homework ${count === 1 ? "item" : "items"} to ${teacher}.`,
  moveOpenHint: 'If you leave this off, the homework waits under "Needs a teacher" until you give it to someone.',
};

export const leftText = (moved: number, left: number) => t("admin.classes.transfer_result_left", { moved, left });
