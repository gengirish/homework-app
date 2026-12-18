import { describe, expect, it, vi } from "vitest";

import { MAX_ROWS, readAll } from "./read-all";

/** Answers like the API: never more than MAX_ROWS, however many are asked for. */
const table = (count: number) => {
  const rows = Array.from({ length: count }, (_, n) => n);
  return vi.fn(async (from: number, to: number) => ({ data: rows.slice(from, Math.min(to + 1, from + MAX_ROWS)), error: null }));
};

describe("readAll", () => {
  it.each([0, 1, MAX_ROWS - 1, MAX_ROWS, MAX_ROWS + 1, 2 * MAX_ROWS + 5])("returns all %i rows once, in order", async (count) => {
    expect(await readAll("no", table(count))).toEqual(Array.from({ length: count }, (_, n) => n));
  });

  it("throws, rather than give half a list, when a later page fails", async () => {
    const page = vi.fn(async (from: number) =>
      from === 0 ? { data: Array(MAX_ROWS).fill(0), error: null } : { data: null, error: "down" },
    );
    await expect(readAll("Could not read the list", page)).rejects.toThrow("Could not read the list");
  });
});
