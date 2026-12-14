"use client";

import { ButtonLink, SubmitButton } from "@/components/ui/button";
import { Choice } from "@/components/ui/field";
import { setTemporaryPassword } from "@/features/users/actions";
import { t } from "@/lib/copy";

import { ActionMessage } from "./action-message";
import { useFormAction } from "./use-form-action";
import type { PasswordDone } from "../types";

export function TemporaryPasswordForm({
  userId,
  name,
  cannotReceiveMail,
}: {
  userId: string;
  name: string;
  cannotReceiveMail: boolean;
}) {
  const { result, run } = useFormAction<PasswordDone>(setTemporaryPassword);
  const worked = result?.ok === true;
  return (
    <form className="card" action={run}>
      <p>{name} will be signed out everywhere and must choose a new password at the next sign in.</p>
      <input type="hidden" name="userId" value={userId} />
      {!worked && (
        <Choice
          name="cannotReceiveMail"
          defaultChecked={cannotReceiveMail}
          label="This inbox cannot receive mail"
          hint="Then no invite or reset emails will be sent to this address."
        />
      )}
      <ActionMessage result={result} />
      {result?.ok && (
        <div className="stack">
          <p>
            <strong style={{ fontSize: "1.25rem", letterSpacing: ".05em" }}>{result.data.password}</strong>
          </p>
          <p className="muted small">
            Shown only now. We never send it by email. {name} must change it the first time they sign in.
          </p>
        </div>
      )}
      <div className="actions">
        {!worked && <SubmitButton pendingText="Setting">{t("admin.users.temp_password_title")}</SubmitButton>}
        <ButtonLink href={`/admin/users/${userId}`} variant="secondary">
          {worked ? `Back to ${name}` : t("common.cancel")}
        </ButtonLink>
      </div>
    </form>
  );
}
