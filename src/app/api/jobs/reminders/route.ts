import { handleSchedule } from "@vercel/schedules";

import { createDeadlineReminders } from "@/features/reminders/run";

// Runs every hour (vercel.json). On Vercel only the scheduler can reach it. Anywhere else, a request
// that isn't a scheduled run gets 400. A missed run needs no retry: the next one covers it.
export const POST = handleSchedule(async () => {
  const created = await createDeadlineReminders();
  console.log(`Deadline reminders created: ${created}`);
});
