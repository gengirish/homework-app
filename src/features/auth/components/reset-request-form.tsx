"use client";

import Link from "next/link";
import { useActionState, useState } from "react";

import { SubmitButton } from "@/components/ui/button";
import { Alert } from "@/components/ui/feedback";
import { TextField } from "@/components/ui/field";
import { t } from "@/lib/copy";

import { requestReset } from "../actions";

export function ResetRequestForm() {
  const [state, action] = useActionState(requestReset, null);
  const [email, setEmail] = useState("");

  if (state?.ok) {
    return (
      <>
        <h1 className="text-center">Check your email</h1>
        <div className="card" role="status">
          <Alert tone="ok" title={t("auth.reset.sent")}>
            <p>{t("auth.reset.sent_note")}</p>
          </Alert>
          <p>No email after 10 minutes? Ask your school office. They can set a temporary password for you.</p>
          <p style={{ margin: 0 }}>
            <Link href="/login">Back to sign in</Link>
          </p>
        </div>
      </>
    );
  }

  const fields = state && !state.ok ? state.fields : undefined;
  return (
    <>
      <h1 className="text-center">{t("auth.reset.title")}</h1>
      <form className="card" action={action}>
        <p>{t("auth.reset.intro")}</p>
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
        <SubmitButton block>{t("auth.reset.submit")}</SubmitButton>
        <p style={{ margin: "1rem 0 0", textAlign: "center" }}>
          <Link href="/login">Back to sign in</Link>
        </p>
      </form>
    </>
  );
}
