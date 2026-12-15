import type { SupabaseClient } from "@supabase/supabase-js";
import { beforeAll, expect, test, vi } from "vitest";

import { checkStoredFile } from "@/features/files/check";
import { keepUpload } from "@/features/files/keep";

import { anonymous, maths, people, publishableKey, server, signIn, url } from "./helpers";

vi.mock("server-only", () => ({}));

/*
 * The homework loop against the real Storage, Auth and API: what the app relies on, and can't be
 * shown by the unit tests or by pgTAP.
 */
const class8 = "00000000-0000-4000-8000-000000000108";
const section8A = "00000000-0000-4000-8000-000000000181";
const pdf = () => new Blob(["%PDF-1.4\n% an invented worksheet\n%%EOF"], { type: "application/pdf" });

let anil: SupabaseClient;
let riya: SupabaseClient;
let kabir: SupabaseClient;

beforeAll(async () => {
  anil = (await signIn(people.anil)).client;
  riya = (await signIn(people.riya)).client;
  kabir = (await signIn(people.kabir)).client;
});

/** Unwraps a result, and fails the test with the code only. */
async function must<T>(result: PromiseLike<{ data: T; error: { code?: string; message: string } | null }>) {
  const { data, error } = await result;
  if (error) throw new Error(`${error.code}: ${error.message}`);
  return data as NonNullable<T>;
}

/** Uploads as the browser does: the database picks the path, the server signs, the browser sends. */
async function upload(who: SupabaseClient, kind: string, parent: string, file: Blob, cacheControl = "0") {
  const [place] = await must(
    who.rpc("prepare_upload", { p_kind: kind, p_parent_id: parent, p_mime: file.type, p_size: file.size }),
  );
  const ticket = await must(server.storage.from(place.bucket).createSignedUploadUrl(place.path));
  const send = () =>
    anonymous().storage.from(place.bucket).uploadToSignedUrl(place.path, ticket.token, file, {
      contentType: file.type,
      cacheControl,
    });
  expect((await send()).error).toBeNull();
  // As finishUpload does: out of reach of the link, and then looked at.
  const path = await keepUpload(server, place.bucket, place.path);
  const info = await must(server.storage.from(place.bucket).info(path));
  return { bucket: place.bucket as string, uploadPath: place.path as string, token: ticket.token, path, info, send };
}

/** Storage's other way to upload. It replaces a stored file even with a link that says not to. */
async function resumable(file: { bucket: string; uploadPath: string; token: string }, content: Blob) {
  const headers = { apikey: publishableKey, "tus-resumable": "1.0.0", "x-signature": file.token };
  const text = (value: string) => Buffer.from(value).toString("base64");
  const started = await fetch(`${url}/storage/v1/upload/resumable/sign`, {
    method: "POST",
    headers: {
      ...headers,
      "upload-length": String(content.size),
      "upload-metadata": `bucketName ${text(file.bucket)},objectName ${text(file.uploadPath)},contentType ${text(content.type)}`,
    },
  });
  const location = started.headers.get("location");
  if (!location) return started.status;
  const sent = await fetch(`${url}${new URL(location, url).pathname}`, {
    method: "PATCH",
    headers: { ...headers, "upload-offset": "0", "content-type": "application/offset+octet-stream" },
    body: content,
  });
  return sent.status;
}

async function publish(title: string, deadline: Date) {
  const id: string = await must(
    anil.rpc("save_homework", {
      p_subject_id: maths, p_title: title, p_targets: [{ class_id: class8, section_id: section8A }],
      p_deadline: deadline.toISOString(), p_max_marks: 20,
    }),
  );
  const file = await upload(anil, "homework_pdf", id, pdf());
  const attached = await server.rpc("attach_homework_pdf", {
    p_user_id: people.anil.id, p_homework_id: id, p_path: file.path, p_object_id: file.info.id, p_size: file.info.size,
  });
  expect(attached.error).toBeNull();
  const asked = await must(anil.rpc("count_homework_audience", { p_homework_id: id }));
  const recipients = await must(anil.rpc("publish_homework", { p_homework_id: id }));
  expect(recipients).toBe(asked);
  return { id, file, recipients };
}

/** What the dashboard asks: the database's own clock decides (R5.2). */
const overdueIds = async (who: SupabaseClient) =>
  (await must(who.from("homework_recipients").select("homework_id").lt("due_at", "now"))).map((row) => row.homework_id);

test("the six steps up to handing in, through the API", async () => {
  const work = await publish("Fractions worksheet 1", new Date(Date.now() + 3 * 86_400_000));
  // Riya, Kabir and Tara. Om is suspended, so he isn't given it.
  expect(work.recipients).toBe(3);

  // What the file check reads (design.md 5.2).
  expect(work.file.info).toMatchObject({ size: pdf().size, contentType: "application/pdf" });
  expect(work.file.info.id).toMatch(/^[0-9a-f-]{36}$/);
  expect(work.file.info.cacheControl).toMatch(/^(no-cache|no-store|max-age=0)$/);

  const submission = await must(riya.rpc("start_submission", { p_homework_id: work.id }));
  expect(await must(riya.rpc("start_submission", { p_homework_id: work.id }))).toBe(submission);
  expect((await riya.rpc("submit_submission", { p_submission_id: submission })).error?.message).toBe("no_files");

  const page = await upload(riya, "submission_file", submission, pdf());
  const attached = await server.rpc("attach_submission_file", {
    p_user_id: people.riya.id, p_submission_id: submission, p_path: page.path,
    p_object_id: page.info.id, p_mime: "application/pdf", p_size: page.info.size,
  });
  expect(attached.error).toBeNull();

  // Her teacher sees nothing of a draft, and her classmate never sees any of it.
  for (const other of [anil, kabir]) {
    expect(await must(other.from("submissions").select("id").eq("id", submission))).toEqual([]);
    expect(await must(other.from("submission_files").select("id").eq("submission_id", submission))).toEqual([]);
  }

  const [first] = await must(riya.rpc("submit_submission", { p_submission_id: submission }));
  expect(first.is_late).toBe(false);
  // The second tap changes nothing (R6.13).
  expect((await riya.rpc("submit_submission", { p_submission_id: submission })).error?.message).toBe("already_submitted");
  const [row] = await must(anil.from("submissions").select("status, submitted_at").eq("id", submission));
  expect(row).toEqual({ status: "submitted", submitted_at: first.submitted_at });
  expect(await must(kabir.from("submissions").select("id").eq("id", submission))).toEqual([]);
});

