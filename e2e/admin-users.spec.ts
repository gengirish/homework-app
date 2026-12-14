import { expect, test, type Page } from "@playwright/test";

import { expectNoSidewaysScroll, findMail, linkPath, makePerson, password, server, signIn } from "./support";

const asAdmin = async (page: Page) => {
  await signIn(page, "admin@example.com");
  await expect(page).toHaveURL(/\/admin\/users$/);
};
const unique = () => crypto.randomUUID().slice(0, 8);

async function fillNewStudent(page: Page, tag: string) {
  await page.goto("/admin/users/new");
  await page.getByLabel("Full name").fill(`Meera ${tag}`);
  await page.getByLabel("First name").fill("Meera");
  await page.getByLabel("Email", { exact: true }).fill(`parent+${tag}@example.com`);
  return { name: `Meera ${tag}`, email: `parent+${tag}@example.com` };
}

test("an invited student sets a password and signs in", async ({ page, browser }) => {
  await asAdmin(page);
  const student = await fillNewStudent(page, unique());
  await page.getByLabel("Guardian's phone").fill("90000 00123");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText(`An invite is on its way to ${student.name}.`)).toBeVisible();

  const mail = await findMail(student.email);
  expect(mail).toContain("Meera");
  const theirs = await (await browser.newContext()).newPage();
  await theirs.goto(linkPath(mail!));
  await theirs.getByLabel("New password", { exact: true }).fill("a-brand-new-password");
  await theirs.getByLabel("Type it again").fill("a-brand-new-password");
  await theirs.locator("main form").getByRole("button").last().click();
  await expect(theirs).toHaveURL(/\/login\?password-saved=1$/);
  await signIn(theirs, student.email, "a-brand-new-password");
  await expect(theirs).toHaveURL(/\/student$/);
  await theirs.context().close();
});

test("a temporary password is shown once, works, and must be changed", async ({ page, browser }) => {
  await asAdmin(page);
  const student = await fillNewStudent(page, unique());
  await page.getByLabel(/Set a temporary password/).check();
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText(/shown\s+only now/)).toBeVisible();
  const temporary = await page.locator(".card strong").first().innerText();
  expect(await findMail(student.email, 1500)).toBeNull();

  const theirs = await (await browser.newContext()).newPage();
  await signIn(theirs, student.email, temporary);
  await expect(theirs.getByLabel("New password", { exact: true })).toBeVisible();
  await theirs.goto("/student");
  await expect(theirs).not.toHaveURL(/\/student$/);
  await theirs.context().close();
});

test("an email that is taken is refused, and the typed details stay", async ({ page }) => {
  await asAdmin(page);
  for (const email of ["parent+riya@example.com", "anil@example.com"]) {
    await fillNewStudent(page, unique());
    await page.getByLabel("Email", { exact: true }).fill(email);
    await page.getByRole("button", { name: "Save" }).click();
    await expect(page.getByText("An account with that email already exists.")).toBeVisible();
    await expect(page.getByLabel("Full name")).toHaveValue(/^Meera /);
  }
});

test("pausing signs the person out at once, and turning back on lets them in", async ({ page, browser }) => {
  const person = await makePerson("teacher");
  const theirs = await (await browser.newContext()).newPage();
  await signIn(theirs, person.email);
  await expect(theirs).toHaveURL(/\/teacher\/homework$/);

  await asAdmin(page);
  await page.goto(`/admin/users/${person.id}/pause`);
  await page.getByLabel("Why are you pausing this account?").fill("Left for the term");
  await page.getByRole("button", { name: "Pause account" }).click();
  await expect(page.getByText(`The account for ${person.name} is paused.`)).toBeVisible();

  await theirs.reload();
  await expect(theirs).toHaveURL(/\/account-paused$/);

  await page.getByRole("button", { name: `Turn back on ${person.name}` }).click();
  await expect(page.getByText("Paused", { exact: true })).toBeHidden();
  await signIn(theirs, person.email);
  await expect(theirs).toHaveURL(/\/teacher\/homework$/);
  await theirs.context().close();
});

