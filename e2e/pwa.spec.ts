import { expect, test } from "@playwright/test";

import { expectNoSidewaysScroll, makePerson, signIn } from "./support";

test("the app can be installed", async ({ page, request }) => {
  await page.goto("/login");
  const link = await page.locator('link[rel="manifest"]').getAttribute("href");
  const manifest = await (await request.get(link!)).json();
  expect(manifest).toMatchObject({ start_url: "/", scope: "/", display: "standalone" });
  for (const icon of manifest.icons) {
    const answer = await request.get(icon.src);
    expect(answer.headers()["content-type"]).toBe("image/png");
  }
  expect((await request.get("/sw.js")).headers()["cache-control"]).toContain("no-cache");
});

test("after signing out, the phone keeps nothing from the last user, and offline shows one page", async ({
  page,
  context,
}) => {
  const person = await makePerson("student");
  await signIn(page, person.email);
  await expect(page).toHaveURL(/\/student$/);
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => undefined));
  await expect.poll(() => page.evaluate(() => navigator.serviceWorker.controller !== null)).toBe(true);
  await page.goto("/profile");
  await page.goto("/student");
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page.getByText("You have signed out.")).toBeVisible();

  const kept = await page.evaluate(async () => {
    const found: { path: string; text: string }[] = [];
    for (const name of await caches.keys()) {
      const cache = await caches.open(name);
      for (const key of await cache.keys()) {
        found.push({ path: new URL(key.url).pathname, text: await (await cache.match(key))!.text() });
      }
    }
    return found;
  });
  expect(kept.length).toBeGreaterThan(0);
  for (const { path, text } of kept) {
    expect(path).toMatch(/^\/(_next\/static|icons)\//);
    expect(text).not.toContain(person.email);
    expect(text).not.toContain(person.name);
  }

  await page.setViewportSize({ width: 375, height: 740 });
  await context.setOffline(true);
  await page.goto("/student");
  await expect(page.getByText("You are not connected to the internet.")).toBeVisible();
  await expectNoSidewaysScroll(page);
  await context.setOffline(false);
  await page.getByRole("link", { name: "Try again" }).click();
  await expect(page).toHaveURL(/\/login/);
});

test("the install card can be put away for good", async ({ page }) => {
  const person = await makePerson("student");
  await signIn(page, person.email);
  const card = page.getByRole("heading", { name: "Put the app on your home screen" });
  await expect(card).toBeVisible();
  await page.getByRole("button", { name: "Not now" }).click();
  await expect(card).toBeHidden();
  await page.reload();
  await expect(page.locator("h1")).toBeVisible();
  await expect(card).toBeHidden();
});
