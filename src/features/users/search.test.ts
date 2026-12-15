import { describe, expect, it } from "vitest";

import type { PersonRow } from "@/lib/contracts/people";

import { PAGE_SIZE, filterPeople, looksLikeNumber, matchesSearch } from "./search";

const row = (n: number, over: Partial<PersonRow> = {}): PersonRow => ({
  person_id: `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`,
  full_name: `Person ${n}`,
  display_name: `Person ${n}`,
  role: "student",
  status: "active",
  is_lead: false,
  phone: `+4477009001${String(n).padStart(2, "0")}`,
  login_suffix: "",
  email: "",
  created_at: "2026-12-15T00:00:00Z",
  ...over,
});

const filters = { q: "", page: 1 } as const;

describe("looksLikeNumber", () => {
  it("keeps numbers out of the address bar", () => {
    expect(looksLikeNumber("+44 7700")).toBe(true);
    expect(looksLikeNumber("900")).toBe(true);
    expect(looksLikeNumber("Anil")).toBe(false);
    expect(looksLikeNumber("Year 10")).toBe(false);
  });
});

describe("matchesSearch", () => {
  it("finds a name in any case, and a number with or without the plus or spaces", () => {
    const person = row(7, { full_name: "Anil Kumar", display_name: "Anil" });
    expect(matchesSearch(person, "kumar")).toBe(true);
    expect(matchesSearch(person, "+44 7700 900107")).toBe(true);
    expect(matchesSearch(person, "900107")).toBe(true);
    expect(matchesSearch(person, "zed")).toBe(false);
  });
});

describe("filterPeople", () => {
  const people = [row(1), row(2, { role: "teacher" }), row(3, { status: "suspended" })];

  it("filters by role and status", () => {
    expect(filterPeople(people, { ...filters, role: "teacher" }).rows.map((p) => p.full_name)).toEqual(["Person 2"]);
    expect(filterPeople(people, { ...filters, status: "suspended" }).total).toBe(1);
  });

  it("limits to the ids a number search found", () => {
    const found = filterPeople(people, filters, [people[0].person_id]);
    expect(found.rows).toHaveLength(1);
    expect(filterPeople(people, filters, []).rows).toHaveLength(0);
  });

  it("pages, and stays on the last page when asked for one past it", () => {
    const many = Array.from({ length: PAGE_SIZE + 3 }, (_, i) => row(i + 1));
    expect(filterPeople(many, filters).rows).toHaveLength(PAGE_SIZE);
    const second = filterPeople(many, { ...filters, page: 9 });
    expect(second.page).toBe(2);
    expect(second.rows).toHaveLength(3);
  });
});
