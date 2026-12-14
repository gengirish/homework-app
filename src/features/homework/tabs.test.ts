import { describe, expect, test } from "vitest";

import { rowsFor, tabCounts, tabsOf, type Counts, type ListRow } from "./tabs";

const counts = (over: Partial<Counts> = {}): Counts => ({
  recipients: 10,
  handedIn: 5,
  waiting: 0,
  late: 0,
  isOpen: true,
  ...over,
});
const row = (id: string, over: Partial<ListRow> = {}): ListRow => ({
  id,
  status: "published",
  deadline: "2026-12-14T14:30:00Z",
  updatedAt: "2026-12-01T00:00:00Z",
  counts: counts(),
  ...over,
});

describe("which tab a homework is in", () => {
  test("a draft is only in Drafts", () => {
    expect(tabsOf(row("a", { status: "draft", counts: null }))).toEqual(["drafts"]);
  });
  test("open and nothing waiting is Active", () => {
    expect(tabsOf(row("a"))).toEqual(["active"]);
  });
  test("open with work waiting is in Active and Needs evaluation", () => {
    expect(tabsOf(row("a", { counts: counts({ waiting: 3 }) }))).toEqual(["active", "evaluate"]);
  });
  test("past the deadline with work waiting is only Needs evaluation", () => {
    expect(tabsOf(row("a", { counts: counts({ isOpen: false, waiting: 2 }) }))).toEqual(["evaluate"]);
  });
  test("past the deadline with nothing waiting is Closed", () => {
    expect(tabsOf(row("a", { counts: counts({ isOpen: false }) }))).toEqual(["closed"]);
  });
  test("a published homework with no recipients left is still listed, as Closed", () => {
    expect(tabsOf(row("a", { counts: null }))).toEqual(["closed"]);
  });
});

describe("counts for the tabs", () => {
  test("a homework in two tabs counts in both", () => {
    const rows = [
      row("a", { counts: counts({ waiting: 1 }) }),
      row("b"),
      row("c", { status: "draft", counts: null }),
      row("d", { counts: counts({ isOpen: false }) }),
    ];
    expect(tabCounts(rows)).toEqual({ active: 2, evaluate: 1, drafts: 1, closed: 1 });
  });
  test("an empty list is all zeros", () => {
    expect(tabCounts([])).toEqual({ active: 0, evaluate: 0, drafts: 0, closed: 0 });
  });
});

describe("sorting", () => {
  const ids = (list: ListRow[]) => list.map((item) => item.id);
  test("Active: nearest deadline first, no deadline last", () => {
    const rows = [
      row("late", { deadline: "2026-12-20T00:00:00Z" }),
      row("none", { deadline: null }),
      row("soon", { deadline: "2026-12-15T00:00:00Z" }),
    ];
    expect(ids(rowsFor("active", rows))).toEqual(["soon", "late", "none"]);
  });
  test("Needs evaluation: oldest deadline first", () => {
    const waiting = counts({ waiting: 1, isOpen: false });
    const rows = [
      row("new", { deadline: "2026-12-12T00:00:00Z", counts: waiting }),
      row("old", { deadline: "2026-12-01T00:00:00Z", counts: waiting }),
    ];
    expect(ids(rowsFor("evaluate", rows))).toEqual(["old", "new"]);
  });
  test("Drafts: last change first", () => {
    const rows = [
      row("a", { status: "draft", counts: null, updatedAt: "2026-12-01T00:00:00Z" }),
      row("b", { status: "draft", counts: null, updatedAt: "2026-12-05T00:00:00Z" }),
    ];
    expect(ids(rowsFor("drafts", rows))).toEqual(["b", "a"]);
  });
  test("Closed: newest deadline first", () => {
    const closed = counts({ isOpen: false });
    const rows = [
      row("a", { deadline: "2026-12-01T00:00:00Z", counts: closed }),
      row("b", { deadline: "2026-12-05T00:00:00Z", counts: closed }),
    ];
    expect(ids(rowsFor("closed", rows))).toEqual(["b", "a"]);
  });
});
