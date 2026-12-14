// @vitest-environment node
/* eslint-disable @typescript-eslint/no-explicit-any -- the fakes only need to look like the clients */
import { beforeEach, expect, test, vi } from "vitest";

import { t } from "@/lib/copy";

import { jpeg, pdf, tiff, exifBlock, GPS_POINTER } from "./test-bytes";

vi.mock("server-only", () => ({}));
vi.mock("next/navigation", () => ({ redirect: vi.fn(), forbidden: vi.fn() }));
vi.mock("@/lib/auth/session", () => ({ requireRole: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({ createClient: vi.fn() }));
vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: vi.fn() }));
vi.mock("./queries", () => ({ getUploadLimits: vi.fn() }));

const { requireRole } = await import("@/lib/auth/session");
const { createClient } = await import("@/lib/supabase/server");
const { createAdminClient } = await import("@/lib/supabase/admin");
const { getUploadLimits } = await import("./queries");
const actions = await import("./actions");
const { keptPath } = await import("./keep");

const TEACHER = "00000000-0000-4000-8000-0000000000a1";
const STUDENT = "00000000-0000-4000-8000-0000000000b1";
const OTHER = "00000000-0000-4000-8000-0000000000b2";
const HOMEWORK = "00000000-0000-4000-8000-0000000000c1";
const SUBMISSION = "00000000-0000-4000-8000-0000000000d1";
const FILE_UUID = "aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee";
const OBJECT_ID = "11111111-2222-4333-8444-555555555555";
const FOLDER = `${HOMEWORK}/${STUDENT}/2`;
const PATH = `${FOLDER}/${FILE_UUID}.jpg`;
const PDF_PATH = `${HOMEWORK}/${FILE_UUID}.pdf`;

type World = {
  role: "teacher" | "student" | "admin";
  /** What the user's client reads, by table. */
  rows: Record<string, any>;
  prepared: { data: any; error: any };
  /** Files in storage, by path. */
  objects: Record<string, { bytes: Uint8Array<ArrayBuffer>; info?: Record<string, unknown> }>;
  attachError: any;
  countError: any;
};

let world: World;
let log: { name: string; args: any }[];
const note = (name: string, args?: any) => log.push({ name, args });
const called = (name: string) => log.filter((c) => c.name === name);

function install() {
  const user = {
    rpc: (name: string, args: any) => {
      note(`user.rpc:${name}`, args);
      if (name === "count_file_check") return { error: world.countError };
      return { maybeSingle: async () => ({ data: world.prepared.data?.[0] ?? null, error: world.prepared.error }) };
    },
    from: (table: string) => {
      const filters: Record<string, any> = {};
      const builder: any = {
        select: () => builder,
        eq: (column: string, value: unknown) => ((filters[column] = value), builder),
        is: (column: string, value: unknown) => ((filters[`is:${column}`] = value), builder),
        maybeSingle: async () => {
          note(`user.read:${table}`, filters);
          const row = world.rows[table];
          return row === "error" ? { data: null, error: { message: "boom" } } : { data: row ?? null, error: null };
        },
      };
      return builder;
    },
  };
  const bucket = (name: string) => ({
    createSignedUploadUrl: async (path: string, options: unknown) => {
      note("admin.signUpload", { bucket: name, path, options });
      return { data: { signedUrl: "https://x.example.com/u", token: "tok", path }, error: null };
    },
    createSignedUrl: async (path: string, seconds: number) => {
      note("admin.signUrl", { bucket: name, path, seconds });
      return { data: { signedUrl: "https://x.example.com/signed" }, error: null };
    },
    move: async (from: string, to: string) => {
      note("admin.move", { bucket: name, from, to });
      if (!world.objects[from] || world.objects[to]) return { data: null, error: { message: "no" } };
      world.objects[to] = world.objects[from];
      delete world.objects[from];
      return { data: { message: "ok" }, error: null };
    },
    info: async (path: string) => {
      note("admin.info", path);
      const object = world.objects[path];
      if (!object) return { data: null, error: { message: "not found" } };
      return {
        data: { id: OBJECT_ID, size: object.bytes.length, cacheControl: "max-age=0", contentType: "image/jpeg", ...object.info },
        error: null,
      };
    },
    download: (path: string) => ({
      asStream: async () => {
        note("admin.download", path);
        return { data: new Blob([world.objects[path].bytes]).stream(), error: null };
      },
    }),
  });
  const admin = {
    storage: { from: bucket },
    rpc: async (name: string, args: any) => {
      note(`admin.rpc:${name}`, args);
      return { data: name === "attach_submission_file" ? "new-file-id" : null, error: world.attachError };
    },
  };
  vi.mocked(createClient).mockResolvedValue(user as any);
  vi.mocked(createAdminClient).mockImplementation(() => {
    note("admin.created");
    return admin as any;
  });
  vi.mocked(requireRole).mockImplementation((async () => ({
    id: world.role === "teacher" ? TEACHER : STUDENT,
    role: world.role,
  })) as any);
  vi.mocked(getUploadLimits).mockResolvedValue({ maxFileMb: 10, maxFiles: 5, mimes: ["application/pdf", "image/jpeg", "image/png"] });
}

