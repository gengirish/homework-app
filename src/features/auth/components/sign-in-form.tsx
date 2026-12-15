"use client";

import { useActionState, useState } from "react";

import { SubmitButton } from "@/components/ui/button";
import { Alert } from "@/components/ui/feedback";
import { PasswordField, Select, TextField } from "@/components/ui/field";
import type { ActionResult } from "@/lib/contracts/result";
import type { ActionState } from "@/lib/forms";
import { t } from "@/lib/copy";

import { signIn } from "../actions";
import type { CountryOption } from "../countries";

export function SignInForm({
  next,
  countries,
  defaultCountry = "GB",
}: {
  next: string | null;
  countries: { first: CountryOption[]; others: CountryOption[] };
  defaultCountry?: string;
}) {
  const [state, action] = useActionState(
    async (previous: ActionState, form: FormData): Promise<ActionResult> => {
      // The server can't tell an offline phone from a slow one, so this is the one place that can (R1.18).
      if (!navigator.onLine) return { ok: false, message: t("signin.err.offline") };
      return signIn(previous, form);
    },
    null,
  );
  // React clears the boxes after each send. The country and number are kept; the password never is.
  const [country, setCountry] = useState(defaultCountry);
  const [phone, setPhone] = useState("");
  const fields = state && !state.ok ? state.fields : undefined;

  return (
    <>
      {state && !state.ok && !fields && (
        <Alert tone="bad">
          <p>{state.message}</p>
        </Alert>
      )}
      <form className="card" action={action}>
        {next && <input type="hidden" name="next" value={next} />}
        <Select
          label={t("signin.country.label")}
          name="country"
          value={country}
          onChange={(event) => setCountry(event.target.value)}
        >
          {countries.first.map((option) => (
            <option key={option.code} value={option.code}>
              {option.label}
            </option>
          ))}
          <optgroup label={t("signin.country.other")}>
            {countries.others.map((option) => (
              <option key={option.code} value={option.code}>
                {option.label}
              </option>
            ))}
          </optgroup>
        </Select>
        <TextField
          label={t("signin.phone.label")}
          name="phone"
          type="tel"
          inputMode="tel"
          autoComplete="username"
          autoCapitalize="none"
          spellCheck={false}
          placeholder={t("signin.phone.placeholder")}
          hint="Add the letter your coordinator gave you, if there is one. For example: 7700 900123 b"
          required
          value={phone}
          onChange={(event) => setPhone(event.target.value)}
          error={fields?.phone}
        />
        <PasswordField
          label={t("signin.password.label")}
          name="password"
          autoComplete="current-password"
          required
          error={fields?.password}
        />
        <SubmitButton block pendingText={t("signin.loading")}>
          {t("signin.submit")}
        </SubmitButton>
      </form>
    </>
  );
}
