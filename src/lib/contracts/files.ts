import { z } from "zod";

import { id } from "./fields";

/**
 * Files never pass through our server on the way in. The order is fixed (design.md 5.2):
 * 1. the browser asks for an upload (`uploadRequest`) and gets a ticket;
 * 2. it sends the bytes straight to Storage with the ticket;
 * 3. it asks the server to check and link the file (`uploadDone`).
 * Chat attachments join in phase 3.
 */
export const fileMimes = ["application/pdf", "image/jpeg", "image/png"] as const;
export type FileMime = (typeof fileMimes)[number];

/** "homework_pdf" belongs to a homework, and "submission_file" to one version of a student's work. */
export const fileKinds = ["homework_pdf", "submission_file"] as const;
export type FileKind = (typeof fileKinds)[number];

export const uploadRequest = z.object({
  kind: z.enum(fileKinds),
  /** The homework's id, or the submission's. */
  parentId: id,
  mime: z.enum(fileMimes),
  size: z.number().int().positive(),
});
export type UploadRequest = z.output<typeof uploadRequest>;

export type UploadTicket = { bucket: string; path: string; token: string };

/** The path comes back from the browser, so it is only ever checked and linked, never trusted. */
export const uploadDone = z.object({ kind: z.enum(fileKinds), parentId: id, path: z.string().min(1).max(300) });
export type UploadDone = z.output<typeof uploadDone>;

/** `id` is the new row in `submission_files`. A homework has one PDF, so there it is the homework's id. */
export type LinkedFile = { id: string; mime: FileMime; size: number };

/** Opening a file: the homework's id, or the id of a row in `submission_files`. */
export const fileRef = z.object({ kind: z.enum(fileKinds), id });
export type FileRef = z.output<typeof fileRef>;

/** From `get_upload_limits()`. */
export type UploadLimits = { maxFileMb: number; maxFiles: number; mimes: FileMime[] };
