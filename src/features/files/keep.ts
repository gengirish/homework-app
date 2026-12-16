import "server-only";

import { createHash } from "node:crypto";

import type { createAdminClient } from "@/lib/supabase/admin";

type Storage = Pick<ReturnType<typeof createAdminClient>, "storage">;

/**
 * Where an upload is kept: the same folder and ending, with a version 8 uuid made from the path. The
 * database links only such a name (private.path_in_folder), and never makes an upload link for one.
 */
export function keptPath(path: string): string {
  const slash = path.lastIndexOf("/") + 1;
  const hex = createHash("sha256").update(path).digest("hex");
  const uuid = [hex.slice(0, 8), hex.slice(8, 12), `8${hex.slice(13, 16)}`, `8${hex.slice(17, 20)}`, hex.slice(20, 32)];
  return path.slice(0, slash) + uuid.join("-") + path.slice(path.lastIndexOf("."));
}

// Only the version 4 name prepare_upload makes (gen_random_uuid). Never a kept, version 8 name: that
// file is already linked to a message, and moving it would take it from that message (C.2-C.4 review).
// A retry sends the same version 4 path, which keptPath maps to the same kept name.
const UPLOAD_NAME = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\.(pdf|jpg|png)$/;

/** Directly inside `folder`, with a new upload's (version 4) name. */
export function inFolder(path: string, folder: string): boolean {
  return folder.length > 0 && path.startsWith(`${folder}/`) && UPLOAD_NAME.test(path.slice(folder.length + 1));
}

/**
 * Moves an upload out of reach of its upload link, which still works for up to 2 hours and can replace
 * what is stored there (C48). Call it before the file is checked.
 *
 * The result of the move isn't looked at. After a lost connection the browser asks again, and then the
 * file is already in its place. If it isn't there, the check finds nothing and refuses.
 *
 * `folder` is the folder the server has already tied to this user and group, never one taken from the
 * request: the move uses the secret key, so without this check a member could move another group's
 * pending upload (B.9). The rule is the database's private.path_in_folder.
 */
export async function keepUpload(admin: Storage, bucket: string, folder: string, path: string): Promise<string> {
  if (!inFolder(path, folder)) throw new Error("upload path outside its folder");
  const kept = keptPath(path);
  await admin.storage.from(bucket).move(path, kept);
  return kept;
}
