import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { AuthFrame } from "@/components/shell/auth-frame";
import { SubmitButton } from "@/components/ui/button";
import { StateBox } from "@/components/ui/feedback";
import { signOut } from "@/features/auth/sign-out";
import { getAccount, homePath } from "@/lib/auth/session";
import { t } from "@/lib/copy";

export const metadata: Metadata = { title: t("signin.account_paused.title") };

/** Where a paused or closed account lands, with a valid session but no access to anything else. */
export default async function AccountPausedPage() {
  const account = await getAccount();
  if (!account) redirect("/login");
  if (account.status === "active") redirect(homePath[account.role]);

  const suspended = account.status === "suspended";
  return (
    <AuthFrame>
      <StateBox
        icon="lock"
        heading="h1"
        title={suspended ? t("signin.account_paused.title") : "This account is closed"}
        text={suspended ? t("err.account_suspended") : t("err.account_deactivated")}
      >
        <form action={signOut}>
          <SubmitButton variant="secondary">{t("common.sign_out")}</SubmitButton>
        </form>
      </StateBox>
    </AuthFrame>
  );
}
