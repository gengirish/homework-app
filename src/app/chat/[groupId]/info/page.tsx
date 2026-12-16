import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { Alert } from "@/components/ui/feedback";
import { PageHead } from "@/components/ui/page-head";
import { PeopleList } from "@/features/chat/components/people-list";
import { getMyGroup, listPeople } from "@/features/chat/queries";
import { requireRole } from "@/lib/auth/session";
import { t } from "@/lib/copy";

export const metadata: Metadata = { title: t("info.title") };

export default async function GroupInfoPage({ params }: PageProps<"/chat/[groupId]/info">) {
  await requireRole("teacher", "student", "parent");
  const { groupId } = await params;
  const group = await getMyGroup(groupId);
  if (!group) notFound();
  const people = await listPeople(group.group_id);
  if (!people) notFound();

  return (
    <div className="page centered">
      <PageHead
        title={group.name}
        intro={`${t("info.subject_class", { subject: group.subject_name, class: group.class_name })} · ${t(
          people.length === 1 ? "info.members_count_one" : "info.members_count",
          { count: people.length },
        )}`}
        back={{ href: `/chat/${group.group_id}`, label: t("chat.header.back") }}
      />
      <section aria-labelledby="members-title">
        <h2 id="members-title">{t("info.members_title")}</h2>
        <PeopleList people={people} />
      </section>
      <Alert tone="info" title={t("info.privacy_title")}>
        <p>{t("info.privacy_body")}</p>
      </Alert>
      <Alert tone="info" title={t("info.rules_title")}>
        <p>{t("info.rules_body")}</p>
      </Alert>
      <p className="muted">{t("info.leave_hint")}</p>
    </div>
  );
}
