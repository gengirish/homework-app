import type { MessageKey } from "@/lib/copy";

/** What every server action returns. `field` errors go next to the input with that name. */
export type ActionResult<T = undefined> =
  | { ok: true; data: T }
  | { ok: false; message: string; fields?: Record<string, string> };

/**
 * The codes database functions raise (design.md section 20), with the text to show when a screen has
 * nothing more exact to say. "Missing" and "not yours" are both not_found, so nothing leaks (MC40).
 */
export const errorKeys = {
  not_found: "err.not_available",
  not_allowed: "err.no_permission_item",
  invalid_value: "err.generic",
  name_taken: "agroups.form.err.name_taken",
  group_archived: "chat.err.group_archived",
  group_full: "agroups.members.add_err_full",
  phone_taken: "people.form.err.phone_taken",
  reason_required: "flags.hide.err_reason",
  rate_limited: "err.rate_limited",
  upload_limit: "err.rate_limited",
  wrong_state: "err.wrong_state",
  already_reviewed: "err.wrong_state",
  already_erased: "err.wrong_state",
  immutable: "err.wrong_state",
  in_use: "err.wrong_state",
  file_type: "file.err_type",
  file_too_large: "file.err_too_large",
  photo_location: "file.err_photo_convert",
  file_missing: "file.err_upload_failed",
  file_changed: "file.err_upload_failed",
  cache_time: "file.err_upload_failed",
  login_change_refused: "err.generic",
  password_change_refused: "err.generic",
  contacts_required: "people.status.err_no_contacts",
  too_many_rows: "history.export.err_too_big",
} as const satisfies Record<string, MessageKey>;

export type ErrorCode = keyof typeof errorKeys;
