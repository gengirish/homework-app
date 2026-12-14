const MINUTE = 60_000;

/**
 * How late, in words: "25 min", "13 h 10 min", "2 days 3 h". Null when on time, which includes
 * exactly on the deadline (C5). Both times come from the database, never from a device.
 */
export function lateBy(submittedAt: string | Date, dueAt: string | Date): string | null {
  const gap = new Date(submittedAt).getTime() - new Date(dueAt).getTime();
  if (!(gap > 0)) return null;
  const total = Math.floor(gap / MINUTE);
  if (total < 1) return "less than 1 min";
  const days = Math.floor(total / 1440);
  const hours = Math.floor((total % 1440) / 60);
  const minutes = total % 60;
  if (days > 0) return `${days} ${days === 1 ? "day" : "days"}${hours ? ` ${hours} h` : ""}`;
  if (hours > 0) return `${hours} h${minutes ? ` ${minutes} min` : ""}`;
  return `${minutes} min`;
}
