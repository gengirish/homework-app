"use client";

import { useActionState, useState } from "react";

import { ButtonLink, SubmitButton } from "@/components/ui/button";
import { Select, TextField } from "@/components/ui/field";
import { t } from "@/lib/copy";

import { changeLoginId } from "../actions";
import type { CountryOption } from "../format";
import { fieldError, FormError } from "./form-result";

type Props = { personId: string; name: string; countries: CountryOption[]; country: string; number: string };

/** The confirmation page for a new mobile number. The person is signed out of every phone when it is saved. */
export function LoginForm({ personId, name, countries, country: first, number: firstNumber }: Props) {
  const [state, action] = useActionState(changeLoginId, null);
  const [country, setCountry] = useState(first);
  const [number, setNumber] = useState(firstNumber);
  return (
    <form className="card" action={action}>
      <input type="hidden" name="personId" value={personId} />
      <FormError state={state} />
      <p>{`${name} will be signed out of every phone at once, and the old number stops working as a sign-in name. Tell ${name} the new one.`}</p>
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
        hint={`${t("people.form.phone.helper")} ${t("people.form.shared_phone_help")}`}
        name="phone"
        type="tel"
        inputMode="tel"
        autoComplete="off"
        value={number}
        onChange={(event) => setNumber(event.target.value)}
        error={fieldError(state, "phone")}
        required
      />
      <div className="actions">
        <SubmitButton pendingText={t("common.loading")}>Change mobile number</SubmitButton>
        <ButtonLink href={`/admin/people/${personId}`} variant="secondary">
          {t("common.cancel")}
        </ButtonLink>
      </div>
    </form>
  );
}
