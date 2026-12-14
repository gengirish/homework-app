import { expect, test } from "vitest";

import { people, publishableKey, server, signIn, url } from "./helpers";

/** Asks the API how many contact rows match, as the planner guesses it, without reading any row. */
async function guess(token: string, filter: string, count: string) {
  const response = await fetch(`${url}/rest/v1/student_contacts?select=student_id&or=(${filter})`, {
    headers: { apikey: publishableKey, authorization: `Bearer ${token}`, Prefer: `count=${count}` },
  });
  return { status: response.status, range: response.headers.get("content-range"), text: await response.text() };
}

test("M-leak-13 the planner's row guesses say nothing about a phone number nobody may read", async () => {
  const { token } = await signIn(people.anil);
  // Near-identical conditions make the guess move when a limit passes a stored number.
  const below = (phone: string) =>
    Array.from({ length: 60 }, (_, i) => `guardian_phone.lt."${phone}${" ".repeat(i)}"`).join(",");
  for (const count of ["planned", "estimated"]) {
    const low = await guess(token, below("+910000000000"), count);
    const high = await guess(token, below("+919999999999"), count);
    expect(low.text).not.toContain("+91");
    expect(high.range, count).toBe(low.range);
    expect(high.status, count).toBeGreaterThanOrEqual(400);
  }
  // An exact count is safe: it counts only rows this person may read.
  const exact = await guess(token, below("+919999999999"), "exact");
  expect(exact.range).toBe("*/0");
});

test("M-leak-13 the server itself still reads normally", async () => {
  const { error, count } = await server.from("profiles").select("id", { count: "exact", head: true });
  expect(error).toBeNull();
  expect(count).toBeGreaterThan(0);
});
