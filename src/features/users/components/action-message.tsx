import { Alert } from "@/components/ui/feedback";
import type { ActionState } from "@/lib/forms";

/** What an action said: green when it worked, red with its reason when it did not. */
export function ActionMessage<T extends { message: string }>({ result }: { result: ActionState<T> }) {
  if (!result) return null;
  return result.ok ? (
    <Alert tone="ok">
      <p>{result.data.message}</p>
    </Alert>
  ) : (
    <Alert tone="bad">
      <p>{result.message}</p>
    </Alert>
  );
}

/** The error for one box, from `result.fields`. */
export function fieldError(result: ActionState<unknown>, name: string): string | undefined {
  return result && !result.ok ? result.fields?.[name] : undefined;
}
