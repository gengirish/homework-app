import { z } from "zod";

import { id } from "./fields";

/**
 * Web push (task C.1, design.md section 9). The database makes the title and body (claim_push), so the
 * rules about what a lock screen shows live in one place: never a phone number, email, login ID or file link.
 */

/** What the browser sends after it subscribes (save_push_subscription). */
export const pushPlatforms = ["android", "ios", "desktop", "other"] as const;
export const pushSubscriptionForm = z.object({
  endpoint: z.url().startsWith("https://").max(1000),
  keys: z.object({
    p256dh: z.string().regex(/^[A-Za-z0-9_-]+={0,2}$/).max(200),
    auth: z.string().regex(/^[A-Za-z0-9_-]+={0,2}$/).max(50),
  }),
  platform: z.enum(pushPlatforms),
});
export type PushSubscriptionForm = z.output<typeof pushSubscriptionForm>;

export const pushUnsubscribeForm = z.object({ endpoint: z.url().max(1000) });

/** One row of claim_push(): one recipient of one message, with every device they have. */
export const claimedPush = z.object({
  outbox_id: z.number().int(),
  recipient_id: id,
  group_id: id,
  title: z.string(),
  body: z.string(),
  unread_total: z.number().int().nonnegative(),
  subscriptions: z.array(
    z.object({ id, endpoint: z.string(), p256dh: z.string(), auth: z.string() }),
  ),
});
export type ClaimedPush = z.output<typeof claimedPush>;

/**
 * What the service worker receives and shows. The notification's own `data` keeps the group id only
 * (design.md 9.4); `unread` sets the icon badge.
 */
export const pushPayload = z.object({
  title: z.string().max(200),
  body: z.string().max(200),
  groupId: id,
  unread: z.number().int().nonnegative(),
});
export type PushPayload = z.output<typeof pushPayload>;

/** The only words a push failure is stored or logged as (R14.3); record_push_result refuses others. */
export const pushErrorCodes = ["gone", "rate_limited", "server_error", "timeout", "bad_request"] as const;
export type PushErrorCode = (typeof pushErrorCodes)[number];
export type PushOutcome = "sent" | "retry" | "failed";
