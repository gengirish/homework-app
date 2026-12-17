import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import type { PushHealth } from "@/lib/contracts/push";
import { t } from "@/lib/copy";

import { PushHealthView } from "./push-health-view";

afterEach(cleanup);

const base: PushHealth = {
  days: [{ day: "2026-12-17", sent: 5, failed: 1, skipped: 2, pending: 3, reasons: { gone: 1, mystery: 2 } }],
  devices: 4,
  last_success_at: "2026-12-17T08:00:00Z",
  no_device: [{ person_id: "7f1f2c9e-3b0a-4d3a-8f55-2a6a9a4e0b11", display_name: "Asha", role: "parent" }],
};

describe("PushHealthView", () => {
  it("shows the summary, the table, the reasons and the people with no device", () => {
    render(<PushHealthView health={base} />);
    expect(screen.getByText(new RegExp(t("flags.push.devices", { count: 4 })))).toBeTruthy();
    for (const key of ["col_day", "col_sent", "col_failed", "col_skipped", "col_pending"] as const)
      expect(screen.getByRole("columnheader", { name: t(`flags.push.${key}`) })).toBeTruthy();
    expect(screen.getByText("Thu, 17 Dec 2026")).toBeTruthy();
    expect(screen.getByText(t("flags.push.reason_row", { reason: "Other", count: 2 }))).toBeTruthy();
    expect(screen.getByText("Asha")).toBeTruthy();
    expect(screen.getByText(t("flags.push.no_device_hint"))).toBeTruthy();
  });

  it("says so when there are no days, no delivery and nobody without a device", () => {
    render(<PushHealthView health={{ days: [], devices: 0, last_success_at: null, no_device: [] }} />);
    expect(screen.getByText(t("flags.push.empty_days"))).toBeTruthy();
    expect(screen.getByText(new RegExp(t("flags.push.never")))).toBeTruthy();
    expect(screen.getByText(t("flags.push.no_device_none"))).toBeTruthy();
    expect(screen.queryByText(t("flags.push.reasons_title"))).toBeNull();
  });
});
