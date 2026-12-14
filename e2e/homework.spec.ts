import { expect, test, type Page } from "@playwright/test";

import { formatDateTime, indiaInputs } from "../src/lib/format";
import { adminClient, expectNoSidewaysScroll, makePerson, server, setHomework, signIn } from "./support";

type Person = { id: string; email: string; name: string };

const pdf = { name: "worksheet.pdf", mimeType: "application/pdf", buffer: Buffer.from("%PDF-1.4\n% an invented worksheet\n%%EOF\n") };
// One grey dot. The browser must open it and save it again as a JPG, as it does with a phone photo.
const photo = {
  name: "IMG_0001.png",
  mimeType: "image/png",
  buffer: Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==", "base64"),
};

/** A new subject, and these students taught it by this teacher only. */
async function teach(teacher: Person, students: Person[]) {
  const admin = await adminClient();
  const { data } = await admin
    .from("subjects")
    .insert({ name: `Subject ${crypto.randomUUID().slice(0, 6)}` })
    .select("id, name")
    .single()
    .throwOnError();
  await admin
    .from("teacher_assignments")
    .insert(students.map((student) => ({ teacher_id: teacher.id, subject_id: data.id, student_id: student.id })))
    .throwOnError();
  return data as { id: string; name: string };
}

const tomorrow = () => indiaInputs(new Date(Date.now() + 86_400_000));

async function fillHomework(page: Page, title: string) {
  await page.getByLabel("Title").fill(title);
  await page.getByLabel("Instructions for students").fill("Do all ten questions.\nShow your steps.");
  await page.getByLabel("Date").fill(tomorrow().date);
  await page.getByLabel("Time").fill("20:00");
  await page.getByLabel("Maximum marks").fill("20");
}

async function signInAs(page: Page, person: Person, home: RegExp) {
  await page.context().clearCookies();
  await signIn(page, person.email);
  await expect(page).toHaveURL(home);
}

