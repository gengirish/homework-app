import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { AuthFrame } from "@/components/shell/auth-frame";
import { Alert } from "@/components/ui/feedback";
import { countryOptions } from "@/features/auth/countries";
import { SignInForm } from "@/features/auth/components/sign-in-form";
import { safeNextPath } from "@/features/auth/safe-next";
import { getAccount, homePath } from "@/lib/auth/session";
import { t } from "@/lib/copy";

export const metadata: Metadata = { title: t("signin.title") };

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const params = await searchParams;

  // Someone who is already signed in has no need of this page.
  const account = await getAccount();
  if (account) redirect(account.status === "active" ? homePath[account.role] : "/account-paused");

  const next = safeNextPath(typeof params.next === "string" ? params.next : undefined);

  return (
    <AuthFrame title={t("signin.title")}>
      {params["signed-out"] === "1" && (
        <Alert tone="info">
          <p>{t("common.sign_out_done")}</p>
        </Alert>
      )}
      {params["password-saved"] === "1" && (
        <Alert tone="ok">
          <p>{t("signin.change_password.success")}</p>
        </Alert>
      )}
      <p className="muted text-center">{t("signin.intro")}</p>
      <SignInForm next={next} countries={countryOptions()} />
      <div className="card">
        <h2>{t("signin.forgot.title")}</h2>
        <p>{t("signin.forgot.body")}</p>
        <p className="muted small">{t("signin.forgot.no_email")}</p>
        <p className="muted small">{t("signin.no_signup")}</p>
      </div>
    </AuthFrame>
  );
}
