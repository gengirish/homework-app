import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { t } from "@/lib/copy";

import { HistoryFiltersForm } from "./history-filters-form";

afterEach(cleanup);

describe("HistoryFiltersForm", () => {
  const props = {
    groupId: "g1",
    tab: "messages",
    type: "all",
    senders: [
      { id: "p1", name: "Anil Kumar" },
      { id: "p2", name: "राहुल शर्मा" },
    ],
  };

  it("is a GET form with From, To, Sender and Type, and sends the device's zone", () => {
    const { container } = render(<HistoryFiltersForm {...props} from="2026-12-01" />);
    expect(container.querySelector("form")?.getAttribute("method")).toBe("get");
    expect((screen.getByLabelText(t("history.filter.from")) as HTMLInputElement).value).toBe("2026-12-01");
    expect(screen.getByLabelText(t("history.filter.to"))).toBeTruthy();
    expect(screen.getByRole("option", { name: "राहुल शर्मा" })).toBeTruthy();
    // "All messages" is also the Sender dropdown's first choice.
    expect(screen.getAllByRole("option", { name: t("history.filter.type_all") })).toHaveLength(2);
    for (const key of ["text", "photo", "pdf", "hidden", "flagged"] as const)
      expect(screen.getByRole("option", { name: t(`history.filter.type_${key}`) })).toBeTruthy();
    const zone = (container.querySelector('input[name="tz"]') as HTMLInputElement).value;
    expect(zone).toBe(Intl.DateTimeFormat().resolvedOptions().timeZone);
  });

  it("has no Type filter on the Photos and PDFs tab", () => {
    render(<HistoryFiltersForm {...props} tab="files" />);
    expect(screen.queryByLabelText(t("history.filter.type"))).toBeNull();
  });
});
