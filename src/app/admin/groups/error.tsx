"use client";

import { ErrorPanel } from "@/components/ui/error-panel";
import { t } from "@/lib/copy";

export default function GroupsError({ error, retry }: { error: unknown; retry: () => void }) {
  return <ErrorPanel title={t("agroups.err.load")} error={error} retry={retry} />;
}
