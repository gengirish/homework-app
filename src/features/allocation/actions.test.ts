import { beforeEach, describe, expect, test, vi } from "vitest";

import { t } from "@/lib/copy";

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

const requireRole = vi.fn();
vi.mock("@/lib/auth/session", () => ({ requireRole: (...roles: string[]) => requireRole(...roles) }));

const createClient = vi.fn();
vi.mock("@/lib/supabase/server", () => ({ createClient: () => createClient() }));

import {
  assignTeacher,
  createClass,
  createSection,
  createSubject,
  endAssignment,
  moveStudent,
  reassignHomework,
  replaceTeacher,
  setArchived,
  transferStudent,
} from "./actions";

const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const form = (values: Record<string, string | readonly string[]>) => {
  const data = new FormData();
  for (const [key, value] of Object.entries(values)) {
    if (typeof value === "string") data.set(key, value);
    else for (const item of value) data.append(key, item);
  }
  return data;
};

/** A client where every query step answers with `reply`, and `rpc` answers with `rpcReply`. */
function stubClient(reply: unknown, rpcReply: unknown = reply) {
  const chain = (result: unknown): unknown =>
    new Proxy(() => undefined, {
      get: (_, key) => (key === "then" ? (resolve: (v: unknown) => void) => resolve(result) : () => chain(result)),
    });
  const client = { from: vi.fn(() => chain(reply)), rpc: vi.fn(() => chain(rpcReply)) };
  createClient.mockResolvedValue(client);
  return client;
}

const everyAction = [
  ["createClass", createClass, { name: "Class 8", academicYear: "2026-27" }],
  ["createSection", createSection, { classId: id(1), name: "B" }],
  ["createSubject", createSubject, { name: "Maths" }],
  ["setArchived", setArchived, { kind: "class", id: id(1), archived: "yes" }],
  ["assignTeacher", assignTeacher, { teacherId: id(2), subjectId: id(3), target: "class", classId: id(1) }],
  ["endAssignment", endAssignment, { assignmentId: id(4) }],
  ["moveStudent", moveStudent, { studentId: id(5), sectionId: id(6), rollNumber: "4" }],
  ["transferStudent", transferStudent, { studentId: id(5), subjectId: id(3), toTeacherId: id(2) }],
  ["replaceTeacher", replaceTeacher, { assignmentId: id(4), toTeacherId: id(2) }],
  ["reassignHomework", reassignHomework, { homeworkId: id(7), "studentIds[]": [id(5)], toTeacherId: id(2) }],
] as const;

beforeEach(() => {
  vi.clearAllMocks();
  requireRole.mockResolvedValue({ id: id(99), role: "admin" });
});

describe("people who are not admins", () => {
  test.each(everyAction)("%s asks for the admin role first, and stops when refused", async (_name, action, values) => {
    requireRole.mockRejectedValue(new Error("NEXT_HTTP_ERROR_FALLBACK;403"));
    await expect(action(null, form(values))).rejects.toThrow();
    expect(requireRole).toHaveBeenCalledWith("admin");
    // Nothing was read or written.
    expect(createClient).not.toHaveBeenCalled();
  });
});

describe("a duplicate name", () => {
  test.each([
    ["class", createClass, { name: "Class 8", academicYear: "2026-27" }],
    ["section", createSection, { classId: id(1), name: "B" }],
    ["subject", createSubject, { name: "Maths" }],
  ] as const)("puts a clear message on the name field of a %s", async (_kind, action, values) => {
    stubClient({ data: null, error: { code: "23505", message: "duplicate key value" } });
    const result = await action(null, form(values));
    expect(result).toMatchObject({ ok: false });
    if (!result.ok) {
      expect(result.fields?.name).toMatch(/already/);
      expect(result.message).not.toMatch(/duplicate key/);
    }
  });
});

describe("assigning", () => {
  const values = { teacherId: id(2), subjectId: id(3), target: "section", classId: id(1), sectionId: id(8) };

  test("refuses a form with no section for a section assignment", async () => {
    const result = await assignTeacher(null, form({ ...values, sectionId: "" }));
    expect(result).toMatchObject({ ok: false, fields: { sectionId: expect.any(String) } });
    expect(createClient).not.toHaveBeenCalled();
  });

  test("a duplicate gives the duplicate text", async () => {
    stubClient({ data: { full_name: "Rahul Das" }, error: { code: "23505", message: "x" } });
    expect(await assignTeacher(null, form(values))).toEqual({ ok: false, message: t("admin.classes.assign_error_duplicate") });
  });

  test("an archived class, section or subject gives the archived text", async () => {
    stubClient({ data: { full_name: "Rahul Das" }, error: { code: "P0001", message: "archived" } });
    expect(await assignTeacher(null, form(values))).toEqual({ ok: false, message: t("admin.classes.error_archived") });
  });

  test("an inactive teacher is named", async () => {
    stubClient({ data: { full_name: "Rahul Das" }, error: { code: "P0001", message: "teacher_inactive" } });
    expect(await assignTeacher(null, form(values))).toEqual({
      ok: false,
      message: t("admin.classes.error_teacher_inactive", { teacher: "Rahul Das" }),
    });
  });
});

