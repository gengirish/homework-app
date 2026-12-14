import { expect, test } from "vitest";
import { z } from "zod";

import { parseForm } from "./forms";

const form = (entries: [string, string][]) => {
  const data = new FormData();
  for (const [key, value] of entries) data.append(key, value);
  return data;
};

test("gives the first error of each field, and lists for names ending in []", () => {
  const schema = z.object({ name: z.string().min(3, "Too short"), ids: z.array(z.string()).min(1) });
  expect(parseForm(schema, form([["name", "a"], ["ids[]", "1"]]))).toMatchObject({
    ok: false,
    fields: { name: "Too short" },
  });
  expect(parseForm(schema, form([["name", "abc"], ["ids[]", "1"], ["ids[]", "2"], ["$ACTION_ID", "x"]]))).toEqual({
    ok: true,
    data: { name: "abc", ids: ["1", "2"] },
  });
});
