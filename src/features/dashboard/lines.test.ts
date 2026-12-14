import { expect, test } from "vitest";

import type { DashboardItem } from "./items";
import { itemLines } from "./lines";

const now = new Date("2026-12-14T10:00:00Z"); // 3:30 pm on 14 Dec in India
const item = (over: Partial<DashboardItem> = {}): DashboardItem => ({
  homeworkId: "h",
  title: "Fractions",
  subject: "Maths",
  teacherName: "Ms. Kavita Rao",
  section: "upcoming",
  dueAt: "2026-12-16T14:30:00Z",
  returned: false,
  isLate: false,
  submittedAt: null,
  result: null,
  ...over,
});

test("upcoming work says when it is due", () => {
  const lines = itemLines(item(), now);
  expect(lines.who).toBe("Maths · Ms. Kavita Rao");
  expect(lines.deadline).toBe("Due Wed 16 Dec, 8:00 pm");
  expect(lines.badge.text).toBe("Upcoming");
});

test("due today and tomorrow use those words", () => {
  expect(itemLines(item({ section: "new", dueAt: "2026-12-14T14:30:00Z" }), now).deadline).toBe("Due today, 8:00 pm");
  expect(itemLines(item({ section: "new", dueAt: "2026-12-15T14:30:00Z" }), now).deadline).toBe("Due tomorrow, 8:00 pm");
});

test("returned work shows the label with the new deadline", () => {
  const lines = itemLines(item({ returned: true }), now);
  expect(lines.deadline).toBe("Your teacher sent this back. Try again by Wed 16 Dec, 8:00 pm.");
  expect(lines.badge.text).toBe("Sent back");
});

test("overdue work says when it was due", () => {
  const lines = itemLines(item({ section: "overdue", dueAt: "2026-12-11T14:30:00Z" }), now);
  expect(lines.deadline).toBe("Overdue. It was due Fri 11 Dec, 8:00 pm.");
  expect(lines.badge).toMatchObject({ tone: "bad", text: "Overdue" });
});

test("unfinished work with no teacher name gets the no-teacher text, and the name is left out", () => {
  const lines = itemLines(item({ teacherName: null }), now);
  expect(lines.who).toBe("Maths");
  expect(lines.noTeacher).toBe(true);
});

test("finished work with no teacher name has no extra text", () => {
  const lines = itemLines(item({ section: "submitted", teacherName: null, submittedAt: "2026-12-12T11:40:00Z" }), now);
  expect(lines.noTeacher).toBe(false);
});

test("handed-in work says Late when it was late, and nothing about marking", () => {
  const lines = itemLines(item({ section: "submitted", isLate: true, submittedAt: "2026-12-12T11:40:00Z" }), now);
  expect(lines.deadline).toBe("Handed in Sat 12 Dec, 5:10 pm · Late");
  expect(lines.badge.text).toBe("Handed in, locked");
});

test("evaluated work shows marks out of the maximum", () => {
  const result = { marks: 17, grade: null, maxMarks: 20, publishedAt: "2026-12-13T13:50:00Z" };
  const lines = itemLines(item({ section: "evaluated", result }), now);
  expect(lines.badge.text).toBe("Evaluated: 17 / 20");
  expect(lines.deadline).toBe("Result published Sun 13 Dec, 7:20 pm");
});

test("evaluated work with only a grade, or with no readable result", () => {
  const grade = { marks: null, grade: "A", maxMarks: 20, publishedAt: "2026-12-13T13:50:00Z" };
  expect(itemLines(item({ section: "evaluated", result: grade }), now).badge.text).toBe("Evaluated: A");
  expect(itemLines(item({ section: "evaluated", result: null }), now).badge.text).toBe("Evaluated");
});
