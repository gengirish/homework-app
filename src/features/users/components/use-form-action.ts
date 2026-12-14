"use client";

import { useActionState } from "react";

import type { ActionState } from "@/lib/forms";

export type Typed = Record<string, string>;

/**
 * Wraps a server action for `useActionState`. React clears a form after every action, so when the
 * action fails we keep what was typed and hand it back for `defaultValue`. Passwords are never kept.
 */
export function useFormAction<T>(action: (state: ActionState<T>, form: FormData) => Promise<ActionState<T>>) {
  const [state, run, pending] = useActionState(
    async (_: { result: ActionState<T>; typed: Typed }, form: FormData) => {
      const result = await action(null, form);
      const typed: Typed = {};
      if (result && !result.ok) {
        for (const [key, value] of form.entries()) {
          if (typeof value === "string" && !key.startsWith("$") && !/password/i.test(key)) typed[key] = value;
        }
      }
      return { result, typed };
    },
    { result: null as ActionState<T>, typed: {} as Typed },
  );
  return { result: state.result, typed: state.typed, run, pending };
}
