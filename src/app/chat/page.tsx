import type { Metadata } from "next";

import { GroupList } from "@/features/chat/components/group-list";
import { listMyGroups } from "@/features/chat/queries";
import { requireRole } from "@/lib/auth/session";
import { t } from "@/lib/copy";

export const metadata: Metadata = { title: t("groups.title") };

export default async function ChatHomePage({ searchParams }: PageProps<"/chat">) {
  const account = await requireRole("teacher", "student", "parent");
  const query = await searchParams;
  const groups = await listMyGroups();
  return <GroupList initial={groups} myName={account.display_name} gone={query.gone === "1"} />;
}
