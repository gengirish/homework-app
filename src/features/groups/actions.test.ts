import { beforeEach, describe, expect, it, vi } from "vitest";

import { t } from "@/lib/copy";

vi.mock("server-only", () => ({}));

const requireRole = vi.fn(async () => ({ id: "admin-1" }));
vi.mock("@/lib/auth/session", () => ({ requireRole }));

// redirect() works by throwing, so the mock does too.
const redirect = vi.fn((url: string) => {
  throw new Error(`redirect:${url}`);
});
vi.mock("next/navigation", () => ({ redirect }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

type Reply = { data?: unknown; error?: { code?: string; message: string } | null };
const rpc = vi.fn<(name: string, args: Record<string, unknown>) => Promise<Reply>>();
vi.mock("@/lib/supabase/server", () => ({ createClient: async () => ({ rpc }) }));

const actions = await import("./actions");

const GROUP = "11111111-1111-4111-8111-111111111111";
const SUBJECT = "22222222-2222-4222-8222-222222222222";
const CLASS = "33333333-3333-4333-8333-333333333333";
const STUDENT_A = "44444444-4444-4444-8444-444444444444";
const STUDENT_B = "55555555-5555-4555-8555-555555555555";
const PARENT_A = "66666666-6666-4666-8666-666666666666";
const PARENT_B = "77777777-7777-4777-8777-777777777777";

function form(entries: [string, string][]): FormData {
  const data = new FormData();
  for (const [key, value] of entries) data.append(key, value);
  return data;
}

const raised = (code: string) => ({ error: { code: "P0001", message: code } });

beforeEach(() => {
  rpc.mockReset();
  redirect.mockClear();
  requireRole.mockClear();
});

describe("createGroup", () => {
  const entries = (name: string): [string, string][] => [
    ["name", name],
    ["subjectId", SUBJECT],
    ["classId", CLASS],
  ];

  it("passes the trimmed name, subject and class, then goes to add the members", async () => {
    rpc.mockResolvedValue({ data: GROUP, error: null });
    await expect(actions.createGroup(null, form(entries("  Year 10 Maths  ")))).rejects.toThrow(
      `redirect:/admin/groups/${GROUP}/add?done=created`,
    );
    expect(requireRole).toHaveBeenCalledWith("admin");
    expect(rpc).toHaveBeenCalledWith("create_group", {
      p_name: "Year 10 Maths",
      p_subject_id: SUBJECT,
      p_class_id: CLASS,
    });
  });

  it("shows name_taken next to the name box", async () => {
    rpc.mockResolvedValue(raised("name_taken"));
    const result = await actions.createGroup(null, form(entries("Year 10 Maths")));
    expect(result).toEqual({
      ok: false,
      message: t("agroups.form.err.name_taken"),
      fields: { name: t("agroups.form.err.name_taken") },
    });
  });

  it("does not call the database when the name is blank", async () => {
    const result = await actions.createGroup(null, form(entries("   ")));
    expect(result.ok).toBe(false);
    expect(rpc).not.toHaveBeenCalled();
  });
});

describe("addMembers", () => {
  const base = (): [string, string][] => [
    ["groupId", GROUP],
    ["personIds[]", STUDENT_A],
    ["personIds[]", STUDENT_B],
    ["parentIds[]", PARENT_A],
  ];

  it("sends the people picked and only the parents still ticked", async () => {
    rpc.mockResolvedValue({
      data: [
        { person_id: STUDENT_A, added: true },
        { person_id: STUDENT_B, added: true },
        { person_id: PARENT_A, added: true },
      ],
      error: null,
    });
    await expect(actions.addMembers(null, form(base()))).rejects.toThrow(`redirect:/admin/groups/${GROUP}?done=added&n=3`);
    expect(rpc).toHaveBeenCalledWith("add_members", {
      p_group_id: GROUP,
      p_person_ids: [STUDENT_A, STUDENT_B],
      p_parent_ids: [PARENT_A],
    });
  });

  it("sends no parents for 'students only', even when some are ticked", async () => {
    rpc.mockResolvedValue({ data: [{ person_id: STUDENT_A, added: true }], error: null });
    await expect(actions.addMembers(null, form([...base(), ["mode", "students_only"]]))).rejects.toThrow(
      `redirect:/admin/groups/${GROUP}?done=added&n=1&who=${STUDENT_A}`,
    );
    expect(rpc.mock.calls[0]?.[1]).toMatchObject({ p_parent_ids: [] });
  });

  it("says a group can have up to 200 members for group_full", async () => {
    rpc.mockResolvedValue(raised("group_full"));
    const result = await actions.addMembers(null, form(base()));
    expect(result).toMatchObject({ ok: false, message: t("agroups.members.add_err_full") });
  });

  it("says the group is archived for group_archived", async () => {
    rpc.mockResolvedValue(raised("group_archived"));
    const result = await actions.addMembers(null, form(base()));
    expect(result).toMatchObject({ ok: false, message: t("agroups.members.add_err_archived") });
  });

  it("uses the screen's own sentence for not_allowed", async () => {
    rpc.mockResolvedValue(raised("not_allowed"));
    const result = await actions.addMembers(null, form(base()));
    expect(result).toMatchObject({ ok: false, message: t("agroups.members.add_err") });
  });

  it("refuses an empty choice before calling the database", async () => {
    const result = await actions.addMembers(null, form([["groupId", GROUP]]));
    expect(result.ok).toBe(false);
    expect(rpc).not.toHaveBeenCalled();
  });
});

describe("removeMember", () => {
  it("calls remove_member with the parents still ticked, then goes back to the group", async () => {
    rpc.mockResolvedValue({ data: null, error: null });
    await expect(
      actions.removeMember(
        null,
        form([
          ["groupId", GROUP],
          ["personId", STUDENT_A],
          ["parentIds[]", PARENT_B],
        ]),
      ),
    ).rejects.toThrow(`redirect:/admin/groups/${GROUP}?done=removed&who=${STUDENT_A}`);
    expect(rpc).toHaveBeenCalledWith("remove_member", {
      p_group_id: GROUP,
      p_person_id: STUDENT_A,
      p_parent_ids: [PARENT_B],
    });
  });

  it("sends no parents when every box was unticked", async () => {
    rpc.mockResolvedValue({ data: null, error: null });
    await expect(
      actions.removeMember(null, form([["groupId", GROUP], ["personId", STUDENT_A]])),
    ).rejects.toThrow("redirect:");
    expect(rpc.mock.calls[0]?.[1]).toMatchObject({ p_parent_ids: [] });
  });

  it("does not show the raw error", async () => {
    rpc.mockResolvedValue({ error: { code: "XX000", message: "boom with +447700900123" } });
    const result = await actions.removeMember(null, form([["groupId", GROUP], ["personId", STUDENT_A]]));
    expect(result).toEqual({ ok: false, message: t("agroups.members.remove_err") });
  });
});

describe("archiveGroup and restoreGroup", () => {
  it("archive calls archive_group, with the reason when there is one", async () => {
    rpc.mockResolvedValue({ data: null, error: null });
    await expect(
      actions.archiveGroup(null, form([["groupId", GROUP], ["reason", " term ended "]])),
    ).rejects.toThrow(`redirect:/admin/groups?done=archived&g=${GROUP}`);
    expect(rpc).toHaveBeenCalledWith("archive_group", { p_group_id: GROUP, p_reason: "term ended" });
  });

  it("archive without a reason sends none", async () => {
    rpc.mockResolvedValue({ data: null, error: null });
    await expect(actions.archiveGroup(null, form([["groupId", GROUP]]))).rejects.toThrow("redirect:");
    expect(rpc).toHaveBeenCalledWith("archive_group", { p_group_id: GROUP });
  });

  it("restore calls restore_group", async () => {
    rpc.mockResolvedValue({ data: null, error: null });
    await expect(actions.restoreGroup(null, form([["groupId", GROUP]]))).rejects.toThrow(
      `redirect:/admin/groups?done=restored&g=${GROUP}`,
    );
    expect(rpc).toHaveBeenCalledWith("restore_group", { p_group_id: GROUP });
  });

  it("restore into a taken name shows the name_taken sentence", async () => {
    rpc.mockResolvedValue(raised("name_taken"));
    const result = await actions.restoreGroup(null, form([["groupId", GROUP]]));
    expect(result).toEqual({ ok: false, message: t("agroups.form.err.name_taken") });
  });
});
