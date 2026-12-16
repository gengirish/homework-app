"use client";

import { ErrorPanel } from "@/components/ui/error-panel";
import { t } from "@/lib/copy";

export default function ExportError({ error, retry }: { error: unknown; retry: () => void }) {
  return <ErrorPanel title={t("history.export.err")} error={error} retry={retry} />;
}
