import type { DashboardSection } from "@/lib/contracts/submissions";

export type VersionStatus = "draft" | "submitted" | "evaluated" | "resubmit";

/** What the dashboard needs to know about one homework to place it. */
export type HomeworkFacts = {
  /** Status of the latest version, or null when the student has not opened it (no version). */
  latestStatus: VersionStatus | null;
  version: number | null;
  /** Worked out by the database clock: homework_recipients.due_at < now(). */
  overdue: boolean;
};

/** design.md 6.3. The first rule that fits wins, so each homework is in exactly one section. */
export function sectionOf(facts: HomeworkFacts): DashboardSection {
  if (facts.latestStatus === "evaluated") return "evaluated";
  if (facts.latestStatus === "submitted") return "submitted";
  if (facts.overdue) return "overdue";
  if (facts.latestStatus === null) return "new";
  return "upcoming";
}

/** Work sent back by the teacher: a later version is open and not handed in yet (R5.4). */
export function isReturned(facts: Pick<HomeworkFacts, "latestStatus" | "version">): boolean {
  return (facts.version ?? 0) > 1 && (facts.latestStatus === "draft" || facts.latestStatus === "resubmit");
}
