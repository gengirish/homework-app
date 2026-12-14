import { z } from "zod";

type Value = string | string[] | undefined;

/** The first value of a query parameter, which may have been given more than once. */
export const first = (value: Value) => (Array.isArray(value) ? value[0] : value);

/** An id from the address, or null when it is missing or not an id. */
export function uuidOf(value: Value): string | null {
  const parsed = z.uuid().safeParse(first(value));
  return parsed.success ? parsed.data : null;
}
