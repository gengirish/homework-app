import { expect, test, type Page } from "@playwright/test";

import { expectNoSidewaysScroll, makePerson, server, setHomework, signIn, studentsSeenBy } from "./support";

const choose = (page: Page, label: string, option: string) =>
  page.getByLabel(label, { exact: true }).selectOption({ label: option });

/** Makes a subject, and a class with sections A and B, on the admin's screens. */
async function makeClass(page: Page) {
  const tag = crypto.randomUUID().slice(0, 6);
  const name = `Class ${tag}`;
  const subject = `Subject ${tag}`;
  await signIn(page, "admin@example.com");
  await expect(page).toHaveURL(/\/admin\/users$/);
  await page.goto("/admin/classes");
  await page.getByLabel("Subject name").fill(subject);
  await page.getByRole("button", { name: "Add subject" }).click();
  await expect(page.getByRole("list", { name: "Subjects" }).getByText(subject).first()).toBeVisible();
  await page.getByLabel("Class name").fill(name);
  await page.getByLabel("Academic year").fill("2026-27");
  await page.getByRole("button", { name: "Add class" }).click();
  await page.getByRole("list", { name: "Classes", exact: true }).getByRole("link", { name, exact: true }).click();
  await expect(page.getByRole("heading", { name: `${name} (2026-27)` })).toBeVisible();
  for (const section of ["A", "B"]) {
    await page.getByLabel("Section name").fill(section);
    await page.getByRole("button", { name: "Add section" }).click();
    await expect(page.getByRole("link", { name: `${name}-${section}`, exact: true })).toBeVisible();
  }
  const { data } = await server.from("subjects").select("id").eq("name", subject).single();
  return { name, subject, subjectId: data!.id as string };
}

async function chooseSection(page: Page, student: { id: string }, section: string, roll?: string) {
  await page.goto(`/admin/classes/move/${student.id}`);
  await choose(page, "Section", `${section} (2026-27)`);
  if (roll) await page.getByLabel("Roll number").fill(roll);
  await page.getByRole("button", { name: "Continue" }).click();
}
const moveNow = (page: Page) => page.getByRole("button", { name: "Move student now" }).click();

async function assign(page: Page, section: string, teacher: { name: string }, subject: string) {
  await page.goto("/admin/classes");
  await page.getByRole("link", { name: new RegExp(`^${section} \\(`) }).click();
  await page.getByRole("link", { name: "Assign a teacher to this section" }).click();
  await choose(page, "Teacher", teacher.name);
  await choose(page, "Subject", subject);
  await page.getByRole("button", { name: "Assign teacher" }).click();
  await expect(page.getByText(`${teacher.name} now teaches ${subject} to ${section}`)).toBeVisible();
}

const teacherOfCopy = async (homeworkId: string) =>
  (await server.from("homework_recipients").select("teacher_id").eq("homework_id", homeworkId).single()).data?.teacher_id;

test("moving a student changes who can see them, at once", async ({ page }) => {
  const [first, second, student] = [await makePerson("teacher"), await makePerson("teacher"), await makePerson("student")];
  const made = await makeClass(page);
  await assign(page, `${made.name}-A`, first, made.subject);
  await assign(page, `${made.name}-B`, second, made.subject);

  await page.goto("/admin/classes");
  await expect(page.getByRole("link", { name: new RegExp(`^Place in a section.*${student.name}`) })).toBeVisible();
  await chooseSection(page, student, `${made.name}-A`);
  await moveNow(page);
  await expect(page.getByText(`${student.name} is now in ${made.name}-A.`)).toBeVisible();
  expect(await studentsSeenBy(first)).toEqual([student.id]);
  expect(await studentsSeenBy(second)).toEqual([]);

  const homework = await setHomework(first, made.subjectId, student.id);
  await chooseSection(page, student, `${made.name}-B`);
  await expect(page.getByText(`${first.name} will lose access to ${student.name} and their work at once.`)).toBeVisible();
  await page.getByLabel(/^Also move 1 open homework item/).uncheck();
  await moveNow(page);
  await expect(page.getByText(`${student.name} is now in ${made.name}-B.`)).toBeVisible();
  expect(await studentsSeenBy(first)).toEqual([]);
  expect(await studentsSeenBy(second)).toEqual([student.id]);

  // The homework was left behind on purpose, so it waits until the admin gives it to a teacher.
  await page.goto("/admin/classes");
  await page.getByRole("link", { name: new RegExp(`^Give ${homework.title}`) }).click();
  await choose(page, "Teacher who will be responsible", `${second.name} (teaches 1 of 1)`);
  await page.getByRole("button", { name: "Continue" }).click();
  await page.locator("main form").getByRole("button").last().click();
  await expect(page.getByText(new RegExp(`^${second.name} now has`))).toBeVisible();
  await page.goto("/admin/classes");
  await expect(page.getByText(homework.title)).toHaveCount(0);
  expect(await teacherOfCopy(homework.id)).toBe(second.id);
});

test("a transfer gives one student a new teacher, with their open homework", async ({ page }) => {
  const [first, second, student] = [await makePerson("teacher"), await makePerson("teacher"), await makePerson("student")];
  const made = await makeClass(page);
  await assign(page, `${made.name}-A`, first, made.subject);
  await chooseSection(page, student, `${made.name}-A`);
  await moveNow(page);
  await expect(page.getByText(`${student.name} is now in ${made.name}-A.`)).toBeVisible();
  const homework = await setHomework(first, made.subjectId, student.id);

  await page.goto(`/admin/classes/transfer/${student.id}?subject=${made.subjectId}`);
  await choose(page, "New teacher", second.name);
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByText(/will lose access to .* at once/)).toBeVisible();
  await moveNow(page);
  await expect(page.getByText(`${student.name} now has ${second.name}.`)).toBeVisible();
  expect(await studentsSeenBy(first)).toEqual([]);
  expect(await studentsSeenBy(second)).toEqual([student.id]);
  expect(await teacherOfCopy(homework.id)).toBe(second.id);
});

test("names and roll numbers can't repeat, and a class in use can't be archived", async ({ page }) => {
  const [one, two] = [await makePerson("student"), await makePerson("student")];
  const made = await makeClass(page);
  await page.getByLabel("Section name").fill("A");
  await page.getByRole("button", { name: "Add section" }).click();
  await expect(page.getByLabel("Section name")).toHaveAttribute("aria-invalid", "true");
  await expect(page.getByLabel("Section name")).toHaveValue("A");

  await chooseSection(page, one, `${made.name}-A`, "7");
  await moveNow(page);
  await expect(page.getByText(`${one.name} is now in ${made.name}-A.`)).toBeVisible();
  await chooseSection(page, two, `${made.name}-A`, "7");
  await moveNow(page);
  await expect(page.getByText("That roll number is already used in this section.")).toBeVisible();

  await page.goto("/admin/classes");
  await page.getByRole("button", { name: `Archive ${made.name}`, exact: true }).click();
  await expect(page.getByText("This cannot be closed yet.")).toBeVisible();

  await page.setViewportSize({ width: 375, height: 740 });
  for (const path of ["/admin/classes", `/admin/classes/move/${two.id}`, `/admin/classes/transfer/${one.id}`]) {
    await page.goto(path);
    await expect(page.locator("h1")).toBeVisible();
    await expectNoSidewaysScroll(page);
  }
});