test("a new login email works at once and the old one stops", async ({ page, browser }) => {
  const person = await makePerson("student");
  const email = `parent+moved-${unique()}@example.com`;
  await asAdmin(page);
  await page.goto(`/admin/users/${person.id}/email`);
  await page.getByLabel("New login email").fill(email);
  await page.getByRole("button", { name: "Change login email" }).click();
  await expect(page.getByText(`The login email for ${person.name} is changed.`)).toBeVisible();

  const theirs = await (await browser.newContext()).newPage();
  await signIn(theirs, person.email);
  await expect(theirs.getByText("We could not sign you in")).toBeVisible();
  await signIn(theirs, email);
  await expect(theirs).toHaveURL(/\/student$/);
  await theirs.context().close();
});

test("consent needs a phone number, and can be recorded and withdrawn", async ({ page }) => {
  const person = await makePerson("student");
  const agreed = page.getByLabel("The guardian has agreed to WhatsApp homework messages.");
  await asAdmin(page);
  await page.goto(`/admin/users/${person.id}`);
  await agreed.check();
  await page.getByRole("button", { name: "Record consent" }).click();
  await expect(page.getByText("Add the guardian's WhatsApp number before you record consent.")).toBeVisible();

  const contacts = page.locator("form", { has: page.getByLabel("Guardian's phone") });
  await contacts.getByLabel("Guardian's phone").fill("9000000456");
  await contacts.getByRole("button").first().click();
  await expect(contacts.getByText("Changes saved.")).toBeVisible();
  await agreed.check();
  await page.getByRole("button", { name: "Record consent" }).click();
  await expect(page.getByText(/^Consent is recorded on/).first()).toBeVisible();

  await page.getByRole("button", { name: "Withdraw consent" }).click();
  await expect(page.getByText(/^Consent was withdrawn on/).first()).toBeVisible();
  const saved = await server.from("student_contacts").select("whatsapp_opt_in").eq("student_id", person.id).single();
  expect(saved.data?.whatsapp_opt_in).toBe(false);
});

test("search finds people by name, and students by email", async ({ page }) => {
  const person = await makePerson("student");
  const box = page.getByLabel("Search by name or email");
  await asAdmin(page);
  for (const words of [person.name, person.email]) {
    await box.fill(words);
    await page.getByRole("button", { name: "Search" }).click();
    await expect(page.getByText("Showing 1 of 1 users")).toBeVisible();
    await expect(page.getByRole("link", { name: `Edit ${person.name}` })).toBeVisible();
  }
  await box.fill("nobody-has-this-name");
  await page.getByRole("button", { name: "Search" }).click();
  await expect(page.getByText("No one matches your search")).toBeVisible();
});

test("an admin can't pause or reset their own account, and the pages fit a phone", async ({ page }) => {
  const person = await makePerson("admin");
  await signIn(page, person.email, password);
  await expect(page).toHaveURL(/\/admin\/users$/);
  await page.goto(`/admin/users/${person.id}`);
  await expect(page.getByRole("heading", { name: person.name })).toBeVisible();
  await expect(page.getByRole("link", { name: "Pause account" })).toHaveCount(0);
  // The page has begun to stream by then, so the status is 200. What counts is that there is no form.
  await page.goto(`/admin/users/${person.id}/password`);
  await expect(page.getByRole("heading", { name: "Page not found" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Set a temporary password" })).toHaveCount(0);

  await page.setViewportSize({ width: 375, height: 740 });
  for (const path of ["/admin/users", "/admin/users/new", `/admin/users/${person.id}`, "/admin/classes"]) {
    await page.goto(path);
    await expect(page.locator("h1")).toBeVisible();
    await expectNoSidewaysScroll(page);
  }
});
