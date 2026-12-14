import { expect, test } from "@playwright/test";

import {
  adminClient,
  adminId,
  expectNoSidewaysScroll,
  findMail,
  linkPath,
  makePerson,
  password,
  server,
  signIn,
} from "./support";

const next = "a-brand-new-password";

test("each role lands in its own area and is kept out of the others (R1.1, R1.12)", async ({ browser }) => {
  for (const [email, home, other] of [
    ["admin@example.com", "/admin/users", "/teacher"],
    ["anil@example.com", "/teacher/homework", "/student"],
    ["parent+riya@example.com", "/student", "/admin/users"],
  ]) {
    const page = await (await browser.newContext()).newPage();
    await signIn(page, email);
    await expect(page).toHaveURL(new RegExp(`${home}$`));
    const answer = await page.goto(other);
    expect(answer?.status()).toBe(403);
    await expect(page.getByRole("heading", { name: "You can't open this page" })).toBeVisible();
    await page.context().close();
  }
});

test("a wrong password and an unknown email look the same (R1.2)", async ({ page }) => {
  const texts: string[] = [];
  for (const [email, word] of [
    ["parent+riya@example.com", "not-the-password"],
    ["nobody@example.com", password],
  ]) {
    await signIn(page, email, word);
    texts.push((await page.locator("main").getByRole("alert").textContent()) ?? "");
    await expect(page.getByLabel("Email")).toHaveValue(email);
    await expect(page.getByLabel("Password", { exact: true })).toHaveValue("");
  }
  expect(texts[0]).toContain("We could not sign you in");
  expect(texts[1]).toBe(texts[0]);
});

test("after signing in, only a path on this site is opened", async ({ page }) => {
  await signIn(page, "parent+riya@example.com", password, "/login?next=//evil.example.com");
  await expect(page).toHaveURL(/localhost:\d+\/student$/);
});

test("signing out ends the session, also for the old cookies (R1.10)", async ({ page, context }) => {
  const person = await makePerson("teacher");
  await signIn(page, person.email);
  await expect(page).toHaveURL(/\/teacher\/homework$/);
  const old = await context.cookies();
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page.getByText("You have signed out.")).toBeVisible();
  await context.addCookies(old);
  await page.goto("/teacher");
  await expect(page).toHaveURL(/\/login/);
});

test("a paused person is told so, and an open page stops at once (R1.3, R2.8)", async ({ page }) => {
  const person = await makePerson("student");
  await signIn(page, person.email);
  await expect(page).toHaveURL(/\/student$/);

  const admin = await adminClient();
  const status = (p_status: string) => admin.rpc("set_user_status", { p_user_id: person.id, p_status });
  expect((await status("suspended")).error).toBeNull();
  await page.reload();
  await expect(page.getByRole("heading", { name: "Your account is paused" })).toBeVisible();
  await page.getByRole("button", { name: "Sign out" }).click();

  await signIn(page, person.email, "not-the-password");
  await expect(page.getByText("We could not sign you in", { exact: false })).toBeVisible();
  await signIn(page, person.email);
  await expect(page.getByRole("heading", { name: "Your account is paused" })).toBeVisible();

  expect((await status("deactivated")).error).toBeNull();
  await page.reload();
  await expect(page.getByRole("heading", { name: "This account is closed" })).toBeVisible();
});

test("a temporary password must be changed before anything else opens (R1.9)", async ({ page }) => {
  const person = await makePerson("student", true);
  await signIn(page, person.email);
  await expect(page).toHaveURL(/\/set-password$/);
  await page.goto("/student");
  await expect(page).toHaveURL(/\/set-password$/);
  await expectNoSidewaysScroll(page);

  const change = async (current: string, chosen: string, repeat = chosen) => {
    await page.getByLabel("Temporary password", { exact: true }).fill(current);
    await page.getByLabel("New password", { exact: true }).fill(chosen);
    await page.getByLabel("Type the new password again").fill(repeat);
    await page.getByRole("button", { name: "Save and continue" }).click();
  };
  await change("not-the-password", next);
  await expect(page.getByText("That is not your current password.", { exact: false })).toBeVisible();
  await change(password, password);
  await expect(page.getByText("must be different from the temporary one", { exact: false })).toBeVisible();
  await change(password, next, "something-else-1");
  await expect(page.getByText("The two passwords are not the same.", { exact: false })).toBeVisible();
  await change(password, next);
  await expect(page).toHaveURL(/\/student$/);
});

