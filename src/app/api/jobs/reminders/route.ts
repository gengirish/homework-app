import { handleSchedule } from "@vercel/schedules";

import { createDeadlineReminders } from "@/features/reminders/run";

// Runs every hour (vercel.json). A missed run needs no retry: the next one covers it.
// handleSchedule checks only that a request looks like a scheduled run, not who sent it. What keeps
// strangers out is that Vercel gives a function with the schedule trigger no public address.
export const POST = handleSchedule(async () => {
  const created = await createDeadlineReminders();
  console.log(`Deadline reminders created: ${created}`);
});
