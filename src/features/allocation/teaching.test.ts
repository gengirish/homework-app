import { describe, expect, test } from "vitest";

import { accessAfterMove, subjectsFor, teachersFor, type AssignmentRow } from "./teaching";

const maths = "subject-maths";
const science = "subject-science";
const placement = { classId: "class-8", sectionId: "section-b" };

let n = 0;
const row = (over: Partial<AssignmentRow>): AssignmentRow => ({
  id: `a${++n}`,
  teacherId: "kavita",
  subjectId: maths,
  classId: null,
  sectionId: null,
  studentId: null,
  endedAt: null,
  ...over,
});
const ask = (assignments: AssignmentRow[], extra: Partial<Parameters<typeof teachersFor>[0]> = {}) =>
  teachersFor({ assignments, studentId: "riya", subjectId: maths, placement, ...extra });

describe("who teaches this student this subject", () => {
  test("a class assignment reaches every section of the class", () => {
    expect(ask([row({ classId: "class-8" })])).toEqual(["kavita"]);
  });

  test("a section assignment reaches only that section", () => {
    expect(ask([row({ classId: "class-8", sectionId: "section-b" })])).toEqual(["kavita"]);
    expect(ask([row({ classId: "class-8", sectionId: "section-a" })])).toEqual([]);
  });

  test("a direct assignment wins over the class and the section", () => {
    const rows = [
      row({ classId: "class-8" }),
      row({ teacherId: "meera", classId: "class-8", sectionId: "section-b" }),
      row({ teacherId: "rahul", studentId: "riya" }),
    ];
    expect(ask(rows)).toEqual(["rahul"]);
  });

  test("a direct assignment for another subject changes nothing", () => {
    const rows = [row({ classId: "class-8" }), row({ teacherId: "rahul", studentId: "riya", subjectId: science })];
    expect(ask(rows)).toEqual(["kavita"]);
  });

  test("a direct assignment for another student changes nothing", () => {
    const rows = [row({ classId: "class-8" }), row({ teacherId: "rahul", studentId: "kabir" })];
    expect(ask(rows)).toEqual(["kavita"]);
  });

  test("several teachers can share a subject, and are listed once", () => {
    const rows = [
      row({ classId: "class-8" }),
      row({ teacherId: "meera", classId: "class-8", sectionId: "section-b" }),
      row({ teacherId: "meera", classId: "class-8", sectionId: "section-b" }),
    ];
    expect(ask(rows)).toEqual(["kavita", "meera"]);
  });

  test("several direct teachers share the subject, and hide the class teacher", () => {
    const rows = [
      row({ classId: "class-8" }),
      row({ teacherId: "rahul", studentId: "riya" }),
      row({ teacherId: "sunil", studentId: "riya" }),
    ];
    expect(ask(rows)).toEqual(["rahul", "sunil"]);
  });

  test("an ended direct assignment gives the student back to the class teacher", () => {
    const rows = [
      row({ classId: "class-8" }),
      row({ teacherId: "rahul", studentId: "riya", endedAt: "2026-12-01T00:00:00Z" }),
    ];
    expect(ask(rows)).toEqual(["kavita"]);
  });

  test("an ended class assignment counts for nothing", () => {
    expect(ask([row({ classId: "class-8", endedAt: "2026-12-01T00:00:00Z" })])).toEqual([]);
  });

  test("a student in no section has only direct teachers", () => {
    const rows = [row({ classId: "class-8" })];
    expect(ask(rows, { placement: null })).toEqual([]);
    expect(ask([...rows, row({ teacherId: "rahul", studentId: "riya" })], { placement: null })).toEqual(["rahul"]);
  });

  test("a teacher who is not active teaches nobody, and the class teacher does not step in", () => {
    const active = new Set(["kavita"]);
    expect(ask([row({ classId: "class-8" })], { activeTeachers: new Set() })).toEqual([]);
    const rows = [row({ classId: "class-8" }), row({ teacherId: "rahul", studentId: "riya" })];
    expect(ask(rows, { activeTeachers: active })).toEqual([]);
  });
});

test("lists the subjects that reach a student, without ended rows", () => {
  const rows = [
    row({ classId: "class-8" }),
    row({ subjectId: science, teacherId: "rahul", studentId: "riya" }),
    row({ subjectId: "subject-art", classId: "class-8", endedAt: "2026-12-01T00:00:00Z" }),
    row({ subjectId: "subject-hindi", classId: "class-9" }),
  ];
  expect(subjectsFor(rows, "riya", placement).sort()).toEqual([maths, science].sort());
});

describe("what a move between sections changes", () => {
  const sectionA = { classId: "class-8", sectionId: "section-a" };
  const rows = [
    row({ teacherId: "kavita", classId: "class-8", sectionId: "section-b" }),
    row({ teacherId: "meera", classId: "class-8", sectionId: "section-a" }),
    row({ teacherId: "sunil", subjectId: science, classId: "class-8" }),
  ];
  const move = (to: typeof placement | null) =>
    accessAfterMove({ assignments: rows, studentId: "riya", from: placement, to });

  test("the teacher of the old section loses, the teacher of the new section gains", () => {
    expect(move(sectionA)).toEqual({ lose: ["kavita"], gain: ["meera"] });
  });

  test("a teacher of the whole class keeps the student", () => {
    expect(move(sectionA).lose).not.toContain("sunil");
  });

  test("leaving every section keeps nobody", () => {
    expect(move(null)).toEqual({ lose: ["kavita", "sunil"], gain: [] });
  });
});
