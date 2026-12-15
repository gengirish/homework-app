import "server-only";

import type { FileMime, UploadLimits } from "@/lib/contracts/files";
import { fileMimes } from "@/lib/contracts/files";
import { createClient } from "@/lib/supabase/server";

/** The admin's limits, read as the signed-in user. Throws on an error we cannot explain; error.tsx shows it. */
export async function getUploadLimits(): Promise<UploadLimits> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("get_upload_limits");
  const row = data?.[0];
  if (error || !row) throw new Error("Could not read the upload limits");
  const mimes = row.allowed_mime.filter((m): m is FileMime => (fileMimes as readonly string[]).includes(m));
  return { maxFileMb: row.max_file_mb, maxFiles: row.max_files_per_version, mimes };
}
