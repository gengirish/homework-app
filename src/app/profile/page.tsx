import type { Metadata } from "next";

import { PageHead } from "@/components/ui/page-head";
import { ChangePasswordForm } from "@/features/auth/components/change-password-form";
import { roleLabel } from "@/features/auth/role-label";
import { homePath, requireRole } from "@/lib/auth/session";
import { t } from "@/lib/copy";

export const metadata: Metadata = { title: "Your profile" };

/** Everything here is the person's own. Their login number is shown to them and to nobody else (R1.16). */
export default async function ProfilePage() {
  const account = await requireRole();

  return (
    <>
      <PageHead title="Your profile" back={{ href: homePath[account.role], label: t("common.back") }} />
      <section className="card" aria-labelledby="profile-details">
        <h2 id="profile-details">Your details</h2>
        <dl className="dl">
          <div>
            <dt>Full name</dt>
            <dd>{account.full_name}</dd>
          </div>
          <div>
            <dt>Name shown in groups</dt>
            <dd>{account.display_name}</dd>
          </div>
          <div>
            <dt>Role</dt>
            <dd>{roleLabel(account)}</dd>
          </div>
          <div>
            <dt>Login number</dt>
            <dd>{account.login_id}</dd>
          </div>
        </dl>
      </section>
      <section className="card" aria-labelledby="profile-password">
        <h2 id="profile-password">{t("groups.menu.password")}</h2>
        <ChangePasswordForm />
      </section>
    </>
  );
}