beforeEach(() => {
  log = [];
  world = {
    role: "student",
    rows: {
      submissions: { homework_id: HOMEWORK, student_id: STUDENT, version: 2 },
      homework: { id: HOMEWORK },
    },
    prepared: { data: [{ bucket: "submission-files", path: PATH }], error: null },
    objects: { [PATH]: { bytes: jpeg() }, [PDF_PATH]: { bytes: pdf(), info: { contentType: "application/pdf" } } },
    attachError: null,
    countError: null,
  };
  install();
});

const request = { kind: "submission_file", parentId: SUBMISSION, mime: "image/jpeg", size: 1000 } as const;
const done = { kind: "submission_file", parentId: SUBMISSION, path: PATH } as const;
const notAvailable = { ok: false, message: t("common.not_available") };

// requestUpload ----------------------------------------------------------------------------------------

test("requestUpload signs for exactly the bucket and path the database chose, with no overwriting", async () => {
  const result = await actions.requestUpload(request);
  expect(result).toEqual({ ok: true, data: { bucket: "submission-files", path: PATH, token: "tok" } });
  expect(called("user.rpc:prepare_upload")[0].args).toEqual({ p_kind: "submission_file", p_parent_id: SUBMISSION, p_mime: "image/jpeg", p_size: 1000 });
  expect(called("admin.signUpload")[0].args).toEqual({ bucket: "submission-files", path: PATH, options: { upsert: false } });
  // the order matters: the database first
  expect(log.map((c) => c.name).indexOf("user.rpc:prepare_upload")).toBeLessThan(log.map((c) => c.name).indexOf("admin.created"));
});

test("nothing is signed when the database refuses, and the text names the limit", async () => {
  world.prepared = { data: null, error: { code: "P0001", message: "file_too_large" } };
  const result = await actions.requestUpload(request);
  expect(result).toEqual({ ok: false, message: t("student.homework.file_error_too_large", { max_size: "10 MB" }) });
  expect(called("admin.created")).toHaveLength(0);

  world.prepared = { data: null, error: { code: "P0001", message: "too_many_files" } };
  expect(await actions.requestUpload(request)).toEqual({ ok: false, message: t("student.homework.error_too_many_files", { max_count: 5 }) });

  world.prepared = { data: null, error: { code: "42501", message: "permission denied for table x" } };
  const generic = await actions.requestUpload(request);
  expect(generic).toEqual({ ok: false, message: t("common.error_generic") });
  expect(called("admin.created")).toHaveLength(0);
});

test("a teacher asking for a homework PDF gets the teacher's texts", async () => {
  world.role = "teacher";
  world.prepared = { data: null, error: { code: "P0001", message: "file_type" } };
  const result = await actions.requestUpload({ kind: "homework_pdf", parentId: HOMEWORK, mime: "application/pdf", size: 10 });
  expect(result).toEqual({ ok: false, message: t("teacher.homework_create.pdf_error_type") });
});

test("requestUpload refuses the wrong role for the kind, and bad input, without asking the database", async () => {
  expect(await actions.requestUpload({ ...request, kind: "homework_pdf" })).toEqual(notAvailable);
  world.role = "teacher";
  expect(await actions.requestUpload(request)).toEqual(notAvailable);
  expect((await actions.requestUpload({ ...request, parentId: "x" } as any)).ok).toBe(false);
  expect((await actions.requestUpload({ ...request, size: -5 } as any)).ok).toBe(false);
  expect((await actions.requestUpload(null as any)).ok).toBe(false);
  expect(await actions.requestUpload({ ...request, mime: "application/x-msdownload" } as any)).toEqual({
    ok: false,
    message: t("student.homework.file_error_type"),
  });
  expect(called("user.rpc:prepare_upload")).toHaveLength(0);
  expect(called("admin.created")).toHaveLength(0);
});

test("requestUpload asks for the role first", async () => {
  await actions.requestUpload(request);
  expect(requireRole).toHaveBeenCalledWith("teacher", "student");
});

// finishUpload -----------------------------------------------------------------------------------------

