import { notFound, redirect } from "next/navigation";

import { PageHead } from "@/components/ui/page-head";
import { RemoveForm } from "@/features/groups/components/remove-form";
import { getGroup, removalOffer } from "@/features/groups/queries";
import { requireRole } from "@/lib/auth/session";
import { t } from "@/lib/copy";

export default async function RemoveMemberPage({
  params,
}: PageProps<"/admin/groups/[id]/remove/[personId]">) {
  await requireRole("admin");
  const { id, personId } = await params;
  const group = await getGroup(id);
  if (!group) notFound();
  const offer = await removalOffer(group.id, personId);
  // Already removed (say, in another tab): back to the list rather than an error.
  if (!offer) redirect(`/admin/groups/${group.id}`);
  return (
    <div className="page">
      <PageHead
        title={t("agroups.members.remove_title", { name: offer.person.name, group: group.name })}
        back={{ href: `/admin/groups/${group.id}`, label: group.name }}
      />
      <RemoveForm groupId={group.id} offer={offer} />
    </div>
  );
}
