import { deliver, RUN_MS } from "@/features/push/server/sender";
import { createAdminClient } from "@/lib/supabase/admin";

import { isScheduler, notFound } from "../job-auth";

/**
 * The one-minute job (design.md 9.3, MC38): sends pushes still queued after 30 seconds, starting passes
 * for up to 45 seconds. Answers counts only.
 */
export const maxDuration = 60;

export async function GET(request: Request) {
  if (!isScheduler(request.headers.get("authorization"), process.env.CRON_SECRET)) return notFound();
  const push = await deliver(createAdminClient(), { until: Date.now() + RUN_MS });
  return Response.json({ push });
}
