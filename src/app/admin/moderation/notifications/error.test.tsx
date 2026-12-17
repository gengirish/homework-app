import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, test } from "vitest";

import { t } from "@/lib/copy";

import PushHealthError from "./error";

afterEach(cleanup);

test("the error names notification health and offers another try", () => {
  render(<PushHealthError error={new Error("x")} retry={() => {}} />);
  expect(screen.getByText(t("flags.push.err_load"))).toBeTruthy();
  expect(screen.getByRole("button", { name: t("common.retry") })).toBeTruthy();
});
