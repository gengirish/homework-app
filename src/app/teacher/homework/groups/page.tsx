import { ButtonLink } from "@/components/ui/button";
import { Alert, StateBox } from "@/components/ui/feedback";
import { Icon } from "@/components/ui/icon";
import { PageHead } from "@/components/ui/page-head";
import { groupSize, studentCount } from "@/features/homework/choices";
import { getTeachingContext } from "@/features/homework/queries";
import { requireRole } from "@/lib/auth/session";
import { t } from "@/lib/copy";

export default async function GroupsPage({ searchParams }: PageProps<"/teacher/homework/groups">) {
  const account = await requireRole("teacher");
  const params = await searchParams;
  const context = await getTeachingContext(account.id);
  const subjectName = new Map(context.subjects.map((subject) => [subject.id, subject.name]));
  const groups = [...context.groups].sort((a, b) => a.name.localeCompare(b.name));

  return (
    <div className="page">
      <PageHead
        title="My groups"
        back={{ href: "/teacher/homework", label: "My homework" }}
        intro="A group is some of your students for one subject. You can give homework to a group."
        actions={
          <ButtonLink href="/teacher/homework/groups/new">
            <Icon name="plus" />
            Make a new group
          </ButtonLink>
        }
      />
      {params.saved === "1" && <Alert tone="ok" title={t("teacher.homework_create.group_saved")} />}
      {params.removed === "1" && <Alert tone="ok" title="The group is removed." />}
      {groups.length === 0 ? (
        <StateBox icon="users" title="No groups yet" text="You have not made a group yet." />
      ) : (
        <ul className="list" aria-label="Groups">
          {groups.map((group) => (
            <li className="item" key={group.id}>
              <div className="row between">
                <div>
                  <p className="item-title">{group.name}</p>
                  <p className="item-meta">
                    {subjectName.get(group.subjectId) ?? "Subject"} · {studentCount(groupSize(group, context.people))}
                  </p>
                </div>
                <ButtonLink small variant="secondary" href={`/teacher/homework/groups/${group.id}`}>
                  Edit
                  <span className="visually-hidden"> {group.name}</span>
                </ButtonLink>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
