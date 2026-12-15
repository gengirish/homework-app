"use client";

import { useActionState, useState } from "react";

import { ButtonLink, SubmitButton, Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/feedback";
import { Choice, Select, TextField } from "@/components/ui/field";
import { t } from "@/lib/copy";

import { createPerson } from "../actions";
import { suggestAdminPassword, suggestPassword } from "../password";
import type { CountryOption } from "../format";
import type { Created } from "../types";
import { fieldError, FormError } from "./form-result";
import { PasswordOnce } from "./password-once";

type Student = { id: string; name: string };
type Props = { countries: CountryOption[]; students: Student[]; isLead: boolean; suggestion: string };

/** Remounts the form for "Add another person", which clears everything that was typed. */
export function CreatePerson(props: Props) {
  const [round, setRound] = useState(0);
  return <CreateForm key={round} {...props} onAnother={() => setRound((n) => n + 1)} />;
}

function CreateForm({ countries, students, isLead, suggestion, onAnother }: Props & { onAnother: () => void }) {
  const [state, action] = useActionState(createPerson, null);
  // Controlled, because React empties a form after an action and a failed try must keep what was typed.
  const [role, setRole] = useState("teacher");
  const [fullName, setFullName] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [country, setCountry] = useState(countries[0]?.code ?? "AE");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState(suggestion);
  const [lead, setLead] = useState(false);
  const [linked, setLinked] = useState<string[]>([]);

  if (state?.ok) return <CreatedPanel data={state.data} onAnother={onAnother} />;

  const chooseRole = (next: string) => {
    setRole(next);
    // An admin needs 12 characters, so give them a longer suggestion at once.
    if (next === "admin" && password.length < 12) setPassword(suggestAdminPassword());
    if (next !== "admin") setLead(false);
  };

  return (
    <form className="card" action={action}>
      <FormError state={state} />
      <TextField
        label={t("people.form.name.label")}
        hint={t("people.form.name.helper")}
        name="fullName"
        value={fullName}
        onChange={(event) => setFullName(event.target.value)}
        error={fieldError(state, "fullName")}
        autoComplete="off"
        required
      />
      <TextField
        label={t("people.form.display_name.label")}
        hint={t("people.form.display_name.helper")}
        name="displayName"
        value={displayName}
        onChange={(event) => setDisplayName(event.target.value)}
        error={fieldError(state, "displayName")}
        autoComplete="off"
      />
      <Select
        label={t("people.form.role.label")}
        hint={isLead ? undefined : t("people.form.role.admin_lead_only")}
        name="role"
        value={role}
        onChange={(event) => chooseRole(event.target.value)}
        error={fieldError(state, "role")}
      >
        <option value="teacher">{t("people.form.role.teacher")}</option>
        <option value="student">{t("people.form.role.student")}</option>
        <option value="parent">{t("people.form.role.parent")}</option>
        {isLead && <option value="admin">{t("people.form.role.admin")}</option>}
      </Select>
      {role === "admin" && (
        <Choice label={t("role.lead")} name="isLead" checked={lead} onChange={(event) => setLead(event.target.checked)} />
      )}
      <Select
        label="Country"
        name="country"
        value={country}
        onChange={(event) => setCountry(event.target.value)}
        error={fieldError(state, "country")}
      >
        {countries.map((option) => (
          <option key={option.code} value={option.code}>
            {option.label}
          </option>
        ))}
      </Select>
      <TextField
        label={t("people.form.phone.label")}
        hint={
          <>
            {t("people.form.phone.helper")} {t("people.form.phone.example")}
            <span className="hint block">{t("people.form.shared_phone_help")}</span>
          </>
        }
        name="phone"
        type="tel"
        inputMode="tel"
        autoComplete="off"
        value={phone}
        onChange={(event) => setPhone(event.target.value)}
        error={fieldError(state, "phone")}
        required
      />
      <TextField
        label={t("people.form.email.label")}
        hint={t("people.form.email.helper")}
        name="email"
        type="email"
        autoComplete="off"
        value={email}
        onChange={(event) => setEmail(event.target.value)}
        error={fieldError(state, "email")}
      />
      {role === "parent" && (
        <fieldset>
          <legend>{t("people.form.link_parent.label")}</legend>
          <p className="hint">{t("people.form.link_parent.helper")}</p>
          {students.length === 0 && <p className="muted">{t("people.form.link_parent.none")}</p>}
          <div className="max-h-64 overflow-y-auto">
            {students.map((student) => (
              <Choice
                key={student.id}
                label={student.name}
                name="studentIds[]"
                value={student.id}
                checked={linked.includes(student.id)}
                onChange={(event) =>
                  setLinked((current) =>
                    event.target.checked ? [...current, student.id] : current.filter((id) => id !== student.id),
                  )
                }
              />
            ))}
          </div>
        </fieldset>
      )}
      <TextField
        label={t("people.form.password.label")}
        hint={`${t("people.form.password.helper")} ${t(role === "admin" ? "people.form.password.admin_rule" : "people.form.password.rule")}`}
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
        <Button variant="secondary" onClick={() => setPassword(role === "admin" ? suggestAdminPassword() : suggestPassword())}>
          {t("people.form.password.suggest")}
        </Button>
      </div>
      <div className="actions">
        <SubmitButton pendingText={t("common.loading")}>{t("people.form.submit_create")}</SubmitButton>
        <ButtonLink href="/admin/people" variant="secondary">
          {t("common.cancel")}
        </ButtonLink>
      </div>
    </form>
  );
}

function CreatedPanel({ data, onAnother }: { data: Created; onAnother: () => void }) {
  const message = t("people.created.message_template", {
    name: data.name,
    phone: data.phoneShown,
    password: data.password,
  });
  return (
    <div className="card">
      <Alert tone="ok" title={t("people.created.title", { name: data.name })}>
        <p>{t("people.created.body", { name: data.name })}</p>
      </Alert>
      {data.linkFailed > 0 && <Alert tone="warn">{t("people.link.err")}</Alert>}
      <PasswordOnce password={data.password} copyLabel={t("people.created.copy")} message={message} />
      <p className="muted">{t("people.created.password_once")}</p>
      <div className="actions">
        <ButtonLink href={`/admin/people/${data.personId}`} variant="secondary">
          {data.name}
        </ButtonLink>
        <Button variant="secondary" onClick={onAnother}>
          {t("people.created.next_add_another")}
        </Button>
        <ButtonLink href="/admin/people">{t("people.created.next_done")}</ButtonLink>
      </div>
    </div>
  );
}
