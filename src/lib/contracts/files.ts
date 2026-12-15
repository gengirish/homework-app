import { z } from "zod";

import { id } from "./fields";

/**
 * Chat attachments (task C.1, design.md 5.2). Files never pass through our server on the way in:
 * 1. the browser asks for an upload (`uploadRequest`, prepare_upload) and gets a path and a token;
 * 2. it sends the bytes straight to Storage;
 * 3. it asks the server to check the file and send the message (`attachmentSend`, send_attachment).
 * Opening a file: check membership, then a signed URL for 60 seconds (rule 7).
 */
export const fileMimes = ["application/pdf", "image/jpeg", "image/png"] as const;
export type FileMime = (typeof fileMimes)[number];

/** 10 MB, one file a message (MC22). get_upload_limits() returns the same numbers. */
export const MAX_FILE_BYTES = 10 * 1024 * 1024;

export const uploadRequest = z.object({
  groupId: id,
  mime: z.enum(fileMimes),
  size: z.number().int().positive().max(MAX_FILE_BYTES),
});
export type UploadRequest = z.output<typeof uploadRequest>;

export type UploadTicket = { bucket: string; path: string; token: string };

/** The path comes back from the browser, so it is only ever checked, never trusted. */
export const attachmentSend = z.object({
  groupId: id,
  clientId: z.uuid(),
  path: z.string().min(1).max(300),
  /** An optional caption. */
  body: z.string().trim().max(2000).optional().default(""),
});
export type AttachmentSend = z.output<typeof attachmentSend>;

export const fileRef = z.object({ messageId: id });
export type FileRef = z.output<typeof fileRef>;

/** From get_upload_limits(). */
export type UploadLimits = { maxFileBytes: number; maxFiles: number; mimes: FileMime[] };
