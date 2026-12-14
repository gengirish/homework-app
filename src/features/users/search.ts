const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Makes text safe inside an ILIKE pattern: `\`, `%` and `_` match themselves, and `*` is dropped
 * because PostgREST reads it as a wildcard in its own filter syntax.
 */
export function escapeLike(text: string): string {
  return text.replace(/\*/g, "").replace(/[\\%_]/g, "\\$&");
}

/** "%text%" for ILIKE: anything that contains the text. */
export const likePattern = (text: string): string => `%${escapeLike(text)}%`;

/**
 * Wraps a value in double quotes for a PostgREST filter string, so that `,` `(` `)` and `.` inside it
 * are plain text. Inside quotes only `\` and `"` are special, and both are escaped.
 */
export function quoteFilterValue(value: string): string {
  return `"${value.replace(/[\\"]/g, "\\$&")}"`;
}

/**
 * The `or` filter for the user list: names that contain the text, plus students whose email did
 * (`studentIds` come from `student_contacts`). Staff emails are not in the database, so they are not searched.
 */
export function searchFilter(text: string, studentIds: string[]): string {
  const parts = [`full_name.ilike.${quoteFilterValue(likePattern(text))}`];
  const ids = studentIds.filter((value) => uuid.test(value));
  if (ids.length > 0) parts.push(`id.in.(${ids.join(",")})`);
  return parts.join(",");
}
