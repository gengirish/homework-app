import { notFound } from "next/navigation";

import { ButtonLink } from "@/components/ui/button";
import { Alert, StateBox } from "@/components/ui/feedback";
import { PageHead } from "@/components/ui/page-head";
import { PeoplePicker } from "@/features/groups/components/people-picker";
import { getGroup, listPickable } from "@/features/groups/queries";
import { labelTexts } from "@/features/groups/texts";
import { requireRole } from "@/lib/auth/session";
import { t } from "@/lib/copy";

export default async function AddPeoplePage({ params, searchParams }: PageProps<"/admin/groups/[id]/add">) {
  await requireRole("admin");
  const { id } = await params;
  const query = await searchParams;
  const group = await getGroup(id);
  if (!group) notFound();
  const back = { href: `/admin/groups/${group.id}`, label: group.name };

  if (group.archived) {
    return (
      <div className="page">
        <PageHead title={t("agroups.members.add")} back={back} />
        <StateBox icon="file" title={t("agroups.members.add_err_archived")}>
          <ButtonLink href={`/admin/groups/${group.id}/restore`}>{t("agroups.restore.button")}</ButtonLink>
        </StateBox>
      </div>
    );
  }
  const people = await listPickable(group.id);
  const available = people.filter((person) => !person.inGroup);
  return (
    <div className="page">
      <PageHead title={t("agroups.members.add")} intro={group.name} back={back} />
      {query.done === "created" && <Alert tone="ok">{t("agroups.form.created", { group: group.name })}</Alert>}
      {available.length === 0 ? (
        <StateBox icon="users" title={labelTexts.nothingToPick} />
      ) : (
        <PeoplePicker groupId={group.id} people={people} />
      )}
    </div>
  );
}
