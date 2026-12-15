"use client";

import { ErrorPanel } from "@/components/ui/error-panel";
import { t } from "@/lib/copy";

export default function PeopleError({ error, retry }: { error: unknown; retry: () => void }) {
  return (
    <div className="page wide">
      <ErrorPanel title={t("people.err.load")} error={error} retry={retry} />
    </div>
  );
}
