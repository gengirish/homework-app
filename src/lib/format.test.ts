import { expect, test } from "vitest";

import { dayKey, formatDate, formatDateTime, formatTime, relativeDay } from "./format";

const now = new Date("2026-12-14T06:00:00Z");

test("shows the time in the zone it is given", () => {
  expect(formatDateTime("2026-12-14T14:30:00Z", now, "Asia/Kolkata")).toBe("Mon 14 Dec, 8:00 pm");
  expect(formatDateTime("2026-12-14T14:30:00Z", now, "Asia/Dubai")).toBe("Mon 14 Dec, 6:30 pm");
  expect(formatDateTime("2026-12-14T14:30:00Z", now, "Europe/London")).toBe("Mon 14 Dec, 2:30 pm");
  expect(formatTime("2026-12-14T14:30:00Z", "America/New_York")).toBe("9:30 am");
});

test("the day changes at midnight where the viewer is", () => {
  expect(dayKey("2026-12-14T19:59:59Z", "Asia/Dubai")).toBe("2026-12-14");
  expect(dayKey("2026-12-14T20:00:00Z", "Asia/Dubai")).toBe("2026-12-15");
  expect(dayKey("2026-12-15T03:00:00Z", "America/New_York")).toBe("2026-12-14");
  expect(formatDate("2026-12-31T20:00:00Z", now, "Asia/Dubai")).toBe("Fri 1 Jan 2027");
});

test("today, yesterday and earlier follow the viewer's calendar", () => {
  const evening = new Date("2026-12-14T19:00:00Z");
  expect(relativeDay("2026-12-14T08:00:00Z", evening, "Europe/London")).toBe("today");
  expect(relativeDay("2026-12-14T08:00:00Z", evening, "Asia/Kolkata")).toBe("yesterday");
  expect(relativeDay("2026-12-12T08:00:00Z", evening, "Europe/London")).toBe("earlier");
});
