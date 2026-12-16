import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, test } from "vitest";

import { t } from "@/lib/copy";

import HistoryError from "./error";

afterEach(cleanup);

test("the history error names the history and offers another try", () => {
  render(<HistoryError error={new Error("x")} retry={() => {}} />);
  expect(screen.getByText(t("history.err.load"))).toBeTruthy();
  expect(screen.getByRole("button", { name: t("common.retry") })).toBeTruthy();
});
