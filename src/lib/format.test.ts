import { expect, test } from "vitest";

import { formatDate, formatDateTime, formatTime, indiaDay } from "./format";

const now = new Date("2026-12-14T06:00:00Z");

test("shows India time, whatever the machine's own zone", () => {
  expect(formatDateTime("2026-12-14T14:30:00Z", now)).toBe("Mon 14 Dec, 8:00 pm");
  expect(formatTime("2026-12-14T18:30:00Z")).toBe("12:00 am");
});

test("the day changes at midnight in India, not in UTC", () => {
  expect(indiaDay("2026-12-14T18:29:59Z")).toBe("2026-12-14");
  expect(indiaDay("2026-12-14T18:30:00Z")).toBe("2026-12-15");
  expect(formatDate("2026-12-31T18:30:00Z", now)).toBe("Fri 1 Jan 2027");
});
