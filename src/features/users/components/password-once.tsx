"use client";

import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { t } from "@/lib/copy";

/**
 * A password shown once. It exists only in the page's state, so leaving the page loses it. Pass
 * `message` to offer a ready-made text to send as well.
 */
export function PasswordOnce({ password, copyLabel, message }: { password: string; copyLabel: string; message?: string }) {
  const [copied, setCopied] = useState<"password" | "message" | null>(null);
  const copy = async (what: "password" | "message", text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(what);
    } catch {
      setCopied(null);
    }
  };
  return (
    <>
      <p className="pw-once" role="status" aria-label={t("people.created.password_label")}>
        {password}
      </p>
      <div className="actions">
        <Button variant="secondary" onClick={() => copy("password", password)}>
          <Icon name="file" />
          {copyLabel}
        </Button>
        {message && (
          <Button variant="secondary" onClick={() => copy("message", message)}>
            <Icon name="send" />
            {t("people.created.copy_message")}
          </Button>
        )}
      </div>
      <p className="hint" role="status">
        {copied ? t("common.copied") : "\u00a0"}
      </p>
    </>
  );
}
