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
    expect(screen.getByText(t("err.offline"))).toBeTruthy();
  },
);

test("says to check the connection when the phone knows it is offline", () => {
  vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);
  render(<ErrorPanel error={new Error("anything")} retry={() => {}} />);
  expect(screen.getByText(t("err.offline"))).toBeTruthy();
});

test("a screen that can't load says the fault is ours, not the connection", () => {
  render(<ErrorPanel title="We could not load the people." error={new Error("A text for parsing must be a string")} retry={() => {}} />);
  expect(screen.getByText(t("err.load_failed"))).toBeTruthy();
  expect(screen.queryByText(/connection/i)).toBeNull();
  expect(screen.queryByText(/parsing/)).toBeNull();
  expect(screen.getByRole("button", { name: t("common.retry") })).toBeTruthy();
});

test("any other failure is ours, and its own text is never shown", () => {
  render(<ErrorPanel error={new TypeError("secret detail")} retry={() => {}} />);
  expect(screen.getByText(t("err.generic"))).toBeTruthy();
  expect(screen.queryByText(/secret/)).toBeNull();
});
