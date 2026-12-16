import { beforeEach, describe, expect, it, vi } from "vitest";

import { t } from "@/lib/copy";

vi.mock("server-only", () => ({}));

const requireRole = vi.fn<(...roles: string[]) => Promise<{ id: string }>>(async () => ({ id: "student-1" }));
vi.mock("@/lib/auth/session", () => ({ requireRole }));

const announce = vi.fn();
vi.mock("@/features/push/server/announce", () => ({ announce }));

type Reply = { data?: unknown; error?: { code?: string; message: string } | null };
const rpc = vi.fn<(name: string, args: Record<string, unknown>) => { maybeSingle: () => Promise<Reply> }>();
vi.mock("@/lib/supabase/server", () => ({ createClient: async () => ({ rpc }) }));

const { sendMessage } = await import("./actions");

const GROUP = "11111111-1111-4111-8111-111111111111";
const CLIENT = "22222222-2222-4222-8222-222222222222";
const reply = (value: Reply) => rpc.mockReturnValue({ maybeSingle: async () => value });

beforeEach(() => {
  rpc.mockReset();
  announce.mockReset();
  requireRole.mockClear();
});

describe("sendMessage", () => {
  it("asks for a teacher, student or parent first", async () => {
    reply({ data: { id: "m1", created_at: "2026-12-16T10:00:00Z" } });
    await sendMessage({ groupId: GROUP, clientId: CLIENT, body: "Hello" });
    expect(requireRole).toHaveBeenCalledWith("teacher", "student", "parent");
  });

  it("stores the trimmed text with the client id, then announces it", async () => {
    reply({ data: { id: "m1", created_at: "2026-12-16T10:00:00Z" } });
    const result = await sendMessage({ groupId: GROUP, clientId: CLIENT, body: "  Hello  " });
    expect(rpc).toHaveBeenCalledWith("send_message", { p_group_id: GROUP, p_client_id: CLIENT, p_body: "Hello" });
    expect(announce).toHaveBeenCalledExactlyOnceWith("m1");
    expect(result).toEqual({ ok: true, data: { id: "m1", created_at: "2026-12-16T10:00:00Z" } });
  });

  it("refuses an empty or too long message without calling the database", async () => {
    const empty = await sendMessage({ groupId: GROUP, clientId: CLIENT, body: "   " });
    const long = await sendMessage({ groupId: GROUP, clientId: CLIENT, body: "x".repeat(2001) });
    expect(empty).toEqual({ ok: false, message: t("chat.composer.err_empty") });
    expect(long).toEqual({ ok: false, message: t("chat.composer.err_too_long") });
    expect(rpc).not.toHaveBeenCalled();
    expect(announce).not.toHaveBeenCalled();
  });

  it("refuses a client id that is not a uuid", async () => {
    const result = await sendMessage({ groupId: GROUP, clientId: "nope", body: "Hi" });
    expect(result).toEqual({ ok: false, message: t("err.generic") });
    expect(rpc).not.toHaveBeenCalled();
  });

  it.each([
    ["not_found", t("err.not_available")],
    ["group_archived", t("chat.err.group_archived")],
    ["rate_limited", t("err.rate_limited")],
  ])("turns the code %s into its text and does not announce", async (code, text) => {
    reply({ error: { code: "P0001", message: code } });
    const result = await sendMessage({ groupId: GROUP, clientId: CLIENT, body: "Hi" });
    expect(result).toEqual({ ok: false, message: text });
    expect(announce).not.toHaveBeenCalled();
  });

  it("never shows a raw database message", async () => {
    reply({ error: { code: "42501", message: "permission denied for table messages" } });
    const result = await sendMessage({ groupId: GROUP, clientId: CLIENT, body: "Hi" });
    expect(result).toEqual({ ok: false, message: t("err.generic") });
    expect(announce).not.toHaveBeenCalled();
  });

  it("does not announce when nothing came back", async () => {
    reply({ data: null });
    const result = await sendMessage({ groupId: GROUP, clientId: CLIENT, body: "Hi" });
    expect(result.ok).toBe(false);
    expect(announce).not.toHaveBeenCalled();
  });
});
