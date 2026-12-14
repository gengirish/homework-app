import { ButtonLink } from "@/components/ui/button";
import { Alert } from "@/components/ui/feedback";

import type { AllocationState } from "../actions";

/** What the person is told after sending a form: nothing yet, what went wrong, or what was done. */
export function Failure({ state }: { state: AllocationState }) {
  if (!state || state.ok) return null;
  return (
    <Alert tone="bad" title={state.message} />
  );
}

export function Success({
  state,
  back,
}: {
  state: Extract<NonNullable<AllocationState>, { ok: true }>;
  back?: { href: string; label: string };
}) {
  return (
    <>
      <Alert tone="ok" title={state.data.message} />
      {state.data.warning && <Alert tone="warn">{state.data.warning}</Alert>}
      {back && (
        <div className="actions">
          <ButtonLink href={back.href}>{back.label}</ButtonLink>
        </div>
      )}
    </>
  );
}
