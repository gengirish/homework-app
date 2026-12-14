"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";

import { Button, ButtonLink } from "@/components/ui/button";
import { Alert } from "@/components/ui/feedback";
import { t } from "@/lib/copy";

import { submitWork } from "../actions";

/**
 * "Yes, hand in". It sends once: the ref blocks a second tap before React has drawn the button as
 * off. On a failure, or when the call itself throws (no connection), the files stay and the person
 * can try again. On success, the page shows the locked state read from the database.
 */
export function HandInForm({ submissionId, pagePath }: { submissionId: string; pagePath: string }) {
  const router = useRouter();
  const sending = useRef(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function send() {
    if (sending.current) return;
    sending.current = true;
    setBusy(true);
    setError(null);
    let outcome: Awaited<ReturnType<typeof submitWork>> | null = null;
    try {
      outcome = await submitWork({ submissionId });
    } catch {
      outcome = null;
    }
    if (outcome?.ok) {
      // Stays "busy" while the page changes, so nothing can be sent twice.
      router.replace(pagePath);
      router.refresh();
      return;
    }
    setError(outcome ? outcome.message : t("student.homework.submit_error"));
    setBusy(false);
    sending.current = false;
  }

  return (
    <>
      <div role="status" aria-live="polite">
        {busy && <p className="muted">{t("student.homework.submit_progress")}</p>}
      </div>
      {error && (
        <Alert tone="bad" title="Not handed in. Your work is safe.">
          <p>{error}</p>
        </Alert>
      )}
      <div className="actions">
        <Button onClick={() => void send()} disabled={busy} aria-busy={busy}>
          {t("student.homework.submit_confirm_yes")}
        </Button>
        <ButtonLink variant="secondary" href={pagePath} aria-disabled={busy}>
          {t("student.homework.submit_confirm_no")}
        </ButtonLink>
      </div>
    </>
  );
}
