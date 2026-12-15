import { StateBox } from "@/components/ui/feedback";
import { ButtonLink } from "@/components/ui/button";
import { PageHead } from "@/components/ui/page-head";
import { GroupForm } from "@/features/groups/components/group-form";
import { listLabels } from "@/features/groups/queries";
import { labelTexts } from "@/features/groups/texts";
import { requireRole } from "@/lib/auth/session";
import { t } from "@/lib/copy";

export default async function NewGroupPage() {
  await requireRole("admin");
  const { subjects, classes } = await listLabels();
  const usable = subjects.some((s) => !s.archived) && classes.some((c) => !c.archived);
  return (
    <div className="page">
      <PageHead title={t("agroups.form.create_title")} back={{ href: "/admin/groups", label: t("agroups.title") }} />
      {usable ? (
        <GroupForm mode="create" subjects={subjects} classes={classes} />
      ) : (
        <StateBox icon="info" title={labelTexts.noOptions}>
          <ButtonLink href="/admin/groups/labels">{labelTexts.manageLabels}</ButtonLink>
        </StateBox>
      )}
    </div>
  );
}
