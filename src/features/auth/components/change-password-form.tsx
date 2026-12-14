"use client";

import { useActionState } from "react";

import { SubmitButton } from "@/components/ui/button";
import { Alert } from "@/components/ui/feedback";
import { PasswordField } from "@/components/ui/field";
import { t } from "@/lib/copy";

import { changeProfilePassword, changeTemporaryPassword } from "../actions";

/** Asks for the current password, then the new one twice. Used by the forced change and the profile. */
export function ChangePasswordForm({ mode }: { mode: "forced" | "profile" }) {
  const [state, action] = useActionState(mode === "forced" ? changeTemporaryPassword : changeProfilePassword, null);
  const fields = state && !state.ok ? state.fields : undefined;
  const forced = mode === "forced";

  return (
    <form className={forced ? "card" : undefined} action={action}>
      {state?.ok && (
        <Alert tone="ok">
          <p>{t("auth.password.changed")}</p>
        </Alert>
      )}
      {state && !state.ok && !fields && (
        <Alert tone="bad">
          <p>{state.message}</p>
        </Alert>
      )}
      {forced && (
        <Alert tone="info" title="You signed in with a temporary password">
          <p>{t("auth.force_change.intro")}</p>
        </Alert>
      )}
      <PasswordField
        label={forced ? "Temporary password" : "Current password"}
        name="current"
        autoComplete="current-password"
        required
        error={fields?.current}
      />
      <PasswordField
        label="New password"
        name="password"
        autoComplete="new-password"
        required
        hint={t("auth.password.rules")}
        error={fields?.password}
      />
      <PasswordField
        label="Type the new password again"
        name="repeat"
        autoComplete="new-password"
        required
        error={fields?.repeat}
      />
      <SubmitButton block={forced}>{forced ? "Save and continue" : t("auth.force_change.submit")}</SubmitButton>
    </form>
  );
}
