import { notFound } from "next/navigation";

import { PageHead } from "@/components/ui/page-head";
import { GroupForm } from "@/features/homework/components/group-form";
import { uuidOf } from "@/features/homework/params";
import { getGroup, getTeachingContext } from "@/features/homework/queries";
import { requireRole } from "@/lib/auth/session";

export default async function EditGroupPage({ params }: PageProps<"/teacher/homework/groups/[groupId]">) {
  const account = await requireRole("teacher");
  const groupId = uuidOf((await params).groupId);
  const group = groupId ? await getGroup(groupId) : null;
  if (!group || group.archived) notFound();
  const context = await getTeachingContext(account.id);

  return (
    <div className="page">
      <PageHead title="Edit group" back={{ href: "/teacher/homework/groups", label: "My groups" }} />
      <GroupForm people={context.people} subjects={context.subjects} group={group} />
    </div>
  );
}
