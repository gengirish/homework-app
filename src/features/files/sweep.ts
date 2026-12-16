import "server-only";

import type { createAdminClient } from "@/lib/supabase/admin";

type Admin = Pick<ReturnType<typeof createAdminClient>, "rpc" | "storage">;

/**
 * Deletes uploads that no message links to and that are more than a day old (unlinked_files, C37,
 * MC49): uploads that were never sent, and stray copies put back through an old upload link (phase 2
 * review). At most 100 a run. Returns how many were deleted; logs codes only, never a path.
 */
export async function sweepFiles(admin: Admin): Promise<number> {
  const { data, error } = await admin.rpc("unlinked_files", { p_limit: 100 });
  if (error) {
    console.error(`unlinked_files failed: ${error.code ?? "unknown"}`);
    return 0;
  }
  const byBucket = new Map<string, string[]>();
  for (const row of data ?? []) byBucket.set(row.bucket, [...(byBucket.get(row.bucket) ?? []), row.path]);
  let deleted = 0;
  for (const [bucket, paths] of byBucket) {
    const removed = await admin.storage.from(bucket).remove(paths);
    if (removed.error) console.error("file sweep: a delete failed");
    else deleted += removed.data?.length ?? 0;
  }
  return deleted;
}
