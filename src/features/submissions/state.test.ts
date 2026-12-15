import { expect, test } from "vitest";

import { lateBy } from "./lateness";
import { buildPage, fileLabel, type EvaluationRow, type FileRow, type PageRows, type SubmissionRow } from "./state";

const DUE = "2026-12-11T14:30:00Z";
const homework = { title: "Fractions", instructions: "Line one\nLine two", max_marks: 20, subject_name: "Maths" };

const sub = (over: Partial<SubmissionRow> & { id: string; version: number }): SubmissionRow => ({
  status: "draft",
  due_at: DUE,
  submitted_at: null,
  is_late: false,
  ...over,
});
const file = (id: string, submission_id: string, position: number, mime = "image/jpeg"): FileRow => ({
  id,
  submission_id,
  position,
  mime,
  size: 1153434,
  erased_at: null,
});
const evaluation = (over: Partial<EvaluationRow> & { submission_id: string }): EvaluationRow => ({
  marks: null,
  grade: null,
  feedback: null,
  published_at: "2026-12-13T13:50:00Z",
  corrected_at: null,
  revised_deadline: null,
  ...over,
});
const rows = (over: Partial<PageRows>): PageRows => ({
  homework,
  teacherName: "Ms. Rao",
  dueAt: DUE,
  overdue: false,
  submissions: [],
  files: [],
  evaluations: [],
  ...over,
});

test("no version at all gives nothing to show", () => {
  expect(buildPage(rows({}))).toBeNull();
});

test("a first draft is editable, with its files in order", () => {
  const view = buildPage(
    rows({
      submissions: [sub({ id: "s1", version: 1 })],
      files: [file("f2", "s1", 2, "application/pdf"), file("f1", "s1", 1)],
    }),
  );
  expect(view?.kind).toBe("draft");
  expect(view?.editable).toBe(true);
  expect(view?.current.files.map((f) => f.label)).toEqual(["Page 1 (photo), 1.1 MB", "Page 2 (PDF), 1.1 MB"]);
});

test("an overdue draft is still editable and says overdue", () => {
  const view = buildPage(rows({ overdue: true, submissions: [sub({ id: "s1", version: 1 })] }));
  expect(view).toMatchObject({ kind: "draft", overdue: true, editable: true });
});

test("a returned version reads the feedback and new deadline from the previous version", () => {
  const view = buildPage(
    rows({
      dueAt: "2026-12-16T14:30:00Z",
      submissions: [
        sub({ id: "s1", version: 1, status: "resubmit", submitted_at: "2026-12-13T13:12:00Z" }),
        sub({ id: "s2", version: 2, due_at: "2026-12-16T14:30:00Z" }),
      ],
      files: [file("f1", "s1", 1)],
      evaluations: [evaluation({ submission_id: "s1", feedback: "Show the steps", revised_deadline: "2026-12-16T14:30:00Z" })],
    }),
  );
  expect(view?.kind).toBe("returned");
  expect(view?.editable).toBe(true);
  expect(view?.returned).toMatchObject({ feedback: "Show the steps", newDeadline: "2026-12-16T14:30:00Z" });
  expect(view?.earlier.map((v) => v.version)).toEqual([1]);
  expect(view?.earlier[0].files).toHaveLength(1);
});

test("a returned version can be overdue as well", () => {
  const view = buildPage(
    rows({
      overdue: true,
      submissions: [sub({ id: "s1", version: 1, status: "resubmit" }), sub({ id: "s2", version: 2 })],
      evaluations: [evaluation({ submission_id: "s1", feedback: "Again" })],
    }),
  );
  expect(view).toMatchObject({ kind: "returned", overdue: true, editable: true });
});

test("handed in is locked, not editable, and not overdue", () => {
  const view = buildPage(
    rows({ overdue: true, submissions: [sub({ id: "s1", version: 1, status: "submitted", submitted_at: "2026-12-10T10:00:00Z" })] }),
  );
  expect(view).toMatchObject({ kind: "submitted", editable: false, overdue: false, result: null });
});

test("late work stays late", () => {
  const view = buildPage(
    rows({ submissions: [sub({ id: "s1", version: 1, status: "submitted", is_late: true, submitted_at: "2026-12-12T03:40:00Z" })] }),
  );
  expect(view?.current.isLate).toBe(true);
  expect(lateBy(view!.current.submittedAt!, view!.current.dueAt)).toBe("13 h 10 min");
});

test("evaluated shows the published result, with a correction date", () => {
  const view = buildPage(
    rows({
      submissions: [sub({ id: "s1", version: 1, status: "evaluated", submitted_at: "2026-12-10T10:00:00Z" })],
      evaluations: [evaluation({ submission_id: "s1", marks: 17, grade: "A", feedback: "Good", corrected_at: "2026-12-14T05:00:00Z" })],
    }),
  );
  expect(view?.kind).toBe("evaluated");
  expect(view?.editable).toBe(false);
  expect(view?.result).toMatchObject({ marks: 17, grade: "A", feedback: "Good", correctedAt: "2026-12-14T05:00:00Z" });
});

test("evaluated with nothing published stays on the handed-in view", () => {
  const view = buildPage(
    rows({
      submissions: [sub({ id: "s1", version: 1, status: "evaluated", submitted_at: "2026-12-10T10:00:00Z" })],
      evaluations: [evaluation({ submission_id: "s1", marks: 17, published_at: null })],
    }),
  );
  expect(view).toMatchObject({ kind: "submitted", result: null });
});

test("every earlier version stays, read-only, after a result", () => {
  const view = buildPage(
    rows({
      submissions: [
        sub({ id: "s1", version: 1, status: "resubmit", submitted_at: "2026-12-10T10:00:00Z" }),
        sub({ id: "s2", version: 2, status: "evaluated", submitted_at: "2026-12-12T10:00:00Z" }),
      ],
      evaluations: [evaluation({ submission_id: "s2", marks: 12 })],
    }),
  );
  expect(view?.earlier).toHaveLength(1);
  expect(view?.current.version).toBe(2);
});

test("an erased file is marked and keeps its place", () => {
  const erased = { ...file("f1", "s1", 1), erased_at: "2026-12-14T00:00:00Z" };
  const view = buildPage(rows({ submissions: [sub({ id: "s1", version: 1, status: "submitted", submitted_at: DUE })], files: [erased] }));
  expect(view?.current.files[0]).toMatchObject({ erased: true });
});

test("file labels are by order, never by name", () => {
  expect(fileLabel(0, "image/jpeg", 1153434)).toBe("Page 1 (photo), 1.1 MB");
  expect(fileLabel(1, "application/pdf", 943718)).toBe("Page 2 (PDF), 922 KB");
});

test("how late, in words", () => {
  const late = (ms: number) => lateBy(new Date(Date.parse(DUE) + ms), DUE);
  const min = 60_000;
  expect(late(0)).toBeNull();
  expect(late(-5 * min)).toBeNull();
  expect(late(20_000)).toBe("less than 1 min");
  expect(late(25 * min)).toBe("25 min");
  expect(late(60 * min)).toBe("1 h");
  expect(late((13 * 60 + 10) * min)).toBe("13 h 10 min");
  expect(late(24 * 60 * min)).toBe("1 day");
  expect(late((2 * 24 * 60 + 3 * 60 + 20) * min)).toBe("2 days 3 h");
});
