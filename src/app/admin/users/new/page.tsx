import { PageHead } from "@/components/ui/page-head";
import { CreateUserForm } from "@/features/users/components/create-user-form";
import { listPlacements } from "@/features/users/queries";
import { requireRole } from "@/lib/auth/session";
import { t } from "@/lib/copy";

export default async function NewUserPage() {
  await requireRole("admin");
  const placements = await listPlacements();
  return (
    <div className="page">
      <PageHead title={t("admin.users.create_title")} back={{ href: "/admin/users", label: "Users" }} />
      <CreateUserForm placements={placements} />
    </div>
  );
}
