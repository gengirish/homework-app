/**
 * Dates and times, always in India time and always as "Mon 14 Dec, 8:00 pm". Use these everywhere:
 * the browser's own time zone must never show through.
 */
const zone = "Asia/Kolkata";
const dateParts = new Intl.DateTimeFormat("en-GB", {
  timeZone: zone, weekday: "short", day: "numeric", month: "short", year: "numeric",
});
const timeParts = new Intl.DateTimeFormat("en-US", {
  timeZone: zone, hour: "numeric", minute: "2-digit", hour12: true,
});
const clock = new Intl.DateTimeFormat("en-GB", { timeZone: zone, hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
const dayKey = new Intl.DateTimeFormat("en-CA", { timeZone: zone });

type When = string | Date;

/** "Mon 14 Dec" this year, "Mon 14 Dec 2025" in any other year. */
export function formatDate(when: When, now: Date = new Date()): string {
  const date = new Date(when);
  const part = Object.fromEntries(dateParts.formatToParts(date).map(({ type, value }) => [type, value]));
  const sameYear = indiaDay(date).slice(0, 4) === indiaDay(now).slice(0, 4);
  return `${part.weekday} ${part.day} ${part.month}${sameYear ? "" : ` ${part.year}`}`;
}

/** "8:00 pm" */
export function formatTime(when: When): string {
  return timeParts.format(new Date(when)).replace(/\s/g, " ").toLowerCase();
}

/** "Mon 14 Dec, 8:00 pm" */
export function formatDateTime(when: When, now: Date = new Date()): string {
  return `${formatDate(when, now)}, ${formatTime(when)}`;
}

/** The calendar day in India as "2026-12-14", for grouping and comparing days. */
export function indiaDay(when: When): string {
  return dayKey.format(new Date(when));
}

/** The values for a date box and a time box, in India time: { date: "2026-12-14", time: "20:00" }. */
export function indiaInputs(when: When): { date: string; time: string } {
  return { date: indiaDay(when), time: clock.format(new Date(when)) };
}
