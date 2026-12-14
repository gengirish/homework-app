import Link from "next/link";

import { Badge, StateBox } from "@/components/ui/feedback";
import { PageHead } from "@/components/ui/page-head";
import { allOrder, countBySection, parseShow, type DashboardItem } from "@/features/dashboard/items";
import { itemLines } from "@/features/dashboard/lines";
import { getDashboard } from "@/features/dashboard/queries";
import { InstallPrompt } from "@/features/pwa/install-prompt";
import { requireRole } from "@/lib/auth/session";
import { t } from "@/lib/copy";
import type { DashboardSection } from "@/lib/contracts/submissions";

const sectionTitle: Record<DashboardSection, string> = {
  overdue: "Overdue",
  new: "New",
  upcoming: "Upcoming",
  submitted: "Handed in",
  evaluated: "Evaluated",
};
/** The order of the chips: as in the wireframe, not the order of the sections on All. */
const chipOrder: readonly DashboardSection[] = ["new", "upcoming", "overdue", "submitted", "evaluated"];
const emptyText = {
  new: "student.dashboard.empty_new",
  upcoming: "student.dashboard.empty_upcoming",
  overdue: "student.dashboard.empty_overdue",
  submitted: "student.dashboard.empty_submitted",
  evaluated: "student.dashboard.empty_evaluated",
} as const;

function HomeworkItem({ item, now }: { item: DashboardItem; now: Date }) {
  const lines = itemLines(item, now);
  return (
    <li>
      <Link className="item" href={`/student/homework/${item.homeworkId}`}>
        <p className="item-title">{item.title}</p>
        {lines.who && <p className="item-meta">{lines.who}</p>}
        {lines.noTeacher && <p className="item-meta">{t("student.dashboard.no_teacher")}</p>}
        <p className="item-meta">{lines.deadline}</p>
        <div className="row">
          <Badge tone={lines.badge.tone} icon={lines.badge.icon}>
            {lines.badge.text}
          </Badge>
        </div>
      </Link>
    </li>
  );
}

export default async function StudentHomePage({ searchParams }: PageProps<"/student">) {
  const account = await requireRole("student");
  const show = parseShow((await searchParams).show);
  const { classLabel, items } = await getDashboard(account.id);
  const now = new Date();
  const counts = countBySection(items);

  const chips = [
    { value: "all", label: "All", count: items.length },
    ...chipOrder.map((s) => ({ value: s, label: sectionTitle[s], count: counts[s] })),
  ];
  const visible = allOrder.filter((s) => (show === "all" ? counts[s] > 0 : s === show));

  return (
    <div className="page">
      <PageHead title={`Hi ${account.first_name}`} intro={classLabel ?? undefined} />
      <nav aria-label="Filter homework">
        <ul className="chips">
          {chips.map((chip) => (
            <li key={chip.value}>
              <Link
                href={chip.value === "all" ? "/student" : `/student?show=${chip.value}`}
                aria-current={show === chip.value ? "true" : undefined}
              >
                {chip.label} <span className="count">{chip.count}</span>
              </Link>
            </li>
          ))}
        </ul>
      </nav>

      {items.length === 0 && show === "all" ? (
        <StateBox icon="check" title={t("student.dashboard.empty_all")} />
      ) : (
        visible.map((section, index) => {
          const inSection = items.filter((i) => i.section === section);
          return (
            <section key={section} aria-labelledby={`section-${section}`}>
              <h2 id={`section-${section}`} style={index > 0 ? { marginTop: "1.25rem" } : undefined}>
                {sectionTitle[section]}
              </h2>
              {inSection.length === 0 ? (
                <p className="muted">{t(emptyText[section])}</p>
              ) : (
                <ul className="list">
                  {inSection.map((item) => (
                    <HomeworkItem key={item.homeworkId} item={item} now={now} />
                  ))}
                </ul>
              )}
            </section>
          );
        })
      )}

      <InstallPrompt intro={t("student.dashboard.install_prompt")} />
    </div>
  );
}
