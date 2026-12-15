// @vitest-environment node
import { describe, expect, it } from "vitest";

import { ADMIN_PASSWORD_MIN, isAdminPassword } from "@/lib/contracts/fields";

import { suggestAdminPassword, suggestPassword } from "./password";
import { WORDS } from "./words";

describe("suggested passwords", () => {
  it("are a plain word, a dash and four digits", () => {
    for (let i = 0; i < 200; i++) expect(suggestPassword()).toMatch(/^[a-z]+-\d{4}$/);
  });

  it("come from a fixed list of about 2,000 words with no repeats", () => {
    expect(WORDS.length).toBeGreaterThan(1800);
    expect(new Set(WORDS).size).toBe(WORDS.length);
    for (const word of WORDS) expect(word).toMatch(/^[a-z]{3,9}$/);
  });

  it("are not the same every time", () => {
    expect(new Set(Array.from({ length: 50 }, suggestPassword)).size).toBeGreaterThan(40);
  });

  it("have a longer form for admins that passes the 12 character rule", () => {
    for (let i = 0; i < 100; i++) {
      const password = suggestAdminPassword();
      expect(password).toMatch(/^([a-z]+-){3}\d{4}$/);
      expect(password.length).toBeGreaterThanOrEqual(ADMIN_PASSWORD_MIN);
      expect(isAdminPassword(password)).toBe(true);
    }
  });
});
