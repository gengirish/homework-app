import { render, screen } from "@testing-library/react";
import { expect, test } from "vitest";
import HomePage from "./page";

test("shows the app name and no sign-up link", () => {
  render(<HomePage />);
  expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Homework App");
  expect(screen.queryByRole("link", { name: /sign ?up|register/i })).toBeNull();
});
