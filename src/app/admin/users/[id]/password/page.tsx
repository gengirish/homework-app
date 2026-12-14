import { notFound } from "next/navigation";

import { PageHead } from "@/components/ui/page-head";
import { TemporaryPasswordForm } from "@/features/users/components/temporary-password-form";
import { getUserDetail } from "@/features/users/queries";
import { requireRole } from "@/lib/auth/session";
import { id } from "@/lib/contracts/fields";
import { t } from "@/lib/copy";

export default async function TemporaryPasswordPage({ params }: PageProps<"/admin/users/[id]/password">) {
  const me = await requireRole("admin");
  const userId = id.safeParse((await params).id);
  if (!userId.success || userId.data === me.id) notFound();
  const user = await getUserDetail(userId.data);
  if (!user) notFound();
  return (
    <div className="page">
      <PageHead
        title={t("admin.users.temp_password_title")}
        intro={t("admin.users.temp_password_help", { name: user.fullName })}
        back={{ href: `/admin/users/${user.id}`, label: user.fullName }}
      />
      <TemporaryPasswordForm userId={user.id} name={user.fullName} cannotReceiveMail={!user.emailDeliverable} />
    </div>
  );
}
