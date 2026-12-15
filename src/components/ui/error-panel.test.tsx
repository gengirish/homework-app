import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";

import { t } from "@/lib/copy";

import { ErrorPanel } from "./error-panel";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

test.each(["Failed to fetch", "NetworkError when attempting to fetch resource.", "Load failed"])(
  "says to check the connection after %j",
  (message) => {
    render(<ErrorPanel error={new TypeError(message)} retry={() => {}} />);
    expect(screen.getByText(t("common.error_offline"))).toBeTruthy();
  },
);

test("says to check the connection when the phone knows it is offline", () => {
  vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);
  render(<ErrorPanel error={new Error("anything")} retry={() => {}} />);
  expect(screen.getByText(t("common.error_offline"))).toBeTruthy();
});

test("any other failure is ours, and its own text is never shown", () => {
  render(<ErrorPanel error={new TypeError("secret detail")} retry={() => {}} />);
  expect(screen.getByText(t("common.error_generic"))).toBeTruthy();
  expect(screen.queryByText(/secret/)).toBeNull();
});
