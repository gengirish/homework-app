"use client";

import { SubmitButton } from "@/components/ui/button";
import { TextField } from "@/components/ui/field";
import { renameUser } from "@/features/users/actions";
import { t } from "@/lib/copy";

import { ActionMessage, fieldError } from "./action-message";
import { useFormAction } from "./use-form-action";
import type { Done } from "../types";

export function NamesForm({ userId, fullName, firstName }: { userId: string; fullName: string; firstName: string }) {
  const { result, typed, run } = useFormAction<Done>(renameUser);
  return (
    <form className="card" action={run}>
      <h2>Name</h2>
      <input type="hidden" name="userId" value={userId} />
      <TextField
        label="Full name"
        name="fullName"
        required
        defaultValue={typed.fullName ?? fullName}
        error={fieldError(result, "fullName")}
      />
      <TextField
        label="First name"
        name="firstName"
        required
        defaultValue={typed.firstName ?? firstName}
        hint="Used in greetings and in alerts."
        error={fieldError(result, "firstName")}
      />
      <ActionMessage result={result} />
      <div className="actions">
        <SubmitButton pendingText="Saving">{t("common.save")}</SubmitButton>
      </div>
    </form>
  );
}
