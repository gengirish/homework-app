"use client";

import { useActionState } from "react";

import { ButtonLink, SubmitButton } from "@/components/ui/button";

import { changeLead } from "../actions";
import { FormError } from "./form-result";

/** The confirmation page for making an admin a lead, or taking that away. Only a lead gets here. */
export function LeadForm({ personId, name, makeLead }: { personId: string; name: string; makeLead: boolean }) {
  const [state, action] = useActionState(changeLead, null);
  return (
    <form className="card" action={action}>
      <input type="hidden" name="personId" value={personId} />
      {makeLead && <input type="hidden" name="isLead" value="on" />}
      <FormError state={state} />
      <p>
        {makeLead
          ? `A lead can do everything a coordinator can, and can also make admins and change their accounts. Make ${name} a lead only if you trust them with that.`
          : `${name} will stay an admin and keep seeing every group, but can no longer make admins or change other admins' accounts.`}
      </p>
      <div className="actions">
        <SubmitButton pendingText="Saving.">{makeLead ? `Make ${name} a lead` : `Remove lead rights from ${name}`}</SubmitButton>
        <ButtonLink href={`/admin/people/${personId}`} variant="secondary">
          Cancel
        </ButtonLink>
      </div>
    </form>
  );
}
