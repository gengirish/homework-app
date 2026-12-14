"use client";

import { SubmitButton } from "@/components/ui/button";
import { turnBackOn } from "@/features/users/actions";

import { ActionMessage } from "./action-message";
import { useFormAction } from "./use-form-action";
import type { Done } from "../types";

/** Turns a paused or closed account back on, and stays on the page it is in. */
export function ReactivateButton({ userId, name }: { userId: string; name: string }) {
  const { result, run } = useFormAction<Done>(turnBackOn);
  return (
    <form action={run} className="inline">
      <input type="hidden" name="userId" value={userId} />
      <SubmitButton small variant="secondary" aria-label={`Turn back on ${name}`} pendingText="Turning on">
        Turn back on
      </SubmitButton>
      {result && !result.ok && <ActionMessage result={result} />}
    </form>
  );
}
