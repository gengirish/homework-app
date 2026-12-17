// @vitest-environment node
import { WebPushError } from "web-push";
import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import type { ClaimedPush } from "@/lib/contracts/push";

import { classify, deliver, sendTest, sendToDevices, topicFor, vapidFromEnv, type Send } from "./sender";

const GROUP = "0b6f3c1e-1111-4222-8333-444455556666";
const RECIPIENT = "1a2b3c4d-1111-4222-8333-444455556666";
const SUB_A = "2a2b3c4d-1111-4222-8333-444455556666";
const SUB_B = "3a2b3c4d-1111-4222-8333-444455556666";
const PUBLIC_KEY = `B${"A".repeat(86)}`; // 65 bytes, URL-safe base64
const PRIVATE_KEY = "A".repeat(43); // 32 bytes
const vapid = { subject: "mailto:push@example.com", publicKey: PUBLIC_KEY, privateKey: PRIVATE_KEY };
const BAD_KEY = "The subscription p256dh value should be 65 bytes long.";

const fail = (status: number) => new WebPushError("x", status, {}, "", "https://fcm.googleapis.com/x");
const asSend = (fn: unknown) => fn as Send;

function row(over: Partial<ClaimedPush> = {}): ClaimedPush {
  return {
    outbox_id: 1,
    recipient_id: RECIPIENT,
    group_id: GROUP,
    title: "IGCSE Physics",
    body: "Ms Rao: Homework is on page 12",
    unread_total: 3,
    subscriptions: [
      { id: SUB_A, endpoint: "https://fcm.googleapis.com/a", p256dh: "k", auth: "a" },
      { id: SUB_B, endpoint: "https://web.push.apple.com/b", p256dh: "k", auth: "a" },
    ],
    ...over,
  };
}
const oneDevice = () => row({ subscriptions: [row().subscriptions[0]] });

describe("vapidFromEnv", () => {
  const env = { NEXT_PUBLIC_VAPID_PUBLIC_KEY: PUBLIC_KEY, VAPID_PRIVATE_KEY: PRIVATE_KEY, VAPID_SUBJECT: "mailto:a@example.com" };

  it("takes three well-formed values", () => {
    expect(vapidFromEnv(env)).toEqual({ publicKey: PUBLIC_KEY, privateKey: PRIVATE_KEY, subject: "mailto:a@example.com" });
    expect(vapidFromEnv({ ...env, VAPID_SUBJECT: "https://example.com" })).not.toBeNull();
  });

  it("refuses missing or malformed values, saying which, without the values", () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    expect(vapidFromEnv({ ...env, VAPID_SUBJECT: undefined })).toBeNull();
    expect(vapidFromEnv({ ...env, VAPID_SUBJECT: "admin@example.com" })).toBeNull();
    expect(vapidFromEnv({ ...env, VAPID_SUBJECT: "https://<your-site>" })).toBeNull();
    expect(vapidFromEnv({ ...env, VAPID_SUBJECT: "https://example.com:99999" })).toBeNull();
    expect(vapidFromEnv({ ...env, VAPID_SUBJECT: "https://[" })).toBeNull();
    expect(vapidFromEnv({ ...env, NEXT_PUBLIC_VAPID_PUBLIC_KEY: "short" })).toBeNull();
    expect(vapidFromEnv({ ...env, VAPID_PRIVATE_KEY: `${PRIVATE_KEY}+` })).toBeNull();
    expect(error.mock.calls.map((c) => c[0])).toEqual([
      "push: VAPID keys are not set; nothing sent",
      ...Array(6).fill("push: VAPID keys or subject are malformed; nothing sent"),
    ]);
    error.mockRestore();
  });
});

describe("topicFor", () => {
  it("is short, URL-safe and the same for one group", () => {
    const topic = topicFor(GROUP);
    expect(topic).toMatch(/^[A-Za-z0-9_-]{1,32}$/);
    expect(topicFor(GROUP)).toBe(topic);
    expect(topicFor(RECIPIENT)).not.toBe(topic);
  });
});

