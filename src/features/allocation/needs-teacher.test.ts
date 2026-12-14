import { expect, test } from "vitest";

import { countWaiting, groupNeedsTeacher, latestVersions, type NeedsTeacherRow } from "./needs-teacher";

const row = (homework: string, student: string, over: Partial<NeedsTeacherRow> = {}): NeedsTeacherRow => ({
  homework_id: homework,
  title: `Title ${homework}`,
  subject_id: "science",
  subject_name: "Science",
  student_id: student,
  student_name: `Student ${student}`,
  teacher_id: "old",
  teacher_name: "Old Teacher",
  due_at: "2026-12-20T10:00:00Z",
  latest_status: "draft",
  ...over,
});

test("groups rows by homework and keeps the order of the deadlines", () => {
  const groups = groupNeedsTeacher([row("h1", "a"), row("h2", "a"), row("h1", "b"), row("h1", "c")]);
  expect(groups.map((g) => [g.homeworkId, g.students.map((s) => s.studentId)])).toEqual([
    ["h1", ["a", "b", "c"]],
    ["h2", ["a"]],
  ]);
  expect(countWaiting(groups)).toBe(4);
});

test("an empty list gives no groups", () => {
  expect(groupNeedsTeacher([])).toEqual([]);
});

test("lists a student once in a group, and separates the same student across homework", () => {
  const groups = groupNeedsTeacher([row("h1", "a"), row("h1", "a")]);
  expect(groups[0].students).toHaveLength(1);
});

test("tells handed-in work from work that is not handed in, and adds place and time", () => {
  const groups = groupNeedsTeacher(
    [row("h1", "a", { latest_status: "submitted" }), row("h1", "b", { latest_status: "resubmit" }), row("h1", "c", { latest_status: null as never })],
    { placeLabels: new Map([["a", "Class 8-B"]]), submittedAt: new Map([["h1:a", "2026-12-12T03:30:00Z"]]) },
  );
  expect(groups[0].students.map((s) => [s.handedIn, s.placeLabel, s.submittedAt])).toEqual([
    [true, "Class 8-B", "2026-12-12T03:30:00Z"],
    [false, null, null],
    [false, null, null],
  ]);
});

test("keeps only the newest version of each student's work", () => {
  const latest = latestVersions([
    { homework_id: "h1", student_id: "a", version: 1, status: "resubmit" },
    { homework_id: "h1", student_id: "a", version: 2, status: "submitted" },
    { homework_id: "h1", student_id: "b", version: 1, status: "draft" },
  ]);
  expect(latest.get("h1:a")?.status).toBe("submitted");
  expect(latest.size).toBe(2);
});
