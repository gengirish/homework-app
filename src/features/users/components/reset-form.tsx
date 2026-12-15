"use client";

import { useActionState, useState } from "react";

import { Button, ButtonLink, SubmitButton } from "@/components/ui/button";
import { Alert } from "@/components/ui/feedback";
import { TextField } from "@/components/ui/field";
import { t } from "@/lib/copy";

import { resetPassword } from "../actions";
import { suggestAdminPassword, suggestPassword } from "../password";
import { fieldError, FormError } from "./form-result";
import { PasswordOnce } from "./password-once";

type Props = { personId: string; name: string; isAdmin: boolean; suggestion: string };

/** Confirms the reset, then shows the new password once, in this page's own state. */
export function ResetForm({ personId, name, isAdmin, suggestion }: Props) {
  const [state, action] = useActionState(resetPassword, null);
  const [password, setPassword] = useState(suggestion);

  if (state?.ok) {
    return (
      <div className="card">
        <Alert tone="warn" title={t("people.reset.success_title", { name })}>
          <p>{t("people.reset.success_body", { name })}</p>
        </Alert>
        <PasswordOnce password={state.data.password} copyLabel={t("people.reset.copy")} />
        <p className="muted">{t("people.reset.password_once", { name })}</p>
        <div className="actions">
          <ButtonLink href={`/admin/people/${personId}`}>{t("common.done")}</ButtonLink>
        </div>
      </div>
    );
  }

  return (
    <form className="card" action={action}>
      <input type="hidden" name="personId" value={personId} />
      <FormError state={state} />
      <p>{t("people.reset.body", { name })}</p>
      <TextField
        label={t("people.form.password.label")}
        hint={t(isAdmin ? "people.form.password.admin_rule" : "people.form.password.rule")}
        name="password"
        autoComplete="off"
        autoCapitalize="none"
        spellCheck={false}
        value={password}
        onChange={(event) => setPassword(event.target.value)}
        error={fieldError(state, "password")}
        required
      />
      <div className="actions">
        <Button variant="secondary" onClick={() => setPassword(isAdmin ? suggestAdminPassword() : suggestPassword())}>
          {t("people.form.password.suggest")}
        </Button>
      </div>
      <div className="actions">
        <SubmitButton pendingText={t("people.reset.working")}>{t("people.reset.confirm")}</SubmitButton>
        <ButtonLink href={`/admin/people/${personId}`} variant="secondary">
          {t("common.cancel")}
        </ButtonLink>
      </div>
    </form>
  );
}
