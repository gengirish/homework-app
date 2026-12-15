import { describe, expect, test } from "vitest";

import { indiaInputs } from "@/lib/format";

import { uploadRequest } from "./files";
import { createGroupForm, homeworkFilters, homeworkForm, targetValue } from "./homework";

const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const draft = { title: "Fractions", subjectId: id(1) };
const fieldsOf = (input: object) =>
  homeworkForm.safeParse({ ...draft, ...input }).error?.issues.map((issue) => issue.path[0]);

describe("a homework draft", () => {
  test("needs only a title and a subject", () => {
    expect(homeworkForm.parse({ ...draft, homeworkId: "", instructions: " ", deadlineDate: "", maxMarks: "" })).toEqual({
      homeworkId: null, title: "Fractions", subjectId: id(1), instructions: null, deadline: null, maxMarks: null, targets: [],
    });
    expect(fieldsOf({ title: "  " })).toEqual(["title"]);
    expect(fieldsOf({ title: "x".repeat(121) })).toEqual(["title"]);
  });

  test("reads the deadline as India time and shows the same time back", () => {
    const { deadline } = homeworkForm.parse({ ...draft, deadlineDate: "2026-12-15", deadlineTime: "00:01" });
    expect(deadline).toBe("2026-12-14T18:31:00.000Z");
    expect(indiaInputs(deadline!)).toEqual({ date: "2026-12-15", time: "00:01" });
  });

  test.each([
    [{ deadlineDate: "2026-12-15" }, "deadlineTime"],
    [{ deadlineTime: "20:00" }, "deadlineDate"],
    [{ deadlineDate: "2026-02-30", deadlineTime: "20:00" }, "deadlineDate"],
    [{ deadlineDate: "2026-12-15", deadlineTime: "24:00" }, "deadlineTime"],
    [{ maxMarks: "0" }, "maxMarks"],
    [{ maxMarks: "1000" }, "maxMarks"],
    [{ maxMarks: "7.125" }, "maxMarks"],
    [{ maxMarks: "ten" }, "maxMarks"],
  ])("refuses %j", (input, field) => {
    expect(fieldsOf(input)).toEqual([field]);
  });

  test("takes whole and half marks", () => {
    expect(homeworkForm.parse({ ...draft, maxMarks: "20" }).maxMarks).toBe(20);
    expect(homeworkForm.parse({ ...draft, maxMarks: "12.5" }).maxMarks).toBe(12.5);
  });

  test("takes any mix of targets, and gives back the value each one was sent as", () => {
    const values = [`class:${id(1)}`, `section:${id(1)}:${id(2)}`, `group:${id(3)}`, `student:${id(4)}`];
    const { targets } = homeworkForm.parse({ ...draft, targets: values });
    expect(targets[1]).toEqual({ class_id: id(1), section_id: id(2), group_id: null, student_id: null });
    expect(targets.map(targetValue)).toEqual(values);
  });

  test.each(["", "class", "class:nope", `section:${id(1)}`, `class:${id(1)}:${id(2)}`, `school:${id(1)}`, `section:${id(1)}:${id(2)}:${id(3)}`])(
    "refuses the target %j",
    (value) => expect(fieldsOf({ targets: [value] })).toEqual(["targets"]),
  );
});

test("a group needs a name and at least one student", () => {
  const result = createGroupForm.safeParse({ subjectId: id(1), name: " ", studentIds: [] });
  expect(result.error?.issues.map((issue) => issue.path[0])).toEqual(["name", "studentIds"]);
});

test("an odd filter counts as the first tab", () => {
  expect(homeworkFilters.parse({ show: "everything" })).toEqual({ show: "active" });
});

test("an upload must be one of the three types, and not empty", () => {
  const file = { kind: "submission_file", parentId: id(1), mime: "image/jpeg", size: 10 };
  expect(uploadRequest.safeParse(file).success).toBe(true);
  expect(uploadRequest.safeParse({ ...file, mime: "image/heic" }).success).toBe(false);
  expect(uploadRequest.safeParse({ ...file, size: 0 }).success).toBe(false);
  expect(uploadRequest.safeParse({ ...file, kind: "chat_attachment" }).success).toBe(false);
});
