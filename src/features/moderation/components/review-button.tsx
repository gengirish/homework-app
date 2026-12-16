"use client";

import { useActionState } from "react";

import { SubmitButton } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { t } from "@/lib/copy";

import { reviewFlag } from "../actions";

/** "This is fine": clears the flag and leaves the message as it is. */
export function ReviewButton({ messageId }: { messageId: string }) {
  const [state, action] = useActionState(reviewFlag, null);
  return (
    <form action={action}>
      <input type="hidden" name="messageId" value={messageId} />
      <SubmitButton small variant="secondary" pendingText={t("common.loading")}>
        <Icon name="check" />
        <span>{t("flags.detail.mark_ok")}</span>
      </SubmitButton>
      {state && !state.ok && (
        <p className="error-text" role="alert">
          {state.message}
        </p>
      )}
    </form>
  );
}
