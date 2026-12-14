"use server";

import { requireRole } from "@/lib/auth/session";
import {
  fileRef,
  uploadDone,
  uploadRequest,
  type FileKind,
  type FileRef,
  type LinkedFile,
  type UploadDone,
  type UploadLimits,
  type UploadRequest,
  type UploadTicket,
} from "@/lib/contracts/files";
import type { ActionResult, ErrorCode } from "@/lib/contracts/result";
import { t, type MessageKey } from "@/lib/copy";
import { errorCode, errorText } from "@/lib/errors";
import { failed } from "@/lib/forms";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

import { checkStoredFile } from "./check";
import { keepUpload } from "./keep";
import { getUploadLimits } from "./queries";
import { formatSize } from "./size";

/** Teachers attach the homework's PDF. Students attach answer files. */
const roleFor = { homework_pdf: "teacher", submission_file: "student" } as const;
const bucketFor = { homework_pdf: "homework-pdfs", submission_file: "submission-files" } as const;

/** The screen's own wording for each kind (docs/copy/ui-copy.md, "Error codes"). */
const wording: Record<FileKind, Partial<Record<ErrorCode, MessageKey>>> = {
  submission_file: {
    file_type: "student.homework.file_error_type",
    file_too_large: "student.homework.file_error_too_large",
    too_many_files: "student.homework.error_too_many_files",
  },
  homework_pdf: {
    file_type: "teacher.homework_create.pdf_error_type",
    file_too_large: "teacher.homework_create.pdf_error_size",
  },
};

// The names prepare_upload gives are version 4. A kept file has a version 8 name (keep.ts).
const UPLOAD_NAME = "[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[0-9a-f]{4}-[0-9a-f]{12}";
const notAvailable = () => failed(t("common.not_available"));

/** The text for a code, with the limits filled in when the text names them. */
function text(kind: FileKind, code: ErrorCode, limits: UploadLimits | null): string {
  const key = wording[kind][code] ?? undefined;
  const needsLimits = code === "file_too_large" || code === "too_many_files";
  if (needsLimits && !limits) return t("common.error_generic");
  return errorText(
    { code: "P0001", message: code },
    key ? { [code]: key } : {},
    limits ? { max_size: formatSize(limits.maxFileMb * 1048576), max_count: limits.maxFiles } : {},
  );
}

async function limitsOrNull(): Promise<UploadLimits | null> {
  try {
    return await getUploadLimits();
  } catch {
    return null;
  }
}

/** Same as `text`, for a database error: the code it raised, or the generic text. */
async function databaseText(kind: FileKind, error: { code?: string; message: string }): Promise<string> {
  const code = errorCode(error);
  if (!code) return t("common.error_generic");
  const limits = code === "file_too_large" || code === "too_many_files" ? await limitsOrNull() : null;
  return text(kind, code, limits);
}

// Ask for an upload --------------------------------------------------------------------------------

export async function requestUpload(input: UploadRequest): Promise<ActionResult<UploadTicket>> {
  const account = await requireRole("teacher", "student");
  const parsed = uploadRequest.safeParse(input);
  if (!parsed.success) {
    const field = parsed.error.issues[0]?.path[0];
    const kind = (input as { kind?: unknown } | null)?.kind;
    const known = kind === "homework_pdf" || kind === "submission_file";
    if (known && field === "mime") return failed(text(kind, "file_type", null));
    return failed(t("common.error_generic"));
  }
  const request = parsed.data;
  if (roleFor[request.kind] !== account.role) return notAvailable();

  // 1. The database decides: rights, state, limits and rate. It also makes the path.
  const supabase = await createClient();
  const prepared = await supabase
    .rpc("prepare_upload", {
      p_kind: request.kind,
      p_parent_id: request.parentId,
      p_mime: request.mime,
      p_size: request.size,
    })
    .maybeSingle();
  if (prepared.error) return failed(await databaseText(request.kind, prepared.error));
  if (!prepared.data) return notAvailable();

  // 2. Only then sign, for exactly that bucket and path, and never allowing an overwrite.
  const { bucket, path } = prepared.data;
  const signed = await createAdminClient().storage.from(bucket).createSignedUploadUrl(path, { upsert: false });
  if (signed.error || !signed.data) return failed();
  return { ok: true, data: { bucket, path, token: signed.data.token } };
}

// Check and link ---------------------------------------------------------------------------------------

type Parent = { folder: string };

/**
 * Looks up the parent as the user, so a parent they cannot see is "not found", and works out the
 * folder prepare_upload made for it. The path from the browser must sit directly in that folder.
 */
