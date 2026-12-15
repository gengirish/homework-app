import { notFound, redirect } from "next/navigation";

import { PageHead } from "@/components/ui/page-head";
import { RestoreForm } from "@/features/groups/components/archive-forms";
import { getGroup } from "@/features/groups/queries";
import { requireRole } from "@/lib/auth/session";
import { t } from "@/lib/copy";

export default async function RestoreGroupPage({ params }: PageProps<"/admin/groups/[id]/restore">) {
  await requireRole("admin");
  const { id } = await params;
  const group = await getGroup(id);
  if (!group) notFound();
  if (!group.archived) redirect(`/admin/groups/${group.id}`);
  return (
    <div className="page">
      <PageHead
        title={t("agroups.restore.title", { group: group.name })}
        back={{ href: `/admin/groups/${group.id}`, label: group.name }}
      />
      <RestoreForm groupId={group.id} groupName={group.name} />
    </div>
  );
}