test("finishUpload links the file with the session's user id and the object id read first", async () => {
  const result = await actions.finishUpload({ ...done, userId: OTHER, objectId: "00000000-0000-4000-8000-000000000000" } as any);
  expect(result).toEqual({ ok: true, data: { id: "new-file-id", mime: "image/jpeg", size: jpeg().length } });
  expect(called("admin.rpc:attach_submission_file")[0].args).toEqual({
    p_user_id: STUDENT,
    p_submission_id: SUBMISSION,
    p_path: keptPath(PATH),
    p_object_id: OBJECT_ID,
    p_mime: "image/jpeg",
    p_size: jpeg().length,
  });
  const names = log.map((c) => c.name).filter((name) => name.startsWith("admin.") && name !== "admin.created");
  expect(names).toEqual(["admin.move", "admin.info", "admin.download", "admin.rpc:attach_submission_file"]);
});

test("the file is moved before it is checked, to a name the database accepts and no upload link has", async () => {
  await actions.finishUpload(done);
  const kept = called("admin.move")[0].args.to;
  expect(called("admin.move")[0].args).toEqual({ bucket: "submission-files", from: PATH, to: kept });
  expect(kept).toMatch(new RegExp(`^${FOLDER}/[0-9a-f]{8}-[0-9a-f]{4}-8[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\\.jpg$`));
  expect(called("admin.info")[0].args).toBe(kept);
  expect(called("admin.download")[0].args).toBe(kept);
  // Another upload never shares it.
  expect(keptPath(PATH.replace("aaaaaaaa", "aaaaaaab"))).not.toBe(kept);
});

test("asking again after a lost connection, or with a new file at the upload path, gives the first file", async () => {
  const first = await actions.finishUpload(done);
  expect(await actions.finishUpload(done)).toEqual(first);
  world.objects[PATH] = { bytes: jpeg({ trailing: [1, 2, 3] }) };
  expect(await actions.finishUpload(done)).toEqual(first);
  const paths = called("admin.rpc:attach_submission_file").map((c) => c.args.p_path);
  expect(new Set(paths)).toEqual(new Set([keptPath(PATH)]));
});

test("a kept file's own path is not accepted from the browser", async () => {
  expect(await actions.finishUpload({ ...done, path: keptPath(PATH) })).toEqual(notAvailable);
  expect(called("admin.created")).toHaveLength(0);
});

test("the database counts each check first, and a refusal reads nothing", async () => {
  world.countError = { code: "P0001", message: "rate_limited" };
  expect(await actions.finishUpload(done)).toEqual({ ok: false, message: t("error.rate_limited") });
  expect(called("admin.created")).toHaveLength(0);
});

test("the mime and size passed on come from the bytes, not the request", async () => {
  world.objects[PATH] = { bytes: pdf(), info: { contentType: "application/pdf" } };
  const path = `${FOLDER}/${FILE_UUID}.pdf`;
  world.objects[path] = world.objects[PATH];
  const result = await actions.finishUpload({ ...done, path });
  expect(result).toEqual({ ok: true, data: { id: "new-file-id", mime: "application/pdf", size: pdf().length } });
});

test("a foreign or malformed path never reaches the admin client", async () => {
  const paths = [
    `${HOMEWORK}/${OTHER}/2/${FILE_UUID}.jpg`, // another student's folder
    `${HOMEWORK}/${STUDENT}/1/${FILE_UUID}.jpg`, // another version
    `${FOLDER}/../${OTHER}/${FILE_UUID}.jpg`,
    `${FOLDER}/${FILE_UUID}.exe`,
    `${FOLDER}/${FILE_UUID}.jpg/extra`,
    `${FOLDER}/not-a-uuid.jpg`,
    `${FOLDER}//${FILE_UUID}.jpg`,
    `${FOLDER}/${FILE_UUID}.jpg\n`,
    FOLDER,
    "",
    `/${FOLDER}/${FILE_UUID}.jpg`,
  ];
  for (const path of paths) {
    expect(await actions.finishUpload({ ...done, path }), JSON.stringify(path)).toEqual(notAvailable);
  }
  expect(called("admin.created")).toHaveLength(0);
});

test("a parent the user cannot see looks the same as a path that does not fit", async () => {
  world.rows.submissions = null;
  expect(await actions.finishUpload(done)).toEqual(notAvailable);
  world.rows.submissions = "error";
  expect(await actions.finishUpload(done)).toEqual(notAvailable);
  expect(called("admin.created")).toHaveLength(0);
});

