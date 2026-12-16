import { notFound } from "next/navigation";

import { PageHead } from "@/components/ui/page-head";
import { getGroup, isId } from "@/features/groups/queries";
import { ExportForm } from "@/features/moderation/components/export-form";
import { requireRole } from "@/lib/auth/session";
import { t } from "@/lib/copy";

export default async function ExportPage({ params }: PageProps<"/admin/groups/[id]/export">) {
  await requireRole("admin");
  const { id } = await params;
  if (!isId(id)) notFound();
  const group = await getGroup(id);
  if (!group) notFound();
  return (
    <div className="page">
      <PageHead
        title={t("history.export.title", { group: group.name })}
        back={{ href: `/admin/groups/${group.id}/history`, label: t("history.title", { group: group.name }) }}
      />
      <ExportForm groupId={group.id} />
    </div>
  );
}
