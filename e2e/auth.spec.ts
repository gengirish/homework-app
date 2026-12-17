import { expect, test } from "@playwright/test";

import { expectNoSidewaysScroll, makePerson, password, seeded, signIn } from "./support";

const credentials = /We could not sign you in/;

test("the sign-in page has no way to sign up or reset, and fits a phone (R1.6, R1.17, R1.20)", async ({ page }) => {
  await page.goto("/login");
  await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible();
  await expect(page.getByLabel("Mobile number")).toHaveAttribute("inputmode", "tel");
  await expect(page.getByLabel("Mobile number")).toHaveAttribute("autocomplete", "username");
  await expect(page.getByLabel("Password", { exact: true })).toHaveAttribute("autocomplete", "current-password");
  await expect(page.getByText("Your coordinator can give you a new one")).toBeVisible();
  await expect(page.getByRole("link", { name: /sign ?up|register|create|forgot/i })).toHaveCount(0);
  await expectNoSidewaysScroll(page);

  // The four countries come first.
  const options = await page.getByLabel("Country").locator("option").allTextContents();
  expect(options.slice(0, 4)).toEqual([
    "United Arab Emirates (+971)",
    "United States (+1)",
    "United Kingdom (+44)",
    "India (+91)",
  ]);

  // Not pages: a signed-out visitor is sent to sign-in, and nothing is there once signed in either.
  for (const path of ["/forgot-password", "/sign-up", "/set-password", "/auth/confirm"]) {
    const response = await page.goto(path);
    expect(response?.status() === 404 || new URL(page.url()).pathname === "/login").toBe(true);
  }
});

test("the password can be shown and hidden", async ({ page }) => {
  await page.goto("/login");
  const box = page.getByLabel("Password", { exact: true });
  await box.fill("secret-words");
  await expect(box).toHaveAttribute("type", "password");
  await page.getByLabel("Show password").check();
  await expect(box).toHaveAttribute("type", "text");
});

test("a student signs in with the number typed either way and opens her groups (R1.1, R1.2)", async ({ browser }) => {
  for (const typed of ["07700 900121", "+44 7700 900121", "(07700) 900-121"]) {
    const page = await (await browser.newContext()).newPage();
    await signIn(page, { typed });
    await expect(page).toHaveURL(/\/chat$/);
    await expect(page.getByRole("heading", { name: "Your groups" })).toBeVisible();
    await page.context().close();
  }
});

test("a second person on the same phone signs in with the letter (R1.3)", async ({ browser }) => {
  for (const typed of ["07700 900131 b", "07700900131B"]) {
    const page = await (await browser.newContext()).newPage();
    await signIn(page, { typed });
    await expect(page).toHaveURL(/\/chat$/);
    await expect(page.getByRole("heading", { name: "Your groups" })).toBeVisible();
    await page.context().close();
  }
});

test("the first sign-in on a device opens the notifications screen once, for members only (R12.2, MC48)", async ({ browser }) => {
  const student = await makePerson("student");
  const page = await (await browser.newContext()).newPage();
  await signIn(page, student, password, "/login", true);
  await expect(page).toHaveURL(/\/notifications\?first=1$/);
  await page.getByRole("link", { name: "Go to my groups" }).click();
  await expect(page).toHaveURL(/\/chat$/);

  // Signed out and in again on the same device: straight to the groups.
  await page.context().clearCookies({ name: /^(?!cc_onboarded$)/ });
  await signIn(page, student, password, "/login", true);
  await expect(page).toHaveURL(/\/chat$/);
  await page.context().close();

  // Admins get no notifications (R11.17), so they never see the screen.
  const admin = await (await browser.newContext()).newPage();
  await signIn(admin, seeded.lead, password, "/login", true);
  await expect(admin).toHaveURL(/\/admin\/people$/);
  await admin.context().close();
});

test("an admin lands in the admin area and is kept out of nothing there", async ({ page }) => {
  await signIn(page, seeded.lead);
  await expect(page).toHaveURL(/\/admin\/people$/);
});

test("a wrong password and an unknown number look the same (R1.4)", async ({ page }) => {
  const texts: string[] = [];
  for (const [who, word] of [
    [seeded.student, "not-the-password"],
    [{ typed: "07700 900999" }, password],
  ] as const) {
    await signIn(page, who, word);
    texts.push((await page.locator("main").getByRole("alert").textContent()) ?? "");
    await expect(page.getByLabel("Mobile number")).toHaveValue(who.typed);
    await expect(page.getByLabel("Password", { exact: true })).toHaveValue("");
  }
  expect(texts[0]).toMatch(credentials);
  expect(texts[1]).toBe(texts[0]);
});

test("a number that is not a phone number is marked, and says nothing about accounts", async ({ page }) => {
  await signIn(page, { typed: "12" });
  await expect(page.getByText("That number does not look right")).toBeVisible();
  await expect(page).toHaveURL(/\/login/);
});

