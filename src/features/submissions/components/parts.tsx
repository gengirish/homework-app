import { ButtonLink } from "@/components/ui/button";
import { Badge } from "@/components/ui/feedback";
import { Icon } from "@/components/ui/icon";
import { OpenFileButton } from "@/features/files/components/open-file-button";
import { t } from "@/lib/copy";
import { formatDateTime } from "@/lib/format";

import type { FileView, VersionView } from "../state";

/** The time as the database recorded it, always in India time. */
export const recorded = (when: string) => `${formatDateTime(when)} IST`;

/** Read-only: a handed-in version. Each file opens through a short-lived link, or is shown as erased. */
export function LockedFiles({ files, label }: { files: FileView[]; label: string }) {
  if (files.length === 0) return <p className="muted">{t("student.homework.files_empty")}</p>;
  return (
    <ul className="files" aria-label={label}>
      {files.map((file) => (
        <li key={file.id}>
          <Icon name="file" />
          <span className="name">
            {file.label}
            {file.erased && (
              <span className="hint" style={{ display: "block" }}>
                {t("student.homework.file_erased")}
              </span>
            )}
          </span>
          <Icon name="lock" />
          {!file.erased && (
            <OpenFileButton file={{ kind: "submission_file", id: file.id }} small variant="secondary" aria-label={`Open ${file.label}`}>
              Open
            </OpenFileButton>
          )}
        </li>
      ))}
    </ul>
  );
}

/** The open draft's saved files, each with a way to remove it on a page of its own (F2). */
export function DraftFiles({ files, homeworkId }: { files: FileView[]; homeworkId: string }) {
  if (files.length === 0) return <p className="muted">{t("student.homework.files_empty")}</p>;
  return (
    <ul className="files" aria-label="Files you added">
      {files.map((file) => (
        <li key={file.id}>
          <Icon name="file" />
          <span className="name">{file.label}</span>
          <ButtonLink small variant="secondary" href={`/student/homework/${homeworkId}/remove/${file.id}`} aria-label={`Remove ${file.label}`}>
            <Icon name="x" />
            Remove
          </ButtonLink>
        </li>
      ))}
    </ul>
  );
}

/** An earlier try, closed by default and never editable (R8.4). */
export function EarlierVersion({ version }: { version: VersionView }) {
  return (
    <details className="card">
      <summary style={{ minHeight: "44px", display: "flex", alignItems: "center", fontWeight: 700, cursor: "pointer" }}>
        {t("student.homework.version_label", { number: version.version })}
      </summary>
      {version.submittedAt && (
        <p className="muted small">{t("student.homework.locked_note", { submitted_at: recorded(version.submittedAt) })}</p>
      )}
      <LockedFiles files={version.files} label={`Files for try ${version.version}`} />
    </details>
  );
}

export function StatusBadge({ overdue }: { overdue: boolean }) {
  return overdue ? (
    <Badge tone="bad" icon="alert">
      Overdue
    </Badge>
  ) : (
    <Badge tone="neutral" icon="edit">
      Not handed in yet
    </Badge>
  );
}
