"use client";

import { ErrorPanel } from "@/components/ui/error-panel";
import { t } from "@/lib/copy";

export default function ChatError({ error, retry }: { error: unknown; retry: () => void }) {
  return <ErrorPanel title={t("groups.err.load")} error={error} retry={retry} />;
}
