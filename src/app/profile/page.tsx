import type { Metadata } from "next";

import { PageHead } from "@/components/ui/page-head";
import { ChangePasswordForm } from "@/features/auth/components/change-password-form";
import { getProfileDetails } from "@/features/auth/queries";
import { requireRole } from "@/lib/auth/session";
import { t } from "@/lib/copy";

export const metadata: Metadata = { title: "Your profile" };

const roleNames = { admin: "Admin", teacher: "Teacher", student: "Student" } as const;

export default async function ProfilePage() {
  const account = await requireRole();
  const details = await getProfileDetails(account);

  const rows: [string, string][] = [
    ["Name", account.full_name],
    ["Role", roleNames[account.role]],
    ...(account.role === "student" && details.className
      ? ([
          ["Class", details.className],
          ["Section", details.sectionName ?? ""],
        ] as [string, string][])
      : []),
    ["Login email", details.email ?? ""],
  ];

  return (
    <>
      <PageHead title={t("auth.profile.title")} />
      <section className="card" aria-labelledby="details-h">
        <h2 id="details-h">Your details</h2>
        <dl>
          {rows.map(([label, value]) => (
            <div key={label} className="field">
              <dt className="muted small">{label}</dt>
              <dd style={{ margin: 0 }}>{value}</dd>
            </div>
          ))}
        </dl>
        <p className="muted small">To change any of these, ask your school office.</p>
      </section>
      <section className="card" aria-labelledby="password-h">
        <h2 id="password-h">Change my password</h2>
        <ChangePasswordForm mode="profile" />
      </section>
    </>
  );
}
