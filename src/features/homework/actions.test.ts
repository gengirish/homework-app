import { beforeEach, describe, expect, test, vi } from "vitest";

import { t } from "@/lib/copy";

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw new Error(`REDIRECT:${url}`);
  },
}));

const requireRole = vi.fn();
vi.mock("@/lib/auth/session", () => ({ requireRole: (...roles: string[]) => requireRole(...roles) }));

const createClient = vi.fn();
vi.mock("@/lib/supabase/server", () => ({ createClient: () => createClient() }));

import { archiveGroup, createGroup, deleteDraft, publishHomework, saveHomework, updateGroup } from "./actions";

const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const form = (values: Record<string, string | readonly string[]>) => {
  const data = new FormData();
  for (const [key, value] of Object.entries(values)) {
    if (typeof value === "string") data.set(key, value);
    else for (const item of value) data.append(key, item);
  }
  return data;
};

type Reply = { data: unknown; error: { code?: string; message: string } | null };
type Call = { table: string; op: string; args: unknown[]; filters: unknown[][] };

/**
 * A client where each step answers with the reply for "table.operation" (or "rpc.name"), and every
 * insert, update and delete is written down.
 */
function stubClient(replies: Record<string, Reply> = {}) {
  const calls: Call[] = [];
  const answer = (key: string): Reply => replies[key] ?? { data: { id: id(77) }, error: null };
  const rpc = vi.fn((name: string) => Promise.resolve(answer(`rpc.${name}`)));
  const from = vi.fn((table: string) => {
    let current: Call | null = null;
    let operation = "select";
    const chain: unknown = new Proxy(
      {},
      {
        get: (_, key: string) => {
          if (key === "then") return (resolve: (value: Reply) => void) => resolve(answer(`${table}.${operation}`));
          return (...args: unknown[]) => {
            if (key === "insert" || key === "update" || key === "delete") {
              operation = key;
              current = { table, op: key, args, filters: [] };
              calls.push(current);
            } else if (current) {
              current.filters.push([key, ...args]);
            }
            return chain;
          };
        },
      },
    );
    return chain;
  });
  createClient.mockResolvedValue({ rpc, from });
  return { rpc, from, calls };
}

const draft = { title: "Fractions", subjectId: id(3), "targets[]": [`class:${id(1)}`, `student:${id(5)}`] };

const everyAction = [
  ["saveHomework", (f: FormData) => saveHomework(f), draft],
  ["publishHomework", (f: FormData) => publishHomework(f), { homeworkId: id(7) }],
  ["deleteDraft", (f: FormData) => deleteDraft(null, f), { homeworkId: id(7) }],
  ["createGroup", (f: FormData) => createGroup(null, f), { subjectId: id(3), name: "A", "studentIds[]": [id(5)] }],
  ["updateGroup", (f: FormData) => updateGroup(null, f), { groupId: id(8), name: "A", "studentIds[]": [id(5)] }],
  ["archiveGroup", (f: FormData) => archiveGroup(null, f), { groupId: id(8) }],
] as const;

beforeEach(() => {
  vi.clearAllMocks();
  requireRole.mockResolvedValue({ id: id(99), role: "teacher" });
});

describe("people who are not teachers", () => {
  test.each(everyAction)("%s asks for the teacher role first, and stops when refused", async (_name, run, values) => {
    requireRole.mockRejectedValue(new Error("NEXT_HTTP_ERROR_FALLBACK;403"));
    await expect(run(form(values))).rejects.toThrow();
    expect(requireRole).toHaveBeenCalledWith("teacher");
    expect(createClient).not.toHaveBeenCalled();
  });
});

