import "server-only";

import { createAdminClient } from "@/lib/supabase/admin";

/**
 * Makes one notification for each student whose homework is due within 24 hours. The database picks
 * who, and running it again adds nothing. Returns how many were made.
 */
export async function createDeadlineReminders(): Promise<number> {
  const { data, error } = await createAdminClient().rpc("create_deadline_reminders");
  if (error) throw new Error("Could not create the deadline reminders");
  return data;
}
