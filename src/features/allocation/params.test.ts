import { expect, test } from "vitest";

import { first, many, uuidOf, uuidsOf } from "./params";

const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;

test("takes the first of repeated values", () => {
  expect(first(["a", "b"])).toBe("a");
  expect(first("a")).toBe("a");
  expect(first(undefined)).toBeUndefined();
  expect(many(undefined)).toEqual([]);
  expect(many("a")).toEqual(["a"]);
});

test("accepts only ids, and counts each once", () => {
  expect(uuidOf(id(1))).toBe(id(1));
  expect(uuidOf("1; drop table")).toBeNull();
  expect(uuidOf(undefined)).toBeNull();
  expect(uuidsOf([id(1), "nope", id(1), id(2)])).toEqual([id(1), id(2)]);
});
