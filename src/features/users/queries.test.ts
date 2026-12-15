import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", () => ({ createClient: vi.fn() }));

import { readPeople } from "./queries";

const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;

const row = (n: number, over: Record<string, unknown> = {}) => ({
  person_id: id(n),
  role: "student",
  full_name: `Person ${n}`,
  display_name: `Person ${n}`,
  status: "active",
  is_lead: false,
  phone: `+4477009001${String(n).padStart(2, "0")}`,
  login_suffix: null,
  email: null,
  created_at: "2026-12-15T00:00:00Z",
  ...over,
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("readPeople", () => {
  it("keeps every readable row, even with a missing, invalid or non-text phone", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const people = readPeople([
      row(1),
      row(2, { phone: null, login_suffix: null, email: null }),
      row(3, { phone: "123" }),
      row(4, { phone: 447700900104 }),
      row(5, { login_suffix: "b" }),
    ]);

    expect(people.map((person) => person.person_id)).toEqual([id(1), id(2), id(3), id(4), id(5)]);
    expect(people.find((person) => person.person_id === id(4))?.phone).toBeNull();
    expect(warn).toHaveBeenCalledOnce();
  });

  it("leaves out a row it can't read at all, and still returns the rest", () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const people = readPeople([row(1), row(2, { full_name: null }), row(3)]);
    expect(people.map((person) => person.person_id)).toEqual([id(1), id(3)]);
  });

  it("warns with counts only: no id, phone or name (rule 2)", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    readPeople([row(1), row(2, { phone: null }), row(3, { phone: "123" }), row(4, { full_name: null })]);

    const text = warn.mock.calls.flat().join(" ");
    expect(text).toBe("admin_people: 2 without a usable phone, 1 unreadable and left out");
    expect(text).not.toMatch(/0000|\+44|123|Person/);
  });

  it("stays quiet when every row is good", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    readPeople([row(1), row(2)]);
    expect(warn).not.toHaveBeenCalled();
  });

  it("sorts by full name", () => {
    const people = readPeople([row(1, { full_name: "Zara Ali" }), row(2, { full_name: "Anil Rao" })]);
    expect(people.map((person) => person.full_name)).toEqual(["Anil Rao", "Zara Ali"]);
  });
});
