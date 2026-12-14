import Link from "next/link";

import { ButtonLink } from "@/components/ui/button";
import { Alert, StateBox } from "@/components/ui/feedback";
import { Icon } from "@/components/ui/icon";
import { PageHead } from "@/components/ui/page-head";
import { HomeworkItem } from "@/features/homework/components/homework-item";
import { first, uuidOf } from "@/features/homework/params";
import { getHomework, listHomework } from "@/features/homework/queries";
import { rowsFor, tabCounts, tabNames, tabs } from "@/features/homework/tabs";
import { studentCount } from "@/features/homework/choices";
import { targetSummary } from "@/features/homework/target-text";
import { InstallPrompt } from "@/features/pwa/install-prompt";
import { requireRole } from "@/lib/auth/session";
import { homeworkFilters } from "@/lib/contracts/homework";
import { t } from "@/lib/copy";
import { formatDateTime } from "@/lib/format";

export default async function TeacherHomeworkPage({ searchParams }: PageProps<"/teacher/homework">) {
  const account = await requireRole("teacher");
  const params = await searchParams;
  const { show } = homeworkFilters.parse({ show: first(params.show) });
  const { items, names, hasStudents } = await listHomework();

  // The message after publishing is read from the database. The address only says which homework.
  const justId = uuidOf(params.published);
  const just = justId ? await getHomework(justId, account.id) : null;
  const justPublished = just && just.isAuthor && just.status === "published" ? just : null;

  const newButton = (
    <ButtonLink href="/teacher/homework/new">
      <Icon name="plus" />
      New homework
    </ButtonLink>
  );

  if (items.length === 0 && !hasStudents) {
    return (
      <div className="page">
        <PageHead title="My homework" />
        <StateBox icon="users" title="No students are assigned to you yet" text={t("teacher.homework_list.no_students")} />
        <InstallPrompt />
      </div>
    );
  }

  const counts = tabCounts(items);
  const shown = rowsFor(show, items);

  return (
    <div className="page">
      <PageHead
        title="My homework"
        actions={
          <>
            <ButtonLink variant="secondary" href="/teacher/homework/groups">
              My groups
            </ButtonLink>
            {newButton}
          </>
        }
      />

      {justPublished && (
        <Alert tone="ok" title={`${justPublished.title} is published`}>
          <p>
            Sent to {[targetSummary(justPublished.targets, names), studentCount(justPublished.counts?.recipients ?? 0)]
              .filter(Boolean)
              .join(", ")}
            {justPublished.publishedAt && ` on ${formatDateTime(justPublished.publishedAt)}`}. Students were notified in
            the app.
          </p>
        </Alert>
      )}
      {params.deleted === "1" && <Alert tone="ok" title={t("teacher.homework_list.delete_draft_success")} />}

      {items.length === 0 ? (
        <StateBox icon="book" title="No homework yet" text={t("teacher.homework_list.empty")}>
          <ButtonLink href="/teacher/homework/new">
            <Icon name="plus" />
            Create your first homework
          </ButtonLink>
        </StateBox>
      ) : (
        <>
          <ul className="chips" aria-label="Filter homework">
            {tabs.map((tab) => (
              <li key={tab}>
                <Link href={`/teacher/homework?show=${tab}`} aria-current={tab === show ? "true" : undefined}>
                  {tabNames[tab]} <span className="count">{counts[tab]}</span>
                </Link>
              </li>
            ))}
          </ul>
          {shown.length === 0 ? (
            <p className="muted">{t("teacher.homework_list.empty_filter")}</p>
          ) : (
            <ul className="list" aria-label={tabNames[show]}>
              {shown.map((item) => (
                <HomeworkItem key={item.id} item={item} names={names} />
              ))}
            </ul>
          )}
        </>
      )}
      <InstallPrompt />
    </div>
  );
}
