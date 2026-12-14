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

/**
 * Moves an upload out of reach of its upload link, which still works for up to 2 hours and can replace
 * what is stored there (C48). Call it before the file is checked.
 *
 * The result of the move isn't looked at. After a lost connection the browser asks again, and then the
 * file is already in its place. If it isn't there, the check finds nothing and refuses.
 */
export async function keepUpload(admin: Storage, bucket: string, path: string): Promise<string> {
  const kept = keptPath(path);
  await admin.storage.from(bucket).move(path, kept);
  return kept;
}
