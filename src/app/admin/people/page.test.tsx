import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";

// The real getPeople and readPeople run; only the database call is faked.
const rows = vi.hoisted(() => {
  const row = (n: number, name: string, phone: unknown, suffix: string | null = null) => ({
    person_id: `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`,
    role: "student",
    full_name: name,
    display_name: name,
    status: n === 2 ? "deactivated" : "active",
    is_lead: false,
    phone,
    login_suffix: suffix,
    email: null,
    created_at: "2026-12-15T00:00:00Z",
  });
  return [
    row(1, "Asha Valid", "+447700900101"),
    row(2, "Ben Nophone", null),
    row(3, "Cara Invalid", 447700900103),
    row(4, "Dev Shared", "+447700900104", "b"),
  ];
});

vi.mock("server-only", () => ({}));
vi.mock("@/lib/auth/session", () => ({ requireRole: async () => ({ id: "admin", role: "admin" }) }));
vi.mock("@/features/users/actions", () => ({ searchPeople: vi.fn() }));
vi.mock("@/lib/supabase/server", () => {
  /** A query that can be ordered any number of times and answers a range, as both lists are read. */
  const list = (data: unknown[]) => {
    const query = { order: () => query, range: async (from: number, to: number) => ({ data: data.slice(from, to + 1), error: null }) };
    return query;
  };
  return { createClient: async () => ({ rpc: () => list(rows), from: () => ({ select: () => list([]) }) }) };
});

import PeoplePage from "./page";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

test("renders the whole list when some people have no usable phone, with a dash for them", async () => {
  vi.spyOn(console, "warn").mockImplementation(() => {});
  render(await PeoplePage({ searchParams: Promise.resolve({}) } as Parameters<typeof PeoplePage>[0]));

  const phoneIn = (name: string) => {
    const tr = screen.getByText(name).closest("tr");
    if (!tr) throw new Error(`no row for ${name}`);
    return within(tr).getByText((_, element) => element?.getAttribute("data-label") === "Phone").textContent;
  };

  expect(screen.getAllByRole("row")).toHaveLength(5);
  expect(phoneIn("Asha Valid")).toBe("+44 7700 900101");
  expect(phoneIn("Ben Nophone")).toBe("—");
  expect(phoneIn("Cara Invalid")).toBe("—");
  expect(phoneIn("Dev Shared")).toBe("+44 7700 900104 b");
});