describe("saving a draft", () => {
  test("a new draft calls save_homework with the targets and leaves out what is empty", async () => {
    const { rpc } = stubClient({ "rpc.save_homework": { data: id(70), error: null } });
    const result = await saveHomework(form(draft));
    expect(result).toEqual({ ok: true, data: { id: id(70) } });
    expect(rpc).toHaveBeenCalledWith("save_homework", {
      p_subject_id: id(3),
      p_title: "Fractions",
      p_targets: [
        { class_id: id(1), section_id: null, group_id: null, student_id: null },
        { class_id: null, section_id: null, group_id: null, student_id: id(5) },
      ],
    });
  });

  test("a second save sends the id, and the deadline is read as India time", async () => {
    const { rpc } = stubClient({ "rpc.save_homework": { data: id(70), error: null } });
    await saveHomework(
      form({ ...draft, homeworkId: id(70), deadlineDate: "2026-12-14", deadlineTime: "20:00", maxMarks: "20", instructions: "Do all." }),
    );
    expect(rpc).toHaveBeenCalledWith(
      "save_homework",
      expect.objectContaining({
        p_homework_id: id(70),
        p_deadline: "2026-12-14T14:30:00.000Z",
        p_max_marks: 20,
        p_instructions: "Do all.",
      }),
    );
  });

  test("no title: the field is named and the database is not called", async () => {
    const result = await saveHomework(form({ ...draft, title: "  " }));
    expect(result).toMatchObject({ ok: false, fields: { title: t("teacher.homework_create.title_required") } });
    expect(createClient).not.toHaveBeenCalled();
  });

  test.each([
    ["not_found", "common.not_available"],
    ["already_published", "teacher.homework_create.error_already_published"],
    ["target_not_assigned", "teacher.homework_create.error_unassigned"],
  ] as const)("%s gives its text", async (code, key) => {
    stubClient({ "rpc.save_homework": { data: null, error: { code: "P0001", message: code } } });
    expect(await saveHomework(form(draft))).toEqual({ ok: false, message: t(key) });
  });
});

describe("publishing", () => {
  test("calls publish_homework with the id and returns how many students got it", async () => {
    const { rpc } = stubClient({ "rpc.publish_homework": { data: 32, error: null } });
    expect(await publishHomework(form({ homeworkId: id(7) }))).toEqual({ ok: true, data: { count: 32 } });
    expect(rpc).toHaveBeenCalledWith("publish_homework", { p_homework_id: id(7) });
  });

  test("an id that is not an id never reaches the database", async () => {
    expect(await publishHomework(form({ homeworkId: "nope" }))).toMatchObject({ ok: false });
    expect(createClient).not.toHaveBeenCalled();
  });

  test("incomplete lists what is missing in plain words", async () => {
    stubClient({ "rpc.publish_homework": { data: null, error: { code: "P0001", message: "incomplete:pdf,deadline" } } });
    expect(await publishHomework(form({ homeworkId: id(7) }))).toEqual({
      ok: false,
      message: t("teacher.homework_create.error_incomplete", { fields: "a PDF and a deadline" }),
    });
  });

  test("already published is not a failure for the person", async () => {
    stubClient({ "rpc.publish_homework": { data: null, error: { code: "P0001", message: "already_published" } } });
    expect(await publishHomework(form({ homeworkId: id(7) }))).toEqual({ ok: true, data: { count: null } });
  });

  test.each([
    ["deadline_past", "teacher.homework_create.deadline_past"],
    ["no_recipients", "teacher.homework_create.error_no_recipients"],
    ["target_not_assigned", "teacher.homework_create.error_unassigned"],
  ] as const)("%s gives its text", async (code, key) => {
    stubClient({ "rpc.publish_homework": { data: null, error: { code: "P0001", message: code } } });
    expect(await publishHomework(form({ homeworkId: id(7) }))).toEqual({ ok: false, message: t(key) });
  });
});

describe("deleting a draft", () => {
  test("deletes it, asks for the row back, and goes to the list", async () => {
    const { calls } = stubClient();
    await expect(deleteDraft(null, form({ homeworkId: id(7) }))).rejects.toThrow("REDIRECT:/teacher/homework?show=drafts&deleted=1");
    expect(calls).toMatchObject([{ table: "homework", op: "delete", filters: expect.arrayContaining([["eq", "id", id(7)]]) }]);
  });

  test("a draft that is not there (or not yours) is not reported as deleted", async () => {
    stubClient({ "homework.delete": { data: null, error: { code: "PGRST116", message: "0 rows" } } });
    expect(await deleteDraft(null, form({ homeworkId: id(7) }))).toEqual({ ok: false, message: t("common.not_available") });
  });
});

