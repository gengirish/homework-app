import { notFound } from "next/navigation";

import { PageHead } from "@/components/ui/page-head";
import { RemoveForm } from "@/features/submissions/components/remove-form";
import { getHomeworkPage, parseHomeworkId } from "@/features/submissions/queries";
import { id } from "@/lib/contracts/fields";
import { requireRole } from "@/lib/auth/session";
import { t } from "@/lib/copy";

export default async function RemoveFilePage({
  params,
}: PageProps<"/student/homework/[homeworkId]/remove/[fileId]">) {
  const account = await requireRole("student");
  const { homeworkId: rawHomework, fileId: rawFile } = await params;
  const homeworkId = parseHomeworkId(rawHomework);
  const fileId = id.safeParse(rawFile);
  if (!fileId.success) notFound();

  const view = await getHomeworkPage(homeworkId, account.id, { open: false });
  // Only a file in the open draft can be removed: anything else is the same as not there.
  const file = view.editable ? view.current.files.find((f) => f.id === fileId.data) : undefined;
  if (!file) notFound();

  const pagePath = `/student/homework/${homeworkId}`;
  return (
    <div className="page">
      <PageHead title={t("student.homework.file_remove_confirm")} intro={file.label} back={{ href: pagePath, label: t("common.back") }} />
      <div className="card">
        <RemoveForm homeworkId={homeworkId} fileId={fileId.data} />
      </div>
    </div>
  );
}
