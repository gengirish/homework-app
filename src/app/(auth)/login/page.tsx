import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { AuthFrame } from "@/components/shell/auth-frame";
import { Alert } from "@/components/ui/feedback";
import { SignInForm } from "@/features/auth/components/sign-in-form";
import { safeNextPath } from "@/features/auth/safe-next";
import { getAccount, homePath } from "@/lib/auth/session";
import { t } from "@/lib/copy";

export const metadata: Metadata = { title: "Sign in" };

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const params = await searchParams;

  // Someone who can already use the app has no need of this page.
  const account = await getAccount();
  if (account && account.status === "active" && !account.must_change_password) {
    redirect(homePath[account.role]);
  }

  const next = safeNextPath(typeof params.next === "string" ? params.next : undefined);

  return (
    <AuthFrame title={t("auth.login.title")}>
      {params["signed-out"] === "1" && (
        <Alert tone="info">
          <p>{t("common.sign_out_done")}</p>
        </Alert>
      )}
      {params["password-saved"] === "1" && (
        <Alert tone="ok">
          <p>{t("auth.reset.new_success")}</p>
        </Alert>
      )}
      <SignInForm next={next} />
      <p className="muted small text-center">{t("auth.login.no_signup")}</p>
    </AuthFrame>
  );
}
