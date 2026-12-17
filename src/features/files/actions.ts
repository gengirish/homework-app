"use server";

import { requireRole } from "@/lib/auth/session";
import {
  attachmentSend,
  fileMimes,
  fileRef,
  MAX_FILE_BYTES,
  uploadRequest,
  type AttachmentSend,
  type FileRef,
  type UploadRequest,
  type UploadTicket,
} from "@/lib/contracts/files";
import { errorKeys, type ActionResult } from "@/lib/contracts/result";
import { t } from "@/lib/copy";
import { errorText } from "@/lib/errors";
import { failed } from "@/lib/forms";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

import { announce } from "@/features/push/server/announce";

import { checkStoredFile } from "./check";
import { inFolder, keepUpload } from "./keep";

/**
 * The files module for chat (design.md 1.2, 10.2 and 10.3). The only chat code that uses the secret key.
 * The person is always the verified session's, and every path is tied to a group the person can read
 * before the secret key touches it. Lead owned: the chat screens call these three actions.
 */

const BUCKET = "chat-attachments";
/** Seconds a download link lives (rule 7, R6.6). */
const LINK_SECONDS = 60;

const notAvailable = () => failed(t("err.not_available"));
const roles = ["admin", "teacher", "student", "parent"] as const;

/**
 * The group's folder, if this person may read the group: their own client reads it, so row policies
 * decide (members: current and not archived; admins: any). The folder is the group id (design.md 10.1).
 */
async function groupFolder(groupId: string): Promise<string | null> {
  const supabase = await createClient();
  const { data, error } = await supabase.from("groups").select("id").eq("id", groupId).maybeSingle();
  return error || !data ? null : data.id;
}

// Ask for an upload ------------------------------------------------------------------------------------

/** Steps 2 and 3: the database checks rights, type, size and rate and makes the path; then we sign it. */
export async function requestUpload(input: UploadRequest): Promise<ActionResult<UploadTicket>> {
  await requireRole(...roles);
  const parsed = uploadRequest.safeParse(input);
  if (!parsed.success) {
    const field = parsed.error.issues[0]?.path[0];
    if (field === "mime") return failed(t(errorKeys.file_type));
    if (field === "size") return failed(t(errorKeys.file_too_large));
    return failed();
  }
  const { groupId, mime, size } = parsed.data;

  const supabase = await createClient();
  const prepared = await supabase
    .rpc("prepare_upload", { p_group_id: groupId, p_mime: mime, p_size: size })
    .maybeSingle();
  if (prepared.error) return failed(errorText(prepared.error));
  if (!prepared.data || prepared.data.bucket !== BUCKET) return notAvailable();

  // Exactly the path the database just made, never overwriting.
  const { path } = prepared.data;
  const signed = await createAdminClient().storage.from(BUCKET).createSignedUploadUrl(path, { upsert: false });
  if (signed.error || !signed.data) return failed(t("file.err_upload_failed"));
  return { ok: true, data: { bucket: BUCKET, path, token: signed.data.token } };
}

// Check and send ---------------------------------------------------------------------------------------

/**
 * Steps 5 and 6: count the check, move the upload out of its link's reach, check the stored bytes, then
 * send_attachment for this person with the object id read first. Calls announce() for the pushes.
 */
export async function sendAttachment(
  input: AttachmentSend,
): Promise<ActionResult<{ id: string; created_at: string }>> {
  const account = await requireRole(...roles);
  const parsed = attachmentSend.safeParse(input);
  if (!parsed.success) return parsed.error.issues[0]?.path[0] === "body" ? failed(t("chat.composer.err_too_long")) : notAvailable();
  const { groupId, clientId, path, body } = parsed.data;

  const folder = await groupFolder(groupId);
  if (!folder || !inFolder(path, folder)) return notAvailable();

  // Reading a file takes time and memory, so the database counts how often this person asks.
  const supabase = await createClient();
  const counted = await supabase.rpc("count_file_check");
  if (counted.error) return failed(errorText(counted.error));

  const admin = createAdminClient();
  const kept = await keepUpload(admin, BUCKET, folder, path);
  const checked = await checkStoredFile(admin, {
    bucket: BUCKET,
    path: kept,
    allowed: fileMimes,
    maxBytes: MAX_FILE_BYTES,
    pdfOnly: false,
  });
  if (!checked.ok) return failed(t(errorKeys[checked.code]));

  const sent = await admin
    .rpc("send_attachment", {
      p_user_id: account.id,
      p_group_id: groupId,
      p_client_id: clientId,
      p_body: body,
      p_path: kept,
      p_object_id: checked.objectId,
      p_mime: checked.mime,
      p_size: checked.size,
    })
    .maybeSingle();
  if (sent.error) return failed(errorText(sent.error));
  if (!sent.data) return notAvailable();

  announce(sent.data.id);
  return { ok: true, data: { id: sent.data.id, created_at: sent.data.created_at } };
}

// Open -------------------------------------------------------------------------------------------------

/**
 * A 60-second link to one message's file. The person's own client reads the message, so row policies
 * decide who may open it; a member never opens a hidden message's file, and nobody an erased one's.
 * Make a new link on every tap; never store or log one (R6.13).
 */
export async function openFile(input: FileRef): Promise<ActionResult<{ url: string }>> {
  const account = await requireRole(...roles);
  const parsed = fileRef.safeParse(input);
  if (!parsed.success) return notAvailable();

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("messages")
    .select("id, attachment_mime, hidden_at, erased_at")
    .eq("id", parsed.data.messageId)
    .maybeSingle();
  if (error) return failed(t("file.open_failed"));
  if (!data?.attachment_mime || data.erased_at) return notAvailable();
  if (data.hidden_at && account.role !== "admin") return notAvailable();

  // People can't read attachment_path (migration 20261217100000). The person's own read above decides
  // whether they may open it; then the server-only attachment_path_for gives the path for that one
  // message, checking the same right again in the database (G-fn-50).
  const admin = createAdminClient();
  const stored = await admin.rpc("attachment_path_for", { p_user_id: account.id, p_message_id: data.id });
  if (stored.error) return failed(t("file.open_failed"));
  if (!stored.data) return notAvailable();

  const signed = await admin.storage.from(BUCKET).createSignedUrl(stored.data, LINK_SECONDS);
  if (signed.error || !signed.data) return failed(t("file.open_failed"));
  return { ok: true, data: { url: signed.data.signedUrl } };
}
