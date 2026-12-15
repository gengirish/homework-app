"use client";

import { useActionState } from "react";

import { SubmitButton } from "@/components/ui/button";
import { Alert } from "@/components/ui/feedback";
import { PasswordField } from "@/components/ui/field";
import { t } from "@/lib/copy";

import { changePassword } from "../actions";

/** Asks for the current password, then the new one twice. Show-password ticks are in `PasswordField`. */
export function ChangePasswordForm() {
  const [state, action] = useActionState(changePassword, null);
  const fields = state && !state.ok ? state.fields : undefined;

  return (
    <form action={action}>
      {state?.ok && (
        <Alert tone="ok">
          <p>{t("signin.change_password.success")}</p>
        </Alert>
      )}
      {state && !state.ok && !fields && (
        <Alert tone="bad">
          <p>{state.message}</p>
        </Alert>
      )}
      <PasswordField
        label={t("signin.change_password.current")}
        name="current"
        autoComplete="current-password"
        required
        error={fields?.current}
      />
      <PasswordField
        label={t("signin.change_password.new")}
        name="password"
        autoComplete="new-password"
        required
        hint={t("signin.change_password.rules")}
        error={fields?.password}
      />
      <PasswordField
        label={t("signin.change_password.confirm")}
        name="repeat"
        autoComplete="new-password"
        required
        error={fields?.repeat}
      />
      <SubmitButton>{t("signin.change_password.submit")}</SubmitButton>
    </form>
  );
}
