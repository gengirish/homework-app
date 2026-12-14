"use client";

import { t } from "@/lib/copy";

import { Button } from "./button";
import { Alert } from "./feedback";

/** For `error.tsx` files: says what failed and offers another try. Never show the error itself. */
export function ErrorPanel({ title, retry }: { title?: string; retry: () => void }) {
  return (
    <Alert tone="bad" title={title ?? "Something went wrong"}>
      <p>{title ? "Nothing was changed. Check your connection and try again." : t("common.error_generic")}</p>
      <Button variant="secondary" onClick={retry}>
        {t("common.retry")}
      </Button>
    </Alert>
  );
}
