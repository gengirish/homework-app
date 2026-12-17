import type { Metadata } from "next";

import { PageHead } from "@/components/ui/page-head";
import { NotificationsPanel } from "@/features/push/components/notifications-panel";
import { homePath, requireRole } from "@/lib/auth/session";
import { t } from "@/lib/copy";

export const metadata: Metadata = { title: t("install.title") };

/**
 * Install and allow notifications (wireframe 02, R11.1, R12.2). Every signed-in person may open it, and it
 * is reachable from the "Alerts" tab and the profile. It needs its own layout with the app shell
 * (lead only); until then it shows without one.
 */
export default async function NotificationsPage({ searchParams }: PageProps<"/notifications">) {
  const first = (await searchParams).first === "1";
  const account = await requireRole();
  const home = homePath[account.role];
  return (
    <>
      <PageHead title={t("install.title")} intro={t("install.intro")} back={{ href: home, label: t("common.back") }} />
      <NotificationsPanel homeHref={home} first={first} canTest={account.role !== "admin"} />
    </>
  );
}
