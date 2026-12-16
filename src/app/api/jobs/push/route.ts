import { sweepFiles } from "@/features/files/sweep";
import { deliver } from "@/features/push/server/sender";
import { createAdminClient } from "@/lib/supabase/admin";

import { isScheduler, notFound } from "../job-auth";

/**
 * The one-minute job (design.md 9.3, MC38): sends pushes still queued after 30 seconds, for up to 50
 * seconds, and once an hour runs the sweep and deletes leftover uploads (MC49). Answers counts only.
 */
export const maxDuration = 60;

export async function GET(request: Request) {
  if (!isScheduler(request.headers.get("authorization"), process.env.CRON_SECRET)) return notFound();
  const admin = createAdminClient();
  const started = Date.now();
  const push = await deliver(admin, { until: started + 50_000 });

  let sweep = null;
  if (new Date(started).getUTCMinutes() === 0) {
    const { data, error } = await admin.rpc("sweep");
    if (error) console.error(`sweep failed: ${error.code ?? "unknown"}`);
    const files = await sweepFiles(admin);
    sweep = { ...(data?.[0] ?? {}), files };
  }
  return Response.json({ push, sweep });
}
