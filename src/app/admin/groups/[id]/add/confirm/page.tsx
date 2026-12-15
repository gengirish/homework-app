import { notFound, redirect } from "next/navigation";
import { z } from "zod";

import { Alert } from "@/components/ui/feedback";
import { PageHead } from "@/components/ui/page-head";
import { AddConfirmForm } from "@/features/groups/components/add-confirm-form";
import { getGroup, offerParents } from "@/features/groups/queries";
import { labelTexts } from "@/features/groups/texts";
import { requireRole } from "@/lib/auth/session";
import { GROUP_MAX_MEMBERS } from "@/lib/contracts/groups";
import { id as uuid } from "@/lib/contracts/fields";
import { t } from "@/lib/copy";

const picked = z.array(uuid).max(GROUP_MAX_MEMBERS);

export default async function ConfirmAddPage({ params, searchParams }: PageProps<"/admin/groups/[id]/add/confirm">) {
  await requireRole("admin");
  const { id } = await params;
  const query = await searchParams;
  const group = await getGroup(id);
  if (!group) notFound();
  if (group.archived) redirect(`/admin/groups/${group.id}/add`);
  const raw = query.p === undefined ? [] : Array.isArray(query.p) ? query.p : [query.p];
  const parsed = picked.safeParse(raw);
  const { chosen, parents } = parsed.success ? await offerParents(group.id, parsed.data) : { chosen: [], parents: [] };
  if (chosen.length === 0) redirect(`/admin/groups/${group.id}/add`);

  return (
    <div className="page">
      <PageHead
        title={t("agroups.members.add")}
        intro={group.name}
        back={{ href: `/admin/groups/${group.id}/add`, label: labelTexts.peopleTitle }}
      />
      {!parsed.success && <Alert tone="bad">{labelTexts.nobodyChosen}</Alert>}
      <AddConfirmForm groupId={group.id} chosen={chosen} parents={parents} />
    </div>
  );
}
