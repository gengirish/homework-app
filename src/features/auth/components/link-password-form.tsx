"use client";

import Link from "next/link";
import { useActionState } from "react";

import { SubmitButton } from "@/components/ui/button";
import { Alert } from "@/components/ui/feedback";
import { PasswordField } from "@/components/ui/field";
import { t } from "@/lib/copy";

import { choosePasswordFromLink } from "../actions";
import { LinkProblem } from "./link-problem";

export function LinkPasswordForm({ tokenHash, type }: { tokenHash: string; type: "invite" | "recovery" }) {
  const [state, action] = useActionState(choosePasswordFromLink, null);
  const fields = state && !state.ok ? state.fields : undefined;

  // The token is used up or never worked, so trying again with it can't succeed.
  if (fields?.link) return <LinkProblem type={type} text={state && !state.ok ? state.message : undefined} />;

  return (
    <form className="card" action={action}>
      <input type="hidden" name="tokenHash" value={tokenHash} />
      <input type="hidden" name="type" value={type} />
      {state && !state.ok && !fields && (
        <Alert tone="bad">
          <p>{state.message}</p>
        </Alert>
      )}
      <PasswordField
        label="New password"
        name="password"
        autoComplete="new-password"
        required
        hint={t("auth.password.rules")}
        error={fields?.password}
      />
      <PasswordField
        label="Type it again"
        name="repeat"
        autoComplete="new-password"
        required
        error={fields?.repeat}
      />
      <SubmitButton block>Save password</SubmitButton>
      <p style={{ margin: "1rem 0 0", textAlign: "center" }}>
        <Link href="/login">Back to sign in</Link>
      </p>
    </form>
  );
}
