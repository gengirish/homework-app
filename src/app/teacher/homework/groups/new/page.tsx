import { StateBox } from "@/components/ui/feedback";
import { PageHead } from "@/components/ui/page-head";
import { GroupForm } from "@/features/homework/components/group-form";
import { uuidOf } from "@/features/homework/params";
import { getTeachingContext } from "@/features/homework/queries";
import { requireRole } from "@/lib/auth/session";
import { t } from "@/lib/copy";

export default async function NewGroupPage({ searchParams }: PageProps<"/teacher/homework/groups/new">) {
  const account = await requireRole("teacher");
  const context = await getTeachingContext(account.id);
  const wanted = uuidOf((await searchParams).subject);
  const start = context.subjects.find((subject) => subject.id === wanted)?.id;
  const back = { href: "/teacher/homework/groups", label: "My groups" };

  if (context.subjects.length === 0) {
    return (
      <div className="page">
        <PageHead title={t("teacher.homework_create.group_create_title")} back={back} />
        <StateBox icon="users" title="You have no classes yet" text={t("teacher.homework_create.target_empty")} />
      </div>
    );
  }
  return (
    <div className="page">
      <PageHead title={t("teacher.homework_create.group_create_title")} back={back} />
      <GroupForm people={context.people} subjects={context.subjects} startSubjectId={start} />
    </div>
  );
}
