import { PageHead } from "@/components/ui/page-head";
import { StateBox } from "@/components/ui/feedback";
import { LabelCreateForm, LabelRow } from "@/features/groups/components/label-forms";
import { listLabels } from "@/features/groups/queries";
import { labelTexts } from "@/features/groups/texts";
import { requireRole } from "@/lib/auth/session";
import { t } from "@/lib/copy";

export default async function LabelsPage() {
  await requireRole("admin");
  const { subjects, classes } = await listLabels();
  return (
    <div className="page">
      <PageHead
        title={labelTexts.labelsTitle}
        intro={labelTexts.labelsIntro}
        back={{ href: "/admin/groups", label: t("agroups.title") }}
      />
      <section aria-labelledby="subjects-h">
        <h2 id="subjects-h">{labelTexts.subjects}</h2>
        <LabelCreateForm kind="subject" />
        {subjects.length === 0 ? (
          <StateBox icon="book" title={labelTexts.noSubjects} />
        ) : (
          subjects.map((label) => <LabelRow key={label.id} kind="subject" label={label} />)
        )}
      </section>
      <section aria-labelledby="classes-h">
        <h2 id="classes-h">{labelTexts.classes}</h2>
        <LabelCreateForm kind="class" />
        {classes.length === 0 ? (
          <StateBox icon="users" title={labelTexts.noClasses} />
        ) : (
          classes.map((label) => <LabelRow key={label.id} kind="class" label={label} />)
        )}
      </section>
    </div>
  );
}
