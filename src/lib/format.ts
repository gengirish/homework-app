/**
 * Dates and times as "Mon 14 Dec, 8:00 pm", in the viewer's own time zone (M13): the people are in
 * the UAE, US, UK and India. The server doesn't know the viewer's zone, so pages show times through
 * <LocalTime> in @/components/ui/local-time, which formats in the browser. Pass `zone` only in tests
 * and in exports, where the admin picks it.
 */
type When = string | Date;

const cache = new Map<string, Intl.DateTimeFormat>();
function formatter(locale: string, zone: string | undefined, options: Intl.DateTimeFormatOptions) {
  const key = `${locale}|${zone ?? ""}|${JSON.stringify(options)}`;
  let made = cache.get(key);
  if (!made) {
    made = new Intl.DateTimeFormat(locale, { ...options, timeZone: zone });
    cache.set(key, made);
  }
  return made;
}

/** The calendar day as "2026-12-14", for grouping messages by day and comparing days. */
export function dayKey(when: When, zone?: string): string {
  return formatter("en-CA", zone, {}).format(new Date(when));
}

/** "Mon 14 Dec" this year, "Mon 14 Dec 2025" in any other year. */
export function formatDate(when: When, now: Date = new Date(), zone?: string): string {
  const date = new Date(when);
  const parts = formatter("en-GB", zone, { weekday: "short", day: "numeric", month: "short", year: "numeric" });
  const part = Object.fromEntries(parts.formatToParts(date).map(({ type, value }) => [type, value]));
  const sameYear = dayKey(date, zone).slice(0, 4) === dayKey(now, zone).slice(0, 4);
  return `${part.weekday} ${part.day} ${part.month}${sameYear ? "" : ` ${part.year}`}`;
}

/** "8:00 pm" */
export function formatTime(when: When, zone?: string): string {
  return formatter("en-US", zone, { hour: "numeric", minute: "2-digit", hour12: true })
    .format(new Date(when))
    .replace(/\s/g, " ")
    .toLowerCase();
}

/** "Mon 14 Dec, 8:00 pm" */
export function formatDateTime(when: When, now: Date = new Date(), zone?: string): string {
  return `${formatDate(when, now, zone)}, ${formatTime(when, zone)}`;
}

/** "today", "yesterday" or "earlier", in the viewer's zone, for the day separators and the group list. */
export function relativeDay(when: When, now: Date = new Date(), zone?: string): "today" | "yesterday" | "earlier" {
  const day = dayKey(when, zone);
  if (day === dayKey(now, zone)) return "today";
  const yesterday = new Date(now.getTime() - 86_400_000);
  return day === dayKey(yesterday, zone) ? "yesterday" : "earlier";
}
