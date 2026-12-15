"use client";

import { useActionState } from "react";

import { ButtonLink, SubmitButton } from "@/components/ui/button";
import { TextArea } from "@/components/ui/field";
import { t } from "@/lib/copy";

import { changeStatus } from "../actions";
import { fieldError, FormError } from "./form-result";

type Props = {
  personId: string;
  status: "suspended" | "deactivated" | "active";
  name: string;
};

const texts = {
  suspended: { body: "people.suspend.body", confirm: "people.suspend.confirm", reason: "people.suspend.reason.label" },
  deactivated: { body: "people.deactivate.body", confirm: "people.deactivate.confirm", reason: "people.deactivate.reason.label" },
  active: { body: "people.reactivate.body", confirm: "people.reactivate.confirm", reason: null },
} as const;

/** The confirmation page for Suspend, Deactivate and Switch back on. Nothing happens until this is sent. */
export function StatusForm({ personId, status, name }: Props) {
  const [state, action] = useActionState(changeStatus, null);
  const text = texts[status];
  return (
    <form className="card" action={action}>
      <input type="hidden" name="personId" value={personId} />
      <input type="hidden" name="status" value={status} />
      <FormError state={state} />
      <p>{t(text.body, { name })}</p>
      {status === "deactivated" && <p className="muted">{t("people.deactivate.note")}</p>}
      {text.reason && <TextArea label={t(text.reason)} name="reason" rows={3} maxLength={500} error={fieldError(state, "reason")} />}
      <div className="actions">
        <SubmitButton variant={status === "deactivated" ? "danger" : "primary"} pendingText={t("common.loading")}>
          {t(text.confirm, { name })}
        </SubmitButton>
        <ButtonLink href={`/admin/people/${personId}`} variant="secondary">
          {t("common.cancel")}
        </ButtonLink>
      </div>
    </form>
  );
}