test("a teacher publishes homework and a student hands it in", async ({ page, context }) => {
  test.setTimeout(180_000);
  const [teacher, student] = [await makePerson("teacher"), await makePerson("student")];
  const subject = await teach(teacher, [student]);
  const title = `Fractions ${crypto.randomUUID().slice(0, 6)}`;

  await test.step("the teacher writes and publishes it", async () => {
    await signInAs(page, teacher, /\/teacher\/homework$/);
    await expect(page.getByRole("heading", { name: "No homework yet" })).toBeVisible();
    await expectNoSidewaysScroll(page);
    await page.getByRole("link", { name: "New homework" }).click();
    await fillHomework(page, title);
    await page.getByLabel("Worksheet (one PDF)").setInputFiles(pdf);
    await page.getByLabel(student.name).check();
    await expectNoSidewaysScroll(page);
    await page.getByRole("button", { name: "Review and publish" }).click();

    await expect(page.getByRole("heading", { name: "Check before you publish" })).toBeVisible();
    await expect(page.getByText(`${formatDateTime(`${tomorrow().date}T20:00:00+05:30`)} (India time)`)).toBeVisible();
    await expect(page.getByText(subject.name)).toBeVisible();
    await expectNoSidewaysScroll(page);
    await page.getByRole("button", { name: "Publish for 1 student" }).click();
    await expect(page.getByText(`${title} is published`)).toBeVisible();
    await expect(page.getByText("0 of 1 handed in")).toBeVisible();
    await expectNoSidewaysScroll(page);
  });

  const { data: homework } = await server.from("homework").select("id").eq("title", title).single().throwOnError();
  const path = `/student/homework/${homework.id}`;

  await test.step("the student opens the worksheet with a link that lasts 60 seconds", async () => {
    await signInAs(page, student, /\/student$/);
    await page.getByRole("link", { name: new RegExp(title) }).click();
    await expect(page).toHaveURL(new RegExp(`${path}$`));
    await expect(page.getByRole("heading", { name: title })).toBeVisible();
    await expectNoSidewaysScroll(page);

    const asked = context.waitForEvent("request", (request) => request.url().includes("/object/sign/homework-pdfs/"));
    await page.getByRole("button", { name: "Open worksheet (PDF)" }).click();
    const link = (await asked).url();
    const file = await fetch(link);
    expect(file.status).toBe(200);
    expect(Buffer.from(await file.arrayBuffer()).equals(pdf.buffer)).toBe(true);
    const token = JSON.parse(Buffer.from(new URL(link).searchParams.get("token")!.split(".")[1], "base64url").toString());
    expect(token.exp - token.iat).toBeLessThanOrEqual(60);
  });

  await test.step("adds a photo and a PDF, removes one, and is refused a program", async () => {
    await page.bringToFront();
    await expect(page.getByRole("button", { name: "Check and hand in" })).toBeDisabled();
    await page.getByLabel("Add photos or a PDF").setInputFiles([photo, { ...pdf, name: "answers.pdf" }]);
    await expect(page.getByText(/^Page 1 \(photo\)/)).toBeVisible();
    await expect(page.getByText(/^Page 2 \(PDF\)/)).toBeVisible();
    // The photo was saved again as a JPG, which is what drops its location (R6.3).
    const { data: saved } = await server
      .from("submission_files")
      .select("mime, submissions!inner(homework_id)")
      .eq("submissions.homework_id", homework.id)
      .order("position")
      .throwOnError();
    expect(saved.map((row) => row.mime)).toEqual(["image/jpeg", "application/pdf"]);

    const program = { name: "answers2.pdf", mimeType: "application/pdf", buffer: Buffer.from([0x4d, 0x5a, 0x90, 0, 3, 0, 0, 0]) };
    await page.getByLabel("Add photos or a PDF").setInputFiles(program);
    await expect(page.getByRole("list", { name: "Files being added" }).getByRole("alert")).toBeVisible();
    await page.getByRole("button", { name: "Dismiss" }).click();

    await page.getByRole("link", { name: /^Remove Page 2/ }).click();
    await page.getByRole("button", { name: "Remove" }).click();
    await expect(page).toHaveURL(new RegExp(`${path}$`));
    await expect(page.getByText(/^Page 1 \(photo\)/)).toBeVisible();
    await expect(page.getByText(/^Page 2/)).toHaveCount(0);
    await expectNoSidewaysScroll(page);
  });

  await test.step("hands it in, and sees the database's time and no way to change it", async () => {
    await page.getByRole("link", { name: "Check and hand in" }).click();
    await expect(page.getByRole("heading", { name: "Hand in your work?" })).toBeVisible();
    await expect(page.getByText("You are handing in 1 file", { exact: true })).toBeVisible();
    await expectNoSidewaysScroll(page);
    await page.getByRole("button", { name: "Yes, hand in" }).click();
    await expect(page.getByText("Handed in and locked")).toBeVisible();
    await expect(page).toHaveURL(new RegExp(`${path}$`));

    const { data: row } = await server.from("submissions").select("submitted_at, is_late").eq("homework_id", homework.id).single().throwOnError();
    expect(row.is_late).toBe(false);
    await expect(page.getByText(`${formatDateTime(row.submitted_at)} IST`, { exact: true })).toBeVisible();
    await expect(page.getByLabel("Add photos or a PDF")).toHaveCount(0);
    await expect(page.getByRole("link", { name: /Remove/ })).toHaveCount(0);
    await expectNoSidewaysScroll(page);
    await page.goto(`${path}/hand-in`);
    await expect(page).toHaveURL(new RegExp(`${path}$`));
  });

  await test.step("the teacher sees one to mark, and a page that can't be edited", async () => {
    await signInAs(page, teacher, /\/teacher\/homework$/);
    await expect(page.getByText("1 of 1 handed in · 1 waiting for evaluation")).toBeVisible();
    await page.goto(`/teacher/homework/${homework.id}/edit`);
    await expect(page).toHaveURL(new RegExp(`/teacher/homework/${homework.id}$`));
    await expect(page.getByText("You cannot edit this homework")).toBeVisible();
    await expectNoSidewaysScroll(page);
  });
});

test("late work is warned about first, accepted, and marked late", async ({ page }) => {
  const [teacher, student] = [await makePerson("teacher"), await makePerson("student")];
  const subject = await teach(teacher, [student]);
  const homework = await setHomework(teacher, subject.id, student.id, 12_000);
  await signInAs(page, student, /\/student$/);
  await page.goto(`/student/homework/${homework.id}`);
  await page.getByLabel("Add photos or a PDF").setInputFiles(pdf);
  await expect(page.getByText(/^Page 1 \(PDF\)/)).toBeVisible();
  await expect(async () => {
    await page.reload();
    await expect(page.getByText("The deadline has passed")).toBeVisible({ timeout: 1_000 });
  }).toPass({ timeout: 40_000 });
  await page.getByRole("link", { name: "Check and hand in" }).click();
  await expect(page.getByText(/your work will be marked as late/)).toBeVisible();
  await page.getByRole("button", { name: "Yes, hand in" }).click();
  await expect(page.getByText("Handed in late and locked")).toBeVisible();
  await expect(page.getByText(/^Late by /)).toBeVisible();
});

