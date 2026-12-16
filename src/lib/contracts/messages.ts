import { z } from "zod";

import { t } from "@/lib/copy";

import { id } from "./fields";

/** Chat and moderation (phase C, design.md 7.2 and 7.3). Functions: send_message, group_messages,
 * group_people, my_groups, mark_read, hide_message, review_flag. */

export const MESSAGE_MAX = 2000;

/** The browser makes client_id once per message, so a retry stores nothing twice (MC52). */
export const sendMessageForm = z.object({
  groupId: id,
  clientId: z.uuid(),
  body: z
    .string()
    .trim()
    .min(1, t("chat.composer.err_empty"))
    .max(MESSAGE_MAX, t("chat.composer.err_too_long")),
});

export const hideMessageForm = z.object({
  messageId: id,
  reason: z.string().trim().min(1, t("flags.hide.err_reason")).max(500, "Use 500 characters or fewer."),
});

export const reviewFlagForm = z.object({ messageId: id });

export const markReadForm = z.object({ groupId: id, messageId: id });

/** One row of my_groups(): the list, newest activity first. Archived groups never appear (M7). */
export const myGroupRow = z.object({
  group_id: z.string(),
  name: z.string(),
  subject_name: z.string(),
  class_name: z.string(),
  /** All four are null for a group with no messages yet. */
  last_message_id: z.string().nullable(),
  last_sender_name: z.string().nullable(),
  /** First line, at most 80 characters, or "Photo", "PDF" or "Removed by admin". */
  last_preview: z.string().nullable(),
  last_message_at: z.string().nullable(),
  /** Others' visible messages since last_read_at, counted up to 100: show "99+" above 99. */
  unread_count: z.number().int().nonnegative(),
});
export type MyGroupRow = z.infer<typeof myGroupRow>;

/**
 * One row of group_messages(), oldest first. A hidden message keeps its sender and time and loses its
 * body and attachment: show "Removed by admin" (rule 6). created_at is the database's clock (rule 5);
 * show it with <LocalTime>.
 */
export const chatMessageRow = z.object({
  id: z.string(),
  created_at: z.string(),
  sender_id: z.string(),
  sender_name: z.string(),
  /** "Teacher", "Parent of Riya" and so on; never a phone number or email (rule 2). */
  sender_label: z.string(),
  is_mine: z.boolean(),
  body: z.string().nullable(),
  attachment_mime: z.enum(["application/pdf", "image/jpeg", "image/png"]).nullable(),
  attachment_size: z.number().int().nullable(),
  is_hidden: z.boolean(),
});
export type ChatMessageRow = z.infer<typeof chatMessageRow>;

/** One row of group_people(): current members, teachers first. Names and labels only (rule 2). */
export const groupPersonRow = z.object({
  person_id: z.string(),
  display_name: z.string(),
  label: z.string(),
  role: z.enum(["teacher", "student", "parent", "admin"]),
  is_me: z.boolean(),
});
export type GroupPersonRow = z.infer<typeof groupPersonRow>;

/** Rows one export may hold; above this the screen asks for a shorter range (history.export.err_too_big). */
export const EXPORT_MAX_ROWS = 20000;

/** A time zone the server's Intl knows, as the browser reports it (design.md 12, R10.2). */
const timeZone = z.string().refine((zone) => {
  try {
    new Intl.DateTimeFormat("en", { timeZone: zone });
    return true;
  } catch {
    return false;
  }
}, t("err.generic"));

/** A calendar day, yyyy-mm-dd, in the admin's time zone. */
const day = z.iso.date();

/**
 * The export form (task C.4, design.md 12). No dates means everything. `to` is inclusive here; the
 * server turns the days into [from 00:00, the day after `to` 00:00) in `timeZone` for export_group,
 * which takes p_from < p_to. includeHidden false shows "Removed by admin" in place of the original.
 */
export const exportForm = z
  .object({
    groupId: id,
    format: z.enum(["pdf", "csv"]),
    from: day.optional(),
    to: day.optional(),
    timeZone,
    includeHidden: z.boolean().default(true),
  })
  .refine((v) => (v.from === undefined) === (v.to === undefined), { message: t("err.generic"), path: ["to"] })
  .refine((v) => !v.from || !v.to || v.from <= v.to, { message: t("err.generic"), path: ["to"] });
export type ExportForm = z.output<typeof exportForm>;
