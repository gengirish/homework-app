import { notFound } from "next/navigation";

import { PageHead } from "@/components/ui/page-head";
import { EmailChangeForm } from "@/features/users/components/email-change-form";
import { getUserDetail } from "@/features/users/queries";
import { requireRole } from "@/lib/auth/session";
import { id } from "@/lib/contracts/fields";
import { t } from "@/lib/copy";

export default async function ChangeEmailPage({ params }: PageProps<"/admin/users/[id]/email">) {
  await requireRole("admin");
  const userId = id.safeParse((await params).id);
  if (!userId.success) notFound();
  const user = await getUserDetail(userId.data);
  if (!user) notFound();
  return (
    <div className="page">
      <PageHead
        title={t("admin.users.email_change_title")}
        intro={t("admin.users.email_change_help", { name: user.fullName })}
        back={{ href: `/admin/users/${user.id}`, label: user.fullName }}
      />
      <EmailChangeForm userId={user.id} name={user.fullName} />
    </div>
  );
}