test("C48 the upload link can't change a file once it is linked, whichever way it is used", async () => {
  const work = await publish("Handed in and locked", new Date(Date.now() + 86_400_000));
  const submission = await must(riya.rpc("start_submission", { p_homework_id: work.id }));
  const page = await upload(riya, "submission_file", submission, pdf());
  const attach = (path: string, object: string) =>
    server.rpc("attach_submission_file", {
      p_user_id: people.riya.id, p_submission_id: submission, p_path: path,
      p_object_id: object, p_mime: "application/pdf", p_size: pdf().size,
    });
  expect((await attach(page.path, page.info.id)).error).toBeNull();
  await must(riya.rpc("submit_submission", { p_submission_id: submission }));

  const other = new Blob(["%PDF-1.4\n% a different answer, written later\n%%EOF"], { type: "application/pdf" });
  // The link still works, because its path is free again. This is why the file was moved.
  expect((await page.send()).error).toBeNull();
  expect(await resumable(page, other)).toBe(204);

  const stored = server.storage.from(page.bucket);
  expect(await (await must(stored.download(page.uploadPath))).text()).toBe(await other.text());
  expect(await (await must(stored.download(page.path))).text()).toBe(await pdf().text());
  expect((await must(stored.info(page.path))).version).toBe(page.info.version);
  // Moving the new one over the old one is refused by Storage, and linking it where it is by the database.
  expect(await keepUpload(server, page.bucket, page.uploadPath)).toBe(page.path);
  expect((await must(stored.info(page.path))).version).toBe(page.info.version);
  const object = await must(stored.info(page.uploadPath));
  expect((await attach(page.uploadPath, object.id)).error?.message).toBe("not_found");
  await stored.remove([page.uploadPath]);
});

test("R5.2 homework becomes overdue when the database's clock passes the deadline, with no job", async () => {
  const work = await publish("Due almost at once", new Date(Date.now() + 4_000));
  const later = await publish("Due later", new Date(Date.now() + 86_400_000));
  await expect.poll(() => overdueIds(riya), { timeout: 15_000, interval: 500 }).toContain(work.id);
  expect(await overdueIds(riya)).not.toContain(later.id);
});

test("the dashboard's read joins homework and subject, and the teacher's name can be read", async () => {
  const work = await publish("Geometry", new Date(Date.now() + 86_400_000));
  const row = await must(
    riya
      .from("homework_recipients")
      .select("teacher_id, homework:homework!homework_recipients_homework_id_fkey(title, max_marks, subject:subjects(name))")
      .eq("homework_id", work.id)
      .single(),
  );
  expect(row).toEqual({
    teacher_id: people.anil.id,
    homework: { title: "Geometry", max_marks: 20, subject: { name: "Maths" } },
  });
  const teacher = await must(riya.from("profiles").select("full_name").eq("id", people.anil.id).single());
  expect(teacher.full_name).toBe("Anil Deshpande");
});

test("a student who wasn't given a homework gets the same answer as for one that doesn't exist", async () => {
  const work = await publish("Not for class 9", new Date(Date.now() + 86_400_000));
  const isha = (await signIn(people.isha)).client;
  for (const id of [work.id, crypto.randomUUID()]) {
    expect(await must(isha.from("homework").select("id").eq("id", id))).toEqual([]);
    expect((await isha.rpc("start_submission", { p_homework_id: id })).error?.message).toBe("not_found");
  }
});

test("the file check reads a real stored file, and refuses a disguised one and a long cache time", async () => {
  const { id } = await must(anil.from("homework").insert({ subject_id: maths, title: "File check" }).select("id").single());
  const rules = { allowed: ["application/pdf" as const], maxBytes: 1_000_000, pdfOnly: true };
  const check = ({ bucket, path }: { bucket: string; path: string }) => checkStoredFile(server, { bucket, path, ...rules });

  const good = await upload(anil, "homework_pdf", id, pdf());
  expect(await check(good)).toEqual({ ok: true, objectId: good.info.id, mime: "application/pdf", size: pdf().size });

  const program = new Blob([new Uint8Array([0x4d, 0x5a, 0x90, 0, 3, 0, 0, 0])], { type: "application/pdf" });
  expect(await check(await upload(anil, "homework_pdf", id, program))).toEqual({ ok: false, code: "file_type" });

  // The link is the student's to use as they like, so they can ask for any cache time (C31).
  expect(await check(await upload(anil, "homework_pdf", id, pdf(), "3600"))).toEqual({ ok: false, code: "cache_time" });

  expect(await check({ bucket: good.bucket, path: `${id}/${crypto.randomUUID()}.pdf` })).toEqual({ ok: false, code: "file_missing" });
});
