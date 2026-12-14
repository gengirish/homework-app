import { redirect } from "next/navigation";

import { Alert } from "@/components/ui/feedback";
import { PageHead } from "@/components/ui/page-head";
import { HandInForm } from "@/features/submissions/components/hand-in-form";
import { LockedFilesPlain } from "@/features/submissions/components/hand-in-files";
import { getHomeworkPage, parseHomeworkId } from "@/features/submissions/queries";
import { requireRole } from "@/lib/auth/session";
import { t } from "@/lib/copy";
import { formatDateTime } from "@/lib/format";

export default async function HandInPage({ params }: PageProps<"/student/homework/[homeworkId]/hand-in">) {
  const account = await requireRole("student");
  const homeworkId = parseHomeworkId((await params).homeworkId);
  const pagePath = `/student/homework/${homeworkId}`;
  const view = await getHomeworkPage(homeworkId, account.id, { open: false });
  // Nothing to hand in: no open draft, or no files in it.
  if (!view.editable || view.current.files.length === 0) redirect(pagePath);

  const count = view.current.files.length;
  const late = view.overdue;
  return (
    <div className="page">
      <PageHead title="Hand in your work?" back={{ href: pagePath, label: t("common.back") }} />
      <Alert tone="warn" title="Once you hand in, you cannot change it">
        <p>
          {late
            ? t("student.homework.submit_confirm_late", { deadline: formatDateTime(view.dueAt) })
            : count === 1
              ? t("student.homework.submit_confirm_one")
              : t("student.homework.submit_confirm", { count })}
        </p>
      </Alert>
      <div className="card">
        <h2>
          You are handing in {count} {count === 1 ? "file" : "files"}
        </h2>
        <LockedFilesPlain files={view.current.files} />
        <p className="hint">The time is recorded by the school&apos;s server, not your phone.</p>
        <HandInForm submissionId={view.current.id} pagePath={pagePath} />
      </div>
    </div>
  );
}