describe("closing something that is in use", () => {
  test("gives its own text", async () => {
    stubClient({ data: null, error: { code: "P0001", message: "in_use" } });
    expect(await setArchived(null, form({ kind: "section", id: id(8), archived: "yes" }))).toEqual({
      ok: false,
      message: t("admin.classes.error_in_use"),
    });
  });
});

describe("moves and transfers", () => {
  test("a move that leaves homework without a teacher says so", async () => {
    stubClient({ data: { full_name: "Riya Nair", name: "B", classes: { name: "Class 8" } }, error: null }, {
      data: [{ moved: 2, left_without_teacher: 1 }],
      error: null,
    });
    const result = await moveStudent(null, form({ studentId: id(5), sectionId: id(6), rollNumber: "", moveOpen: "on" }));
    expect(result).toMatchObject({
      ok: true,
      data: { warning: t("admin.classes.transfer_result_left", { moved: 2, left: 1 }) },
    });
  });

  test("a move that leaves nothing behind has no warning", async () => {
    stubClient({ data: { full_name: "Riya Nair", name: "B", classes: { name: "Class 8" } }, error: null }, {
      data: [{ moved: 1, left_without_teacher: 0 }],
      error: null,
    });
    const result = await moveStudent(null, form({ studentId: id(5), sectionId: "", rollNumber: "" }));
    expect(result).toMatchObject({ ok: true, data: { warning: undefined } });
  });

  test("passes the tick, the roll number and an empty section to the function", async () => {
    const client = stubClient({ data: { full_name: "Riya Nair" }, error: null }, { data: [], error: null });
    await moveStudent(null, form({ studentId: id(5), sectionId: "", rollNumber: "12", moveOpen: "on" }));
    expect(client.rpc).toHaveBeenCalledWith("move_student", {
      p_student_id: id(5),
      p_to_section: null,
      p_roll_number: 12,
      p_move_open: true,
    });
  });

  test("a roll number already used is refused with its own text", async () => {
    stubClient({ data: { full_name: "Riya Nair" }, error: null }, {
      data: null,
      error: { code: "P0001", message: "roll_number_taken" },
    });
    expect(await moveStudent(null, form({ studentId: id(5), sectionId: id(6), rollNumber: "3" }))).toEqual({
      ok: false,
      message: t("admin.classes.error_roll_number_taken"),
    });
  });

  test("a transfer to the teacher who already teaches the student gives the same-teacher text", async () => {
    stubClient({ data: { full_name: "Rahul Das" }, error: null }, {
      data: null,
      error: { code: "P0001", message: "already_assigned" },
    });
    const result = await transferStudent(null, form({ studentId: id(5), subjectId: id(3), toTeacherId: id(2) }));
    expect(result).toEqual({
      ok: false,
      message: t("admin.classes.transfer_error_same", { teacher: "Rahul Das", student: "Rahul Das" }),
    });
  });

  test("a replacement says what is left", async () => {
    stubClient({ data: { full_name: "Rahul Das", teacher_id: id(9) }, error: null }, {
      data: [{ moved: 0, left_without_teacher: 3 }],
      error: null,
    });
    const result = await replaceTeacher(null, form({ assignmentId: id(4), toTeacherId: id(2) }));
    expect(result).toMatchObject({ ok: true, data: { warning: t("admin.classes.transfer_result_left", { moved: 0, left: 3 }) } });
  });

  test("giving homework to a teacher who does not teach them is refused", async () => {
    stubClient({ data: { full_name: "Rahul Das" }, error: null }, {
      data: null,
      error: { code: "P0001", message: "not_assigned" },
    });
    const result = await reassignHomework(null, form({ homeworkId: id(7), "studentIds[]": [id(5), id(6)], toTeacherId: id(2) }));
    expect(result).toEqual({
      ok: false,
      message: t("admin.classes.error_reassign_not_assigned", { teacher: "Rahul Das" }),
    });
  });

  test("giving homework needs at least one student", async () => {
    const result = await reassignHomework(null, form({ homeworkId: id(7), toTeacherId: id(2) }));
    expect(result).toMatchObject({ ok: false });
    expect(createClient).not.toHaveBeenCalled();
  });
});
