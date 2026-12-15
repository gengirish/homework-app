import { notFound } from "next/navigation";
import { z } from "zod";

import { PageHead } from "@/components/ui/page-head";
import { requireRole } from "@/lib/auth/session";
import { t } from "@/lib/copy";
import { StatusForm } from "@/features/users/components/status-form";
import { getPerson } from "@/features/users/queries";
import { canManage, isSelf } from "@/features/users/rules";

const target = z.enum(["suspended", "deactivated", "active"]);
const titles = {
  suspended: "people.suspend.title",
  deactivated: "people.deactivate.title",
  active: "people.reactivate.title",
} as const;

/** Confirms Suspend, Deactivate or Switch back on. Never a pop-up (F2). */
export default async function StatusPage({ params, searchParams }: PageProps<"/admin/people/[id]/status">) {
  const account = await requireRole("admin");
  const { id } = await params;
  const to = target.safeParse((await searchParams).to);
  const person = await getPerson(id);
  if (!person || !to.success || to.data === person.status || isSelf(account, person) || !canManage(account, person)) notFound();

  return (
    <div className="page">
      <PageHead
        title={t(titles[to.data], { name: person.display_name })}
        back={{ href: `/admin/people/${id}`, label: t("common.back") }}
      />
      <StatusForm personId={id} status={to.data} name={person.display_name} />
    </div>
  );
}
