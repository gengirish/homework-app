import { sweepFiles } from "@/features/files/sweep";
import { createAdminClient } from "@/lib/supabase/admin";

import { isScheduler, notFound } from "../job-auth";

/**
 * The hourly job (MC49, R6.15, R13.8): sweep() deletes push queue rows older than 30 days, rate rows older
 * than a day and expired approvals; then leftover uploads are deleted. Its own schedule, so a slow push
 * run can't make it miss an hour. Answers counts only.
 */
export const maxDuration = 60;

export async function GET(request: Request) {
  if (!isScheduler(request.headers.get("authorization"), process.env.CRON_SECRET)) return notFound();
  const admin = createAdminClient();
  const { data, error } = await admin.rpc("sweep");
  if (error) console.error(`sweep failed: ${error.code ?? "unknown"}`);
  const files = await sweepFiles(admin);
  return Response.json({ ...(data?.[0] ?? {}), files });
}
