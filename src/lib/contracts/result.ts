import type { MessageKey } from "@/lib/copy";

/** What every server action returns. `field` errors go next to the input with that name. */
export type ActionResult<T = undefined> =
  | { ok: true; data: T }
  | { ok: false; message: string; fields?: Record<string, string> };

/**
 * The codes database functions raise, with the text to show when a screen has nothing more
 * exact to say. docs/copy/ui-copy.md lists the exact key for each function.
 */
export const errorKeys = {
  not_found: "common.not_available",
  already_published: "teacher.homework_create.error_already_published",
  incomplete: "teacher.homework_create.error_incomplete",
  deadline_past: "teacher.homework_create.deadline_past",
  target_not_assigned: "teacher.homework_create.error_unassigned",
  no_recipients: "teacher.homework_create.error_no_recipients",
  already_submitted: "student.homework.submit_error_already",
  no_files: "student.homework.submit_disabled_no_files",
  too_many_files: "error.too_many_files",
  file_missing: "error.file_changed",
  file_changed: "error.file_changed",
  cache_time: "error.file_changed",
  wrong_state: "error.wrong_state",
  marks_range: "teacher.evaluation.marks_error_range",
  marks_required: "teacher.evaluation.marks_required",
  grade_length: "teacher.evaluation.grade_error_length",
  feedback_required: "teacher.evaluation.feedback_required",
  reason_required: "admin.moderation.reason_required",
  already_assigned: "admin.classes.assign_error_duplicate",
  teacher_inactive: "admin.classes.error_teacher_inactive",
  not_allowed: "admin.users.error_not_allowed",
  phone_required: "admin.users.error_phone_required",
  same_section: "admin.classes.error_same_section",
  section_archived: "admin.classes.error_section_archived",
  roll_number_taken: "admin.classes.error_roll_number_taken",
  not_assigned: "admin.classes.error_reassign_not_assigned",
  already_reviewed: "admin.moderation.already_reviewed",
  file_type: "error.file_type",
  photo_location: "error.photo_location",
  file_too_large: "error.file_too_large",
  rate_limited: "error.rate_limited",
  upload_limit: "error.upload_limit",
  in_use: "admin.classes.error_in_use",
  archived: "admin.classes.error_archived",
  email_change_refused: "admin.users.email_change_refused",
} as const satisfies Record<string, MessageKey>;

export type ErrorCode = keyof typeof errorKeys;
