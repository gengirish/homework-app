import { expect, test } from "vitest";

import { isReturned, sectionOf, type HomeworkFacts, type VersionStatus } from "./sections";

const facts = (latestStatus: VersionStatus | null, overdue: boolean, version: number | null = latestStatus ? 1 : null): HomeworkFacts => ({
  latestStatus,
  version,
  overdue,
});

test.each([
  // Rule 1: evaluated wins over everything, overdue or not.
  [facts("evaluated", false), "evaluated"],
  [facts("evaluated", true), "evaluated"],
  // Rule 2: submitted beats overdue, so late-but-handed-in work is never Overdue.
  [facts("submitted", false), "submitted"],
  [facts("submitted", true), "submitted"],
  // Rule 3: overdue beats new and upcoming.
  [facts(null, true), "overdue"],
  [facts("draft", true), "overdue"],
  [facts("draft", true, 2), "overdue"],
  // Rule 4: no version and not overdue.
  [facts(null, false), "new"],
  // Rule 5: everything else, including a draft that was opened and returned work that is not overdue.
  [facts("draft", false), "upcoming"],
  [facts("draft", false, 2), "upcoming"],
  [facts("resubmit", false, 1), "upcoming"],
])("%j goes to %s", (input, expected) => {
  expect(sectionOf(input)).toBe(expected);
});

test("every combination lands in exactly one section", () => {
  const statuses: (VersionStatus | null)[] = [null, "draft", "submitted", "evaluated", "resubmit"];
  for (const status of statuses) {
    for (const overdue of [true, false]) {
      expect(["new", "upcoming", "overdue", "submitted", "evaluated"]).toContain(sectionOf(facts(status, overdue)));
    }
  }
});

test("returned work is a later version that is open", () => {
  expect(isReturned(facts("draft", false, 2))).toBe(true);
  expect(isReturned(facts("draft", true, 3))).toBe(true);
  expect(isReturned(facts("draft", false, 1))).toBe(false);
  expect(isReturned(facts("submitted", false, 2))).toBe(false);
  expect(isReturned(facts(null, false))).toBe(false);
});
