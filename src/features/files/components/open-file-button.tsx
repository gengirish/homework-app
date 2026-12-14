"use client";

import { useState, type ReactNode } from "react";

import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/feedback";
import type { FileRef } from "@/lib/contracts/files";
import { t } from "@/lib/copy";

import { openFile } from "../actions";

/**
 * Asks for a new 60-second link on every tap. Phones block a window that opens after a wait, so the
 * blank window is opened inside the tap itself and pointed at the link when it arrives.
 */
export function OpenFileButton({
  file,
  variant,
  small,
  errorText = t("student.homework.pdf_error"),
  "aria-label": ariaLabel,
  children,
}: {
  file: FileRef;
  variant?: "primary" | "secondary" | "danger" | "quiet";
  small?: boolean;
  errorText?: string;
  "aria-label"?: string;
  children: ReactNode;
}) {
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  async function open() {
    if (busy) return;
    setBusy(true);
    setFailed(false);
    const popup = window.open("about:blank", "_blank");
    // The new page must not be able to reach back to this one.
    if (popup) popup.opener = null;
    try {
      const result = await openFile(file);
      if (!result.ok) throw new Error("not opened");
      if (popup) popup.location.href = result.data.url;
      else window.location.assign(result.data.url); // the window was blocked: go there in this tab
    } catch {
      popup?.close();
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <Button variant={variant} small={small} onClick={open} disabled={busy} aria-busy={busy} aria-label={ariaLabel}>
        {children}
      </Button>
      {failed && (
        <Alert tone="bad">
          <p>{errorText}</p>
        </Alert>
      )}
    </>
  );
}
