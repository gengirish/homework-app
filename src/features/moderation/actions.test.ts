// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";

import { t } from "@/lib/copy";

vi.mock("server-only", () => ({}));
const requireRole = vi.fn<(...roles: string[]) => Promise<{ id: string }>>(async () => ({ id: "admin-1" }));
vi.mock("@/lib/auth/session", () => ({ requireRole }));
const redirect = vi.fn((url: string) => {
  throw new Error(`redirect:${url}`);
});
vi.mock("next/navigation", () => ({ redirect }));
const revalidatePath = vi.fn();
vi.mock("next/cache", () => ({ revalidatePath }));

type Reply = { data?: unknown; error?: { code?: string; message: string } | null };
const rpc = vi.fn<(name: string, args: Record<string, unknown>) => Promise<Reply>>();
vi.mock("@/lib/supabase/server", () => ({ createClient: async () => ({ rpc }) }));

const { hideMessage, reviewFlag } = await import("./actions");

const MSG = "44444444-4444-4444-8444-444444444444";
const form = (entries: Record<string, string>) => {
  const data = new FormData();
  for (const [k, v] of Object.entries(entries)) data.append(k, v);
  return data;
};
const raised = (code: string) => ({ error: { code: "P0001", message: code } });

beforeEach(() => {
  rpc.mockReset();
  redirect.mockClear();
  requireRole.mockClear();
  revalidatePath.mockClear();
});

describe("hideMessage", () => {
  it("needs a reason: no choice gives the copy's text and calls nothing", async () => {
    const result = await hideMessage(null, form({ messageId: MSG, reasonChoice: "" }));
    expect(result).toMatchObject({ ok: false, fields: { reasonChoice: t("flags.hide.err_reason") } });
    expect(rpc).not.toHaveBeenCalled();
  });

  it("needs words for Other, and not only spaces", async () => {
    const result = await hideMessage(null, form({ messageId: MSG, reasonChoice: "other", reasonOther: "   " }));
    expect(result).toMatchObject({ ok: false, fields: { reasonOther: t("flags.hide.err_reason") } });
    expect(rpc).not.toHaveBeenCalled();
  });

  it("refuses more than 500 characters", async () => {
    const result = await hideMessage(null, form({ messageId: MSG, reasonChoice: "other", reasonOther: "x".repeat(501) }));
    expect(result.ok).toBe(false);
    expect(rpc).not.toHaveBeenCalled();
  });

  it("refuses an unknown choice", async () => {
    const result = await hideMessage(null, form({ messageId: MSG, reasonChoice: "made_up" }));
    expect(result.ok).toBe(false);
    expect(rpc).not.toHaveBeenCalled();
  });

  it("checks for an admin first, then calls hide_message with the choice's text", async () => {
    rpc.mockResolvedValue({ data: null, error: null });
    await expect(hideMessage(null, form({ messageId: MSG, reasonChoice: "contact" }))).rejects.toThrow(
      "redirect:/admin/moderation?done=hidden",
    );
    expect(requireRole).toHaveBeenCalledWith("admin");
    expect(rpc).toHaveBeenCalledWith("hide_message", { p_message_id: MSG, p_reason: t("flags.hide.reason.contact") });
    expect(revalidatePath).toHaveBeenCalledWith("/admin/moderation");
  });

  it("sends the typed words, trimmed, for Other", async () => {
    rpc.mockResolvedValue({ data: null, error: null });
    await expect(
      hideMessage(null, form({ messageId: MSG, reasonChoice: "other", reasonOther: "  Shared a quiz answer  " })),
    ).rejects.toThrow("redirect:");
    expect(rpc).toHaveBeenCalledWith("hide_message", { p_message_id: MSG, p_reason: "Shared a quiz answer" });
  });

  it("shows the copy's text for a database refusal, never the raw message", async () => {
    rpc.mockResolvedValue(raised("not_found"));
    expect(await hideMessage(null, form({ messageId: MSG, reasonChoice: "contact" }))).toEqual({
      ok: false,
      message: t("flags.hide.err"),
    });
    rpc.mockResolvedValue(raised("reason_required"));
    expect(await hideMessage(null, form({ messageId: MSG, reasonChoice: "contact" }))).toEqual({
      ok: false,
      message: t("flags.hide.err_reason"),
    });
    rpc.mockResolvedValue({ error: { message: "duplicate key value violates +447700900123" } });
    expect(await hideMessage(null, form({ messageId: MSG, reasonChoice: "contact" }))).toEqual({
      ok: false,
      message: t("err.generic"),
    });
    expect(redirect).not.toHaveBeenCalled();
  });

  it("refuses a message id that is not a uuid", async () => {
    const result = await hideMessage(null, form({ messageId: "nope", reasonChoice: "contact" }));
    expect(result.ok).toBe(false);
    expect(rpc).not.toHaveBeenCalled();
  });
});

describe("reviewFlag", () => {
  it("calls review_flag for an admin and goes back to the queue", async () => {
    rpc.mockResolvedValue({ data: null, error: null });
    await expect(reviewFlag(null, form({ messageId: MSG }))).rejects.toThrow("redirect:/admin/moderation?done=reviewed");
    expect(requireRole).toHaveBeenCalledWith("admin");
    expect(rpc).toHaveBeenCalledWith("review_flag", { p_message_id: MSG });
  });

  it("maps already_reviewed and not_found to the copy", async () => {
    rpc.mockResolvedValue(raised("already_reviewed"));
    expect(await reviewFlag(null, form({ messageId: MSG }))).toEqual({ ok: false, message: t("err.wrong_state") });
    rpc.mockResolvedValue(raised("not_found"));
    expect(await reviewFlag(null, form({ messageId: MSG }))).toEqual({ ok: false, message: t("flags.detail.err") });
  });

  it("refuses a bad id without calling the database", async () => {
    expect((await reviewFlag(null, form({ messageId: "x" }))).ok).toBe(false);
    expect(rpc).not.toHaveBeenCalled();
  });
});

describe("no un-hide", () => {
  it("only ever calls hide_message and review_flag, and no screen offers a restore", async () => {
    const fs = await import("node:fs");
    const path = await import("node:path");
    const roots = ["src/features/moderation", "src/app/admin/moderation", "src/app/admin/groups/[id]/history", "src/app/admin/groups/[id]/export"];
    const files: string[] = [];
    const walk = (dir: string) => {
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) walk(full);
        else if (/\.(tsx?)$/.test(entry.name) && !/\.test\./.test(entry.name)) files.push(full);
      }
    };
    for (const root of roots) walk(path.join(process.cwd(), root));
    expect(files.length).toBeGreaterThan(10);
    for (const file of files) {
      const source = fs.readFileSync(file, "utf8");
      expect(source, file).not.toMatch(/un_?hide|unhide|restore_message|hidden_at:\s*null|\.update\(/i);
      for (const [, name] of source.matchAll(/\.rpc\(\s*"([a-z_]+)"/g)) {
        expect(["hide_message", "review_flag", "admin_group_history", "admin_group_events", "group_people", "export_group", "export_group_json", "push_health"]).toContain(name);
      }
    }
  });
});
