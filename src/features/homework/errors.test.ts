import { describe, expect, test } from "vitest";

import { t } from "@/lib/copy";

import { groupErrorText, missingNames, missingWords, publishErrorText, saveErrorText } from "./errors";

const raised = (message: string) => ({ code: "P0001", message });

describe("what is missing, in words", () => {
  test("one thing", () => expect(missingWords(["pdf"])).toBe("a PDF"));
  test("two things", () => expect(missingWords(["pdf", "deadline"])).toBe("a PDF and a deadline"));
  test("all four", () =>
    expect(missingWords(["pdf", "deadline", "max_marks", "targets"])).toBe(
      "a PDF, a deadline, the maximum marks and who it is for",
    ));
  test("a name we do not know is left out", () => expect(missingWords(["pdf", "colour"])).toBe("a PDF"));
  test("nothing we know still gives words", () => expect(missingWords(["colour"])).toBe("the missing details"));
  test("reads the names from the database message", () => {
    expect(missingNames("incomplete:pdf,deadline,max_marks,targets")).toEqual(["pdf", "deadline", "max_marks", "targets"]);
    expect(missingNames("incomplete")).toEqual([]);
  });
});

describe("publishing", () => {
  test("incomplete names the missing parts", () => {
    expect(publishErrorText(raised("incomplete:pdf,deadline"))).toBe(
      t("teacher.homework_create.error_incomplete", { fields: "a PDF and a deadline" }),
    );
  });
  test.each([
    ["already_published", "teacher.homework_create.error_already_published"],
    ["deadline_past", "teacher.homework_create.deadline_past"],
    ["target_not_assigned", "teacher.homework_create.error_unassigned"],
    ["no_recipients", "teacher.homework_create.error_no_recipients"],
    ["not_found", "common.not_available"],
  ] as const)("%s", (code, key) => {
    expect(publishErrorText(raised(code))).toBe(t(key));
  });
  test("anything else says nothing was sent", () => {
    expect(publishErrorText({ message: "connection reset" })).toBe(t("teacher.homework_create.publish_error"));
    expect(publishErrorText(raised("something_new"))).toBe(t("teacher.homework_create.publish_error"));
  });
});

describe("saving and groups", () => {
  test("save codes", () => {
    expect(saveErrorText(raised("target_not_assigned"))).toBe(t("teacher.homework_create.error_unassigned"));
    expect(saveErrorText(raised("already_published"))).toBe(t("teacher.homework_create.error_already_published"));
    expect(saveErrorText(raised("not_found"))).toBe(t("common.not_available"));
    expect(saveErrorText({ code: "42501", message: "x" })).toBe(t("teacher.homework_create.error_unassigned"));
    expect(saveErrorText({ code: "XX000", message: "x" })).toBe(t("common.error_generic"));
  });
  test("a taken name and a refused member", () => {
    expect(groupErrorText({ code: "23505", message: "duplicate key" })).toBe(t("teacher.homework_create.group_name_taken"));
    expect(groupErrorText({ code: "42501", message: "x" })).toBe(t("teacher.homework_create.error_unassigned"));
  });
  test("a raw message never shows", () => {
    expect(groupErrorText({ code: "XX000", message: "secret detail" })).not.toContain("secret");
  });
});
