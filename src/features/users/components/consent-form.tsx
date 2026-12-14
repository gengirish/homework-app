"use client";

import { SubmitButton } from "@/components/ui/button";
import { Choice, Select } from "@/components/ui/field";
import { saveConsent } from "@/features/users/actions";
import { t } from "@/lib/copy";
import { formatDateTime } from "@/lib/format";

import { ActionMessage } from "./action-message";
import { useFormAction } from "./use-form-action";
import { languageLabel, methodLabel } from "../labels";
import type { Done } from "../types";

export type Consent = {
  whatsappOptIn: boolean;
  consentAt: string | null;
  method: string | null;
  language: string | null;
  withdrawnAt: string | null;
  recordedBy: string | null;
};

function describe(consent: Consent): string {
  if (consent.withdrawnAt) return t("admin.users.consent_withdrawn", { date: formatDateTime(consent.withdrawnAt) });
  if (consent.consentAt) return t("admin.users.consent_saved", { date: formatDateTime(consent.consentAt) });
  return t("admin.users.consent_missing");
}

export function ConsentForm({ studentId, consent }: { studentId: string; consent: Consent }) {
  const { result, typed, run } = useFormAction<Done>(saveConsent);
  const given = Boolean(consent.consentAt) && !consent.withdrawnAt;
  const details = [
    consent.method && (methodLabel[consent.method as keyof typeof methodLabel] ?? null),
    consent.language && (languageLabel[consent.language as keyof typeof languageLabel] ?? null),
    consent.recordedBy && `recorded by ${consent.recordedBy}`,
  ].filter(Boolean);
  return (
    <form className="card" action={run}>
      <h2>WhatsApp consent</h2>
      <p>{describe(consent)}</p>
      {consent.consentAt && details.length > 0 && <p className="muted small">{details.join(". ")}.</p>}
      {given && <p className="muted small">WhatsApp alerts are {consent.whatsappOptIn ? "on" : "off"}.</p>}
      <input type="hidden" name="studentId" value={studentId} />
      <Select label="How was it agreed?" name="method" defaultValue={typed.method ?? consent.method ?? "signed_form"}>
        <option value="signed_form">Signed form</option>
        <option value="in_person">In person</option>
        <option value="message">Message</option>
      </Select>
      <Select label="Language for alerts" name="language" defaultValue={typed.language ?? consent.language ?? "en"}>
        <option value="en">English</option>
        <option value="hi">Hindi</option>
      </Select>
      <Choice
        name="optIn"
        label={t("admin.users.consent_label")}
        defaultChecked={typed.optIn ? typed.optIn === "on" : consent.whatsappOptIn}
      />
      <ActionMessage result={result} />
      <div className="actions">
        <SubmitButton name="given" value="yes" pendingText="Saving">
          Record consent
        </SubmitButton>
        {given && (
          <SubmitButton name="given" value="no" variant="secondary" pendingText="Saving">
            Withdraw consent
          </SubmitButton>
        )}
      </div>
    </form>
  );
}
