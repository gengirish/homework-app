"use client";

import { SubmitButton } from "@/components/ui/button";
import { TextField } from "@/components/ui/field";
import { saveContacts } from "@/features/users/actions";
import { t } from "@/lib/copy";

import { ActionMessage, fieldError } from "./action-message";
import { useFormAction } from "./use-form-action";
import type { Done } from "../types";

type Values = { phone: string; address: string; guardianName: string; guardianPhone: string };

export function ContactsForm({ studentId, values }: { studentId: string; values: Values }) {
  const { result, typed, run } = useFormAction<Done>(saveContacts);
  const value = (name: keyof Values) => typed[name] ?? values[name];
  return (
    <form className="card" action={run}>
      <h2>{t("admin.users.contacts_title")}</h2>
      <p className="muted">{t("admin.users.contacts_privacy")}</p>
      <input type="hidden" name="studentId" value={studentId} />
      <TextField
        label="Student's phone"
        name="phone"
        type="tel"
        inputMode="tel"
        defaultValue={value("phone")}
        error={fieldError(result, "phone")}
      />
      <TextField label="Address" name="address" defaultValue={value("address")} error={fieldError(result, "address")} />
      <TextField
        label="Guardian's name"
        name="guardianName"
        defaultValue={value("guardianName")}
        error={fieldError(result, "guardianName")}
      />
      <TextField
        label="Guardian's phone"
        name="guardianPhone"
        type="tel"
        inputMode="tel"
        defaultValue={value("guardianPhone")}
        hint="Used only for WhatsApp alerts, and only if the family has agreed."
        error={fieldError(result, "guardianPhone")}
      />
      <ActionMessage result={result} />
      <div className="actions">
        <SubmitButton pendingText="Saving">{t("common.save")}</SubmitButton>
      </div>
    </form>
  );
}
