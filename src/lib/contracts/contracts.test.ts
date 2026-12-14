import { describe, expect, test } from "vitest";

import { assignForm, classForm, moveStudentForm } from "./allocation";
import { changePasswordForm } from "./auth";
import { contactsForm, createUserForm, userFilters } from "./users";

const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const fieldsOf = (result: { success: boolean; error?: { issues: { path: PropertyKey[] }[] } }) =>
  result.error?.issues.map((issue) => issue.path[0]);

test("keeps plus-addresses, and lowers the case of emails", () => {
  const user = { fullName: "Riya Nair", firstName: "Riya", role: "student", firstPassword: "invite" };
  const made = createUserForm.parse({ ...user, email: " Parent+Riya@Example.com ", sectionId: "", rollNumber: "" });
  expect(made).toMatchObject({ email: "parent+riya@example.com", sectionId: null, rollNumber: null, phone: null });
});

test.each([
  ["90000 00001", "+919000000001"],
  ["090000-00001", "+919000000001"],
  ["+91 90000 00001", "+919000000001"],
  ["", null],
])("reads the phone number %j as %j", (typed, stored) => {
  expect(contactsForm.parse({ studentId: id(1), guardianPhone: typed }).guardianPhone).toBe(stored);
});

test.each(["12345", "nine zero", "+0 123456789"])("refuses the phone number %j", (typed) => {
  expect(fieldsOf(contactsForm.safeParse({ studentId: id(1), guardianPhone: typed }))).toEqual(["guardianPhone"]);
});

test("a new password must be long enough, typed twice and different", () => {
  const check = (current: string, password: string, repeat = password) =>
    fieldsOf(changePasswordForm.safeParse({ current, password, repeat }));
  expect(check("temporary-1", "short")).toEqual(["password"]);
  expect(check("temporary-1", "long-enough-1", "long-enough-2")).toEqual(["repeat"]);
  expect(check("temporary-1", "temporary-1")).toEqual(["password"]);
  expect(check("temporary-1", "long-enough-1")).toBeUndefined();
});

describe("allocation", () => {
  test("an assignment has exactly one kind of target, and drops the others", () => {
    const base = { teacherId: id(1), subjectId: id(2), classId: id(3), sectionId: id(4), studentId: id(5) };
    expect(assignForm.parse({ ...base, target: "class" })).toMatchObject({ classId: id(3), sectionId: null, studentId: null });
    expect(assignForm.parse({ ...base, target: "student" })).toMatchObject({ classId: null, sectionId: null, studentId: id(5) });
    expect(fieldsOf(assignForm.safeParse({ ...base, target: "section", sectionId: undefined }))).toEqual(["sectionId"]);
  });

  test("checks the school year and the roll number", () => {
    expect(classForm.safeParse({ name: "8", academicYear: "2026-27" }).success).toBe(true);
    expect(classForm.safeParse({ name: "8", academicYear: "2099-00" }).success).toBe(true);
    expect(fieldsOf(classForm.safeParse({ name: "8", academicYear: "2026-28" }))).toEqual(["academicYear"]);
    const move = (roll: string) => moveStudentForm.safeParse({ studentId: id(1), sectionId: "", rollNumber: roll });
    expect(move("12").data?.rollNumber).toBe(12);
    expect(move("0").success).toBe(false);
    expect(move("twelve").success).toBe(false);
  });
});

test("odd filters in the address bar count as no filter", () => {
  expect(userFilters.parse({ role: "owner", page: "-3" })).toEqual({ q: "", page: 1 });
});
