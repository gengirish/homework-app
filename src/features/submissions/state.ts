import { formatSize } from "@/features/files/size";

export type VersionStatus = "draft" | "submitted" | "evaluated" | "resubmit";

/** Plain rows as the database gives them. Only published evaluations ever reach a student (RLS). */
export type SubmissionRow = {
  id: string;
  version: number;
  status: VersionStatus;
  due_at: string;
  submitted_at: string | null;
  is_late: boolean;
};
export type FileRow = {
  id: string;
  submission_id: string;
  position: number;
  mime: string;
  size: number;
  erased_at: string | null;
};
export type EvaluationRow = {
  submission_id: string;
  marks: number | null;
  grade: string | null;
  feedback: string | null;
  published_at: string | null;
  corrected_at: string | null;
  revised_deadline: string | null;
};

export type HomeworkInfo = {
  title: string;
  instructions: string | null;
  max_marks: number | null;
  subject_name: string | null;
};

export type PageRows = {
  homework: HomeworkInfo;
  /** Null when the student can no longer read the teacher's profile. */
  teacherName: string | null;
  /** The student's own deadline, from `homework_recipients`. */
  dueAt: string;
  /** Asked of the database clock, never ours. */
  overdue: boolean;
  submissions: SubmissionRow[];
  files: FileRow[];
  evaluations: EvaluationRow[];
};

export type FileView = { id: string; label: string; erased: boolean };
export type Result = {
  marks: number | null;
  grade: string | null;
  feedback: string | null;
  publishedAt: string;
  correctedAt: string | null;
};
export type VersionView = {
  id: string;
  version: number;
  status: VersionStatus;
  dueAt: string;
  submittedAt: string | null;
  isLate: boolean;
  files: FileView[];
};

/** `draft` is the first try, `returned` a later one. */
export type PageKind = "draft" | "returned" | "submitted" | "evaluated";

export type PageView = {
  kind: PageKind;
  homework: HomeworkInfo;
  teacherName: string | null;
  dueAt: string;
  /** Only a draft can be overdue: once handed in, the question is "late" instead. */
  overdue: boolean;
  current: VersionView;
  /** Older versions, oldest first. All read-only (R8.4). */
  earlier: VersionView[];
  /** From the version that was sent back, when `kind` is `returned`. */
  returned: { feedback: string | null; newDeadline: string; returnedAt: string | null } | null;
  result: Result | null;
  /** Whether files can be added and removed. Only an open draft. */
  editable: boolean;
};

/** "Page 1 (photo), 1.1 MB". The original name is never stored, so the order names the page. */
export function fileLabel(index: number, mime: string, size: number): string {
  return `Page ${index + 1} (${mime === "application/pdf" ? "PDF" : "photo"}), ${formatSize(size)}`;
}

function toVersion(row: SubmissionRow, files: FileRow[]): VersionView {
  const own = files.filter((f) => f.submission_id === row.id).sort((a, b) => a.position - b.position);
  return {
    id: row.id,
    version: row.version,
    status: row.status,
    dueAt: row.due_at,
    submittedAt: row.submitted_at,
    isLate: row.is_late,
    files: own.map((f, i) => ({ id: f.id, label: fileLabel(i, f.mime, f.size), erased: f.erased_at !== null })),
  };
}

/** Turns the rows into the one state to show, from the latest version. Null if there is no version. */
export function buildPage(rows: PageRows): PageView | null {
  const ordered = [...rows.submissions].sort((a, b) => a.version - b.version);
  const latest = ordered.at(-1);
  if (!latest) return null;
  const versions = ordered.map((s) => toVersion(s, rows.files));
  const current = versions[versions.length - 1];
  const earlier = versions.slice(0, -1);
  const published = new Map(rows.evaluations.filter((e) => e.published_at).map((e) => [e.submission_id, e]));

  const base = { homework: rows.homework, teacherName: rows.teacherName, dueAt: rows.dueAt, current, earlier };

  if (latest.status === "draft") {
    if (latest.version === 1) {
      return { ...base, kind: "draft", overdue: rows.overdue, returned: null, result: null, editable: true };
    }
    const before = published.get(ordered[ordered.length - 2].id);
    return {
      ...base,
      kind: "returned",
      overdue: rows.overdue,
      returned: {
        feedback: before?.feedback ?? null,
        newDeadline: before?.revised_deadline ?? rows.dueAt,
        returnedAt: before?.published_at ?? null,
      },
      result: null,
      editable: true,
    };
  }

  const evaluation = latest.status === "evaluated" ? published.get(latest.id) : undefined;
  const result: Result | null =
    evaluation && evaluation.published_at
      ? {
          marks: evaluation.marks,
          grade: evaluation.grade,
          feedback: evaluation.feedback,
          publishedAt: evaluation.published_at,
          correctedAt: evaluation.corrected_at,
        }
      : null;
  return { ...base, kind: result ? "evaluated" : "submitted", overdue: false, returned: null, result, editable: false };
}
