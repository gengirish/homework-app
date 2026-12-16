"use client";

import { useActionState, useState } from "react";

import { ButtonLink, SubmitButton } from "@/components/ui/button";
import { Alert } from "@/components/ui/feedback";
import { Select, TextArea } from "@/components/ui/field";
import { Icon } from "@/components/ui/icon";
import { t } from "@/lib/copy";

import { hideMessage } from "../actions";
import { HIDE_REASONS, OTHER_REASON } from "../reasons";

/** The reason is required, from the choices or "Other" in words. There is no way back from here (C13). */
export function HideForm({ messageId, cancelHref }: { messageId: string; cancelHref: string }) {
  const [state, action] = useActionState(hideMessage, null);
  const [choice, setChoice] = useState("");
  const fields = state && !state.ok ? state.fields : undefined;
  return (
    <form action={action} className="card">
      <input type="hidden" name="messageId" value={messageId} />
      {state && !state.ok && !fields && <Alert tone="bad">{state.message}</Alert>}
      <p>{t("flags.hide.body")}</p>
      <Select
        label={t("flags.hide.reason.label")}
        name="reasonChoice"
        value={choice}
        onChange={(event) => setChoice(event.target.value)}
        hint={t("flags.hide.reason.helper")}
        error={fields?.reasonChoice}
        required
      >
        <option value="" disabled>
          {t("flags.hide.reason.label")}
        </option>
        {HIDE_REASONS.map((reason) => (
          <option key={reason.code} value={reason.code}>
            {t(reason.key)}
          </option>
        ))}
        <option value={OTHER_REASON}>{t("flags.hide.reason.other")}</option>
      </Select>
      {choice === OTHER_REASON && (
        <TextArea
          label={t("flags.hide.reason.other_label")}
          name="reasonOther"
          rows={3}
          maxLength={500}
          error={fields?.reasonOther}
          required
        />
      )}
      <p className="hint">{t("flags.hide.attachment_note")}</p>
      <p className="hint">{t("flags.hide.correct_hint")}</p>
      <div className="actions">
        <SubmitButton variant="danger" pendingText={t("common.loading")}>
          <Icon name="eyeoff" />
          <span>{t("flags.hide.confirm")}</span>
        </SubmitButton>
        <ButtonLink variant="secondary" href={cancelHref}>
          {t("common.cancel")}
        </ButtonLink>
      </div>
    </form>
  );
}
