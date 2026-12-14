import { StateBox } from "@/components/ui/feedback";
import { PageHead } from "@/components/ui/page-head";
import { HomeworkForm } from "@/features/homework/components/homework-form";
import { blankInitial } from "@/features/homework/initial";
import { getTeachingContext } from "@/features/homework/queries";
import { getUploadLimits } from "@/features/files/queries";
import { requireRole } from "@/lib/auth/session";
import { t } from "@/lib/copy";

export default async function NewHomeworkPage() {
  const account = await requireRole("teacher");
  const [context, limits] = await Promise.all([getTeachingContext(account.id), getUploadLimits()]);
  const back = { href: "/teacher/homework", label: "My homework" };

  if (context.subjects.length === 0) {
    return (
      <div className="page">
        <PageHead title="New homework" back={back} />
        <StateBox icon="users" title="You have no classes yet" text={t("teacher.homework_create.target_empty")} />
      </div>
    );
  }
  return (
    <div className="page">
      <PageHead title="New homework" back={back} />
      <HomeworkForm
        mode="new"
        context={context}
        limits={limits}
        initial={blankInitial(context.subjects[0].id)}
      />
    </div>
  );
}
