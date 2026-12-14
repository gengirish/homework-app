import { notFound, redirect } from "next/navigation";

import { Alert } from "@/components/ui/feedback";
import { PageHead } from "@/components/ui/page-head";
import { OpenFileButton } from "@/features/files/components/open-file-button";
import { formatSize } from "@/features/files/size";
import { uuidOf } from "@/features/homework/params";
import { getHomework, getTargetNames } from "@/features/homework/queries";
import { targetSummary } from "@/features/homework/target-text";
import { requireRole } from "@/lib/auth/session";
import { t } from "@/lib/copy";
import { formatDateTime } from "@/lib/format";

/** A published homework, read only. Nothing here can change it. */
export default async function HomeworkPage({ params }: PageProps<"/teacher/homework/[homeworkId]">) {
  const account = await requireRole("teacher");
  const homeworkId = uuidOf((await params).homeworkId);
  const homework = homeworkId ? await getHomework(homeworkId, account.id) : null;
  if (!homework) notFound();
  if (homework.status === "draft") {
    // Only the author can see a draft, but be sure before sending anyone to the form.
    if (!homework.isAuthor) notFound();
    redirect(`/teacher/homework/${homework.id}/edit`);
  }

  const who = targetSummary(homework.targets, await getTargetNames());
  const counts = homework.counts;

  return (
    <div className="page">
      <PageHead title={homework.title} back={{ href: "/teacher/homework", label: "My homework" }} />
      <div className="card">
        <dl className="dl">
          <div>
            <dt>Subject</dt>
            <dd>{homework.subjectName}</dd>
          </div>
          <div>
            <dt>Deadline</dt>
            <dd>{homework.deadline ? `${formatDateTime(homework.deadline)} (India time)` : "Not set"}</dd>
          </div>
          <div>
            <dt>Maximum marks</dt>
            <dd>{homework.maxMarks ?? "Not set"}</dd>
          </div>
          {who && (
            <div>
              <dt>Given to</dt>
              <dd>{who}</dd>
            </div>
          )}
          {counts && (
            <>
              <div>
                <dt>Students</dt>
                <dd>{counts.recipients}</dd>
              </div>
              <div>
                <dt>Handed in</dt>
                <dd>{counts.handedIn}</dd>
              </div>
              <div>
                <dt>Waiting for evaluation</dt>
                <dd>{counts.waiting}</dd>
              </div>
              <div>
                <dt>Handed in late</dt>
                <dd>{counts.late}</dd>
              </div>
            </>
          )}
        </dl>
      </div>

      <div className="card">
        <h2>Instructions</h2>
        {homework.instructions ? (
          <p style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>{homework.instructions}</p>
        ) : (
          <p className="muted">No instructions were written.</p>
        )}
      </div>

      {homework.hasPdf && (
        <div className="card">
          <h2>Worksheet</h2>
          <p className="muted">
            Worksheet (PDF){homework.pdfSize ? `, ${formatSize(homework.pdfSize)}` : ""}
          </p>
          <OpenFileButton file={{ kind: "homework_pdf", id: homework.id }} variant="secondary">
            Open the worksheet
          </OpenFileButton>
        </div>
      )}

      <Alert tone="info" title="You cannot edit this homework">
        <p>{t("teacher.homework_list.published_locked_note")}</p>
      </Alert>
    </div>
  );
}