test("homework stays with its own people", async ({ page }) => {
  const [teacher, other, student, stranger] = [
    await makePerson("teacher"), await makePerson("teacher"), await makePerson("student"), await makePerson("student"),
  ];
  const subject = await teach(teacher, [student]);
  await teach(other, [stranger]);
  const homework = await setHomework(teacher, subject.id, student.id);

  // A student it wasn't given to gets the same answer as for homework that doesn't exist (R5.7).
  await signInAs(page, stranger, /\/student$/);
  for (const id of [homework.id, crypto.randomUUID(), "not-an-id"]) {
    await page.goto(`/student/homework/${id}`);
    await expect(page.getByText("You cannot open this homework. It may not be meant for you.")).toBeVisible();
    await expect(page.getByText(homework.title)).toHaveCount(0);
  }

  // Another teacher can't open it, and isn't offered students who aren't theirs (R4.18, R4.5).
  await signInAs(page, other, /\/teacher\/homework$/);
  await expect(page.getByText(homework.title)).toHaveCount(0);
  await page.goto(`/teacher/homework/${homework.id}`);
  await expect(page.getByText(homework.title)).toHaveCount(0);
  await page.goto("/teacher/homework/new");
  await expect(page.getByLabel(stranger.name)).toBeVisible();
  await expect(page.getByLabel(student.name)).toHaveCount(0);
});

test("a draft can be kept, given to a group, and published after one of its students has left", async ({ page }) => {
  test.setTimeout(180_000);
  const [teacher, newTeacher, stays, leaves] = [
    await makePerson("teacher"), await makePerson("teacher"), await makePerson("student"), await makePerson("student"),
  ];
  const subject = await teach(teacher, [stays, leaves]);
  const title = `Angles ${crypto.randomUUID().slice(0, 6)}`;
  await signInAs(page, teacher, /\/teacher\/homework$/);

  await page.goto("/teacher/homework/groups/new");
  await page.getByLabel("Group name").fill("Revision group");
  await page.getByLabel(stays.name).check();
  await page.getByRole("button", { name: "Save group" }).click();
  await expect(page.getByText("The group is saved.")).toBeVisible();
  await expect(page.getByText(`${subject.name} · 1 student`)).toBeVisible();
  await expectNoSidewaysScroll(page);

  await page.goto("/teacher/homework/new");
  await page.getByRole("button", { name: "Save as draft" }).click();
  await expect(page.getByRole("link", { name: "Add a title so students know what this is." })).toBeVisible();
  await fillHomework(page, title);
  await page.getByLabel(/^Revision group/).check();
  await page.getByLabel(leaves.name).check();
  await page.getByRole("button", { name: "Save as draft" }).click();
  await expect(page.getByText("Draft saved.")).toBeVisible();
  await expect(page).toHaveURL(/\/edit\?saved=1$/);
  await page.getByRole("button", { name: "Review and publish" }).click();
  await expect(page.getByText("This homework is not ready to publish. Please add: a PDF.")).toBeVisible();

  const admin = await adminClient();
  await admin
    .rpc("transfer_student", { p_student_id: leaves.id, p_subject_id: subject.id, p_to_teacher_id: newTeacher.id, p_move_open: true })
    .throwOnError();

  await page.getByRole("main").getByRole("link", { name: "Back to edit" }).last().click();
  await expect(page.getByLabel("Title")).toHaveValue(title);
  await expect(page.getByLabel("Time")).toHaveValue("20:00");
  await expect(page.getByLabel(leaves.name)).toHaveCount(0);
  await page.getByLabel("Worksheet (one PDF)").setInputFiles(pdf);
  await page.getByRole("button", { name: "Review and publish" }).click();
  await page.getByRole("button", { name: "Publish for 1 student" }).click();
  await expect(page.getByText(`${title} is published`)).toBeVisible();

  const { data: given } = await server
    .from("homework_recipients")
    .select("student_id, homework!homework_recipients_homework_id_fkey!inner(title)")
    .eq("homework.title", title)
    .throwOnError();
  expect(given.map((row) => row.student_id)).toEqual([stays.id]);
});

test("a draft can be deleted, on a page that asks first", async ({ page }) => {
  const [teacher, student] = [await makePerson("teacher"), await makePerson("student")];
  await teach(teacher, [student]);
  await signInAs(page, teacher, /\/teacher\/homework$/);
  await page.goto("/teacher/homework/new");
  await page.getByLabel("Title").fill("Not needed");
  await page.getByRole("button", { name: "Save as draft" }).click();
  await page.getByRole("link", { name: "Delete this draft" }).click();
  await expect(page.getByText("Delete this draft? This cannot be undone.")).toBeVisible();
  await expectNoSidewaysScroll(page);
  await page.getByRole("button", { name: "Delete this draft" }).click();
  await expect(page.getByText("The draft is deleted.")).toBeVisible();
  await expect(page.getByText("Not needed")).toHaveCount(0);
});
