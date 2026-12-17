import { pushHealth, pushHealthReasons, type PushHealth } from "@/lib/contracts/push";
import { t } from "@/lib/copy";
import type { MessageKey } from "@/lib/copy";

import { knownZone } from "./zone";

const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);

/** The address of the page: 7 days unless exactly 30; a zone only if Intl knows it, otherwise UTC until the browser says. */
export function parsePushSearch(query: Record<string, string | string[] | undefined>): {
  days: 7 | 30;
  zone: string;
  /** The zone the address named, if it was valid; empty means the browser should fill it in. */
  given: string | undefined;
} {
  const tz = first(query.tz);
  const given = tz && knownZone(tz) ? tz : undefined;
  return { days: first(query.days) === "30" ? 30 : 7, zone: given ?? "UTC", given };
}

/** Reads the answer of push_health; anything that doesn't fit the contract is an error for error.tsx. */
export function parsePushHealth(data: unknown): PushHealth {
  return pushHealth.parse(data);
}

const known = new Set<string>(pushHealthReasons);

/** The reasons summed over every day, largest first (ties by label), each with its words. */
export function sumReasons(days: PushHealth["days"]): { code: string; label: string; count: number }[] {
  const totals = new Map<string, number>();
  for (const day of days)
    for (const [code, count] of Object.entries(day.reasons)) {
      // Unknown codes share one line, "Other".
      const key = known.has(code) ? code : "other";
      totals.set(key, (totals.get(key) ?? 0) + count);
    }
  return [...totals]
    .filter(([, count]) => count > 0)
    .map(([code, count]) => ({ code, label: t(`flags.push.reason.${code}` as MessageKey), count }))
    .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));
}

const dayFormat = new Intl.DateTimeFormat("en-GB", {
  timeZone: "UTC",
  weekday: "short",
  day: "numeric",
  month: "short",
  year: "numeric",
});

/** "2026-12-17" is already the admin's own day, so it is shown as a calendar date without any shift. */
export function dayLabel(day: string): string {
  const [y, m, d] = day.split("-").map(Number);
  return dayFormat.format(new Date(Date.UTC(y, m - 1, d)));
}
