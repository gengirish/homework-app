"use client";

import { ErrorPanel } from "@/components/ui/error-panel";
import { t } from "@/lib/copy";

export default function HomeworkError({ error, retry }: { error: unknown; retry: () => void }) {
  return <ErrorPanel title={t("student.homework.error_load")} error={error} retry={retry} />;
}