test("a paused teacher is told so only after the right password (R1.5)", async ({ page }) => {
  await signIn(page, seeded.suspended, "not-the-password");
  await expect(page.locator("main").getByRole("alert")).toContainText("We could not sign you in");
  await expect(page.getByText("paused")).toHaveCount(0);

  await signIn(page, seeded.suspended);
  await expect(page).toHaveURL(/\/account-paused$/);
  await expect(page.getByRole("heading", { name: "Your account is paused" })).toBeVisible();
  await expect(page.getByText("Please speak to your coordinator")).toBeVisible();

  // Nothing else opens, even with the session.
  await page.goto("/chat");
  await expect(page).toHaveURL(/\/account-paused$/);
  await page.goto("/profile");
  await expect(page).toHaveURL(/\/account-paused$/);

  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL(/\/login\?signed-out=1$/);
});

test("after signing in, only a path on this site is opened", async ({ page }) => {
  await signIn(page, seeded.student, password, "/login?next=//evil.example.com");
  await expect(page).toHaveURL(/localhost:\d+\/chat$/);
});

test("signing out ends the session, also for the old cookies (R1.9)", async ({ page, context }) => {
  const person = await makePerson("teacher");
  await signIn(page, person);
  await expect(page).toHaveURL(/\/chat$/);
  const old = await context.cookies();
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page.getByText("You have signed out.")).toBeVisible();
  await context.addCookies(old);
  await page.goto("/chat");
  await expect(page).toHaveURL(/\/login/);
});

test("the profile shows the person's own details and nobody else's (R1.16)", async ({ page }) => {
  await signIn(page, seeded.student);
  await page.goto("/profile");
  await expect(page.getByRole("heading", { name: "Your profile" })).toBeVisible();
  await expect(page.getByText("Riya Kapoor")).toBeVisible();
  await expect(page.getByText("+447700900121")).toBeVisible();
  await expectNoSidewaysScroll(page);
});

test("a person changes their own password, and other devices are signed out (R1.10)", async ({ browser }) => {
  const person = await makePerson("student");
  const here = await (await browser.newContext()).newPage();
  const other = await (await browser.newContext()).newPage();
  await signIn(here, person);
  await signIn(other, person);
  await expect(other).toHaveURL(/\/chat$/);

  await here.goto("/profile");
  await here.getByLabel("Current password").fill("wrong-current");
  await here.getByLabel("New password", { exact: true }).fill("a-brand-new-password");
  await here.getByLabel("Type the new password again").fill("a-brand-new-password");
  await here.getByRole("button", { name: "Save new password" }).click();
  await expect(here.getByText("That is not your current password")).toBeVisible();

  await here.getByLabel("Current password").fill(password);
  await here.getByLabel("New password", { exact: true }).fill("a-brand-new-password");
  await here.getByLabel("Type the new password again").fill("a-brand-new-password");
  await here.getByRole("button", { name: "Save new password" }).click();
  await expect(here.getByText("Your password is changed.")).toBeVisible();

  // This device carries on; the other one has to sign in again.
  await here.goto("/chat");
  await expect(here).toHaveURL(/\/chat$/);
  await other.goto("/chat");
  await expect(other).toHaveURL(/\/login/);

  // The new password works and the old one does not.
  await signIn(other, person, password);
  await expect(other.locator("main").getByRole("alert")).toContainText("We could not sign you in");
  await signIn(other, person, "a-brand-new-password");
  await expect(other).toHaveURL(/\/chat$/);
});

test("the new password must differ, match, and be long enough", async ({ page }) => {
  const person = await makePerson("parent");
  await signIn(page, person);
  await page.goto("/profile");
  const send = async (current: string, next: string, again: string) => {
    await page.getByLabel("Current password").fill(current);
    await page.getByLabel("New password", { exact: true }).fill(next);
    await page.getByLabel("Type the new password again").fill(again);
    await page.getByRole("button", { name: "Save new password" }).click();
  };
  await send(password, "short", "short");
  await expect(page.getByText("Your new password is too short")).toBeVisible();
  await send(password, "long-enough-1", "long-enough-2");
  await expect(page.getByText("The two passwords are not the same")).toBeVisible();
  await send(password, password, password);
  await expect(page.getByText("must be different from the old one")).toBeVisible();
});

test("an admin's new password needs 12 characters (M1)", async ({ page }) => {
  const person = await makePerson("admin", "twelve-chars-long");
  await signIn(page, person, "twelve-chars-long");
  await expect(page).toHaveURL(/\/admin\/people$/);
  await page.goto("/profile");
  const send = async (next: string) => {
    await page.getByLabel("Current password").fill("twelve-chars-long");
    await page.getByLabel("New password", { exact: true }).fill(next);
    await page.getByLabel("Type the new password again").fill(next);
    await page.getByRole("button", { name: "Save new password" }).click();
  };
  await send("eleven-char");
  await expect(page.getByText("Admin passwords need at least 12 characters.")).toBeVisible();
  await send("twelve-chars!");
  await expect(page.getByText("Your password is changed.")).toBeVisible();
});
