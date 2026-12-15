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
