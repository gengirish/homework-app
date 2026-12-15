import type { Metadata } from "next";

import { StateBox } from "@/components/ui/feedback";
import { requireRole } from "@/lib/auth/session";
import { t } from "@/lib/copy";

export const metadata: Metadata = { title: t("groups.title") };

// Placeholder until task C.2 builds the group list.
export default async function ChatHomePage() {
  await requireRole("teacher", "student", "parent");
  return <StateBox icon="chat" heading="h1" title={t("groups.title")} text={t("common.loading_list")} />;
}
