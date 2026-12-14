import { afterEach, expect, test, vi } from "vitest";

import { dueText } from "./due-text";

// India is UTC+5:30 with no daylight saving. "2026-12-14T18:29Z" is 11:59 pm on 14 Dec in India.
const at = (iso: string) => new Date(iso);
const deadline = "2026-12-15T14:30:00Z"; // 15 Dec, 8:00 pm India

afterEach(() => {
  vi.unstubAllEnvs();
});

test("11:59 pm the day before: tomorrow", () => {
  expect(dueText(deadline, at("2026-12-14T18:29:00Z"))).toBe("tomorrow, 8:00 pm");
});

test("12:00 am on the day: today", () => {
  expect(dueText(deadline, at("2026-12-14T18:30:00Z"))).toBe("today, 8:00 pm");
});

test("12:01 am on the day: today", () => {
  expect(dueText(deadline, at("2026-12-14T18:31:00Z"))).toBe("today, 8:00 pm");
});

test("a deadline just after India midnight is the next day, even when it is still the same day in UTC", () => {
  // 00:10 am on 15 Dec in India is 18:40 UTC on 14 Dec.
  expect(dueText("2026-12-14T18:40:00Z", at("2026-12-14T10:00:00Z"))).toBe("tomorrow, 12:10 am");
});

test("later dates use the full date and time", () => {
  expect(dueText("2026-12-17T14:30:00Z", at("2026-12-14T10:00:00Z"))).toBe("Thu 17 Dec, 8:00 pm");
});

test("month end: the 1st is tomorrow on the 30th", () => {
  expect(dueText("2026-12-01T14:30:00Z", at("2026-11-30T10:00:00Z"))).toBe("tomorrow, 8:00 pm");
  expect(dueText("2026-11-30T14:30:00Z", at("2026-11-30T10:00:00Z"))).toBe("today, 8:00 pm");
});

test("a month with 30 days does not make the 31st tomorrow", () => {
  expect(dueText("2026-11-01T14:30:00Z", at("2026-10-30T10:00:00Z"))).toBe("Sun 1 Nov, 8:00 pm");
});

test("year end: 1 January is tomorrow on 31 December", () => {
  expect(dueText("2027-01-01T14:30:00Z", at("2026-12-31T10:00:00Z"))).toBe("tomorrow, 8:00 pm");
});

test("leap day: 29 Feb is tomorrow on 28 Feb 2028", () => {
  expect(dueText("2028-02-29T14:30:00Z", at("2028-02-28T10:00:00Z"))).toBe("tomorrow, 8:00 pm");
});

test("India's date is used when the machine runs in another time zone", () => {
  for (const zone of ["America/Los_Angeles", "Pacific/Kiritimati", "UTC"]) {
    vi.stubEnv("TZ", zone);
    expect(dueText(deadline, at("2026-12-14T18:29:00Z"))).toBe("tomorrow, 8:00 pm");
    expect(dueText(deadline, at("2026-12-14T18:31:00Z"))).toBe("today, 8:00 pm");
  }
});
