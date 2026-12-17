import { expect, test, type Browser, type BrowserContext, type Page } from "@playwright/test";

import { expectNoSidewaysScroll, makePerson, seeded, signIn, type Person } from "./support";

/** Random letters. No digits, so that the contact check never takes a made-up word for a phone number. */
function word(length: number): string {
  const letters = "abcdefghijklmnopqrstuvwxyz";
  return Array.from({ length }, () => letters[Math.floor(Math.random() * letters.length)]).join("");
}

/** A minimal PDF. The server reads the first bytes ("%PDF-") and the type; it does not render the file. */
const pdf = Buffer.from(
  [
    "%PDF-1.4",
    "1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj",
    "2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj",
    "3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 200 200] >> endobj",
    "trailer << /Root 1 0 R /Size 4 >>",
    "%%EOF",
    "",
  ].join("\n"),
  "latin1",
);

/** A person signed in on their own device, in their own context, so everyone is signed in at once. */
async function signedIn(browser: Browser, opened: BrowserContext[], who: Person): Promise<Page> {
  const context = await browser.newContext();
  opened.push(context);
  const page = await context.newPage();
  await signIn(page, who);
  return page;
}

/** No other person's login ID or typed number anywhere in the page, including what it carries for scripts. */
async function expectNoContacts(page: Page, others: Person[]) {
  const html = await page.content();
  for (const other of others) {
    for (const contact of [other.loginId, other.loginId.slice(1), other.typed, other.typed.replaceAll(" ", "")]) {
      expect(html, `${page.url()} shows ${contact}`).not.toContain(contact);
    }
  }
}

/** Taps "Open PDF" in a message and checks that a signed link is answered (rule 7), not how the file looks. */
async function openPdf(page: Page, message: ReturnType<Page["locator"]>) {
  const context = page.context();
  const answered = context.waitForEvent("response", { predicate: (r) => r.url().includes("/object/sign/") });
  const tab = context.waitForEvent("page");
  await message.getByRole("button", { name: "Open PDF" }).click();
  const response = await answered;
  expect(response.status()).toBe(200);
  await (await tab).close();
}

