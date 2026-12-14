"use client";

import { ButtonLink, SubmitButton } from "@/components/ui/button";
import { TextArea } from "@/components/ui/field";
import { changeStatus } from "@/features/users/actions";
import { t } from "@/lib/copy";

import { ActionMessage, fieldError } from "./action-message";
import { useFormAction } from "./use-form-action";
import type { Done } from "../types";

/** The reason box and the button of the Pause and Close pages. Goes to the person's page when it worked. */
export function StatusForm({
  userId,
  status,
  buttonText,
}: {
  userId: string;
  status: "suspended" | "deactivated";
  buttonText: string;
}) {
  const { result, typed, run } = useFormAction<Done>(changeStatus);
  return (
    <form className="card" action={run}>
      <h2>Reason (kept in the audit log)</h2>
      <input type="hidden" name="userId" value={userId} />
      <input type="hidden" name="status" value={status} />
      <TextArea
        label={status === "suspended" ? "Why are you pausing this account?" : "Why are you closing this account?"}
        name="reason"
        rows={4}
        defaultValue={typed.reason}
        hint="Only admins can read this."
        error={fieldError(result, "reason")}
      />
      <ActionMessage result={result} />
      <div className="actions">
        <SubmitButton variant="danger" pendingText="Saving">
          {buttonText}
        </SubmitButton>
        <ButtonLink href={`/admin/users/${userId}`} variant="secondary">
          {t("common.cancel")}
        </ButtonLink>
      </div>
    </form>
  );
}
