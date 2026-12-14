import { expect, test } from "vitest";

import {
  buildItems,
  countBySection,
  parseShow,
  sortItems,
  type EvaluationRow,
  type ItemInput,
  type RecipientRow,
  type SubmissionRow,
} from "./items";

const recipient = (id: string, over: Partial<RecipientRow> = {}): RecipientRow => ({
  homework_id: id,
  teacher_id: "t1",
  due_at: "2026-12-20T14:30:00Z",
  title: `Homework ${id}`,
  subject_name: "Maths",
  max_marks: 20,
  ...over,
});
const submission = (id: string, homework: string, over: Partial<SubmissionRow> = {}): SubmissionRow => ({
  id,
  homework_id: homework,
  version: 1,
  status: "submitted",
  is_late: false,
  submitted_at: "2026-12-12T11:40:00Z",
  ...over,
});
const evaluation = (submissionId: string, over: Partial<EvaluationRow> = {}): EvaluationRow => ({
  submission_id: submissionId,
  marks: 17,
  grade: null,
  published_at: "2026-12-13T13:50:00Z",
  ...over,
});
const build = (over: Partial<ItemInput>) =>
  buildItems({
    recipients: [],
    submissions: [],
    evaluations: [],
    overdueIds: new Set(),
    teacherNames: new Map([["t1", "Ms. Kavita Rao"]]),
    ...over,
  });

test("each homework is in exactly one section, by the latest version", () => {
  const items = build({
    recipients: [recipient("new"), recipient("late"), recipient("done"), recipient("marked"), recipient("again")],
    overdueIds: new Set(["late", "done"]),
    submissions: [
      submission("s-done", "done", { is_late: true }),
      submission("s-marked", "marked", { status: "evaluated" }),
      submission("s-again-1", "again", { version: 1, status: "resubmit" }),
      submission("s-again-2", "again", { version: 2, status: "draft", submitted_at: null }),
    ],
    evaluations: [evaluation("s-marked")],
  });
  expect(Object.fromEntries(items.map((i) => [i.homeworkId, i.section]))).toEqual({
    new: "new",
    late: "overdue",
    done: "submitted",
    marked: "evaluated",
    again: "upcoming",
  });
});

test("the latest version decides, whatever order the rows come in", () => {
  const rows = [
    submission("v2", "h", { version: 2, status: "draft", submitted_at: null }),
    submission("v1", "h", { version: 1, status: "resubmit" }),
  ];
  expect(build({ recipients: [recipient("h")], submissions: rows })[0].returned).toBe(true);
  expect(build({ recipients: [recipient("h")], submissions: [...rows].reverse() })[0].returned).toBe(true);
});

test("returned work that is not overdue is Upcoming, and Overdue once the database says so", () => {
  const rows = [submission("v1", "h", { status: "resubmit" }), submission("v2", "h", { version: 2, status: "draft", submitted_at: null })];
  const open = build({ recipients: [recipient("h")], submissions: rows })[0];
  expect([open.section, open.returned]).toEqual(["upcoming", true]);
  const past = build({ recipients: [recipient("h")], submissions: rows, overdueIds: new Set(["h"]) })[0];
  expect([past.section, past.returned]).toEqual(["overdue", true]);
});

test("marking that is not published shows nothing: the work is handed in with no result", () => {
  const [item] = build({
    recipients: [recipient("h")],
    submissions: [submission("s", "h")],
    // Even if a row got through, an unpublished one is ignored.
    evaluations: [evaluation("s", { published_at: null, marks: 5 })],
  });
  expect(item.section).toBe("submitted");
  expect(item.result).toBeNull();
});

test("a published result carries the marks and the maximum", () => {
  const [item] = build({
    recipients: [recipient("h", { max_marks: 20 })],
    submissions: [submission("s", "h", { status: "evaluated" })],
    evaluations: [evaluation("s", { marks: 17 })],
  });
  expect(item.result).toEqual({ marks: 17, grade: null, maxMarks: 20, publishedAt: "2026-12-13T13:50:00Z" });
});

test("evaluated work whose result cannot be read still shows as evaluated", () => {
  const [item] = build({ recipients: [recipient("h")], submissions: [submission("s", "h", { status: "evaluated" })] });
  expect([item.section, item.result]).toEqual(["evaluated", null]);
});

test("a missing teacher name is left null and is not an error", () => {
  const [item] = build({ recipients: [recipient("h", { teacher_id: "gone" })] });
  expect(item.teacherName).toBeNull();
  expect(item.section).toBe("new");
});

test("a late flag matters only for handed-in work", () => {
  const items = build({
    recipients: [recipient("a"), recipient("b")],
    submissions: [submission("sa", "a", { is_late: true }), submission("sb", "b", { status: "draft", is_late: false, submitted_at: null })],
  });
  expect(items.map((i) => i.isLate)).toEqual([true, false]);
});

test("sorting: deadlines nearest first, handed in and evaluated newest first", () => {
  const items = build({
    recipients: [
      recipient("far", { due_at: "2026-12-30T10:00:00Z" }),
      recipient("near", { due_at: "2026-12-16T10:00:00Z" }),
      recipient("old", { due_at: "2026-12-01T10:00:00Z" }),
      recipient("fresh", { due_at: "2026-12-02T10:00:00Z" }),
    ],
    submissions: [
      submission("s-old", "old", { submitted_at: "2026-12-05T10:00:00Z" }),
      submission("s-fresh", "fresh", { submitted_at: "2026-12-09T10:00:00Z" }),
    ],
  });
  expect(sortItems(items).map((i) => i.homeworkId)).toEqual(["near", "far", "fresh", "old"]);
});

test("counts per section", () => {
  const items = build({ recipients: [recipient("a"), recipient("b")], overdueIds: new Set(["b"]) });
  expect(countBySection(items)).toEqual({ new: 1, upcoming: 0, overdue: 1, submitted: 0, evaluated: 0 });
});

test("an odd ?show= counts as All", () => {
  expect(parseShow(undefined)).toBe("all");
  expect(parseShow("nonsense")).toBe("all");
  expect(parseShow(["overdue", "new"])).toBe("overdue");
  expect(parseShow("submitted")).toBe("submitted");
  expect(parseShow("__proto__")).toBe("all");
});
