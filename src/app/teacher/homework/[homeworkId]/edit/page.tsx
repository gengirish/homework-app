import { notFound, redirect } from "next/navigation";

import { ButtonLink } from "@/components/ui/button";
import { PageHead } from "@/components/ui/page-head";
import { HomeworkForm } from "@/features/homework/components/homework-form";
import { initialFor } from "@/features/homework/initial";
import { first, uuidOf } from "@/features/homework/params";
import { getHomework, getTeachingContext } from "@/features/homework/queries";
import { getUploadLimits } from "@/features/files/queries";
import { requireRole } from "@/lib/auth/session";
import { t } from "@/lib/copy";

export default async function EditHomeworkPage({
  params,
  searchParams,
}: PageProps<"/teacher/homework/[homeworkId]/edit">) {
  const account = await requireRole("teacher");
  const homeworkId = uuidOf((await params).homeworkId);
  const draft = homeworkId ? await getHomework(homeworkId, account.id) : null;
  if (!draft || !draft.isAuthor) notFound();
  if (draft.status === "published") redirect(`/teacher/homework/${draft.id}`);

  const [context, limits] = await Promise.all([getTeachingContext(account.id, draft.subjectId), getUploadLimits()]);
  const saved = first((await searchParams).saved) === "1";

  return (
    <div className="page">
      <PageHead
        title="Edit draft"
        back={{ href: "/teacher/homework?show=drafts", label: "My homework" }}
        actions={
          <ButtonLink variant="secondary" href={`/teacher/homework/${draft.id}/delete`}>
            Delete this draft
          </ButtonLink>
        }
      />
      <HomeworkForm
        mode="edit"
        context={context}
        limits={limits}
        initial={initialFor(draft, context)}
        notice={saved ? t("teacher.homework_create.draft_saved") : undefined}
      />
    </div>
  );
}
