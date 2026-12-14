"use client";

import Link from "next/link";
import { useActionState, useState } from "react";

import { SubmitButton } from "@/components/ui/button";
import { Alert } from "@/components/ui/feedback";
import { PasswordField, TextField } from "@/components/ui/field";
import { t } from "@/lib/copy";

import { signIn } from "../actions";

export function SignInForm({ next }: { next: string | null }) {
  const [state, action] = useActionState(signIn, null);
  // React clears the boxes after each send. The email is kept; the password never is.
  const [email, setEmail] = useState("");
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
        <TextField
          label="Email"
          name="email"
          type="email"
          autoComplete="username"
          inputMode="email"
          autoCapitalize="none"
          spellCheck={false}
          required
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          error={fields?.email}
        />
        <PasswordField
          label="Password"
          name="password"
          autoComplete="current-password"
          required
          error={fields?.password}
        />
        <SubmitButton block pendingText={t("auth.login.loading")}>
          {t("auth.login.submit")}
        </SubmitButton>
        <p style={{ margin: "1rem 0 0", textAlign: "center" }}>
          <Link href="/forgot-password">{t("auth.login.forgot_link")}</Link>
        </p>
      </form>
    </>
  );
}
