import { requireRole } from "@/lib/auth/session";
import { PageHead } from "@/components/ui/page-head";
import { t } from "@/lib/copy";
import { CreatePerson } from "@/features/users/components/create-person-form";
import { countryOptions } from "@/features/users/format";
import { getPeople } from "@/features/users/queries";
import { suggestPassword } from "@/features/users/password";

export default async function NewPersonPage() {
  const account = await requireRole("admin");
  const people = await getPeople();
  const students = people
    .filter((person) => person.role === "student" && person.status === "active")
    .map((person) => ({ id: person.person_id, name: person.full_name }));
  return (
    <div className="page">
      <PageHead title={t("people.form.create_title")} back={{ href: "/admin/people", label: t("people.title") }} />
      <CreatePerson countries={countryOptions()} students={students} isLead={account.is_lead} suggestion={suggestPassword()} />
    </div>
  );
}
