import { notFound, redirect } from "next/navigation";

import { PageHead } from "@/components/ui/page-head";
import { DeleteForm } from "@/features/homework/components/delete-form";
import { uuidOf } from "@/features/homework/params";
import { getHomework } from "@/features/homework/queries";
import { requireRole } from "@/lib/auth/session";
import { t } from "@/lib/copy";

export default async function DeleteDraftPage({ params }: PageProps<"/teacher/homework/[homeworkId]/delete">) {
  const account = await requireRole("teacher");
  const homeworkId = uuidOf((await params).homeworkId);
  const draft = homeworkId ? await getHomework(homeworkId, account.id) : null;
  if (!draft || !draft.isAuthor) notFound();
  if (draft.status === "published") redirect(`/teacher/homework/${draft.id}`);

  return (
    <div className="page">
      <PageHead title="Delete this draft" back={{ href: `/teacher/homework/${draft.id}/edit`, label: "Back to the draft" }} />
      <div className="card">
        <p className="item-title">{draft.title}</p>
        <p>{t("teacher.homework_list.delete_draft_confirm")}</p>
        <DeleteForm homeworkId={draft.id} />
      </div>
    </div>
  );
}
