import "server-only";

import { createHash } from "node:crypto";

import { sendNotification, WebPushError } from "web-push";

import {
  claimedPush,
  type ClaimedPush,
  type PushErrorCode,
  type PushOutcome,
  type PushPayload,
} from "@/lib/contracts/push";
import type { createAdminClient } from "@/lib/supabase/admin";

/**
 * The push sender (task C.1, design.md 9.3). It claims queued pushes with claim_push, sends each to
 * every device of its recipient, and reports with record_push_result. It never logs or stores an
 * endpoint, a key, a name or message text: failures become the codes in pushErrorCodes.
 *
 * Uses the secret key (design.md 1.2): only this folder, the files module, accounts and app/api/jobs may.
 */

type Db = Pick<ReturnType<typeof createAdminClient>, "rpc">;
export type Send = typeof sendNotification;
export type Vapid = { subject: string; publicKey: string; privateKey: string };

/** 24 hours: a phone that was off longer than that gets nothing old (MC35). */
const TTL_SECONDS = 24 * 60 * 60;
/** Recipients sent at the same time, and the limit on each device. */
const BATCH = 20;
const SEND_TIMEOUT_MS = 10_000;

/** The VAPID details, or null when they aren't set (then nothing is sent and rows stay queued). */
export function vapidFromEnv(env: Record<string, string | undefined> = process.env): Vapid | null {
  const publicKey = env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const privateKey = env.VAPID_PRIVATE_KEY;
  const subject = env.VAPID_SUBJECT;
  if (!publicKey || !privateKey || !subject) return null;
  return { subject, publicKey, privateKey };
}

/**
 * The Topic header: a short hash of the group id, so a phone that was offline gets only the newest push
 * for each group (MC35). URL-safe base64, at most 32 characters (RFC 8030).
 */
export function topicFor(groupId: string): string {
  return createHash("sha256").update(groupId).digest("base64url").slice(0, 24);
}

/** What one device's answer means. 404 and 410 mean the subscription is dead and is deleted (R11.7). */
export function classify(err: unknown): { kind: "dead" | "retry" | "failed"; code: PushErrorCode } {
  const status = err instanceof WebPushError ? err.statusCode : undefined;
  if (status === 404 || status === 410) return { kind: "dead", code: "gone" };
  if (status === 429) return { kind: "retry", code: "rate_limited" };
  if (status !== undefined && status >= 500) return { kind: "retry", code: "server_error" };
  if (status !== undefined && status >= 400) return { kind: "failed", code: "bad_request" };
  // No answer at all: a timeout, a lost connection or a DNS failure. Try again later.
  return { kind: "retry", code: "timeout" };
}

export type DeviceResult = {
  outcome: PushOutcome;
  error: PushErrorCode | null;
  dead: string[];
  sent: string[];
};

function withTimeout<T>(work: Promise<T>, ms: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error("push timeout")), ms);
  });
  return Promise.race([work, late]).finally(() => clearTimeout(timer));
}

/**
 * Sends one claimed push to each of the recipient's devices. `sent` if any device took it; otherwise
 * `retry` if any device may take it later; otherwise `failed`.
 */
export async function sendToDevices(row: ClaimedPush, vapid: Vapid, send: Send = sendNotification): Promise<DeviceResult> {
  const payload: PushPayload = { title: row.title, body: row.body, groupId: row.group_id, unread: row.unread_total };
  const body = JSON.stringify(payload);
  const options = {
    TTL: TTL_SECONDS,
    urgency: "high" as const,
    topic: topicFor(row.group_id),
    timeout: SEND_TIMEOUT_MS,
    vapidDetails: vapid,
  };
  const results = await Promise.all(
    row.subscriptions.map(async (sub) => {
      try {
        await withTimeout(send({ endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } }, body, options), SEND_TIMEOUT_MS);
        return { id: sub.id, kind: "sent" as const, code: null };
      } catch (err) {
        return { id: sub.id, ...classify(err) };
      }
    }),
  );
  const sent = results.filter((r) => r.kind === "sent").map((r) => r.id);
  const dead = results.filter((r) => r.kind === "dead").map((r) => r.id);
  if (sent.length > 0) return { outcome: "sent", error: null, dead, sent };
  const retry = results.find((r) => r.kind === "retry");
  if (retry) return { outcome: "retry", error: retry.code, dead, sent };
  const failed = results.find((r) => r.kind === "failed");
  return { outcome: "failed", error: failed?.code ?? "gone", dead, sent };
}

export type DeliverCounts = { claimed: number; sent: number; retry: number; failed: number };

/**
 * Delivers queued pushes. With a message id: that message's pushes, once, straight after it is sent
 * (called inside after()). Without: older pushes in batches, until none are left or `until` (a time in ms)
 * has passed, for the one-minute schedule (MC38).
 */
export async function deliver(
  db: Db,
  opts: { messageId?: string; until?: number; vapid?: Vapid | null; send?: Send; now?: () => number } = {},
): Promise<DeliverCounts> {
  const counts: DeliverCounts = { claimed: 0, sent: 0, retry: 0, failed: 0 };
  const vapid = opts.vapid === undefined ? vapidFromEnv() : opts.vapid;
  if (!vapid) {
    console.error("push: VAPID keys are not set; nothing sent");
    return counts;
  }
  const now = opts.now ?? Date.now;
  const until = opts.until ?? now() + 50_000;
  for (;;) {
    const { data, error } = await db.rpc("claim_push", { p_message_id: opts.messageId, p_limit: 200 });
    if (error) throw new Error(`claim_push failed: ${error.code ?? "unknown"}`);
    const rows = claimedPush.array().parse(data ?? []);
    counts.claimed += rows.length;
    const retriesBefore = counts.retry;
    for (let i = 0; i < rows.length; i += BATCH) {
      await Promise.all(
        rows.slice(i, i + BATCH).map(async (row) => {
          const result = await sendToDevices(row, vapid, opts.send);
          counts[result.outcome] += 1;
          const recorded = await db.rpc("record_push_result", {
            p_outbox_id: row.outbox_id,
            p_outcome: result.outcome,
            p_error: result.error as string,
            p_dead_subscription_ids: result.dead,
            p_sent_subscription_ids: result.sent,
          });
          if (recorded.error) console.error(`push: record_push_result failed: ${recorded.error.code ?? "unknown"}`);
        }),
      );
    }
    // record_push_result releases a retried row at once, and claim_push would take it straight back: stop
    // after a pass with a retry, so each device that failed is tried at most once a minute (MC37).
    if (opts.messageId || rows.length === 0 || counts.retry > retriesBefore || now() >= until) break;
  }
  return counts;
}