describe("classify", () => {
  it("turns answers into codes only", () => {
    expect(classify(fail(404))).toEqual({ kind: "dead", code: "gone" });
    expect(classify(fail(410))).toEqual({ kind: "dead", code: "gone" });
    expect(classify(fail(429))).toEqual({ kind: "retry", code: "rate_limited" });
    expect(classify(fail(503))).toEqual({ kind: "retry", code: "server_error" });
    expect(classify(fail(400))).toEqual({ kind: "failed", code: "bad_request" });
    expect(classify(fail(413))).toEqual({ kind: "failed", code: "bad_request" });
  });

  it("retries when there was no answer at all", () => {
    expect(classify(Object.assign(new Error("socket hang up"), { code: "ECONNRESET" }))).toEqual({ kind: "retry", code: "timeout" });
    expect(classify(new Error("Socket timeout"))).toEqual({ kind: "retry", code: "timeout" });
    expect(classify(new Error("push timeout"))).toEqual({ kind: "retry", code: "timeout" });
  });

  it("fails, without a retry and without deleting anything, what web-push refuses before sending (C.1 reviews)", () => {
    expect(classify(new Error(BAD_KEY))).toEqual({ kind: "failed", code: "bad_request" });
    expect(classify(new Error("Vapid subject is not a valid URL."))).toEqual({ kind: "failed", code: "bad_request" });
    const curve = Object.assign(new Error("Public key is not valid for specified curve"), {
      code: "ERR_CRYPTO_ECDH_INVALID_PUBLIC_KEY",
    });
    expect(classify(curve)).toEqual({ kind: "failed", code: "bad_request" });
    expect(classify("not even an error")).toEqual({ kind: "failed", code: "bad_request" });
  });
});

describe("sendToDevices", () => {
  it("sends the database's title and body, the group id and the unread total, with the agreed options", async () => {
    const send = vi.fn().mockResolvedValue({ statusCode: 201 });
    const result = await sendToDevices(row(), vapid, asSend(send));
    expect(result).toEqual({ outcome: "sent", error: null, dead: [], sent: [SUB_A, SUB_B] });
    expect(send).toHaveBeenCalledTimes(2);
    const [sub, payload, options] = send.mock.calls[0];
    expect(sub).toEqual({ endpoint: "https://fcm.googleapis.com/a", keys: { p256dh: "k", auth: "a" } });
    expect(JSON.parse(payload)).toEqual({
      title: "IGCSE Physics",
      body: "Ms Rao: Homework is on page 12",
      groupId: GROUP,
      unread: 3,
    });
    expect(options).toMatchObject({
      TTL: 86400,
      urgency: "high",
      topic: topicFor(GROUP),
      timeout: 10_000,
      vapidDetails: vapid,
    });
  });

  it("counts as sent if one device took it, and reports the dead one", async () => {
    const send = vi.fn().mockResolvedValueOnce({ statusCode: 201 }).mockRejectedValueOnce(fail(410));
    expect(await sendToDevices(row(), vapid, asSend(send))).toEqual({
      outcome: "sent",
      error: null,
      dead: [SUB_B],
      sent: [SUB_A],
    });
  });

  it("retries when any device may take it later", async () => {
    const send = vi.fn().mockRejectedValueOnce(fail(410)).mockRejectedValueOnce(fail(503));
    expect(await sendToDevices(row(), vapid, asSend(send))).toEqual({
      outcome: "retry",
      error: "server_error",
      dead: [SUB_A],
      sent: [],
    });
  });

  it("fails when every device refused it for good", async () => {
    const send = vi.fn().mockRejectedValueOnce(fail(400)).mockRejectedValueOnce(fail(404));
    expect(await sendToDevices(row(), vapid, asSend(send))).toEqual({
      outcome: "failed",
      error: "bad_request",
      dead: [SUB_B],
      sent: [],
    });
    const gone = vi.fn().mockRejectedValue(fail(410));
    expect(await sendToDevices(row(), vapid, asSend(gone))).toEqual({
      outcome: "failed",
      error: "gone",
      dead: [SUB_A, SUB_B],
      sent: [],
    });
  });

  it("fails a device with unusable keys without deleting it, even when web-push throws at once", async () => {
    const send = vi.fn(() => {
      throw new Error(BAD_KEY);
    });
    expect(await sendToDevices(oneDevice(), vapid, asSend(send))).toEqual({
      outcome: "failed",
      error: "bad_request",
      dead: [],
      sent: [],
    });
  });

  it("gives up on a device after 10 seconds and retries later", async () => {
    vi.useFakeTimers();
    try {
      const send = vi.fn().mockReturnValue(new Promise(() => {}));
      const pending = sendToDevices(oneDevice(), vapid, asSend(send));
      await vi.advanceTimersByTimeAsync(10_000);
      expect(await pending).toEqual({ outcome: "retry", error: "timeout", dead: [], sent: [] });
    } finally {
      vi.useRealTimers();
    }
  });
});

