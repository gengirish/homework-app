import { z } from "zod";

type Value = string | string[] | undefined;

/** The first value of a query parameter, which may have been given more than once. */
export const first = (value: Value) => (Array.isArray(value) ? value[0] : value);

export const many = (value: Value): string[] => (value === undefined ? [] : Array.isArray(value) ? value : [value]);

/** An id from a path or a query, or null when it is missing or not an id. */
export function uuidOf(value: Value): string | null {
  const parsed = z.uuid().safeParse(first(value));
  return parsed.success ? parsed.data : null;
}

/** Only ids, and each once. Anything else is dropped. */
export function uuidsOf(value: Value): string[] {
  return [...new Set(many(value).filter((item) => z.uuid().safeParse(item).success))];
}
