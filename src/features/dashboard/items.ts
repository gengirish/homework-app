import type { DashboardSection } from "@/lib/contracts/submissions";

import { isReturned, sectionOf, type VersionStatus } from "./sections";

/** Plain rows as the database gives them (only what the dashboard reads). */
export type RecipientRow = {
  homework_id: string;
  teacher_id: string;
  due_at: string;
  title: string;
  subject_name: string | null;
  max_marks: number | null;
};
export type SubmissionRow = {
  id: string;
  homework_id: string;
  version: number;
  status: VersionStatus;
  is_late: boolean;
  submitted_at: string | null;
};
/** Only published evaluations reach the student (RLS); the check here is a second guard (R5.8). */
export type EvaluationRow = {
  submission_id: string;
  marks: number | null;
  grade: string | null;
  published_at: string | null;
};

export type DashboardItem = {
  homeworkId: string;
  title: string;
  subject: string | null;
  /** Null when the student may not read the teacher's profile (they no longer teach them). */
  teacherName: string | null;
  section: DashboardSection;
  dueAt: string;
  returned: boolean;
  isLate: boolean;
  submittedAt: string | null;
  /** Only set for evaluated work with a published result. */
  result: { marks: number | null; grade: string | null; maxMarks: number | null; publishedAt: string } | null;
};

export type ItemInput = {
  recipients: RecipientRow[];
  submissions: SubmissionRow[];
  evaluations: EvaluationRow[];
  /** Homework ids whose due_at is before the database's now(). */
  overdueIds: ReadonlySet<string>;
  teacherNames: ReadonlyMap<string, string>;
};

/** Joins the rows in memory. Marking that is not published is never read into the item. */
export function buildItems(input: ItemInput): DashboardItem[] {
  const latest = new Map<string, SubmissionRow>();
  for (const s of input.submissions) {
    const seen = latest.get(s.homework_id);
    if (!seen || s.version > seen.version) latest.set(s.homework_id, s);
  }
  const published = new Map<string, EvaluationRow>();
  for (const e of input.evaluations) if (e.published_at) published.set(e.submission_id, e);

  return input.recipients.map((r) => {
    const sub = latest.get(r.homework_id) ?? null;
    const facts = {
      latestStatus: sub?.status ?? null,
      version: sub?.version ?? null,
      overdue: input.overdueIds.has(r.homework_id),
    };
    const section = sectionOf(facts);
    const evaluation = section === "evaluated" && sub ? (published.get(sub.id) ?? null) : null;
    return {
      homeworkId: r.homework_id,
      title: r.title,
      subject: r.subject_name,
      teacherName: input.teacherNames.get(r.teacher_id) ?? null,
      section,
      dueAt: r.due_at,
      returned: isReturned(facts),
      isLate: sub?.status === "submitted" || sub?.status === "evaluated" ? sub.is_late : false,
      submittedAt: sub?.submitted_at ?? null,
      result:
        evaluation && evaluation.published_at
          ? { marks: evaluation.marks, grade: evaluation.grade, maxMarks: r.max_marks, publishedAt: evaluation.published_at }
          : null,
    };
  });
}

const time = (iso: string) => new Date(iso).getTime();

/** Overdue, new and upcoming: nearest deadline first. Handed in and evaluated: newest first. */
export function sortItems(items: DashboardItem[]): DashboardItem[] {
  return [...items].sort((a, b) => {
    if (a.section === "submitted" || a.section === "evaluated") {
      const when = (i: DashboardItem) => time(i.result?.publishedAt ?? i.submittedAt ?? i.dueAt);
      return when(b) - when(a);
    }
    return time(a.dueAt) - time(b.dueAt);
  });
}

/** The order of the sections on "All". */
export const allOrder: readonly DashboardSection[] = ["overdue", "new", "upcoming", "submitted", "evaluated"];

export const showValues = ["all", ...allOrder] as const;
export type Show = (typeof showValues)[number];

/** An odd or missing value counts as All. */
export function parseShow(value: string | string[] | undefined): Show {
  const one = Array.isArray(value) ? value[0] : value;
  return (showValues as readonly string[]).includes(one ?? "") ? (one as Show) : "all";
}

export function countBySection(items: DashboardItem[]): Record<DashboardSection, number> {
  const counts: Record<DashboardSection, number> = { new: 0, upcoming: 0, overdue: 0, submitted: 0, evaluated: 0 };
  for (const i of items) counts[i.section] += 1;
  return counts;
}
