"use client";

import { useActionState } from "react";

import { ButtonLink, SubmitButton } from "@/components/ui/button";
import { Alert } from "@/components/ui/feedback";
import { t } from "@/lib/copy";

import { removeFile } from "../actions";

/** Takes one file out of the open draft. Success moves to the page, so only a failure shows here. */
export function RemoveForm({ homeworkId, fileId }: { homeworkId: string; fileId: string }) {
  const [state, action] = useActionState(removeFile.bind(null, homeworkId), null);
  return (
    <form action={action}>
      {state && !state.ok && (
        <Alert tone="bad">
          <p>{state.message}</p>
        </Alert>
      )}
      <input type="hidden" name="fileId" value={fileId} />
      <div className="actions">
        <SubmitButton variant="danger" pendingText="Removing">
          Remove
        </SubmitButton>
        <ButtonLink variant="secondary" href={`/student/homework/${homeworkId}`}>
          {t("common.back")}
        </ButtonLink>
      </div>
    </form>
  );
}
