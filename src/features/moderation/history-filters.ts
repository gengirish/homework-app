import { z } from "zod";

import { dayRange, knownZone } from "./zone";

export const TYPES = ["all", "text", "photo", "pdf", "hidden", "flagged"] as const;
export const TABS = ["messages", "files", "members", "changes"] as const;

const day = z.iso.date();
const empty = (value: unknown) => (value === "" || value === undefined ? undefined : value);

/** The history address: filters, the admin's time zone, the tab and the cursor of "Show more". */
export const historySearch = z.object({
  tab: z.preprocess(empty, z.enum(TABS).default("messages")).catch("messages"),
  from: z.preprocess(empty, day.optional()).catch(undefined),
  to: z.preprocess(empty, day.optional()).catch(undefined),
  sender: z.preprocess(empty, z.uuid().optional()).catch(undefined),
  type: z.preprocess(empty, z.enum(TYPES).default("all")).catch("all"),
  tz: z.preprocess(empty, z.string().refine(knownZone).optional()).catch(undefined),
  beforeAt: z.preprocess(empty, z.iso.datetime({ offset: true }).optional()).catch(undefined),
  beforeId: z.preprocess(empty, z.uuid().optional()).catch(undefined),
  beforeKey: z.preprocess(empty, z.string().max(40).optional()).catch(undefined),
});
export type HistoryFilters = z.output<typeof historySearch>;

/** Arguments for admin_group_history. Days become instants in the admin's zone (UTC if the browser gave none). */
export function buildHistoryArgs(groupId: string, filters: HistoryFilters, limit: number, type?: string) {
  const zone = filters.tz ?? "UTC";
  let from: string | undefined;
  let to: string | undefined;
  // A range typed the wrong way round is read the right way round.
  let [first, last] = [filters.from, filters.to];
  if (first && last && first > last) [first, last] = [last, first];
  if (first) from = dayRange(first, first, zone).from.toISOString();
  if (last) to = dayRange(last, last, zone).to.toISOString();
  const chosen = type ?? (filters.tab === "files" ? undefined : filters.type);
  return {
    p_group_id: groupId,
    ...(from ? { p_from: from } : {}),
    ...(to ? { p_to: to } : {}),
    ...(filters.sender ? { p_sender: filters.sender } : {}),
    ...(chosen && chosen !== "all" ? { p_type: chosen } : {}),
    ...(filters.beforeAt && filters.beforeId ? { p_before_at: filters.beforeAt, p_before_id: filters.beforeId } : {}),
    p_limit: limit,
  };
}

/** The address of a history page, keeping the filters. `change` replaces or (with null) drops a part. */
export function historyHref(
  groupId: string,
  filters: HistoryFilters,
  change: Partial<Record<"tab" | "beforeAt" | "beforeId" | "beforeKey", string | null>> = {},
): string {
  const values: Record<string, string | undefined> = {
    tab: filters.tab,
    from: filters.from,
    to: filters.to,
    sender: filters.sender,
    type: filters.type === "all" ? undefined : filters.type,
    tz: filters.tz,
    beforeAt: filters.beforeAt,
    beforeId: filters.beforeId,
    beforeKey: filters.beforeKey,
  };
  for (const [key, value] of Object.entries(change)) values[key] = value ?? undefined;
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(values)) if (value) query.set(key, value);
  return `/admin/groups/${groupId}/history?${query}`;
}
