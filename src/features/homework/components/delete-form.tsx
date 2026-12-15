"use client";

import { useActionState } from "react";

import { ButtonLink, SubmitButton } from "@/components/ui/button";
import { Alert } from "@/components/ui/feedback";
import { t } from "@/lib/copy";

import { deleteDraft } from "../actions";

/** The last step of deleting a draft. It is a page, not a pop-up. On success the action leaves for the list. */
export function DeleteForm({ homeworkId }: { homeworkId: string }) {
  const [state, action] = useActionState(deleteDraft, null);
  return (
    <form action={action} noValidate>
      <input type="hidden" name="homeworkId" value={homeworkId} />
      {state && !state.ok && <Alert tone="bad" title={state.message} />}
      <div className="actions">
        <SubmitButton variant="danger" pendingText="Deleting">
          Delete this draft
        </SubmitButton>
        <ButtonLink variant="secondary" href={`/teacher/homework/${homeworkId}/edit`}>
          {t("common.cancel")}
        </ButtonLink>
      </div>
    </form>
  );
}
