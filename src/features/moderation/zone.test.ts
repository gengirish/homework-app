import { describe, expect, it } from "vitest";

import { allTimeRange, dayRange, localDay, localStamp, nextDay, zonedDayStart } from "./zone";

describe("zonedDayStart", () => {
  it("is midnight in the admin's zone, as a UTC instant", () => {
    expect(zonedDayStart("2026-12-14", "UTC").toISOString()).toBe("2026-12-14T00:00:00.000Z");
    expect(zonedDayStart("2026-12-14", "Asia/Dubai").toISOString()).toBe("2026-12-13T20:00:00.000Z");
    expect(zonedDayStart("2026-12-14", "Asia/Kolkata").toISOString()).toBe("2026-12-13T18:30:00.000Z");
    expect(zonedDayStart("2026-12-14", "America/New_York").toISOString()).toBe("2026-12-14T05:00:00.000Z");
    expect(zonedDayStart("2026-12-14", "Pacific/Auckland").toISOString()).toBe("2026-12-13T11:00:00.000Z");
  });

  it("follows daylight saving on the day itself", () => {
    expect(zonedDayStart("2026-07-01", "Europe/London").toISOString()).toBe("2026-06-30T23:00:00.000Z");
    expect(zonedDayStart("2026-12-01", "Europe/London").toISOString()).toBe("2026-12-01T00:00:00.000Z");
    // New York springs forward on 8 March 2026 at 02:00: the day is 23 hours long.
    const start = zonedDayStart("2026-03-08", "America/New_York");
    const end = zonedDayStart("2026-03-09", "America/New_York");
    expect(start.toISOString()).toBe("2026-03-08T05:00:00.000Z");
    expect((end.getTime() - start.getTime()) / 3_600_000).toBe(23);
  });
});

describe("dayRange", () => {
  it("runs from the first day's midnight to the midnight after the last day", () => {
    const r = dayRange("2026-12-01", "2026-12-14", "Asia/Dubai");
    expect(r.from.toISOString()).toBe("2026-11-30T20:00:00.000Z");
    expect(r.to.toISOString()).toBe("2026-12-14T20:00:00.000Z");
  });

  it("is one day when from equals to, and crosses month and year ends", () => {
    const r = dayRange("2026-12-31", "2026-12-31", "America/New_York");
    expect(r.to.getTime() - r.from.getTime()).toBe(86_400_000);
    expect(nextDay("2026-12-31")).toBe("2027-01-01");
    expect(nextDay("2028-02-28")).toBe("2028-02-29");
  });
});

describe("allTimeRange", () => {
  it("is 2000-01-01 to tomorrow", () => {
    const now = new Date("2026-12-16T10:00:00Z");
    const r = allTimeRange(now);
    expect(r.from.toISOString()).toBe("2000-01-01T00:00:00.000Z");
    expect(r.to.toISOString()).toBe("2026-12-17T10:00:00.000Z");
  });
});

describe("local times for files", () => {
  it("shows the wall clock of the zone", () => {
    expect(localStamp("2026-12-14T20:00:05Z", "Asia/Dubai")).toBe("2026-12-15 00:00:05");
    expect(localDay("2026-12-14T23:30:00Z", "Asia/Kolkata")).toBe("2026-12-15");
    expect(localStamp("2026-12-14T00:00:00Z", "UTC")).toBe("2026-12-14 00:00:00");
  });
});