function fakeDb(batches: ClaimedPush[][]) {
  const recorded: Record<string, unknown>[] = [];
  const claims: Record<string, unknown>[] = [];
  const rpc = vi.fn(async (name: string, args: Record<string, unknown>) => {
    if (name === "claim_push") {
      claims.push(args);
      return { data: batches.shift() ?? [], error: null };
    }
    recorded.push(args);
    return { data: null, error: null };
  });
  return { db: { rpc } as never, recorded, claims };
}

describe("deliver", () => {
  it("sends nothing and leaves rows queued without VAPID keys", async () => {
    const { db, claims } = fakeDb([[row()]]);
    expect(await deliver(db, { vapid: null })).toEqual({ claimed: 0, sent: 0, retry: 0, failed: 0 });
    expect(claims).toHaveLength(0);
  });

  it("with a message id: claims that message's pushes 20 at a time until none are left", async () => {
    const send = vi.fn().mockResolvedValue({});
    const { db, recorded, claims } = fakeDb([[row(), row({ outbox_id: 2 })], [row({ outbox_id: 3 })]]);
    expect(await deliver(db, { messageId: GROUP, vapid, send: asSend(send) })).toEqual({
      claimed: 3,
      sent: 3,
      retry: 0,
      failed: 0,
    });
    expect(claims).toEqual([
      { p_message_id: GROUP, p_limit: 20 },
      { p_message_id: GROUP, p_limit: 20 },
      { p_message_id: GROUP, p_limit: 20 },
    ]);
    const sentBoth = { p_outcome: "sent", p_error: null, p_dead_subscription_ids: [], p_sent_subscription_ids: [SUB_A, SUB_B] };
    expect(recorded).toEqual([
      { p_outbox_id: 1, ...sentBoth },
      { p_outbox_id: 2, ...sentBoth },
      { p_outbox_id: 3, ...sentBoth },
    ]);
  });

  it("on the schedule: claims older pushes until nothing is left", async () => {
    const send = vi.fn().mockResolvedValue({});
    const { db, claims } = fakeDb([[row()], [row({ outbox_id: 2 })]]);
    expect(await deliver(db, { vapid, send: asSend(send) })).toEqual({ claimed: 2, sent: 2, retry: 0, failed: 0 });
    expect(claims).toHaveLength(3);
    expect(claims[0]).toEqual({ p_message_id: undefined, p_limit: 20 });
  });

  it("keeps going after a retry: the database holds a retried row for a minute", async () => {
    const send = vi.fn().mockRejectedValueOnce(fail(503)).mockRejectedValueOnce(fail(503)).mockResolvedValue({});
    const { db, recorded, claims } = fakeDb([[row()], [row({ outbox_id: 2 })]]);
    expect(await deliver(db, { vapid, send: asSend(send) })).toEqual({ claimed: 2, sent: 1, retry: 1, failed: 0 });
    expect(claims).toHaveLength(3);
    expect(recorded[0]).toMatchObject({ p_outbox_id: 1, p_outcome: "retry", p_error: "server_error" });
  });

  it("starts no pass once its time is up", async () => {
    const send = vi.fn().mockResolvedValue({});
    let clock = 0;
    const { db, claims } = fakeDb([[row()], [row()], [row()]]);
    await deliver(db, { vapid, send: asSend(send), until: 100, now: () => (clock += 60) });
    expect(claims).toHaveLength(1);
  });

  it("sends to at most 20 recipients at once", async () => {
    let open = 0;
    let most = 0;
    const send = vi.fn(async () => {
      open += 1;
      most = Math.max(most, open);
      await new Promise((resolve) => setTimeout(resolve, 1));
      open -= 1;
    });
    const batch = (from: number, size = 20) => Array.from({ length: size }, (_, i) => ({ ...oneDevice(), outbox_id: from + i }));
    const { db } = fakeDb([batch(1), batch(21), batch(41, 5)]);
    expect((await deliver(db, { messageId: GROUP, vapid, send: asSend(send) })).sent).toBe(45);
    expect(most).toBe(20);
  });

  it("reports a failed claim by its code, never its message", async () => {
    const rpc = vi.fn().mockResolvedValue({ data: null, error: { code: "42501", message: "https://fcm.googleapis.com/x" } });
    await expect(deliver({ rpc } as never, { vapid })).rejects.toThrow(/^claim_push failed: 42501$/);
  });
});

