"use client";

import { useState } from "react";

import { Button } from "@/components/ui/button";
import { t } from "@/lib/copy";
import { openFile } from "@/features/files/actions";

/** Asks for a new 60-second link on every tap and never keeps it (R6.13). */
export function OpenFileButton({ messageId, label }: { messageId: string; label: string }) {
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  async function open() {
    setBusy(true);
    setProblem(null);
    const result = await openFile({ messageId });
    setBusy(false);
    if (!result.ok) return setProblem(result.message);
    window.open(result.data.url, "_blank", "noopener,noreferrer");
  }
  return (
    <>
      <Button small variant="secondary" onClick={open} disabled={busy}>
        {busy ? t("common.loading") : label}
      </Button>
      {problem && (
        <p className="error-text" role="alert">
          {problem}
        </p>
      )}
    </>
  );
}
