"use client";

import { ErrorPanel } from "@/components/ui/error-panel";
import { t } from "@/lib/copy";

export default function PushHealthError({ error, retry }: { error: unknown; retry: () => void }) {
  return <ErrorPanel title={t("flags.push.err_load")} error={error} retry={retry} />;
}
