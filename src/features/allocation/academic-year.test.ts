import { expect, test } from "vitest";

import { defaultAcademicYear } from "./academic-year";

test("the school year changes at the start of April, India time", () => {
  expect(defaultAcademicYear(new Date("2026-12-14T00:00:00Z"))).toBe("2026-27");
  expect(defaultAcademicYear(new Date("2027-03-31T18:00:00Z"))).toBe("2026-27");
  expect(defaultAcademicYear(new Date("2027-03-31T19:00:00Z"))).toBe("2027-28");
  expect(defaultAcademicYear(new Date("2099-06-01T00:00:00Z"))).toBe("2099-00");
});
