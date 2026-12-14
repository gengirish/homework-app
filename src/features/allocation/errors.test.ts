import { expect, test } from "vitest";

import { t } from "@/lib/copy";

import { allocationErrorText, duplicateNameText, isUniqueViolation, type Operation } from "./errors";

const raised = (code: string) => ({ code: "P0001", message: code });
const names = { teacher: "Rahul Das", student: "Riya Nair" };

test.each<[Operation, string, string]>([
  ["move", "same_section", t("admin.classes.error_same_section")],
  ["move", "section_archived", t("admin.classes.error_section_archived")],
  ["move", "roll_number_taken", t("admin.classes.error_roll_number_taken")],
  ["move", "not_found", t("admin.classes.transfer_error", { student: "Riya Nair" })],
  ["transfer", "already_assigned", t("admin.classes.transfer_error_same", { teacher: "Rahul Das", student: "Riya Nair" })],
  ["transfer", "teacher_inactive", t("admin.classes.error_teacher_inactive", { teacher: "Rahul Das" })],
  ["transfer", "not_found", t("admin.classes.transfer_error", { student: "Riya Nair" })],
  ["replace", "already_assigned", t("admin.classes.assign_error_duplicate")],
  ["replace", "teacher_inactive", t("admin.classes.error_teacher_inactive", { teacher: "Rahul Das" })],
  ["give", "not_assigned", t("admin.classes.error_reassign_not_assigned", { teacher: "Rahul Das" })],
  ["archive", "in_use", t("admin.classes.error_in_use")],
  ["assign", "archived", t("admin.classes.error_archived")],
  ["assign", "teacher_inactive", t("admin.classes.error_teacher_inactive", { teacher: "Rahul Das" })],
])("%s: the code %s gives its own text", (operation, code, text) => {
  expect(allocationErrorText(operation, raised(code), names)).toBe(text);
});

test("a duplicate assignment (23505) gives the duplicate text", () => {
  expect(allocationErrorText("assign", { code: "23505", message: "duplicate key value violates ..." })).toBe(
    t("admin.classes.assign_error_duplicate"),
  );
});

test("a refused write says there is no permission, and never repeats the database message", () => {
  const text = allocationErrorText("move", { code: "42501", message: "new row violates row-level security" });
  expect(text).toBe(t("common.no_permission"));
  expect(text).not.toMatch(/row-level/);
});

test("an unknown error gives the general text", () => {
  expect(allocationErrorText("end", { code: "XX000", message: "secret detail" })).toBe(t("common.error_generic"));
});

test("every kind has a clear text for a duplicate name", () => {
  expect(duplicateNameText("class")).toMatch(/already exists/);
  expect(duplicateNameText("section")).toMatch(/already has/);
  expect(duplicateNameText("subject")).toMatch(/already exists/);
  expect(isUniqueViolation({ code: "23505" })).toBe(true);
  expect(isUniqueViolation({ code: "P0001" })).toBe(false);
});
