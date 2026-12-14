import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { AuthFrame } from "@/components/shell/auth-frame";
import { ChangePasswordForm } from "@/features/auth/components/change-password-form";
import { getAccount, homePath } from "@/lib/auth/session";
import { t } from "@/lib/copy";

export const metadata: Metadata = { title: "Choose a new password" };

export default async function SetPasswordPage() {
  const account = await getAccount();
  if (!account) redirect("/login");
  if (account.status !== "active") redirect("/account-paused");
  if (!account.must_change_password) redirect(homePath[account.role]);

  return (
    <AuthFrame title={t("auth.force_change.title")}>
      <ChangePasswordForm mode="forced" />
    </AuthFrame>
  );
}
