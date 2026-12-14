import { notFound } from "next/navigation";

import { Alert } from "@/components/ui/feedback";
import { PageHead } from "@/components/ui/page-head";
import { StatusForm } from "@/features/users/components/status-form";
import { getUserDetail } from "@/features/users/queries";
import { requireRole } from "@/lib/auth/session";
import { id } from "@/lib/contracts/fields";
import { t } from "@/lib/copy";

export default async function CloseUserPage({ params }: PageProps<"/admin/users/[id]/close">) {
  await requireRole("admin");
  const userId = id.safeParse((await params).id);
  if (!userId.success) notFound();
  const user = await getUserDetail(userId.data);
  if (!user) notFound();
  return (
    <div className="page">
      <PageHead
        title={`Close the account for ${user.fullName}?`}
        back={{ href: `/admin/users/${user.id}`, label: user.fullName }}
      />
      <Alert tone="warn" title={`${user.firstName} loses access at once`}>
        <p>{t("admin.users.deactivate_confirm", { name: user.fullName })}</p>
      </Alert>
      <StatusForm userId={user.id} status="deactivated" buttonText="Close account" />
    </div>
  );
}
