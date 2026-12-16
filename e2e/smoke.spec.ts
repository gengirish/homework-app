import { expect, test } from "@playwright/test";

test("a signed-out visitor is sent to sign-in, with no way to sign up", async ({ page }) => {
  for (const path of ["/", "/admin", "/admin/people", "/admin/groups", "/chat", "/profile"]) {
    await page.goto(path);
    await expect(page).toHaveURL(/\/login/);
  }
  await expect(page.getByRole("main").getByText("Class Notes")).toBeVisible();
  await expect(page.getByRole("link", { name: /sign ?up|register|create/i })).toHaveCount(0);
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBe(0);
});
