import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, test } from "vitest";

import { t } from "@/lib/copy";

import ModerationError from "./error";

afterEach(cleanup);

test("the review error names the list and offers another try", () => {
  render(<ModerationError error={new Error("x")} retry={() => {}} />);
  expect(screen.getByText(t("flags.err.load"))).toBeTruthy();
  expect(screen.getByRole("button", { name: t("common.retry") })).toBeTruthy();
});
