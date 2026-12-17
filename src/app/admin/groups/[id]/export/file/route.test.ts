// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";

import { EXPORT_MAX_ROWS } from "@/lib/contracts/messages";
import { t } from "@/lib/copy";
import { CONTACTS, fakeRows } from "@/features/moderation/export/fixtures";

vi.mock("server-only", () => ({}));
type Admin = { id: string; display_name: string };
const requireRole = vi.fn<(...roles: string[]) => Promise<Admin>>(async () => ({ id: "admin-1", display_name: "Priya Menon" }));
vi.mock("@/lib/auth/session", () => ({ requireRole }));
vi.mock("@/features/groups/queries", () => ({
  isId: (value: string) => /^[0-9a-f-]{36}$/.test(value),
  getGroup: async () => ({ id: GROUP, name: "Year 10 A Maths", subject: "Maths", className: "Year 10 A" }),
}));

type Reply = { data: unknown; error: { code?: string; message: string } | null };
const rpc = vi.fn<(name: string, args: Record<string, unknown>) => Promise<Reply>>();
vi.mock("@/lib/supabase/server", () => ({ createClient: async () => ({ rpc }) }));

const GROUP = "11111111-1111-4111-8111-111111111111";
const { POST } = await import("./route");
const ctx = { params: Promise.resolve({ id: GROUP }) } as never;

function req(fields: Record<string, string>, headers: Record<string, string> = { origin: "https://app.test", host: "app.test" }) {
  const body = new FormData();
  for (const [k, v] of Object.entries(fields)) body.append(k, v);
  return new Request("https://app.test/admin/groups/x/export/file", { method: "POST", body, headers });
}
const ok = { format: "csv", timeZone: "Asia/Dubai", includeHidden: "true" };

beforeEach(() => {
  rpc.mockReset();
  requireRole.mockClear();
  requireRole.mockImplementation(async () => ({ id: "admin-1", display_name: "Priya Menon" }));
  rpc.mockResolvedValue({ data: fakeRows(60), error: null });
});