async function parentFolder(kind: FileKind, parentId: string, userId: string): Promise<Parent | null> {
  const supabase = await createClient();
  if (kind === "homework_pdf") {
    const { data, error } = await supabase
      .from("homework")
      .select("id")
      .eq("id", parentId)
      .eq("teacher_id", userId)
      .maybeSingle();
    return error || !data ? null : { folder: data.id };
  }
  const { data, error } = await supabase
    .from("submissions")
    .select("homework_id, student_id, version")
    .eq("id", parentId)
    .eq("student_id", userId)
    .maybeSingle();
  if (error || !data) return null;
  return { folder: `${data.homework_id}/${data.student_id}/${data.version}` };
}

/** A path as prepare_upload makes it: folder, a slash, a uuid and an extension. */
function pathHasShape(path: string, folder: string, kind: FileKind): boolean {
  if (!path.startsWith(`${folder}/`)) return false;
  const rest = path.slice(folder.length + 1);
  const extension = kind === "homework_pdf" ? "pdf" : "(pdf|jpg|png)";
  return new RegExp(`^${UPLOAD_NAME}\\.${extension}$`).test(rest);
}

export async function finishUpload(input: UploadDone): Promise<ActionResult<LinkedFile>> {
  const account = await requireRole("teacher", "student");
  const parsed = uploadDone.safeParse(input);
  if (!parsed.success) return notAvailable();
  const { kind, parentId, path } = parsed.data;
  if (roleFor[kind] !== account.role) return notAvailable();

  // The admin client reads only a file whose parent this person can see, at a path of the right shape.
  const parent = await parentFolder(kind, parentId, account.id);
  if (!parent || !pathHasShape(path, parent.folder, kind)) return notAvailable();

  // Reading a file takes time and memory, so the database counts how often this person asks.
  const counted = await (await createClient()).rpc("count_file_check");
  if (counted.error) return failed(await databaseText(kind, counted.error));
  const limits = await limitsOrNull();
  if (!limits) return failed();

  // Moved first, then checked, so the upload link can't change what was checked.
  const admin = createAdminClient();
  const kept = await keepUpload(admin, bucketFor[kind], path);
  const checked = await checkStoredFile(admin, {
    bucket: bucketFor[kind],
    path: kept,
    allowed: limits.mimes,
    maxBytes: limits.maxFileMb * 1048576,
    pdfOnly: kind === "homework_pdf",
  });
  if (!checked.ok) return failed(text(kind, checked.code, limits));

  // The user id is the session's, and the object id is the one read first.
  if (kind === "homework_pdf") {
    const attached = await admin.rpc("attach_homework_pdf", {
      p_user_id: account.id,
      p_homework_id: parentId,
      p_path: kept,
      p_object_id: checked.objectId,
      p_size: checked.size,
    });
    if (attached.error) return failed(await databaseText(kind, attached.error));
    return { ok: true, data: { id: parentId, mime: "application/pdf", size: checked.size } };
  }
  const attached = await admin.rpc("attach_submission_file", {
    p_user_id: account.id,
    p_submission_id: parentId,
    p_path: kept,
    p_object_id: checked.objectId,
    p_mime: checked.mime,
    p_size: checked.size,
  });
  if (attached.error || !attached.data) {
    return failed(attached.error ? await databaseText(kind, attached.error) : undefined);
  }
  return { ok: true, data: { id: attached.data, mime: checked.mime, size: checked.size } };
}

// Open -----------------------------------------------------------------------------------------------

/** Seconds a download link lives (design.md 5.2). */
const LINK_SECONDS = 60;

export async function openFile(input: FileRef): Promise<ActionResult<{ url: string }>> {
  await requireRole("teacher", "student", "admin");
  const parsed = fileRef.safeParse(input);
  if (!parsed.success) return notAvailable();
  const { kind, id } = parsed.data;

  // The user's own client reads the row, so the row policies decide who may open it.
  const supabase = await createClient();
  let path: string | null = null;
  if (kind === "homework_pdf") {
    const { data, error } = await supabase.from("homework").select("pdf_path").eq("id", id).maybeSingle();
    if (error) return failed();
    path = data?.pdf_path ?? null;
  } else {
    const { data, error } = await supabase
      .from("submission_files")
      .select("path")
      .eq("id", id)
      .is("erased_at", null)
      .maybeSingle();
    if (error) return failed();
    path = data?.path ?? null;
  }
  if (!path) return notAvailable();

  const signed = await createAdminClient().storage.from(bucketFor[kind]).createSignedUrl(path, LINK_SECONDS);
  if (signed.error || !signed.data) return failed();
  return { ok: true, data: { url: signed.data.signedUrl } };
}
