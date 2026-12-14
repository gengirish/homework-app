"use client";

import { useState } from "react";

import { ButtonLink, SubmitButton } from "@/components/ui/button";
import { Alert } from "@/components/ui/feedback";
import { Choice, Select, TextField } from "@/components/ui/field";
import { createUser } from "@/features/users/actions";
import { t } from "@/lib/copy";

import { ActionMessage, fieldError } from "./action-message";
import { useFormAction } from "./use-form-action";
import type { CreateDone } from "../types";

export function CreateUserForm({ placements }: { placements: { id: string; label: string }[] }) {
  const { result, typed, run } = useFormAction<CreateDone>(createUser);
  const [role, setRole] = useState(typed.role ?? "student");
  const created = result?.ok ? result.data : null;

  return (
    <>
      {created && (
        <div className="stack">
          <Alert tone={created.classMissing ? "warn" : "ok"} title={created.name}>
            <p>{created.message}</p>
          </Alert>
          {created.password && (
            <div className="card">
              <h2>If the inbox cannot receive mail</h2>
              <p>
                Give this temporary password to {created.name} in person. We never send it by email. It is shown
                only now.
              </p>
              <p>
                <strong style={{ fontSize: "1.25rem", letterSpacing: ".05em" }}>{created.password}</strong>
              </p>
              <p className="muted small">{created.name} must change it the first time they sign in.</p>
            </div>
          )}
          <div className="actions">
            <ButtonLink href={`/admin/users/${created.userId}`} variant="secondary">
              Open {created.name}
            </ButtonLink>
            <ButtonLink href="/admin/users" variant="secondary">
              Back to users
            </ButtonLink>
          </div>
        </div>
      )}
      {result && !result.ok && <ActionMessage result={result} />}
      <form className="card" action={run}>
        <TextField label="Full name" name="fullName" autoComplete="off" required defaultValue={typed.fullName} error={fieldError(result, "fullName")} />
        <TextField
          label="First name"
          name="firstName"
          autoComplete="off"
          required
          defaultValue={typed.firstName}
          hint="Used in greetings and in the invite email."
          error={fieldError(result, "firstName")}
        />
        <Select
          label="Role"
          name="role"
          value={role}
          onChange={(event) => setRole(event.target.value)}
          hint="The role can't be changed later."
          error={fieldError(result, "role")}
        >
          <option value="student">Student</option>
          <option value="teacher">Teacher</option>
          <option value="admin">Admin</option>
        </Select>
        <TextField
          label="Email"
          name="email"
          type="email"
          autoComplete="off"
          required
          defaultValue={typed.email}
          hint="Each student needs a different email. Siblings who share a parent's inbox can use a plus address, like parent+riya@example.com."
          error={fieldError(result, "email")}
        />
        {role === "student" && (
          <>
            <TextField label="Guardian's name" name="guardianName" defaultValue={typed.guardianName} error={fieldError(result, "guardianName")} />
            <TextField
              label="Guardian's phone"
              name="guardianPhone"
              type="tel"
              inputMode="tel"
              defaultValue={typed.guardianPhone}
              hint="Used only for WhatsApp alerts, and only if the family has agreed."
              error={fieldError(result, "guardianPhone")}
            />
            <Select label="Class" name="sectionId" defaultValue={typed.sectionId ?? ""} error={fieldError(result, "sectionId")}>
              <option value="">Place later</option>
              {placements.map((placement) => (
                <option key={placement.id} value={placement.id}>
                  {placement.label}
                </option>
              ))}
            </Select>
            <TextField
              label="Roll number"
              name="rollNumber"
              inputMode="numeric"
              defaultValue={typed.rollNumber}
              hint="Optional. Only used when you choose a class."
              error={fieldError(result, "rollNumber")}
            />
          </>
        )}
        <fieldset>
          <legend>How do they get their first password?</legend>
          <div className="choices-box">
            <Choice
              type="radio"
              name="firstPassword"
              value="invite"
              defaultChecked={typed.firstPassword !== "temporary"}
              label="Send an invite email (they choose their password)"
            />
            <Choice
              type="radio"
              name="firstPassword"
              value="temporary"
              defaultChecked={typed.firstPassword === "temporary"}
              label="Set a temporary password (for an inbox that cannot receive mail)"
              hint="They must change it the first time they sign in."
            />
          </div>
        </fieldset>
        <div className="actions">
          <SubmitButton pendingText="Saving">{t("common.save")}</SubmitButton>
          <ButtonLink href="/admin/users" variant="secondary">
            {t("common.cancel")}
          </ButtonLink>
        </div>
      </form>
    </>
  );
}