describe("POST /admin/groups/[id]/export/file", () => {
  it("is not for anyone who is not an admin", async () => {
    requireRole.mockRejectedValue(new Error("forbidden"));
    await expect(POST(req(ok), ctx)).rejects.toThrow("forbidden");
    expect(requireRole).toHaveBeenCalledWith("admin");
    expect(rpc).not.toHaveBeenCalled();
  });

  it("refuses a wrong or missing Origin", async () => {
    for (const headers of <Record<string, string>[]>[{ origin: "https://evil.test", host: "app.test" }, { host: "app.test" }, { origin: "null", host: "app.test" }]) {
      const res = await POST(req(ok, headers), ctx);
      expect(res.status).toBe(403);
    }
    expect(rpc).not.toHaveBeenCalled();
  });

  it("has no GET", async () => {
    const route = await import("./route");
    expect("GET" in route).toBe(false);
  });

  it("refuses a bad form", async () => {
    expect((await POST(req({ ...ok, format: "docx" }), ctx)).status).toBe(400);
    expect((await POST(req({ ...ok, timeZone: "Mars/Base" }), ctx)).status).toBe(400);
    expect((await POST(req({ ...ok, from: "2026-12-01" }), ctx)).status).toBe(400);
    expect((await POST(req({ ...ok, from: "2026-12-14", to: "2026-12-01" }), ctx)).status).toBe(400);
    expect(rpc).not.toHaveBeenCalled();
  });

  it("with no dates asks for 2000-01-01 up to tomorrow", async () => {
    await POST(req(ok), ctx);
    const [name, args] = rpc.mock.calls[0];
    expect(name).toBe("export_group_json");
    expect(args.p_group_id).toBe(GROUP);
    expect(args.p_format).toBe("csv");
    expect(args.p_from).toBe("2000-01-01T00:00:00.000Z");
    const tomorrow = Date.parse(args.p_to as string);
    expect(Math.abs(tomorrow - (Date.now() + 86_400_000))).toBeLessThan(60_000);
  });

  it.each([
    ["Asia/Dubai", "2026-11-30T20:00:00.000Z", "2026-12-14T20:00:00.000Z"],
    ["America/New_York", "2026-12-01T05:00:00.000Z", "2026-12-15T05:00:00.000Z"],
    ["Asia/Kolkata", "2026-11-30T18:30:00.000Z", "2026-12-14T18:30:00.000Z"],
    ["Europe/London", "2026-12-01T00:00:00.000Z", "2026-12-15T00:00:00.000Z"],
  ])("turns the days into [from 00:00, day after to 00:00) in %s", async (timeZone, from, to) => {
    await POST(req({ ...ok, timeZone, from: "2026-12-01", to: "2026-12-14" }), ctx);
    expect(rpc.mock.calls[0][1]).toMatchObject({ p_from: from, p_to: to });
  });

  it("sends a CSV download that is never cached", async () => {
    const res = await POST(req(ok), ctx);
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toContain("text/csv");
    expect(res.headers.get("cache-control")).toBe("no-store");
    expect(res.headers.get("content-disposition")).toMatch(/^attachment; filename="group-year-10-a-maths-\d{4}-\d{2}-\d{2}\.csv"$/);
    const text = new TextDecoder("utf-8", { ignoreBOM: true }).decode(await res.arrayBuffer());
    expect(text.startsWith("﻿")).toBe(true);
    expect(text.split("\r\n")).toHaveLength(60 + 2);
  });

  it("sends a PDF download", async () => {
    const res = await POST(req({ ...ok, format: "pdf" }), ctx);
    expect(res.headers.get("content-type")).toBe("application/pdf");
    expect(res.headers.get("content-disposition")).toContain(".pdf");
    expect(Buffer.from(await res.arrayBuffer()).subarray(0, 5).toString()).toBe("%PDF-");
  });

  it("includeHidden off puts Removed by admin in place of the original; on keeps it", async () => {
    const on = await (await POST(req(ok), ctx)).text();
    expect(on).toContain("Original words of a hidden message");
    const off = await (await POST(req({ ...ok, includeHidden: "false" }), ctx)).text();
    expect(off).not.toContain("Original words");
    expect(off).toContain("Removed by admin");
  });

  it("holds no contact detail in what it sends", async () => {
    const text = await (await POST(req(ok), ctx)).text();
    for (const contact of CONTACTS) expect(text).not.toContain(contact);
  });

  it("says too big when the database refuses too many rows, and nothing for none", async () => {
    rpc.mockResolvedValue({ data: null, error: { code: "P0001", message: "too_many_rows" } });
    let res = await POST(req(ok), ctx);
    expect(res.status).toBe(413);
    expect(await res.json()).toEqual({ message: t("history.export.err_too_big") });
    rpc.mockResolvedValue({ data: [], error: null });
    res = await POST(req(ok), ctx);
    expect(res.status).toBe(422);
    expect(await res.json()).toEqual({ message: t("history.export.err_empty") });
  });

  it("makes a file of more than 1,000 rows (no Data API row cap)", async () => {
    rpc.mockResolvedValue({ data: fakeRows(1500), error: null });
    const res = await POST(req(ok), ctx);
    expect(res.status).toBe(200);
    const text = new TextDecoder("utf-8", { ignoreBOM: true }).decode(await res.arrayBuffer());
    expect(text.split("\r\n")).toHaveLength(1500 + 2);
  });

  it("still refuses more rows than the limit if they ever arrive, and anything that is not a list", async () => {
    rpc.mockResolvedValue({ data: fakeRows(EXPORT_MAX_ROWS + 1), error: null });
    expect((await POST(req(ok), ctx)).status).toBe(413);
    rpc.mockResolvedValue({ data: { rows: [] }, error: null });
    expect((await POST(req(ok), ctx)).status).toBe(500);
  });

  it("gives not found for a group that is not there, in the copy's words", async () => {
    rpc.mockResolvedValue({ data: null, error: { code: "P0001", message: "not_found" } });
    const res = await POST(req(ok), ctx);
    expect(res.status).toBe(404);
    expect(await res.json()).toEqual({ message: t("err.not_available") });
  });
});
