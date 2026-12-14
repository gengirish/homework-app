"use client";

import { SubmitButton } from "@/components/ui/button";
import { resendInvite, sendPasswordReset } from "@/features/users/actions";
import { t } from "@/lib/copy";

import { ActionMessage } from "./action-message";
import { useFormAction } from "./use-form-action";
import type { Done } from "../types";

/** Resend an invite (before they have chosen a password) or send a reset (after). Only one is offered. */
export function MailActions({
  userId,
  name,
  invitePending,
}: {
  userId: string;
  name: string;
  invitePending: boolean;
}) {
  const invite = useFormAction<Done>(resendInvite);
  const reset = useFormAction<Done>(sendPasswordReset);
  return invitePending ? (
    <form action={invite.run} className="stack">
      <input type="hidden" name="userId" value={userId} />
      <p className="muted small">{t("admin.users.invite_resend_confirm", { name })}</p>
      <div>
        <SubmitButton variant="secondary" pendingText="Sending">
          Send a new invite
        </SubmitButton>
      </div>
      <ActionMessage result={invite.result} />
    </form>
  ) : (
    <form action={reset.run} className="stack">
      <input type="hidden" name="userId" value={userId} />
      <div>
        <SubmitButton variant="secondary" pendingText="Sending">
          Send password reset email
        </SubmitButton>
      </div>
      <ActionMessage result={reset.result} />
    </form>
  );
}
