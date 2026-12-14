import { notFound } from "next/navigation";
import { z } from "zod";

import { ButtonLink } from "@/components/ui/button";
import { Alert } from "@/components/ui/feedback";
import { PageHead } from "@/components/ui/page-head";
import { ConsentForm } from "@/features/users/components/consent-form";
import { ContactsForm } from "@/features/users/components/contacts-form";
import { MailActions } from "@/features/users/components/mail-actions";
import { NamesForm } from "@/features/users/components/names-form";
import { ReactivateButton } from "@/features/users/components/reactivate-button";
import { StatusBadge } from "@/features/users/components/status-badge";
import { roleLabel } from "@/features/users/labels";
import { getUserDetail } from "@/features/users/queries";
import { extra } from "@/features/users/text";
import { requireRole } from "@/lib/auth/session";
import { id } from "@/lib/contracts/fields";
import { t } from "@/lib/copy";

const flash = z.enum(["suspended", "deactivated", "active"]).optional().catch(undefined);

export default async function UserPage({ params, searchParams }: PageProps<"/admin/users/[id]">) {
  const me = await requireRole("admin");
  const userId = id.safeParse((await params).id);
  if (!userId.success) notFound();
  const user = await getUserDetail(userId.data);
  if (!user) notFound();
  const done = flash.parse((await searchParams).done);
  const isMe = user.id === me.id;
  const doneKey = {
    suspended: "admin.users.suspend_success",
    deactivated: "admin.users.deactivate_success",
    active: "admin.users.unsuspend_success",
  } as const;
  const contacts = user.contacts;

  return (
    <div className="page">
      <PageHead title={user.fullName} back={{ href: "/admin/users", label: "Users" }} />
      {done && (
        <Alert tone="ok">
          <p>{t(doneKey[done], { name: user.fullName })}</p>
        </Alert>
      )}

      <div className="card">
        <h2>Account</h2>
        <dl className="dl">
          <dt>Role</dt>
          <dd>{roleLabel[user.role]}</dd>
          <dt>Status</dt>
          <dd>
            <StatusBadge status={user.status} />
          </dd>
          <dt>Login email</dt>
          <dd>{user.loginEmail ?? "Not available"}</dd>
          {user.placement && (
            <>
              <dt>Class</dt>
              <dd>{user.placement}. Change it on the Classes page.</dd>
            </>
          )}
          {user.mustChangePassword && (
            <>
              <dt>Password</dt>
              <dd>Temporary password not changed yet</dd>
            </>
          )}
          {!user.emailDeliverable && (
            <>
              <dt>Email</dt>
              <dd>Cannot receive mail</dd>
            </>
          )}
        </dl>
        <p className="muted small">The role is fixed when the account is made.</p>
        <div className="row">
          <ButtonLink href={`/admin/users/${user.id}/email`} variant="secondary">
            {t("admin.users.email_change_title")}
          </ButtonLink>
          {!isMe && (
            <ButtonLink href={`/admin/users/${user.id}/password`} variant="secondary">
              {t("admin.users.temp_password_title")}
            </ButtonLink>
          )}
          {user.status === "active" && !isMe && (
            <>
              <ButtonLink href={`/admin/users/${user.id}/pause`} variant="danger">
                Pause account
              </ButtonLink>
              <ButtonLink href={`/admin/users/${user.id}/close`} variant="danger">
                Close account
              </ButtonLink>
            </>
          )}
          {user.status === "suspended" && !isMe && (
            <ButtonLink href={`/admin/users/${user.id}/close`} variant="danger">
              Close account
            </ButtonLink>
          )}
          {user.status !== "active" && <ReactivateButton userId={user.id} name={user.fullName} />}
        </div>
        {user.emailDeliverable ? (
          <MailActions userId={user.id} name={user.fullName} invitePending={user.invitePending} />
        ) : (
          <p className="muted small">{extra.noMail}</p>
        )}
        <p className="muted small">A paused or closed account is signed out at once, even on a phone that is still signed in.</p>
      </div>

      <NamesForm userId={user.id} fullName={user.fullName} firstName={user.firstName} />

      {contacts && (
        <>
          <ContactsForm
            studentId={user.id}
            values={{
              phone: contacts.phone ?? "",
              address: contacts.address ?? "",
              guardianName: contacts.guardianName ?? "",
              guardianPhone: contacts.guardianPhone ?? "",
            }}
          />
          <ConsentForm
            studentId={user.id}
            consent={{
              whatsappOptIn: contacts.whatsappOptIn,
              consentAt: contacts.consentAt,
              method: contacts.consentMethod,
              language: contacts.consentLanguage,
              withdrawnAt: contacts.consentWithdrawnAt,
              recordedBy: contacts.consentBy,
            }}
          />
        </>
      )}
    </div>
  );
}
