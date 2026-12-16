import Link from "next/link";
import { notFound } from "next/navigation";

import { ButtonLink } from "@/components/ui/button";
import { Alert, Badge, StateBox } from "@/components/ui/feedback";
import { Icon } from "@/components/ui/icon";
import { PageHead } from "@/components/ui/page-head";
import { GroupForm } from "@/features/groups/components/group-form";
import { getGroup, listLabels, listMembers, nameOf } from "@/features/groups/queries";
import { initials } from "@/features/groups/people";
import { requireRole } from "@/lib/auth/session";
import { t } from "@/lib/copy";

const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);

export default async function GroupPage({ params, searchParams }: PageProps<"/admin/groups/[id]">) {
  await requireRole("admin");
  const { id } = await params;
  const query = await searchParams;
  const group = await getGroup(id);
  if (!group) notFound();
  const [members, labels] = await Promise.all([listMembers(group.id), listLabels()]);
  const done = first(query.done);
  const who = await nameOf(first(query.who));
  const count = Number(first(query.n) ?? 0);

  return (
    <div className="page wide">
      <PageHead
        title={group.name}
        intro={`${group.subject} · ${group.className} · ${t("agroups.members.count", { count: members.length })}`}
        back={{ href: "/admin/groups", label: t("agroups.title") }}
        actions={
          group.archived ? (
            <>
              <ButtonLink variant="secondary" href={`/admin/groups/${group.id}/history`}>{t("agroups.detail.history")}</ButtonLink>
              <ButtonLink variant="secondary" href={`/admin/groups/${group.id}/export`}>{t("history.export.button")}</ButtonLink>
              <ButtonLink href={`/admin/groups/${group.id}/restore`}>{t("agroups.restore.button")}</ButtonLink>
            </>
          ) : (
            <>
              <ButtonLink variant="secondary" href={`/admin/groups/${group.id}/history`}>{t("agroups.detail.history")}</ButtonLink>
              <ButtonLink variant="secondary" href={`/admin/groups/${group.id}/export`}>{t("history.export.button")}</ButtonLink>
              <ButtonLink href={`/admin/groups/${group.id}/add`}>
                <Icon name="plus" />
                <span>{t("agroups.members.add")}</span>
              </ButtonLink>
              <ButtonLink variant="danger" href={`/admin/groups/${group.id}/archive`}>
                {t("agroups.archive.button")}
              </ButtonLink>
            </>
          )
        }
      />
      {group.archived && (
        <Alert tone="warn">
          {t("agroups.archived.banner")}{" "}
          <Link href={`/admin/groups/${group.id}/restore`}>{t("agroups.archived.banner_action")}</Link>
        </Alert>
      )}
      {done === "added" && (
        <Alert tone="ok">
          {count === 1 && who
            ? t("agroups.members.add_success_one", { name: who, group: group.name })
            : t("agroups.members.add_success", { count, group: group.name })}
        </Alert>
      )}
      {done === "removed" && who && (
        <Alert tone="ok">{t("agroups.members.remove_success", { name: who, group: group.name })}</Alert>
      )}
      <section aria-labelledby="members-h">
        <h2 id="members-h">{t("agroups.members.title", { group: group.name })}</h2>
        {members.length === 0 ? (
          <StateBox icon="users" title={t("agroups.members.empty")} />
        ) : (
          <ul className="people">
            {members.map((member) => (
              <li key={member.id}>
                <span className="avatar" aria-hidden="true">
                  {initials(member.name)}
                </span>
                <div className="who">
                  <b>{member.name}</b>
                  <span>{member.label}</span>
                </div>
                <ButtonLink
                  small
                  variant="danger"
                  href={`/admin/groups/${group.id}/remove/${member.id}`}
                  aria-label={`${t("agroups.members.remove_button")}: ${member.name}`}
                >
                  {t("agroups.members.remove_button")}
                </ButtonLink>
              </li>
            ))}
          </ul>
        )}
      </section>
      {group.archived ? (
        <Badge icon="file">{t("agroups.row.archived_badge")}</Badge>
      ) : (
        <GroupForm mode="edit" subjects={labels.subjects} classes={labels.classes} group={group} />
      )}
    </div>
  );
}
