import { notFound } from "next/navigation";

import { Alert } from "@/components/ui/feedback";
import { PageHead } from "@/components/ui/page-head";
import { requireRole } from "@/lib/auth/session";
import { t } from "@/lib/copy";
import { ResetForm } from "@/features/users/components/reset-form";
import { getPerson } from "@/features/users/queries";
import { suggestAdminPassword, suggestPassword } from "@/features/users/password";
import { canManage, isSelf } from "@/features/users/rules";

export default async function ResetPage({ params }: PageProps<"/admin/people/[id]/reset">) {
  const account = await requireRole("admin");
  const { id } = await params;
  const person = await getPerson(id);
  if (!person || !canManage(account, person)) notFound();

  const back = { href: `/admin/people/${id}`, label: t("common.back") };
  if (isSelf(account, person)) {
    return (
      <div className="page">
        <PageHead title={t("people.reset.title", { name: person.display_name })} back={back} />
        <Alert tone="info">{t("people.reset.err_own")}</Alert>
      </div>
    );
  }
  const isAdmin = person.role === "admin";
  return (
    <div className="page">
      <PageHead title={t("people.reset.title", { name: person.display_name })} back={back} />
      <ResetForm
        personId={id}
        name={person.display_name}
        isAdmin={isAdmin}
        suggestion={isAdmin ? suggestAdminPassword() : suggestPassword()}
      />
    </div>
  );
}
