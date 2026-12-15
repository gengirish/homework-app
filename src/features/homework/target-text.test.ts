import { expect, test } from "vitest";

import { targetSummary, valueOf, type Names, type TargetRow } from "./target-text";
import { targetValue } from "@/lib/contracts/homework";

const names: Names = {
  classes: new Map([["c1", "Class 8"]]),
  sections: new Map([["s1", { name: "B", classId: "c1" }]]),
  groups: new Map([["g1", "Revision A"]]),
};
const row = (over: Partial<TargetRow>): TargetRow => ({
  class_id: null,
  section_id: null,
  group_id: null,
  student_id: null,
  ...over,
});

test("a mix is written out, with students only counted", () => {
  const targets = [
    row({ class_id: "c1", section_id: "s1" }),
    row({ group_id: "g1" }),
    row({ student_id: "p1" }),
    row({ student_id: "p2" }),
  ];
  expect(targetSummary(targets, names)).toBe("Class 8-B, Revision A, 2 chosen students");
});

test("a whole class says all sections", () => {
  expect(targetSummary([row({ class_id: "c1" })], names)).toBe("Class 8, all sections");
});

test("no targets (not the author) says nothing", () => {
  expect(targetSummary([], names)).toBe("");
});

test("a name we cannot read is left out rather than guessed", () => {
  expect(targetSummary([row({ group_id: "unknown" })], names)).toBe("");
});

test("the tick value matches the contract's own", () => {
  const rows = [
    { class_id: "c", section_id: null, group_id: null, student_id: null },
    { class_id: "c", section_id: "s", group_id: null, student_id: null },
    { class_id: null, section_id: null, group_id: "g", student_id: null },
    { class_id: null, section_id: null, group_id: null, student_id: "p" },
  ] as const;
  for (const target of rows) expect(valueOf(target)).toBe(targetValue(target as never));
});
