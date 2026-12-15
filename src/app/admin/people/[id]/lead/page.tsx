import { notFound } from "next/navigation";

import { PageHead } from "@/components/ui/page-head";
import { requireRole } from "@/lib/auth/session";
import { t } from "@/lib/copy";
import { LeadForm } from "@/features/users/components/lead-form";
import { getPerson } from "@/features/users/queries";
import { isSelf } from "@/features/users/rules";

/** Only a lead can make or remove a lead, and not for themselves. Anyone else gets the plain not-found page. */
export default async function LeadPage({ params }: PageProps<"/admin/people/[id]/lead">) {
  const account = await requireRole("admin");
  const { id } = await params;
  const person = await getPerson(id);
  if (!account.is_lead || !person || person.role !== "admin" || isSelf(account, person)) notFound();

  const makeLead = !person.is_lead;
  return (
    <div className="page">
      <PageHead
        title={makeLead ? `Make ${person.display_name} a lead?` : `Remove lead rights from ${person.display_name}?`}
        back={{ href: `/admin/people/${id}`, label: t("common.back") }}
      />
      <LeadForm personId={id} name={person.display_name} makeLead={makeLead} />
    </div>
  );
}
