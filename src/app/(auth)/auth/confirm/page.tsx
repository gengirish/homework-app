import type { Metadata } from "next";

import { AuthFrame } from "@/components/shell/auth-frame";
import { LinkPasswordForm } from "@/features/auth/components/link-password-form";
import { LinkProblem } from "@/features/auth/components/link-problem";
import { t } from "@/lib/copy";

// The token is in the address, so the browser must not pass it on to anything the page loads.
export const metadata: Metadata = { title: "Choose a password", referrer: "no-referrer" };

/**
 * Opening this page does not use the token: mail scanners open links in advance (F4). The token is
 * used only when the form is sent.
 */
export default async function ConfirmPage({ searchParams }: PageProps<"/auth/confirm">) {
  const params = await searchParams;
  const type = params.type === "invite" || params.type === "recovery" ? params.type : null;
  const tokenHash = typeof params.token_hash === "string" ? params.token_hash : "";

  if (!type || !tokenHash || tokenHash.length > 512) {
    return (
      <AuthFrame title="Reset link problem">
        <LinkProblem type={type ?? "recovery"} />
      </AuthFrame>
    );
  }

  return (
    <AuthFrame title={type === "invite" ? t("auth.invite.title") : t("auth.reset.new_title")}>
      <LinkPasswordForm tokenHash={tokenHash} type={type} />
    </AuthFrame>
  );
}
