import { formatDateTime, formatTime, indiaDay } from "@/lib/format";

/** The day after "2026-12-31" is "2027-01-01". Works on the calendar, so no time zone is involved. */
function nextDay(day: string): string {
  const [y, m, d] = day.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + 1)).toISOString().slice(0, 10);
}

/**
 * "today, 8:00 pm", "tomorrow, 8:00 pm", or "Wed 16 Dec, 8:00 pm". Days are India calendar days, so
 * the answer is right just before and after midnight there, whatever the machine's own time zone is.
 */
export function dueText(deadline: string | Date, now: Date = new Date()): string {
  const day = indiaDay(deadline);
  const today = indiaDay(now);
  if (day === today) return `today, ${formatTime(deadline)}`;
  if (day === nextDay(today)) return `tomorrow, ${formatTime(deadline)}`;
  return formatDateTime(deadline, now);
}
