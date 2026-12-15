import { notFound, redirect } from "next/navigation";

import { ButtonLink } from "@/components/ui/button";
import { Alert } from "@/components/ui/feedback";
import { PageHead } from "@/components/ui/page-head";
import { formatSize } from "@/features/files/size";
import { PublishButton } from "@/features/homework/components/publish-button";
import { missingWords } from "@/features/homework/errors";
import { uuidOf } from "@/features/homework/params";
import { getAudience, getHomework, getTargetNames, type HomeworkDetail } from "@/features/homework/queries";
import { studentCount } from "@/features/homework/choices";
import { targetSummary } from "@/features/homework/target-text";
import { requireRole } from "@/lib/auth/session";
import { t } from "@/lib/copy";
import { formatDateTime } from "@/lib/format";

/** Names the database uses (`incomplete:pdf,deadline,...`) for what a draft still lacks. */
function missingOf(draft: HomeworkDetail): string[] {
  return [
    !draft.hasPdf && "pdf",
    !draft.deadline && "deadline",
    draft.maxMarks === null && "max_marks",
    draft.targets.length === 0 && "targets",
  ].filter((name): name is string => Boolean(name));
}

export default async function PublishPage({ params }: PageProps<"/teacher/homework/[homeworkId]/publish">) {
  const account = await requireRole("teacher");
  const homeworkId = uuidOf((await params).homeworkId);
  // Everything is read again from the database: nothing from the form is trusted here.
  const draft = homeworkId ? await getHomework(homeworkId, account.id) : null;
  if (!draft || !draft.isAuthor) notFound();
  if (draft.status === "published") redirect(`/teacher/homework/${draft.id}`);

  const editHref = `/teacher/homework/${draft.id}/edit`;
  const back = { href: editHref, label: "Back to edit" };
  const missing = missingOf(draft);

  if (missing.length > 0) {
    return (
      <div className="page">
        <PageHead title="Check before you publish" back={back} />
        <Alert tone="warn" title="This homework is not ready to publish">
          <p>{t("teacher.homework_create.error_incomplete", { fields: missingWords(missing) })}</p>
        </Alert>
        <div className="actions">
          <ButtonLink href={editHref}>Back to edit</ButtonLink>
        </div>
      </div>
    );
  }

  const audience = await getAudience(draft.id);
  if (audience === null) notFound();
  if (audience === 0) {
    return (
      <div className="page">
        <PageHead title="Check before you publish" back={back} />
        <Alert tone="bad" title="Nobody would get this homework">
          <p>{t("teacher.homework_create.error_no_recipients")}</p>
        </Alert>
        <div className="actions">
          <ButtonLink href={editHref}>Back to edit</ButtonLink>
        </div>
      </div>
    );
  }

  const who = targetSummary(draft.targets, await getTargetNames());
  return (
    <div className="page">
      <PageHead title="Check before you publish" back={back} />
      <div className="card">
        <dl className="dl">
          <div>
            <dt>Title</dt>
            <dd>{draft.title}</dd>
          </div>
          <div>
            <dt>Subject</dt>
            <dd>{draft.subjectName}</dd>
          </div>
          <div>
            <dt>Deadline</dt>
            <dd>{draft.deadline ? `${formatDateTime(draft.deadline)} (India time)` : ""}</dd>
          </div>
          <div>
            <dt>Maximum marks</dt>
            <dd>{draft.maxMarks}</dd>
          </div>
          <div>
            <dt>Worksheet</dt>
            <dd>Worksheet (PDF){draft.pdfSize ? `, ${formatSize(draft.pdfSize)}` : ""}</dd>
          </div>
          <div>
            <dt>Goes to</dt>
            <dd>{[who, studentCount(audience)].filter(Boolean).join(", ")}</dd>
          </div>
        </dl>
      </div>
      <Alert tone="warn" title="You cannot take this back">
        <p>{t("teacher.homework_create.publish_warning_locked")} If you find a mistake, publish a new homework and tell your students in chat. Please check the title, the deadline, the PDF and who it goes to.</p>
      </Alert>
      <Alert tone="info" title="What happens when you publish">
        <p>
          Students see it in their app straight away. Each student can hand in once; after that their work is locked
          until you send it back.
        </p>
      </Alert>
      <PublishButton homeworkId={draft.id} count={audience} />
    </div>
  );
}