test("a reset link works once, and opening it isn't enough to use it (R1.6, R1.7)", async ({ page }) => {
  const person = await makePerson("teacher");
  const ask = async (email: string) => {
    await page.goto("/forgot-password");
    await page.getByLabel("Email").fill(email);
    await page.getByRole("button", { name: "Send the link" }).click();
    await expect(page.getByRole("heading", { name: "Check your email" })).toBeVisible();
    return page.locator("main").textContent();
  };
  const unknown = `nobody-${crypto.randomUUID().slice(0, 8)}@example.com`;
  expect(await ask(unknown)).toBe(await ask(person.email));
  expect(await findMail(unknown, 1500)).toBeNull();

  const html = await findMail(person.email);
  expect(html).toContain("Hello Asha");
  const link = linkPath(html!);
  await page.goto(link); // As a mail scanner would.
  await page.goto(link);
  const choose = async (chosen: string, repeat: string) => {
    await page.getByLabel("New password", { exact: true }).fill(chosen);
    await page.getByLabel("Type it again").fill(repeat);
    await page.getByRole("button", { name: "Save password" }).click();
  };
  await choose(next, "something-else-1");
  await expect(page.getByText("The two passwords are not the same.", { exact: false })).toBeVisible();
  await choose(next, next);
  await expect(page.getByText("Your password is changed. Sign in with the new one.")).toBeVisible();

  await page.goto(link);
  await choose(next, next);
  await expect(page.getByText("This link has stopped working", { exact: true })).toBeVisible();
  await signIn(page, person.email, next);
  await expect(page).toHaveURL(/\/teacher\/homework$/);
});

test("an invite opened where someone else is signed in changes only the invited person", async ({ page }) => {
  const other = await makePerson("student");
  await signIn(page, other.email);
  await expect(page).toHaveURL(/\/student$/);

  const email = `invited-${crypto.randomUUID().slice(0, 8)}@example.com`;
  const invited = await server.auth.admin.inviteUserByEmail(email, { data: { first_name: "Asha" } });
  await server.rpc("create_user_records", {
    p_actor: adminId,
    p_user_id: invited.data.user!.id,
    p_role: "teacher",
    p_full_name: "Asha Invited",
    p_first_name: "Asha",
  });
  await page.goto(linkPath((await findMail(email))!));
  await expect(page.getByRole("heading", { name: "Welcome. Choose a password" })).toBeVisible();
  await page.getByLabel("New password", { exact: true }).fill(next);
  await page.getByLabel("Type it again").fill(next);
  await page.getByRole("button", { name: "Save password" }).click();
  await expect(page).toHaveURL(/\/login\?password-saved=1$/);
  await signIn(page, email, next);
  await expect(page).toHaveURL(/\/teacher\/homework$/);
  await page.getByRole("button", { name: "Sign out" }).click();
  await signIn(page, other.email);
  await expect(page).toHaveURL(/\/student$/);
});

test("the profile shows your own details and changes only the password (R1.11)", async ({ page }) => {
  await signIn(page, "parent+riya@example.com");
  await expect(page).toHaveURL(/\/student$/);
  await page.getByRole("link", { name: "Profile" }).click();
  const main = page.locator("main");
  await expect(main).toContainText("Riya Sharma");
  await expect(main).toContainText("parent+riya@example.com");
  await expect(main).toContainText("Section");
  await expect(main.locator("input:not([type=checkbox])")).toHaveCount(3);
  await expectNoSidewaysScroll(page);
});

test("a reset link is refused for an address that can't receive the school's mail (M-suspended-17)", async ({ page }) => {
  const person = await makePerson("student", true);
  const marked = await server.rpc("require_password_change", {
    p_actor: adminId,
    p_user_id: person.id,
    p_email_deliverable: false,
  });
  expect(marked.error).toBeNull();
  // Anyone can make Auth send this link, and the address may belong to a stranger.
  const link = await server.auth.admin.generateLink({ type: "recovery", email: person.email });
  await page.goto(`/auth/confirm?token_hash=${link.data.properties!.hashed_token}&type=recovery`);
  await page.getByLabel("New password", { exact: true }).fill(next);
  await page.getByLabel("Type it again").fill(next);
  await page.getByRole("button", { name: "Save password" }).click();
  await expect(page.getByText("This link has stopped working", { exact: true })).toBeVisible();

  await signIn(page, person.email, next);
  await expect(page.getByText("We could not sign you in")).toBeVisible();
  // The temporary password the school gave still works, and must still be changed.
  await signIn(page, person.email, password);
  await expect(page.getByLabel("Temporary password")).toBeVisible();
});