test("the whole messaging loop: group, PDF, hide, remove, archive, restore", async ({ browser }) => {
  // Six people-steps with four sign-ins (each hashes a password) and live pages: more than the 90 s default.
  test.setTimeout(240_000);

  const teacher = await makePerson("teacher");
  const student = await makePerson("student");
  const parent = await makePerson("parent");
  // A name no other run uses, so the phone and desktop projects and reruns never meet.
  const groupName = `Loop ${word(8)}`;
  const caption = `Worksheet ${word(8)}`;
  const flagged = word(10); // inside a link, so the message is flagged and shows up for the admin to hide
  const flaggedText = `More notes at https://example.com/${flagged}`;

  const opened: BrowserContext[] = [];
  try {
    // 1. The admin makes the group and adds the three people -----------------------------------------
    const admin = await signedIn(browser, opened, seeded.lead);
    await test.step("the admin creates a group and adds a teacher, a student and a parent", async () => {
      await admin.goto("/admin/groups");
      await admin.getByRole("link", { name: "Create a group" }).first().click();
      await expect(admin.getByRole("heading", { name: "Create a group", level: 1 })).toBeVisible();
      await admin.getByLabel("Group name").fill(groupName);
      // The first real choice in each list (the seed has labels), after the "Choose ..." placeholder.
      await admin.getByLabel("Subject", { exact: true }).selectOption({ index: 1 });
      await admin.getByLabel("Class", { exact: true }).selectOption({ index: 1 });
      await admin.getByRole("button", { name: "Create group", exact: true }).click();
      await admin.waitForURL(/\/admin\/groups\/[0-9a-f-]{36}\/add/);
      await expect(admin.getByText(`The group ${groupName} is created. Add the members next.`)).toBeVisible();

      // The ticks are kept in the page's state, so tick again if the page was not ready the first time.
      await expect(async () => {
        for (const person of [teacher, student, parent]) await admin.getByLabel(person.name).check();
        await expect(admin.getByText("Add 3 people")).toBeVisible({ timeout: 2_000 });
      }).toPass();
      await admin.getByRole("button", { name: "Continue" }).click();
      await admin.waitForURL(/\/add\/confirm/);
      await admin.getByRole("button", { name: "Add 3 people" }).click();
      await expect(admin.getByText(`3 people added to ${groupName}.`)).toBeVisible();
      for (const person of [teacher, student, parent]) await expect(admin.getByText(person.name).first()).toBeVisible();
    });
    const groupId = /\/admin\/groups\/([0-9a-f-]{36})/.exec(admin.url())?.[1] ?? "";
    expect(groupId).not.toBe("");

    // 2. The teacher opens the group from her list and posts a PDF with a note -------------------------
    const teacherPage = await signedIn(browser, opened, teacher);
    const studentPage = await signedIn(browser, opened, student);
    const parentPage = await signedIn(browser, opened, parent);
    const pdfMessage = (page: Page) => page.locator("li[data-message-id]").filter({ hasText: caption });

    await test.step("the teacher posts a PDF", async () => {
      await teacherPage.getByRole("link", { name: groupName }).click();
      await expect(teacherPage.getByRole("heading", { name: groupName, level: 1 })).toBeVisible();
      // The student is already looking at the group, to see the message come in.
      await studentPage.getByRole("link", { name: groupName }).click();
      await expect(studentPage.getByRole("heading", { name: groupName, level: 1 })).toBeVisible();
      await expect(studentPage.getByRole("heading", { name: "No messages yet" })).toBeVisible();

      await teacherPage.getByTestId("file-input").setInputFiles({ name: "worksheet.pdf", mimeType: "application/pdf", buffer: pdf });
      await teacherPage.getByLabel("Write a message").fill(caption);
      await teacherPage.getByRole("button", { name: "Send", exact: true }).click();
      await expect(pdfMessage(teacherPage)).toBeVisible();
      await expect(pdfMessage(teacherPage).getByRole("button", { name: "Open PDF" })).toBeVisible();
    });

    // 3. The student sees it arrive without a reload; the parent opens the group afterwards -------------
    await test.step("the student and the parent see the message and open the PDF", async () => {
      await expect(pdfMessage(studentPage)).toBeVisible();
      await openPdf(studentPage, pdfMessage(studentPage));

      await parentPage.getByRole("link", { name: groupName }).click();
      await expect(pdfMessage(parentPage)).toBeVisible();
      await openPdf(parentPage, pdfMessage(parentPage));
      await expect(pdfMessage(parentPage)).toContainText(teacher.name);

      // Names and role labels only: no one's login ID or number (rule 2), in the chat or on group info.
      await expectNoContacts(studentPage, [teacher, parent, seeded.lead]);
      await parentPage.goto(`/chat/${groupId}/info`);
      await expect(parentPage.getByText(teacher.name).first()).toBeVisible();
      await expect(parentPage.getByText(student.name).first()).toBeVisible();
      await expectNoContacts(parentPage, [teacher, student, seeded.lead]);
    });

    // 4. The admin hides one message with a reason ----------------------------------------------------
    await test.step("the admin hides a message, and the student sees 'Removed by admin'", async () => {
      await teacherPage.getByLabel("Write a message").fill(flaggedText);
      await teacherPage.getByRole("button", { name: "Send", exact: true }).click();
      await expect(teacherPage.getByRole("log").getByText(flagged)).toBeVisible();
      await expect(studentPage.getByRole("log").getByText(flagged)).toBeVisible();

      await admin.goto("/admin/moderation");
      const row = admin.getByRole("list", { name: "Messages to review" }).getByRole("listitem").filter({ hasText: flagged });
      await row.getByRole("link", { name: "Hide this message" }).click();
      await expect(admin.getByRole("heading", { name: "Hide this message?" })).toBeVisible();
      await admin.getByLabel("Reason").selectOption({ label: "Sent by mistake" });
      await admin.getByRole("button", { name: "Hide message" }).click();
      await expect(admin.getByText(/The message is hidden/)).toBeVisible();

      await studentPage.reload();
      await expect(studentPage.getByRole("log").getByText("Removed by admin", { exact: true })).toBeVisible();
      await expect(studentPage.locator("body")).not.toContainText(flagged);
      // The PDF message next to it is untouched.
      await expect(pdfMessage(studentPage)).toBeVisible();
    });

    // 5. The admin removes the student; her access ends at once ---------------------------------------
    await test.step("the admin removes the student, and the group is gone for her", async () => {
      await admin.goto(`/admin/groups/${groupId}`);
      await admin.getByRole("link", { name: `Remove from group: ${student.name}` }).click();
      await admin.getByRole("button", { name: `Remove ${student.name}` }).click();
      await expect(admin.getByText(`${student.name} is removed from ${groupName}.`)).toBeVisible();

      await studentPage.goto("/chat");
      await expect(studentPage.getByRole("heading", { name: "Your groups" })).toBeVisible();
      await expect(studentPage.getByText("You are not in any groups yet")).toBeVisible();
      await expect(studentPage.getByRole("link", { name: groupName })).toHaveCount(0);

      await studentPage.goto(`/chat/${groupId}`);
      await expect(studentPage.getByRole("heading", { name: "We could not find this group" })).toBeVisible();
      await expect(studentPage.locator("body")).not.toContainText(caption);
      await expect(studentPage.locator("body")).not.toContainText("Removed by admin");
    });

    // 6. The admin archives the group, then restores it -----------------------------------------------
    await test.step("archiving takes the group from the teacher's list; restoring brings it back", async () => {
      await admin.goto(`/admin/groups/${groupId}`);
      await admin.getByRole("link", { name: "Archive group", exact: true }).click();
      await admin.getByRole("button", { name: `Archive ${groupName}` }).click();
      await expect(admin.getByText(`${groupName} is archived.`)).toBeVisible();

      await teacherPage.goto("/chat");
      await expect(teacherPage.getByRole("heading", { name: "Your groups" })).toBeVisible();
      await expect(teacherPage.getByText("You are not in any groups yet")).toBeVisible();
      await expect(teacherPage.getByRole("link", { name: groupName })).toHaveCount(0);

      await admin.goto(`/admin/groups/${groupId}`);
      await admin.getByRole("link", { name: "Restore group", exact: true }).click();
      await admin.getByRole("button", { name: `Restore ${groupName}` }).click();
      await expect(admin.getByText(`${groupName} is restored.`)).toBeVisible();

      await teacherPage.goto("/chat");
      await expect(teacherPage.getByRole("link", { name: groupName })).toBeVisible();
    });
  } finally {
    for (const context of opened) await context.close();
  }
});

test("an admin reads notification health in their own days, with no contact details (R11.16, MC41)", async ({ page }) => {
  await signIn(page, seeded.lead);
  await page.goto("/admin/moderation");
  await page.getByRole("main").getByRole("link", { name: "Notifications" }).click();
  await expect(page.getByRole("heading", { name: "Notification health" })).toBeVisible();
  // The page puts the browser's own zone into the address, so the days are the admin's days.
  const zone = await page.evaluate(() => Intl.DateTimeFormat().resolvedOptions().timeZone);
  await expect(page).toHaveURL(new RegExp(`tz=${encodeURIComponent(zone).replace(/[+]/g, "\\+")}`));
  await page.getByRole("link", { name: "Last 30 days" }).click();
  await expect(page).toHaveURL(/days=30/);
  const text = await page.locator("main").innerText();
  expect(text).not.toMatch(/@|7700\s?900|https:\/\//);
  await expectNoSidewaysScroll(page);
});
