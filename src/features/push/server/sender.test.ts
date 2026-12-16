// @vitest-environment node
import { WebPushError } from "web-push";
import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import type { ClaimedPush } from "@/lib/contracts/push";

import { classify, deliver, sendToDevices, topicFor, vapidFromEnv, type Send } from "./sender";

const GROUP = "0b6f3c1e-1111-4222-8333-444455556666";
const RECIPIENT = "1a2b3c4d-1111-4222-8333-444455556666";
const SUB_A = "2a2b3c4d-1111-4222-8333-444455556666";
const SUB_B = "3a2b3c4d-1111-4222-8333-444455556666";
const vapid = { subject: "mailto:push@example.com", publicKey: "pub", privateKey: "priv" };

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
  it("needs all three values", () => {
    expect(vapidFromEnv({ NEXT_PUBLIC_VAPID_PUBLIC_KEY: "p", VAPID_PRIVATE_KEY: "s" })).toBeNull();
    expect(
      vapidFromEnv({ NEXT_PUBLIC_VAPID_PUBLIC_KEY: "p", VAPID_PRIVATE_KEY: "s", VAPID_SUBJECT: "mailto:a@example.com" }),
    ).toEqual({ publicKey: "p", privateKey: "s", subject: "mailto:a@example.com" });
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
    expect(classify(new Error("socket hang up"))).toEqual({ kind: "retry", code: "timeout" });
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
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    expect(await deliver(db, { vapid: null })).toEqual({ claimed: 0, sent: 0, retry: 0, failed: 0 });
    expect(claims).toHaveLength(0);
    error.mockRestore();
  });

  it("with a message id: claims once for that message and records each result", async () => {
    const send = vi.fn().mockResolvedValue({});
    const { db, recorded, claims } = fakeDb([[row(), row({ outbox_id: 2 })], [row({ outbox_id: 3 })]]);
    expect(await deliver(db, { messageId: GROUP, vapid, send: asSend(send) })).toEqual({
      claimed: 2,
      sent: 2,
      retry: 0,
      failed: 0,
    });
    expect(claims).toEqual([{ p_message_id: GROUP, p_limit: 200 }]);
    const sentBoth = { p_outcome: "sent", p_error: null, p_dead_subscription_ids: [], p_sent_subscription_ids: [SUB_A, SUB_B] };
    expect(recorded).toEqual([
      { p_outbox_id: 1, ...sentBoth },
      { p_outbox_id: 2, ...sentBoth },
    ]);
  });

  it("on the schedule: claims again until nothing is left", async () => {
    const send = vi.fn().mockResolvedValue({});
    const { db, claims } = fakeDb([[row()], [row({ outbox_id: 2 })]]);
    expect(await deliver(db, { vapid, send: asSend(send) })).toEqual({ claimed: 2, sent: 2, retry: 0, failed: 0 });
    expect(claims).toHaveLength(3);
    expect(claims[0]).toEqual({ p_message_id: undefined, p_limit: 200 });
  });

  it("on the schedule: stops after a pass with a retry, so a failing device is tried once a minute", async () => {
    const send = vi.fn().mockRejectedValue(fail(503));
    const { db, claims } = fakeDb([[row()], [row()], [row()]]);
    expect(await deliver(db, { vapid, send: asSend(send) })).toEqual({ claimed: 1, sent: 0, retry: 1, failed: 0 });
    expect(claims).toHaveLength(1);
  });

  it("on the schedule: stops when its time is up", async () => {
    const send = vi.fn().mockResolvedValue({});
    let clock = 0;
    const { db, claims } = fakeDb([[row()], [row()], [row()]]);
    await deliver(db, { vapid, send: asSend(send), until: 50, now: () => (clock += 60) });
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
    const many = Array.from({ length: 45 }, (_, i) => ({ ...oneDevice(), outbox_id: i + 1 }));
    const { db } = fakeDb([many]);
    expect((await deliver(db, { messageId: GROUP, vapid, send: asSend(send) })).sent).toBe(45);
    expect(most).toBe(20);
  });

  it("reports a failed claim by its code, never its message", async () => {
    const rpc = vi.fn().mockResolvedValue({ data: null, error: { code: "42501", message: "https://fcm.googleapis.com/x" } });
    await expect(deliver({ rpc } as never, { vapid })).rejects.toThrow(/^claim_push failed: 42501$/);
  });
});
