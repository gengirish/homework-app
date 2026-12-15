import { Alert } from "@/components/ui/feedback";
import type { ActionState } from "@/lib/forms";

/** The message at the top of a form after a failed try. Field errors sit beside their boxes as well. */
export function FormError({ state }: { state: ActionState<unknown> }) {
  if (!state || state.ok) return null;
  return <Alert tone="bad">{state.message}</Alert>;
}

export const fieldError = (state: ActionState<unknown>, name: string): string | undefined =>
  state && !state.ok ? state.fields?.[name] : undefined;
