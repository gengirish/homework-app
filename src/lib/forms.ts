import { z } from "zod";

import type { ActionResult } from "@/lib/contracts/result";
import { t } from "@/lib/copy";

/** What `useActionState` holds: null until the form has been sent once. */
export type ActionState<T = undefined> = ActionResult<T> | null;

type Failure = Extract<ActionResult, { ok: false }>;

/** Checks a form against its contract. On failure, returns the result a server action can send back. */
export function parseForm<S extends z.ZodType>(
  schema: S,
  form: FormData,
): { ok: true; data: z.output<S> } | Failure {
  const values: Record<string, unknown> = {};
  for (const key of new Set(form.keys())) {
    // Names ending in [] are lists, such as the ticked boxes "studentIds[]".
    if (key.endsWith("[]")) values[key.slice(0, -2)] = form.getAll(key);
    else if (!key.startsWith("$")) values[key] = form.get(key);
  }
  const parsed = schema.safeParse(values);
  if (parsed.success) return { ok: true, data: parsed.data };
  const fields: Record<string, string> = {};
  for (const issue of parsed.error.issues) fields[String(issue.path[0] ?? "form")] ??= issue.message;
  return { ok: false, message: "Check the marked boxes and try again.", fields };
}

export const failed = (message: string = t("common.error_generic")): Failure => ({ ok: false, message });
