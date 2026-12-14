"use client";

import { t } from "@/lib/copy";

import { Button } from "./button";
import { Alert } from "./feedback";

/** The browser couldn't reach us. Chrome, Firefox and Safari each word this differently. */
function isConnectionError(error: unknown): boolean {
  return (
    navigator.onLine === false ||
    (error instanceof TypeError && /failed to fetch|networkerror|load failed/i.test(error.message))
  );
}

/** For `error.tsx` files: says what failed and offers another try. Never show the error itself. */
export function ErrorPanel({ title, error, retry }: { title?: string; error?: unknown; retry: () => void }) {
  const general = () => t(isConnectionError(error) ? "common.error_offline" : "common.error_generic");
  return (
    <Alert tone="bad" title={title ?? "Something went wrong"}>
      <p>{title ? "Nothing was changed. Check your connection and try again." : general()}</p>
      <Button variant="secondary" onClick={retry}>
        {t("common.retry")}
      </Button>
    </Alert>
  );
}
