import { describe, expect, it } from "vitest";

import type { PushHealth } from "@/lib/contracts/push";

import { dayLabel, parsePushHealth, parsePushSearch, sumReasons } from "./push-health";

const answer: PushHealth = {
  days: [
    { day: "2026-12-17", sent: 5, failed: 1, skipped: 2, pending: 0, reasons: { gone: 1, no_device: 2 } },
    { day: "2026-12-16", sent: 3, failed: 2, skipped: 1, pending: 1, reasons: { gone: 1, weird: 1, no_device: 0 } },
  ],
  devices: 4,
  last_success_at: "2026-12-17T08:00:00Z",
  no_device: [{ person_id: "7f1f2c9e-3b0a-4d3a-8f55-2a6a9a4e0b11", display_name: "Asha", role: "student" }],
};

describe("parsePushSearch", () => {
  it("defaults to 7 days and UTC", () => {
    expect(parsePushSearch({})).toEqual({ days: 7, zone: "UTC", given: undefined });
  });
  it("takes 30 only when exactly 30", () => {
    expect(parsePushSearch({ days: "30" }).days).toBe(30);
    expect(parsePushSearch({ days: "31" }).days).toBe(7);
    expect(parsePushSearch({ days: "030" }).days).toBe(7);
  });
  it("keeps a known zone and drops an unknown one", () => {
    expect(parsePushSearch({ tz: "Asia/Dubai" })).toMatchObject({ zone: "Asia/Dubai", given: "Asia/Dubai" });
    expect(parsePushSearch({ tz: "Mars/Base" })).toMatchObject({ zone: "UTC", given: undefined });
  });
});

describe("parsePushHealth", () => {
  it("accepts a good answer and refuses a bad one", () => {
    expect(parsePushHealth(answer).devices).toBe(4);
    expect(() => parsePushHealth({ days: "x" })).toThrow();
  });
});

describe("sumReasons", () => {
  it("sums over the days, largest first, and names unknown codes Other", () => {
    expect(sumReasons(answer.days)).toEqual([
      { code: "no_device", label: "The person has no phone set up", count: 2 },
      { code: "gone", label: "The phone turned notifications off", count: 2 },
      { code: "other", label: "Other", count: 1 },
    ]);
  });
  it("is empty when there are none", () => {
    expect(sumReasons([{ ...answer.days[0], reasons: {} }])).toEqual([]);
  });
});

describe("dayLabel", () => {
  it("does not shift the day, whatever the machine's zone", () => {
    const original = process.env.TZ;
    process.env.TZ = "America/Los_Angeles";
    try {
      expect(dayLabel("2026-12-17")).toContain("17 Dec 2026");
      expect(dayLabel("2026-12-01")).toContain("1 Dec 2026");
    } finally {
      process.env.TZ = original;
    }
  });
});
