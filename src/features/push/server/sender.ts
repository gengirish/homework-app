import "server-only";

import { createHash } from "node:crypto";

import { sendNotification, WebPushError } from "web-push";

import {
  claimedPush,
  type ClaimedPush,
  type PushErrorCode,
  type PushOutcome,
  type PushPayload,
  testPushPayload,
  type TestPushOutcome,
  type TestPushPayload,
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
/**
 * Recipients claimed and sent at a time, and the limit on each device. Small claims keep each pass to
 * about 10 seconds, so the time limit holds and little time passes between claim_push's membership
 * check and the send (R11.8).
 */
const BATCH = 20;
const SEND_TIMEOUT_MS = 10_000;
/** How long one run may keep starting passes: a pass takes at most 10 s, inside a 60 s function. */
export const RUN_MS = 45_000;

const decodedLength = (key: string) => (/^[A-Za-z0-9_-]+$/.test(key) ? Buffer.from(key, "base64url").length : 0);

/** The same test web-push makes on every send: a URL that parses, with mailto: or https:. */
function isSubject(subject: string): boolean {
  if (/\s/.test(subject)) return false;
  try {
    const url = new URL(subject);
    return url.protocol === "https:" ? url.hostname.length > 0 : url.protocol === "mailto:" && url.pathname.includes("@");
  } catch {
    return false;
  }
}

/** Node's codes for a request that got no answer. Anything else raised before an answer is not retried. */
const NETWORK_CODES = new Set([
  "ECONNRESET",
  "ECONNREFUSED",
  "ECONNABORTED",
  "ETIMEDOUT",
  "ENOTFOUND",
  "EAI_AGAIN",
  "EPIPE",
  "EHOSTUNREACH",
  "ENETUNREACH",
  "ENETDOWN",
]);

/**
 * The VAPID details, or null when they are missing or malformed: then nothing is sent and rows stay
 * queued, rather than every push failing on its own. The public key is 65 bytes, the private key 32, and
 * the subject a mailto: or https: address.
 */
export function vapidFromEnv(env: Record<string, string | undefined> = process.env): Vapid | null {
  const publicKey = env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? "";
  const privateKey = env.VAPID_PRIVATE_KEY ?? "";
  const subject = env.VAPID_SUBJECT ?? "";
  if (!publicKey || !privateKey || !subject) {
    console.error("push: VAPID keys are not set; nothing sent");
    return null;
  }
  if (decodedLength(publicKey) !== 65 || decodedLength(privateKey) !== 32 || !isSubject(subject)) {
    console.error("push: VAPID keys or subject are malformed; nothing sent");
    return null;
  }
  return { subject, publicKey, privateKey };
}

/**
 * The Topic header: a short hash of the group id, so a phone that was offline gets only the newest push
 * for each group (MC35). URL-safe base64, at most 32 characters (RFC 8030).
 */
export function topicFor(groupId: string): string {
  return createHash("sha256").update(groupId).digest("base64url").slice(0, 24);
}

/**
 * What one device's answer means. Only 404 and 410 delete a subscription (R11.7, matrix G-fn-35). No
 * answer (a timeout, or a network error with one of Node's codes): try again. Anything else was refused
 * before a request was made, such as a subscription's unusable keys: that push fails without a retry, so it
 * can't hold up the queue, and nothing is deleted, so a setting that is wrong for everyone can't wipe
 * everyone's devices (C.1 reviews).
 */
export function classify(err: unknown): { kind: "dead" | "retry" | "failed"; code: PushErrorCode } {
  if (err instanceof WebPushError) {
    const status = err.statusCode;
    if (status === 404 || status === 410) return { kind: "dead", code: "gone" };
    if (status === 429) return { kind: "retry", code: "rate_limited" };
    if (status >= 500) return { kind: "retry", code: "server_error" };
    return { kind: "failed", code: "bad_request" };
  }
  const code = err instanceof Error ? (err as { code?: unknown }).code : undefined;
  const isNetwork =
    err instanceof Error &&
    (err.message === "push timeout" ||
      err.message === "Socket timeout" ||
      (typeof code === "string" && (NETWORK_CODES.has(code) || code.startsWith("UND_ERR_"))));
  if (isNetwork) return { kind: "retry", code: "timeout" };
  return { kind: "failed", code: "bad_request" };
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

type Device = ClaimedPush["subscriptions"][number];
type DeviceAnswer = { id: string; kind: "sent" | "dead" | "retry" | "failed"; code: PushErrorCode | null };

/** Sends one body to each device, at most 10 s each, and says what each answered. */
async function sendBody(devices: Device[], body: string, topic: string | undefined, vapid: Vapid, send: Send): Promise<DeviceAnswer[]> {
  const options = {
    TTL: TTL_SECONDS,
    urgency: "high" as const,
    ...(topic ? { topic } : {}),
    timeout: SEND_TIMEOUT_MS,
    vapidDetails: vapid,
  };
  return Promise.all(
    devices.map(async (sub) => {
      try {
        await withTimeout(
          Promise.resolve().then(() => send({ endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } }, body, options)),
          SEND_TIMEOUT_MS,
        );
        return { id: sub.id, kind: "sent" as const, code: null };
      } catch (err) {
        return { id: sub.id, ...classify(err) };
      }
    }),
  );
}

/** `sent` if any device took it; otherwise `retry` if any device may take it later; otherwise `failed`. */
function summarise(results: DeviceAnswer[]): DeviceResult {
  const sent = results.filter((r) => r.kind === "sent").map((r) => r.id);
  const dead = results.filter((r) => r.kind === "dead").map((r) => r.id);
  if (sent.length > 0) return { outcome: "sent", error: null, dead, sent };
  const retry = results.find((r) => r.kind === "retry");
  if (retry) return { outcome: "retry", error: retry.code, dead, sent };
  const failed = results.find((r) => r.kind === "failed") ?? results.find((r) => r.kind === "dead");
  return { outcome: "failed", error: failed?.code ?? "gone", dead, sent };
}

/** Sends one claimed push to each of the recipient's devices. */
export async function sendToDevices(row: ClaimedPush, vapid: Vapid, send: Send = sendNotification): Promise<DeviceResult> {
  const payload: PushPayload = { title: row.title, body: row.body, groupId: row.group_id, unread: row.unread_total };
  return summarise(await sendBody(row.subscriptions, JSON.stringify(payload), topicFor(row.group_id), vapid, send));
}

/**
 * "Send me a test notification" (C.7, G-fn-51, G-fn-52): one push to the device that asked, found by its
 * endpoint among the person's own subscriptions. userId must be the verified session's account id. The
 * text is fixed (copy push.test.*), with no group, so the service worker shows it untagged and a tap
 * opens the app. No outbox row: a test is not a message.
 */
export async function sendTest(
  db: Db,
  userId: string,
  endpoint: string,
  text: TestPushPayload,
  opts: { vapid?: Vapid | null; send?: Send } = {},
): Promise<TestPushOutcome> {
  const vapid = opts.vapid === undefined ? vapidFromEnv() : opts.vapid;
  if (!vapid) return "not_configured";
  const { data, error } = await db.rpc("test_push_target", { p_user_id: userId, p_endpoint: endpoint });
  if (error) return error.message === "rate_limited" ? "rate_limited" : "failed";
  const devices = claimedPush.shape.subscriptions.parse(data ?? []);
  if (devices.length === 0) return "no_device";
  const result = summarise(await sendBody(devices, JSON.stringify(testPushPayload.parse(text)), undefined, vapid, opts.send ?? sendNotification));
  const recorded = await db.rpc("record_test_push", { p_user_id: userId, p_sent_ids: result.sent, p_dead_ids: result.dead });
  if (recorded.error) console.error(`push: record_test_push failed: ${recorded.error.code ?? "unknown"}`);
  if (result.outcome === "sent") return "sent";
  if (result.dead.length > 0) return "no_device";
  return result.outcome === "retry" ? "no_answer" : "failed";
}

export type DeliverCounts = { claimed: number; sent: number; retry: number; failed: number };

/**
 * Delivers queued pushes, 20 recipients a pass, until a claim returns nothing or `until` (a time in ms)
 * has passed. With a message id: that message's pushes, straight after it is sent (inside after()).
 * Without: pushes still queued after 30 seconds, for the one-minute schedule (MC38). A retried row is held
 * for a minute by record_push_result, so a run never takes it straight back.
 */
export async function deliver(
  db: Db,
  opts: { messageId?: string; until?: number; vapid?: Vapid | null; send?: Send; now?: () => number } = {},
): Promise<DeliverCounts> {
  const counts: DeliverCounts = { claimed: 0, sent: 0, retry: 0, failed: 0 };
  const vapid = opts.vapid === undefined ? vapidFromEnv() : opts.vapid;
  if (!vapid) return counts;
  const now = opts.now ?? Date.now;
  const until = opts.until ?? now() + RUN_MS;
  while (now() < until) {
    const { data, error } = await db.rpc("claim_push", { p_message_id: opts.messageId, p_limit: BATCH });
    if (error) throw new Error(`claim_push failed: ${error.code ?? "unknown"}`);
    const rows = claimedPush.array().parse(data ?? []);
    if (rows.length === 0) break;
    counts.claimed += rows.length;
    await Promise.all(
      rows.map(async (row) => {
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
  return counts;
}
