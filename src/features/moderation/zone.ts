/**
 * Calendar days in the admin's own time zone, as the UTC instants the database compares (M13).
 * The browser sends the zone name; the server checks it with Intl before it gets here.
 */

/** Minutes the zone is ahead of UTC at this instant (negative to the west). */
function offsetMinutes(utcMs: number, zone: string): number {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: zone,
    hourCycle: "h23",
    year: "numeric",
    month: "numeric",
    day: "numeric",
    hour: "numeric",
    minute: "numeric",
    second: "numeric",
  }).formatToParts(new Date(utcMs));
  const p: Record<string, number> = {};
  for (const { type, value } of parts) if (type !== "literal") p[type] = Number(value);
  const asUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
  return Math.round((asUtc - Math.floor(utcMs / 1000) * 1000) / 60_000);
}

/** The instant at which `day` (yyyy-mm-dd) begins in `zone`. Settles twice so a daylight change is right. */
export function zonedDayStart(day: string, zone: string): Date {
  const [y, m, d] = day.split("-").map(Number);
  const wall = Date.UTC(y, m - 1, d);
  let guess = wall - offsetMinutes(wall, zone) * 60_000;
  guess = wall - offsetMinutes(guess, zone) * 60_000;
  return new Date(guess);
}

/** The calendar day after `day`, as yyyy-mm-dd. */
export function nextDay(day: string): string {
  const [y, m, d] = day.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + 1)).toISOString().slice(0, 10);
}

/** [from 00:00, the day after `to` 00:00) in `zone`: both days are included. */
export function dayRange(from: string, to: string, zone: string): { from: Date; to: Date } {
  return { from: zonedDayStart(from, zone), to: zonedDayStart(nextDay(to), zone) };
}

/** The range for "everything": 2000-01-01 up to tomorrow (design.md 12). */
export function allTimeRange(now: Date = new Date()): { from: Date; to: Date } {
  return { from: new Date(Date.UTC(2000, 0, 1)), to: new Date(now.getTime() + 86_400_000) };
}

/** True when the zone is one the server's Intl knows. */
export function knownZone(zone: string): boolean {
  try {
    new Intl.DateTimeFormat("en", { timeZone: zone });
    return true;
  } catch {
    return false;
  }
}

/** "2026-12-14 20:05:09", the wall clock in `zone`, for files. */
export function localStamp(when: string | Date, zone: string): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: zone,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).formatToParts(new Date(when));
  const p: Record<string, string> = {};
  for (const { type, value } of parts) p[type] = value;
  return `${p.year}-${p.month}-${p.day} ${p.hour}:${p.minute}:${p.second}`;
}

/** The day as yyyy-mm-dd in `zone`. */
export function localDay(when: string | Date, zone: string): string {
  return localStamp(when, zone).slice(0, 10);
}
