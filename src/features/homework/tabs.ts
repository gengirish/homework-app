/**
 * Which tab each homework is in. The database counts (`my_homework_counts`); this only sorts the
 * rows into tabs, in one place so that the rule is tested.
 */
export type Tab = "active" | "evaluate" | "drafts" | "closed";

export const tabs: readonly Tab[] = ["active", "evaluate", "drafts", "closed"];

export const tabNames: Record<Tab, string> = {
  active: "Active",
  evaluate: "Needs evaluation",
  drafts: "Drafts",
  closed: "Closed",
};

export type Counts = { recipients: number; handedIn: number; waiting: number; late: number; isOpen: boolean };

export type ListRow = {
  id: string;
  status: "draft" | "published";
  deadline: string | null;
  updatedAt: string;
  /** Null for a draft, and for a homework the database gave no counts for. */
  counts: Counts | null;
};

/** The same zeros for a published homework that has no counts: it is shown with 0 students, closed. */
export const noCounts: Counts = { recipients: 0, handedIn: 0, waiting: 0, late: 0, isOpen: false };

/** A homework can be in two tabs: still open, and with work waiting. */
export function tabsOf(row: ListRow): Tab[] {
  if (row.status === "draft") return ["drafts"];
  const counts = row.counts ?? noCounts;
  const found: Tab[] = [];
  if (counts.isOpen) found.push("active");
  if (counts.waiting > 0) found.push("evaluate");
  if (!counts.isOpen && counts.waiting === 0) found.push("closed");
  return found;
}

/** Rows without a deadline go last, whichever way the rest is sorted. */
function byDeadline(direction: 1 | -1) {
  return (a: ListRow, b: ListRow) => {
    if (!a.deadline || !b.deadline) return Number(!a.deadline) - Number(!b.deadline);
    return direction * (Date.parse(a.deadline) - Date.parse(b.deadline));
  };
}

const order: Record<Tab, (a: ListRow, b: ListRow) => number> = {
  active: byDeadline(1), // nearest deadline first
  evaluate: byDeadline(1), // the oldest deadline has waited longest
  closed: byDeadline(-1), // newest first
  drafts: (a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt),
};

export function rowsFor<T extends ListRow>(tab: Tab, rows: T[]): T[] {
  return rows.filter((row) => tabsOf(row).includes(tab)).sort(order[tab]);
}

export function tabCounts(rows: ListRow[]): Record<Tab, number> {
  const result: Record<Tab, number> = { active: 0, evaluate: 0, drafts: 0, closed: 0 };
  for (const row of rows) for (const tab of tabsOf(row)) result[tab] += 1;
  return result;
}