describe("sendTest", () => {
  const ENDPOINT = "https://fcm.googleapis.com/a";
  const text = { title: "Test from the app", body: "This is how a message will look." };
  const device = { id: SUB_A, endpoint: ENDPOINT, p256dh: "k", auth: "a" };

  function db(target: { data?: unknown; error?: { message: string; code?: string } | null } = { data: [device] }) {
    const calls: Array<[string, unknown]> = [];
    return {
      calls,
      rpc: vi.fn(async (name: string, args: unknown) => {
        calls.push([name, args]);
        if (name === "test_push_target") return { data: target.data ?? null, error: target.error ?? null };
        return { data: null, error: null };
      }),
    };
  }

  it("sends the fixed words, with no group and no topic, to that device only, then records it", async () => {
    const d = db();
    const send = vi.fn(async () => ({}));
    await expect(sendTest(d as never, RECIPIENT, ENDPOINT, text, { vapid, send: asSend(send) })).resolves.toBe("sent");
    expect(d.calls[0]).toEqual(["test_push_target", { p_user_id: RECIPIENT, p_endpoint: ENDPOINT }]);
    expect(send).toHaveBeenCalledTimes(1);
    const [sub, body, options] = send.mock.calls[0] as unknown as [{ endpoint: string }, string, Record<string, unknown>];
    expect(sub.endpoint).toBe(ENDPOINT);
    expect(JSON.parse(body)).toEqual(text);
    expect(options.topic).toBeUndefined();
    expect(d.calls[1]).toEqual(["record_test_push", { p_user_id: RECIPIENT, p_sent_ids: [SUB_A], p_dead_ids: [] }]);
  });

  it("says no_device when the endpoint isn't the person's, and sends nothing", async () => {
    const d = db({ data: [] });
    const send = vi.fn();
    await expect(sendTest(d as never, RECIPIENT, ENDPOINT, text, { vapid, send: asSend(send) })).resolves.toBe("no_device");
    expect(send).not.toHaveBeenCalled();
    expect(d.calls).toHaveLength(1);
  });

  it("passes on rate_limited; any other database error is failed", async () => {
    await expect(sendTest(db({ error: { message: "rate_limited", code: "P0001" } }) as never, RECIPIENT, ENDPOINT, text, { vapid })).resolves.toBe("rate_limited");
    await expect(sendTest(db({ error: { message: "boom" } }) as never, RECIPIENT, ENDPOINT, text, { vapid })).resolves.toBe("failed");
  });

  it("deletes a gone device and says no_device; no answer is no_answer", async () => {
    const gone = db();
    await expect(sendTest(gone as never, RECIPIENT, ENDPOINT, text, { vapid, send: asSend(vi.fn(async () => { throw fail(410); })) })).resolves.toBe("no_device");
    expect(gone.calls[1]).toEqual(["record_test_push", { p_user_id: RECIPIENT, p_sent_ids: [], p_dead_ids: [SUB_A] }]);
    const slow = db();
    await expect(sendTest(slow as never, RECIPIENT, ENDPOINT, text, { vapid, send: asSend(vi.fn(async () => { throw Object.assign(new Error("x"), { code: "ETIMEDOUT" }); })) })).resolves.toBe("no_answer");
  });

  it("sends nothing and asks nothing without push keys", async () => {
    const d = db();
    await expect(sendTest(d as never, RECIPIENT, ENDPOINT, text, { vapid: null })).resolves.toBe("not_configured");
    expect(d.calls).toHaveLength(0);
  });
});
