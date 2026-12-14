"use client";

import { useActionState, type ReactNode } from "react";

import { ButtonLink, SubmitButton } from "@/components/ui/button";
import { Alert } from "@/components/ui/feedback";
import { Choice } from "@/components/ui/field";
import { PageHead } from "@/components/ui/page-head";
import { t } from "@/lib/copy";

import { endAssignment, moveStudent, reassignHomework, replaceTeacher, transferStudent } from "../actions";
import { Failure, Success } from "./outcome";

const actions = {
  move: moveStudent,
  transfer: transferStudent,
  replace: replaceTeacher,
  end: endAssignment,
  give: reassignHomework,
};

type Props = {
  kind: keyof typeof actions;
  /** Sent as hidden boxes. A list is sent under `name[]`, as the forms expect. */
  fields: Record<string, string | string[]>;
  /** The "also move open homework" tick, when the step has one. */
  tick?: { label: string; hint?: string };
  submitLabel: string;
  pendingText: string;
  danger?: boolean;
  /** Where "Cancel" goes, and where to go once it is done. */
  back: { href: string; label: string };
  /** Set when the thing to change is gone, for example because this very form just changed it. */
  unavailable?: string;
  /** The heading and warnings, shown above the card. Hidden once the change is done. */
  head: ReactNode;
  /** What happens, inside the card above the button. Hidden once the change is done. */
  children?: ReactNode;
};

/**
 * The last step of a change that takes effect at once. It is a page, not a pop-up: the person has
 * read what happens, and this button does it in one database call.
 */
export function ConfirmForm({
  kind,
  fields,
  tick,
  submitLabel,
  pendingText,
  danger,
  back,
  unavailable,
  head,
  children,
}: Props) {
  const [state, action] = useActionState(actions[kind], null);
  // Doing the change makes the page behind this form read differently (the student is now in the new
  // section, the old assignment has ended). So once it is done, only the result is shown.
  if (state?.ok) {
    return (
      <>
        <PageHead title="Classes and allocation" />
        <Success state={state} back={back} />
      </>
    );
  }
  if (unavailable) {
    return (
      <>
        <PageHead title="Classes and allocation" />
        <Alert tone="info" title={unavailable} />
        <div className="actions">
          <ButtonLink href={back.href}>{back.label}</ButtonLink>
        </div>
      </>
    );
  }
  return (
    <>
      {head}
      <div className="card">
        {children}
        <form action={action} noValidate>
          {Object.entries(fields).map(([name, value]) =>
            Array.isArray(value) ? (
              value.map((item) => <input key={`${name}-${item}`} type="hidden" name={`${name}[]`} value={item} />)
            ) : (
              <input key={name} type="hidden" name={name} value={value} />
            ),
          )}
          {tick && <Choice name="moveOpen" label={tick.label} hint={tick.hint} defaultChecked />}
          <Failure state={state} />
          <div className="actions">
            <SubmitButton variant={danger ? "danger" : "primary"} pendingText={pendingText}>
              {submitLabel}
            </SubmitButton>
            <ButtonLink variant="secondary" href={back.href}>
              {t("common.cancel")}
            </ButtonLink>
          </div>
        </form>
      </div>
    </>
  );
}
