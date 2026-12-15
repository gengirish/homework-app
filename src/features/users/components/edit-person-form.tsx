"use client";

import { useActionState, useState } from "react";

import { SubmitButton } from "@/components/ui/button";
import { Alert } from "@/components/ui/feedback";
import { TextField } from "@/components/ui/field";
import { t } from "@/lib/copy";

import { editPerson } from "../actions";
import { fieldError, FormError } from "./form-result";

type Props = {
  personId: string;
  fullName: string;
  displayName: string;
  email: string;
  /** False for a coordinator looking at their own row: the database allows only their names. */
  canEditEmail: boolean;
};

export function EditPersonForm({ personId, fullName, displayName, email, canEditEmail }: Props) {
  const [state, action] = useActionState(editPerson, null);
  const [full, setFull] = useState(fullName);
  const [shown, setShown] = useState(displayName);
  const [mail, setMail] = useState(email);
  return (
    <form className="card" action={action}>
      <input type="hidden" name="personId" value={personId} />
      <FormError state={state} />
      {state?.ok && <Alert tone="ok">{t("people.form.saved")}</Alert>}
      <TextField
        label={t("people.form.name.label")}
        hint={t("people.form.name.helper")}
        name="fullName"
        value={full}
        onChange={(event) => setFull(event.target.value)}
        error={fieldError(state, "fullName")}
        autoComplete="off"
        required
      />
      <TextField
        label={t("people.form.display_name.label")}
        hint={t("people.form.display_name.helper")}
        name="displayName"
        value={shown}
        onChange={(event) => setShown(event.target.value)}
        error={fieldError(state, "displayName")}
        autoComplete="off"
      />
      {canEditEmail && (
        <TextField
          label={t("people.form.email.label")}
          hint={t("people.form.email.helper")}
          name="email"
          type="email"
          autoComplete="off"
          value={mail}
          onChange={(event) => setMail(event.target.value)}
          error={fieldError(state, "email")}
        />
      )}
      <div className="actions">
        <SubmitButton pendingText={t("common.loading")}>{t("people.form.submit_save")}</SubmitButton>
      </div>
    </form>
  );
}
