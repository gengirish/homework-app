"use client";

import { ButtonLink, SubmitButton } from "@/components/ui/button";
import { TextField } from "@/components/ui/field";
import { changeLoginEmail } from "@/features/users/actions";
import { t } from "@/lib/copy";

import { ActionMessage, fieldError } from "./action-message";
import { useFormAction } from "./use-form-action";
import type { Done } from "../types";

export function EmailChangeForm({ userId, name }: { userId: string; name: string }) {
  const { result, typed, run } = useFormAction<Done>(changeLoginEmail);
  const worked = result?.ok === true;
  return (
    <form className="card" action={run}>
      <p>{t("admin.users.email_change_confirm", { name })}</p>
      <input type="hidden" name="userId" value={userId} />
      <TextField
        label="New login email"
        name="email"
        type="email"
        autoComplete="off"
        required
        defaultValue={typed.email}
        error={fieldError(result, "email")}
      />
      <ActionMessage result={result} />
      <div className="actions">
        {!worked && <SubmitButton pendingText="Changing">Change login email</SubmitButton>}
        <ButtonLink href={`/admin/users/${userId}`} variant="secondary">
          {worked ? `Back to ${name}` : t("common.cancel")}
        </ButtonLink>
      </div>
    </form>
  );
}
