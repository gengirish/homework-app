import { notFound } from "next/navigation";

import { PageHead } from "@/components/ui/page-head";
import { requireRole } from "@/lib/auth/session";
import { t } from "@/lib/copy";
import { LoginForm } from "@/features/users/components/login-form";
import { countryOptions, splitLogin } from "@/features/users/format";
import { getPerson } from "@/features/users/queries";
import { canManage } from "@/features/users/rules";

export default async function LoginChangePage({ params }: PageProps<"/admin/people/[id]/login">) {
  const account = await requireRole("admin");
  const { id } = await params;
  const person = await getPerson(id);
  if (!person || !canManage(account, person)) notFound();

  const { country, number } = splitLogin(person.phone, person.login_suffix);
  return (
    <div className="page">
      <PageHead
        title={`Change the mobile number for ${person.display_name}?`}
        back={{ href: `/admin/people/${id}`, label: t("common.back") }}
      />
      <LoginForm personId={id} name={person.display_name} countries={countryOptions()} country={country} number={number} />
    </div>
  );
}