describe("making a group", () => {
  const values = { subjectId: id(3), name: "Revision A", "studentIds[]": [id(5), id(6)] };

  test("makes the group, then adds its members", async () => {
    const { calls } = stubClient({ "groups.insert": { data: { id: id(80) }, error: null } });
    await expect(createGroup(null, form(values))).rejects.toThrow("REDIRECT:/teacher/homework/groups?saved=1");
    expect(calls[0]).toMatchObject({ table: "groups", op: "insert", args: [{ subject_id: id(3), name: "Revision A" }] });
    expect(calls[1]).toMatchObject({
      table: "group_members",
      op: "insert",
      args: [[{ group_id: id(80), student_id: id(5) }, { group_id: id(80), student_id: id(6) }]],
    });
  });

  test("a name already used goes on the name box", async () => {
    stubClient({ "groups.insert": { data: null, error: { code: "23505", message: "duplicate key" } } });
    const result = await createGroup(null, form(values));
    expect(result).toMatchObject({ ok: false, fields: { name: t("teacher.homework_create.group_name_taken") } });
  });

  test("a refused member gives the unassigned text and the new group is deleted again", async () => {
    const { calls } = stubClient({
      "groups.insert": { data: { id: id(80) }, error: null },
      "group_members.insert": { data: null, error: { code: "42501", message: "denied" } },
    });
    expect(await createGroup(null, form(values))).toEqual({
      ok: false,
      message: t("teacher.homework_create.error_unassigned"),
    });
    expect(calls.at(-1)).toMatchObject({ table: "groups", op: "delete", filters: [["eq", "id", id(80)]] });
  });

  test("a group with nobody in it is refused before the database is called", async () => {
    const result = await createGroup(null, form({ subjectId: id(3), name: "A" }));
    expect(result).toMatchObject({ ok: false, fields: { studentIds: expect.any(String) } });
    expect(createClient).not.toHaveBeenCalled();
  });
});

describe("changing a group", () => {
  const replies = {
    "groups.select": { data: { name: "Old name", archived_at: null }, error: null },
    "group_members.select": { data: [{ student_id: id(5) }, { student_id: id(6) }], error: null },
  };

  test("renames, and adds and removes only the differences", async () => {
    const { calls } = stubClient(replies);
    const values = { groupId: id(8), name: "New name", "studentIds[]": [id(6), id(9)] };
    await expect(updateGroup(null, form(values))).rejects.toThrow("REDIRECT:/teacher/homework/groups?saved=1");
    expect(calls.map((call) => [call.table, call.op])).toEqual([
      ["groups", "update"],
      ["group_members", "insert"],
      ["group_members", "delete"],
    ]);
    expect(calls[0].args).toEqual([{ name: "New name" }]);
    expect(calls[1].args).toEqual([[{ group_id: id(8), student_id: id(9) }]]);
    expect(calls[2].filters).toEqual(expect.arrayContaining([["in", "student_id", [id(5)]]]));
  });

  test("the same name and members change nothing", async () => {
    const { calls } = stubClient({ ...replies, "groups.select": { data: { name: "Same", archived_at: null }, error: null } });
    await expect(updateGroup(null, form({ groupId: id(8), name: "Same", "studentIds[]": [id(5), id(6)] }))).rejects.toThrow("REDIRECT");
    expect(calls).toEqual([]);
  });

  test("a name already used goes on the name box", async () => {
    stubClient({ ...replies, "groups.update": { data: null, error: { code: "23505", message: "dup" } } });
    const result = await updateGroup(null, form({ groupId: id(8), name: "Taken", "studentIds[]": [id(5)] }));
    expect(result).toMatchObject({ ok: false, fields: { name: t("teacher.homework_create.group_name_taken") } });
  });

  test("a group that is not there, or is archived, is not available", async () => {
    stubClient({ ...replies, "groups.select": { data: null, error: null } });
    expect(await updateGroup(null, form({ groupId: id(8), name: "A", "studentIds[]": [id(5)] }))).toEqual({
      ok: false,
      message: t("common.not_available"),
    });
  });
});

describe("removing a group", () => {
  test("archives it and never deletes it", async () => {
    const { calls } = stubClient();
    await expect(archiveGroup(null, form({ groupId: id(8) }))).rejects.toThrow("REDIRECT:/teacher/homework/groups?removed=1");
    expect(calls).toHaveLength(1);
    expect(calls[0]).toMatchObject({ table: "groups", op: "update", args: [{ archived_at: expect.any(String) }] });
  });
});