test("finishUpload does not link a file that fails the check", async () => {
  const again = () => delete world.objects[keptPath(PATH)];
  world.objects[PATH] = { bytes: jpeg({ trailing: [1, 2, 3] }) };
  expect(await actions.finishUpload(done)).toEqual({ ok: false, message: t("error.photo_location") });
  again();
  world.objects[PATH] = { bytes: jpeg(), info: { cacheControl: "max-age=3600" } };
  expect(await actions.finishUpload(done)).toEqual({ ok: false, message: t("error.file_changed") });
  again();
  world.objects[PATH] = { bytes: jpeg({ app1: [exifBlock(tiff({ ifds: [{ entries: [GPS_POINTER] }] }))] }) };
  expect(await actions.finishUpload(done)).toEqual({ ok: false, message: t("error.photo_location") });
  again();
  world.objects[PATH] = { bytes: new Uint8Array(12_000_000).fill(1) };
  expect(await actions.finishUpload(done)).toEqual({ ok: false, message: t("student.homework.file_error_too_large", { max_size: "10 MB" }) });
  expect(called("admin.rpc:attach_submission_file")).toHaveLength(0);
});

test("a database refusal on attach becomes text, never the raw error", async () => {
  world.attachError = { code: "P0001", message: "file_changed: secret detail" };
  expect(await actions.finishUpload(done)).toEqual({ ok: false, message: t("error.file_changed") });
  world.attachError = { code: "XX000", message: "relation private.x does not exist" };
  expect(await actions.finishUpload(done)).toEqual({ ok: false, message: t("common.error_generic") });
});

test("a teacher links a homework PDF, and only a PDF", async () => {
  world.role = "teacher";
  world.rows.homework = { id: HOMEWORK };
  const homework = { kind: "homework_pdf", parentId: HOMEWORK, path: PDF_PATH } as const;
  expect(await actions.finishUpload(homework)).toEqual({ ok: true, data: { id: HOMEWORK, mime: "application/pdf", size: pdf().length } });
  expect(called("admin.rpc:attach_homework_pdf")[0].args).toEqual({
    p_user_id: TEACHER,
    p_homework_id: HOMEWORK,
    p_path: keptPath(PDF_PATH),
    p_object_id: OBJECT_ID,
    p_size: pdf().length,
  });
  expect(called("user.read:homework")[0].args).toMatchObject({ id: HOMEWORK, teacher_id: TEACHER });

  // a photo at a .pdf path is refused: the bytes say JPG
  delete world.objects[keptPath(PDF_PATH)];
  world.objects[PDF_PATH] = { bytes: jpeg(), info: { contentType: "application/pdf" } };
  expect(await actions.finishUpload(homework)).toEqual({ ok: false, message: t("teacher.homework_create.pdf_error_type") });
  // and a .jpg path is the wrong shape for a homework
  expect(await actions.finishUpload({ ...homework, path: `${HOMEWORK}/${FILE_UUID}.jpg` })).toEqual(notAvailable);
});

test("finishUpload refuses the wrong role for the kind", async () => {
  expect(await actions.finishUpload({ kind: "homework_pdf", parentId: HOMEWORK, path: PDF_PATH })).toEqual(notAvailable);
  expect(called("admin.created")).toHaveLength(0);
});

// openFile ---------------------------------------------------------------------------------------------

test("openFile signs for exactly 60 seconds, after the user's own read found a row", async () => {
  world.rows.submission_files = { path: PATH };
  const result = await actions.openFile({ kind: "submission_file", id: SUBMISSION });
  expect(result).toEqual({ ok: true, data: { url: "https://x.example.com/signed" } });
  expect(called("admin.signUrl")[0].args).toEqual({ bucket: "submission-files", path: PATH, seconds: 60 });
  // erased files are not opened
  expect(called("user.read:submission_files")[0].args["is:erased_at"]).toBeNull();
});

test("openFile for a homework PDF reads pdf_path as the user", async () => {
  world.rows.homework = { pdf_path: PDF_PATH };
  const result = await actions.openFile({ kind: "homework_pdf", id: HOMEWORK });
  expect(result.ok).toBe(true);
  expect(called("admin.signUrl")[0].args).toEqual({ bucket: "homework-pdfs", path: PDF_PATH, seconds: 60 });
});

test("openFile gives the same answer for a missing row and one the user cannot read, and signs nothing", async () => {
  world.rows.submission_files = null;
  expect(await actions.openFile({ kind: "submission_file", id: SUBMISSION })).toEqual(notAvailable);
  world.rows.homework = { pdf_path: null };
  expect(await actions.openFile({ kind: "homework_pdf", id: HOMEWORK })).toEqual(notAvailable);
  world.rows.homework = "error";
  expect((await actions.openFile({ kind: "homework_pdf", id: HOMEWORK })).ok).toBe(false);
  expect((await actions.openFile({ kind: "homework_pdf", id: "nope" } as any)).ok).toBe(false);
  expect(called("admin.created")).toHaveLength(0);
});

test("openFile lets teachers, students and admins in", async () => {
  world.rows.homework = { pdf_path: PDF_PATH };
  await actions.openFile({ kind: "homework_pdf", id: HOMEWORK });
  expect(requireRole).toHaveBeenLastCalledWith("teacher", "student", "admin");
});
