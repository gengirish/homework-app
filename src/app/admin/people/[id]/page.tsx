import { notFound } from "next/navigation";

import { ButtonLink } from "@/components/ui/button";
import { Alert, Badge } from "@/components/ui/feedback";
import { Icon } from "@/components/ui/icon";
import { PageHead } from "@/components/ui/page-head";
import { requireRole } from "@/lib/auth/session";
import { t } from "@/lib/copy";
import { EditPersonForm } from "@/features/users/components/edit-person-form";
import { LinkAdd, UnlinkButton } from "@/features/users/components/link-controls";
import { initials, roleLabel, showLogin, statusLabel } from "@/features/users/format";
import { childNamesByParent, getParentLinks, getPeople } from "@/features/users/queries";
import { canEditNames, canManage, isSelf } from "@/features/users/rules";

/** The notice after an action sent the admin back here. Only these words are accepted from the address. */
function doneText(done: string | undefined, name: string): string | null {
  switch (done) {
    case "suspended":
      return t("people.suspend.success", { name });
    case "deactivated":
      return t("people.deactivate.success", { name });
    case "active":
      return t("people.reactivate.success", { name });
    case "login":
      return `${name}'s mobile number is changed. They are signed out of every phone.`;
    case "lead":
      return `${name} is now a lead.`;
    case "unlead":
      return `${name} is no longer a lead.`;
    default:
      return null;
  }
}

export default async function PersonPage({ params, searchParams }: PageProps<"/admin/people/[id]">) {
  const account = await requireRole("admin");
  const { id } = await params;
  const { done } = await searchParams;

  const [people, links] = await Promise.all([getPeople(), getParentLinks()]);
  const person = /^[0-9a-f-]{36}$/i.test(id) ? people.find((candidate) => candidate.person_id === id) : undefined;
  if (!person) notFound();

  const manage = canManage(account, person);
  const own = isSelf(account, person);
  const childNames = childNamesByParent(people, links);
  const byId = new Map(people.map((candidate) => [candidate.person_id, candidate]));
  const notice = typeof done === "string" ? doneText(done, person.display_name) : null;

  const linkedIds = new Set(
    links.filter((link) => (person.role === "parent" ? link.parent_id : link.student_id) === id).map((link) => (person.role === "parent" ? link.student_id : link.parent_id)),
  );
  const linked = [...linkedIds].flatMap((otherId) => {
    const other = byId.get(otherId);
    return other ? [other] : [];
  });
  const choices = people
    .filter((candidate) => candidate.role === (person.role === "parent" ? "student" : "parent") && candidate.status === "active" && !linkedIds.has(candidate.person_id))
    .map((candidate) => ({ id: candidate.person_id, name: candidate.full_name }));

  const base = `/admin/people/${id}`;
  return (
    <div className="page">
      <PageHead
        title={person.full_name}
        back={{ href: "/admin/people", label: t("people.title") }}
        intro={roleLabel(person, childNames.get(id))}
      />
      <p>
        <Badge
          tone={person.status === "active" ? "ok" : person.status === "suspended" ? "warn" : "bad"}
          icon={person.status === "active" ? "check" : person.status === "suspended" ? "clock" : "minus"}
        >
          {statusLabel(person.status)}
        </Badge>
      </p>
      {notice && <Alert tone="ok">{notice}</Alert>}
      {!manage && !own && <Alert tone="info">{t("people.form.err.role_not_allowed")}</Alert>}

      <section className="card" aria-labelledby="contact">
        <h2 id="contact">{t("people.detail.contact_title")}</h2>
        <dl>
          <dt>{t("people.form.phone.label")}</dt>
          <dd>{showLogin(person.phone, person.login_suffix)}</dd>
          <dt>{t("people.form.email.label")}</dt>
          <dd>{person.email || "None"}</dd>
        </dl>
        {manage && (
          <div className="actions">
            <ButtonLink href={`${base}/login`} variant="secondary">
              Change mobile number
            </ButtonLink>
          </div>
        )}
      </section>

      {canEditNames(account, person) && (
        <EditPersonForm
          personId={id}
          fullName={person.full_name}
          displayName={person.display_name}
          email={person.email ?? ""}
          canEditEmail={manage}
        />
      )}

      {(person.role === "parent" || person.role === "student") && (
        <section className="card" aria-labelledby="links">
          <h2 id="links">{t(person.role === "parent" ? "people.detail.children_title" : "people.detail.parents_title")}</h2>
          {linked.length === 0 ? (
            <p className="muted">{t(person.role === "parent" ? "people.detail.children_empty" : "people.detail.parents_empty")}</p>
          ) : (
            <ul className="people">
              {linked.map((other) => (
                <li key={other.person_id}>
                  <span className="avatar" aria-hidden="true">
                    {initials(other.full_name)}
                  </span>
                  <div className="who">
                    <b>{other.full_name}</b>
                    <span>{roleLabel(other, childNames.get(other.person_id))}</span>
                  </div>
                  <UnlinkButton
                    parentId={person.role === "parent" ? id : other.person_id}
                    studentId={person.role === "parent" ? other.person_id : id}
                    parentName={person.role === "parent" ? person.display_name : other.display_name}
                    studentName={person.role === "parent" ? other.display_name : person.display_name}
                  />
                </li>
              ))}
            </ul>
          )}
          <LinkAdd
            fixed={id}
            fixedIs={person.role === "parent" ? "parent" : "student"}
            options={choices}
            label={person.role === "parent" ? t("people.form.link_parent.add") : t("people.link.title")}
          />
          <p className="hint">{t("people.link.note_groups")}</p>
        </section>
      )}

      {manage && !own && (
        <section className="card" aria-labelledby="account">
          <h2 id="account">Account</h2>
          <div className="actions">
            <ButtonLink href={`${base}/reset`} variant="secondary">
              <Icon name="lock" />
              {t("people.reset.button")}
            </ButtonLink>
            {person.status === "active" && (
              <ButtonLink href={`${base}/status?to=suspended`} variant="secondary">
                {t("people.suspend.button")}
              </ButtonLink>
            )}
            {person.status !== "active" && (
              <ButtonLink href={`${base}/status?to=active`} variant="secondary">
                {t("people.reactivate.button")}
              </ButtonLink>
            )}
            {person.status !== "deactivated" && (
              <ButtonLink href={`${base}/status?to=deactivated`} variant="danger">
                <Icon name="minus" />
                {t("people.deactivate.button")}
              </ButtonLink>
            )}
            {account.is_lead && person.role === "admin" && (
              <ButtonLink href={`${base}/lead`} variant="secondary">
                <Icon name="shield" />
                {person.is_lead ? "Remove lead rights" : "Make lead"}
              </ButtonLink>
            )}
          </div>
        </section>
      )}
    </div>
  );
}
