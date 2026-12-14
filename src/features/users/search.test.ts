import { expect, test } from "vitest";

import { escapeLike, likePattern, quoteFilterValue, searchFilter } from "./search";
import { generateTemporaryPassword } from "./temporary-password";

const id = "00000000-0000-4000-8000-000000000021";

test("LIKE wildcards in the search text match themselves", () => {
  expect(escapeLike("50%_off\\")).toBe("50\\%\\_off\\\\");
  expect(likePattern("a_b")).toBe("%a\\_b%");
});

test("the star is dropped, because PostgREST reads it as a wildcard", () => {
  expect(likePattern("a*b")).toBe("%ab%");
});

test("quoting turns commas, brackets and dots into plain text", () => {
  expect(quoteFilterValue("a,b(c).d")).toBe('"a,b(c).d"');
  expect(quoteFilterValue('say "hi"')).toBe('"say \\"hi\\""');
  expect(quoteFilterValue("back\\slash")).toBe('"back\\\\slash"');
});

test("nobody can break out of the quotes to add a filter of their own", () => {
  const attack = 'x"),id.neq.0,role.eq.admin,("';
  const filter = searchFilter(attack, []);
  // One filter only: the value is a single quoted string whose inner quotes are all escaped.
  expect(filter).toBe('full_name.ilike."%x\\"),id.neq.0,role.eq.admin,(\\"%"');
  const inner = filter.slice('full_name.ilike."'.length, -1);
  expect(inner.replace(/\\./g, "")).not.toContain('"');
});

test("a backslash at the end can't swallow the closing quote", () => {
  const filter = searchFilter("abc\\", []);
  expect(filter).toBe('full_name.ilike."%abc\\\\\\\\%"');
  // The text before the closing quote is a run of escaped pairs, so the quote really closes.
  expect(filter.endsWith('%"')).toBe(true);
});

test("student ids from an email match are added, and anything that is not an id is not", () => {
  expect(searchFilter("riya", [id])).toBe(`full_name.ilike."%riya%",id.in.(${id})`);
  expect(searchFilter("riya", [id, "1),id.neq.(2"])).toBe(`full_name.ilike."%riya%",id.in.(${id})`);
  expect(searchFilter("riya", ["x"])).toBe('full_name.ilike."%riya%"');
});

test("a temporary password is readable, long enough and different every time", () => {
  const first = generateTemporaryPassword();
  expect(first).toMatch(/^[A-Za-z2-9]{4}-[A-Za-z2-9]{4}-[A-Za-z2-9]{4}$/);
  expect(first.length).toBeGreaterThanOrEqual(12);
  expect(first).toMatch(/[A-Z]/);
  expect(first).toMatch(/[a-z]/);
  expect(first).toMatch(/[2-9]/);
  expect(first).not.toMatch(/[0O1lI]/);
  expect(new Set(Array.from({ length: 20 }, generateTemporaryPassword)).size).toBe(20);
});
