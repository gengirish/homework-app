import { expect, type Page } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";

process.loadEnvFile(".env.local");
const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
// These tests make accounts and change passwords. They must never reach a hosted project.
if (!["127.0.0.1", "localhost"].includes(new URL(url).hostname)) {
  throw new Error("The browser tests only run against a local Supabase");
}

export const server = createClient(url, process.env.SUPABASE_SECRET_KEY!, {
  auth: { persistSession: false, autoRefreshToken: false },
});
export const adminId = "00000000-0000-4000-8000-000000000001";
export const password = "homework-local-1";

/** The seeded admin, for the functions that check who is calling. */
export async function adminClient() {
  const client = createClient(url, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { error } = await client.auth.signInWithPassword({ email: "admin@example.com", password });
  if (error) throw error;
  return client;
}

/** Makes a new person, so that tests never change the seeded ones or each other's. */
export async function makePerson(role: "student" | "teacher" | "admin", temporary = false) {
  const tag = `${role}-${crypto.randomUUID().slice(0, 8)}`;
  const email = `parent+${tag}@example.com`;
  const { data, error } = await server.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { first_name: "Asha" },
  });
  if (error) throw error;
  const made = await server.rpc("create_user_records", {
    p_actor: adminId,
    p_user_id: data.user.id,
    p_role: role,
    p_full_name: `Asha ${tag}`,
    p_first_name: "Asha",
    p_must_change_password: temporary,
  });
  if (made.error) throw made.error;
  return { id: data.user.id, email, name: `Asha ${tag}` };
}

export async function signIn(page: Page, email: string, withPassword = password, path = "/login") {
  await page.goto(path);
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(withPassword);
  await page.getByRole("button", { name: "Sign in" }).click();
}

type Mail = { ID: string };
/** The newest mail to this address in the local mailbox, or null if none arrives in time. */
export async function findMail(email: string, waitMs = 10_000): Promise<string | null> {
  const mailbox = "http://127.0.0.1:55324/api/v1";
  for (const end = Date.now() + waitMs; Date.now() < end; ) {
    const query = encodeURIComponent(`to:"${email}"`);
    const found = (await (await fetch(`${mailbox}/search?query=${query}`)).json()) as { messages: Mail[] };
    if (found.messages[0]) {
      return ((await (await fetch(`${mailbox}/message/${found.messages[0].ID}`)).json()) as { HTML: string }).HTML;
    }
    await new Promise((resolve) => setTimeout(resolve, 300));
  }
  return null;
}

/** The app's own link in a mail, as a path, because the tests run on another port. */
export function linkPath(html: string): string {
  const link = html.match(/href="([^"]*\/auth\/confirm[^"]*)"/)?.[1].replaceAll("&amp;", "&");
  if (!link) throw new Error("There is no link in this mail");
  const { pathname, search } = new URL(link);
  return pathname + search;
}

export async function expectNoSidewaysScroll(page: Page) {
  const extra = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(extra).toBe(0);
}

async function teacherClient(email: string) {
  const client = createClient(url, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { error } = await client.auth.signInWithPassword({ email, password });
  if (error) throw error;
  return client;
}

/** Sets and publishes homework for one student the way the app will: draft, PDF, target, publish. */
export async function setHomework(teacher: { id: string; email: string }, subjectId: string, studentId: string, dueInMs = 86_400_000) {
  const client = await teacherClient(teacher.email);
  const homework = { id: crypto.randomUUID(), title: `Fractions ${crypto.randomUUID().slice(0, 8)}` };
  const deadline = new Date(Date.now() + dueInMs).toISOString();
  await client
    .from("homework")
    .insert({ ...homework, teacher_id: teacher.id, subject_id: subjectId, deadline, max_marks: 10 })
    .throwOnError();
  await client.from("homework_targets").insert({ homework_id: homework.id, student_id: studentId }).throwOnError();

  const pdf = new Blob(["%PDF-1.4\n%%EOF\n"], { type: "application/pdf" });
  const { data: slots } = await client
    .rpc("prepare_upload", { p_kind: "homework_pdf", p_parent_id: homework.id, p_mime: pdf.type, p_size: pdf.size })
    .throwOnError();
  const [slot] = slots as { bucket: string; path: string }[];
  // Only a file the server has moved, with a version 8 name, can be linked (C48).
  const kept = slot.path.replace(/-4(?=[0-9a-f]{3}-[0-9a-f]{4}-[0-9a-f]{12}\.pdf$)/, "-8");
  const uploaded = await server.storage.from(slot.bucket).upload(kept, pdf, { contentType: pdf.type });
  if (uploaded.error) throw uploaded.error;
  await server
    .rpc("attach_homework_pdf", {
      p_user_id: teacher.id,
      p_homework_id: homework.id,
      p_path: kept,
      p_object_id: uploaded.data.id,
      p_size: pdf.size,
    })
    .throwOnError();
  await client.rpc("publish_homework", { p_homework_id: homework.id }).throwOnError();
  return homework;
}

/** The students this teacher can read now, asked of the database itself and not of a screen. */
export async function studentsSeenBy(teacher: { email: string }): Promise<string[]> {
  const client = await teacherClient(teacher.email);
  const { data } = await client.from("profiles").select("id").eq("role", "student").throwOnError();
  return data.map((row) => row.id as string);
}
