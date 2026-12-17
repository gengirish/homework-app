// @vitest-environment node
import { beforeEach, expect, test, vi } from "vitest";

import { t } from "@/lib/copy";

vi.mock("server-only", () => ({}));
vi.mock("next/navigation", () => ({ redirect: vi.fn(), forbidden: vi.fn() }));
vi.mock("@/lib/auth/session", () => ({ requireRole: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({ createClient: vi.fn() }));
vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: vi.fn(() => {
    throw new Error("the secret key must not be used here");
  }),
}));

const sendTestPushFor = vi.fn();
vi.mock("@/features/push/server/test-push", () => ({ sendTestPushFor: (...a: unknown[]) => sendTestPushFor(...a) }));

const { requireRole } = await import("@/lib/auth/session");
const { createClient } = await import("@/lib/supabase/server");
const { savePushSubscription, deletePushSubscription, sendTestPush } = await import("./actions");

const good = {
  endpoint: "https://fcm.googleapis.com/fcm/send/abc",
  keys: { p256dh: "BNcRdreALRFXTkOOUHK1EtK2wtaz5Ry4YfYCA_0QTpQtUbVlUls0VJXg7A8u-Ts1XbjhazAkj7I99e8QcYP7DkM", auth: "tBHItJI5svbpez7KI4CCXg" },
  platform: "android",
};

const rpc = vi.fn();
beforeEach(() => {
  vi.clearAllMocks();
  rpc.mockResolvedValue({ error: null });
  vi.mocked(requireRole).mockResolvedValue({ id: "x" } as never);
  vi.mocked(createClient).mockResolvedValue({ rpc } as never);
});

test("save checks the person first, then calls the database function with the person's own client", async () => {
  expect(await savePushSubscription(good)).toEqual({ ok: true, data: undefined });
  expect(requireRole).toHaveBeenCalledWith();
  expect(rpc).toHaveBeenCalledWith("save_push_subscription", {
    p_endpoint: good.endpoint,
    p_p256dh: good.keys.p256dh,
    p_auth: good.keys.auth,
    p_platform: "android",
  });
});

test("save sends the actor nowhere: nothing from the input names a person", async () => {
  await savePushSubscription({ ...good, userId: "someone-else", profile_id: "someone-else" });
  const args = rpc.mock.calls[0][1];
  expect(Object.keys(args).sort()).toEqual(["p_auth", "p_endpoint", "p_p256dh", "p_platform"]);
});

test.each([
  ["an http endpoint", { ...good, endpoint: "http://fcm.googleapis.com/x" }],
  ["a missing key", { ...good, keys: { p256dh: good.keys.p256dh } }],
  ["a key with bad characters", { ...good, keys: { ...good.keys, auth: "no spaces allowed" } }],
  ["an unknown platform", { ...good, platform: "toaster" }],
  ["nothing", undefined],
])("save refuses %s without calling the database", async (_n, input) => {
  const result = await savePushSubscription(input);
  expect(result).toEqual({ ok: false, message: t("err.generic") });
  expect(rpc).not.toHaveBeenCalled();
});

test("save turns a database refusal into plain words, never the raw error", async () => {
  rpc.mockResolvedValue({ error: { code: "P0001", message: "invalid_value: endpoint https://fcm.googleapis.com/x" } });
  const result = await savePushSubscription(good);
  expect(result).toEqual({ ok: false, message: t("err.generic") });
  expect(JSON.stringify(result)).not.toContain("fcm.googleapis.com");
});

test("delete calls delete_push_subscription for the endpoint", async () => {
  expect(await deletePushSubscription({ endpoint: good.endpoint })).toEqual({ ok: true, data: undefined });
  expect(rpc).toHaveBeenCalledWith("delete_push_subscription", { p_endpoint: good.endpoint });
});

test("delete refuses a bad endpoint without calling the database", async () => {
  expect((await deletePushSubscription({ endpoint: "nope" })).ok).toBe(false);
  expect((await deletePushSubscription({})).ok).toBe(false);
  expect(rpc).not.toHaveBeenCalled();
});

test("both stop when the person may not act (the guard redirects by throwing)", async () => {
  vi.mocked(requireRole).mockRejectedValue(new Error("NEXT_REDIRECT"));
  await expect(savePushSubscription(good)).rejects.toThrow("NEXT_REDIRECT");
  await expect(deletePushSubscription({ endpoint: good.endpoint })).rejects.toThrow("NEXT_REDIRECT");
  expect(createClient).not.toHaveBeenCalled();
});

test("sendTestPush refuses bad input without sending anything", async () => {
  for (const bad of [null, {}, { endpoint: "http://insecure.example.com/x" }, { endpoint: 5 }]) {
    expect((await sendTestPush(bad)).ok).toBe(false);
  }
  expect(sendTestPushFor).not.toHaveBeenCalled();
});

test("sendTestPush uses the verified account, never a user id from the browser", async () => {
  sendTestPushFor.mockResolvedValue("sent");
  const result = await sendTestPush({ endpoint: good.endpoint, userId: "someone-else", user_id: "someone-else" });
  expect(result).toEqual({ ok: true, data: { outcome: "sent" } });
  expect(sendTestPushFor).toHaveBeenCalledWith("x", good.endpoint);
  expect(JSON.stringify(result)).not.toContain(good.endpoint);
});
