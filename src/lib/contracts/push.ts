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

/**
 * "Send me a test notification" (C.7). The browser sends its own subscription's endpoint; the server sends
 * only to that device, and only if it is the signed-in person's (test_push_target, G-fn-51).
 */
export const testPushForm = z.object({ endpoint: z.url().startsWith("https://").max(1000) });
export type TestPushForm = z.output<typeof testPushForm>;

/** A test push carries fixed words and no group, so the service worker shows it untagged. */
export const testPushPayload = z.object({ title: z.string().max(200), body: z.string().max(200) });
export type TestPushPayload = z.output<typeof testPushPayload>;

/**
 * What sendTest reports. `sent`: the push service took it. `no_device`: this device isn't subscribed for
 * this person (or the push service says it is gone, and it was deleted). `rate_limited`: 3 tests in 10
 * minutes. `no_answer`: the push service didn't answer. `not_configured`: the server has no push keys.
 */
export const testPushOutcomes = ["sent", "no_device", "rate_limited", "no_answer", "not_configured", "failed"] as const;
export type TestPushOutcome = (typeof testPushOutcomes)[number];

/**
 * push_health(days, tz) (G-fn-28): per day in the viewer's zone, counts by status and failures and skips
 * by code; the number of devices; the last delivery; active people with no device. No content.
 */
export const pushHealth = z.object({
  days: z.array(
    z.object({
      day: z.iso.date(),
      sent: z.number().int().nonnegative(),
      failed: z.number().int().nonnegative(),
      skipped: z.number().int().nonnegative(),
      pending: z.number().int().nonnegative(),
      reasons: z.record(z.string(), z.number().int().nonnegative()),
    }),
  ),
  devices: z.number().int().nonnegative(),
  last_success_at: z.string().nullable(),
  no_device: z.array(z.object({ person_id: id, display_name: z.string(), role: z.enum(["teacher", "student", "parent"]) })),
});
export type PushHealth = z.output<typeof pushHealth>;
/** Skip and failure codes push_health can count (G-push_outbox-05, G-push_outbox-06). */
export const pushHealthReasons = [
  "gone", "rate_limited", "server_error", "timeout", "bad_request", "max_attempts", "expired",
  "inactive", "not_member", "group_archived", "hidden", "no_device",
] as const;
