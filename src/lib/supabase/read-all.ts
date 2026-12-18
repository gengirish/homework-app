/** The API returns at most this many rows per request (`max_rows` in supabase/config.toml), without saying so. */
export const MAX_ROWS = 1000;

/**
 * Reads every row of a list, page by page, so a long one is never cut short without an error. Throws
 * `message` if any page fails: half a list looks like a whole one. The query must have a complete order
 * (end it with a unique column), or a row could be missed or repeated between pages.
 */
export async function readAll<Row>(
  message: string,
  page: (from: number, to: number) => PromiseLike<{ data: Row[] | null; error: unknown }>,
): Promise<Row[]> {
  const rows: Row[] = [];
  for (let from = 0; ; from += MAX_ROWS) {
    const { data, error } = await page(from, from + MAX_ROWS - 1);
    if (error || !data) throw new Error(message);
    rows.push(...data);
    if (data.length < MAX_ROWS) return rows;
  }
}
