// @vitest-environment node
/* eslint-disable @typescript-eslint/no-explicit-any -- the fakes only need to look like the clients */
import { beforeEach, expect, test, vi } from "vitest";

import { t } from "@/lib/copy";

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => ({
  redirect: vi.fn((to: string) => {
    throw new Error(`REDIRECT:${to}`);
  }),
}));
vi.mock("@/lib/auth/session", () => ({ requireRole: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({ createClient: vi.fn() }));
vi.mock("@/features/files/queries", () => ({ getUploadLimits: vi.fn() }));

const { requireRole } = await import("@/lib/auth/session");
const { createClient } = await import("@/lib/supabase/server");
const { getUploadLimits } = await import("@/features/files/queries");
const { submitWork, removeFile } = await import("./actions");

const SUBMISSION = "00000000-0000-4000-8000-0000000000d1";
const HOMEWORK = "00000000-0000-4000-8000-0000000000c1";
const FILE = "00000000-0000-4000-8000-0000000000f1";

let rpc: ReturnType<typeof vi.fn>;
let deleted: { eq: (...args: unknown[]) => void; result: { data: any; error: any } };

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(requireRole).mockResolvedValue({ id: "student-1" } as any);
  vi.mocked(getUploadLimits).mockResolvedValue({ maxFileMb: 10, maxFiles: 5, mimes: [] });
  rpc = vi.fn().mockResolvedValue({ data: [{ submitted_at: "x", is_late: false }], error: null });
  deleted = { eq: vi.fn() as unknown as (...args: unknown[]) => void, result: { data: { id: FILE }, error: null } };
  const chain: any = {
    delete: () => chain,
    eq: (...args: unknown[]) => (deleted.eq(...args), chain),
    select: () => chain,
    single: async () => deleted.result,
  };
  vi.mocked(createClient).mockResolvedValue({ rpc, from: vi.fn(() => chain) } as any);
});

test("a wrong role never reaches the database", async () => {
  vi.mocked(requireRole).mockRejectedValue(new Error("not allowed"));
  await expect(submitWork({ submissionId: SUBMISSION })).rejects.toThrow();
  await expect(removeFile(HOMEWORK, null, new FormData())).rejects.toThrow();
  expect(createClient).not.toHaveBeenCalled();
});

test("only a student is asked for", async () => {
  await submitWork({ submissionId: SUBMISSION });
  expect(requireRole).toHaveBeenCalledWith("student");
});

test("hand in calls the one function with the id and no time of any kind", async () => {
  const result = await submitWork({ submissionId: SUBMISSION });
  expect(result).toEqual({ ok: true, data: { alreadyHandedIn: false } });
  expect(rpc).toHaveBeenCalledTimes(1);
  expect(rpc).toHaveBeenCalledWith("submit_submission", { p_submission_id: SUBMISSION });
});

test("a time sent by the browser is ignored", async () => {
  await submitWork({ submissionId: SUBMISSION, submittedAt: "2020-01-01T00:00:00Z" } as any);
  expect(rpc.mock.calls[0][1]).toEqual({ p_submission_id: SUBMISSION });
});

test("a bad id is refused before the database", async () => {
  const result = await submitWork({ submissionId: "nope" });
  expect(result.ok).toBe(false);
  expect(rpc).not.toHaveBeenCalled();
});

test.each([
  ["no_files", t("student.homework.submit_disabled_no_files")],
  ["file_missing", t("student.homework.submit_error_file_missing")],
  ["too_many_files", t("student.homework.error_too_many_files", { max_count: 5 })],
  ["not_found", t("student.homework.submit_error")],
])("%s gives this screen's own text", async (code, text) => {
  rpc.mockResolvedValue({ data: null, error: { code: "P0001", message: code } });
  expect(await submitWork({ submissionId: SUBMISSION })).toEqual({ ok: false, message: text });
});

test("an unknown error gives the general hand-in text and never the raw message", async () => {
  rpc.mockResolvedValue({ data: null, error: { code: "XX000", message: "secret detail" } });
  expect(await submitWork({ submissionId: SUBMISSION })).toEqual({ ok: false, message: t("student.homework.submit_error") });
});

test("already handed in is not a failure: it goes to the locked page", async () => {
  rpc.mockResolvedValue({ data: null, error: { code: "P0001", message: "already_submitted" } });
  expect(await submitWork({ submissionId: SUBMISSION })).toEqual({ ok: true, data: { alreadyHandedIn: true } });
});

test("removing a file deletes that one row and goes back to the page", async () => {
  const form = new FormData();
  form.set("fileId", FILE);
  await expect(removeFile(HOMEWORK, null, form)).rejects.toThrow(`REDIRECT:/student/homework/${HOMEWORK}`);
  expect(deleted.eq).toHaveBeenCalledWith("id", FILE);
});

test("removing from a locked version changes no row and fails in plain words", async () => {
  deleted.result = { data: null, error: { code: "PGRST116", message: "0 rows" } };
  const form = new FormData();
  form.set("fileId", FILE);
  expect(await removeFile(HOMEWORK, null, form)).toEqual({ ok: false, message: t("common.not_available") });
});

test("removing with a bad id is refused before the database", async () => {
  const form = new FormData();
  form.set("fileId", "x");
  expect((await removeFile(HOMEWORK, null, form)).ok).toBe(false);
  expect(createClient).not.toHaveBeenCalled();
});
