import type { ErrorCode } from "@/lib/contracts/result";
import { t, type MessageKey } from "@/lib/copy";
import { errorText } from "@/lib/errors";

export type Operation = "create" | "archive" | "assign" | "end" | "move" | "transfer" | "replace" | "give";

/** Where docs/copy/ui-copy.md gives a function its own wording. Everything else uses the default. */
const overrides: Record<Operation, Partial<Record<ErrorCode, MessageKey>>> = {
  create: {},
  archive: { in_use: "admin.classes.error_in_use" },
  assign: { already_assigned: "admin.classes.assign_error_duplicate" },
  end: {},
  move: { not_found: "admin.classes.transfer_error" },
  transfer: { already_assigned: "admin.classes.transfer_error_same", not_found: "admin.classes.transfer_error" },
  replace: { already_assigned: "admin.classes.assign_error_duplicate" },
  give: { not_assigned: "admin.classes.error_reassign_not_assigned" },
};

type Names = { teacher?: string; student?: string };

/**
 * The text for a database error from one of this module's actions. `names` fill in {teacher} and
 * {student}. Never shows the error itself.
 */
export function allocationErrorText(
  operation: Operation,
  error: { code?: string; message: string },
  names: Names = {},
): string {
  // The "no duplicate current assignment" index.
  if (error.code === "23505" && operation === "assign") return t("admin.classes.assign_error_duplicate");
  if (error.code === "42501") return t("common.no_permission");
  return errorText(error, overrides[operation], {
    teacher: names.teacher ?? "That teacher",
    student: names.student ?? "The student",
  });
}

// Not in docs/copy/ui-copy.md yet: asked for in the report.
const duplicateNames = {
  class: "A class with this name and academic year already exists.",
  section: "This class already has a section with this name.",
  subject: "A subject with this name already exists.",
} as const;

/** For a name that is already used (SQLSTATE 23505). Goes on the name field. */
export const duplicateNameText = (kind: keyof typeof duplicateNames) => duplicateNames[kind];

/** Archiving has its own wording for "in use", whatever else is wrong. */
export function isUniqueViolation(error: { code?: string }) {
  return error.code === "23505";
}
