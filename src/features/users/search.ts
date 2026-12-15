import type { z } from "zod";

import type { PersonRow, peopleFilters } from "@/lib/contracts/people";

export const PAGE_SIZE = 25;

export type Filters = z.output<typeof peopleFilters>;

/** True when the search looks like part of a phone number. Those never go in the address bar. */
export function looksLikeNumber(q: string): boolean {
  return q.replace(/\D/g, "").length >= 3;
}

const digitsOf = (text: string) => text.replace(/\D/g, "");

/** Who matches a typed search: part of a name, or part of a number in any form (with or without the plus). */
export function matchesSearch(person: PersonRow, q: string): boolean {
  const needle = q.trim().toLowerCase();
  if (!needle) return true;
  if (person.full_name.toLowerCase().includes(needle) || person.display_name.toLowerCase().includes(needle)) return true;
  const typedDigits = digitsOf(needle);
  return typedDigits.length >= 3 && digitsOf(person.phone ?? "").includes(typedDigits);
}

/**
 * Filters and pages the list. `ids` is how a number search is carried in the address: the people it
 * found, never the number itself.
 */
export function filterPeople(people: PersonRow[], filters: Filters, ids?: string[]) {
  const matched = people.filter(
    (person) =>
      (!ids || ids.includes(person.person_id)) &&
      (ids || matchesSearch(person, filters.q)) &&
      (!filters.role || person.role === filters.role) &&
      (!filters.status || person.status === filters.status),
  );
  const pages = Math.max(1, Math.ceil(matched.length / PAGE_SIZE));
  const page = Math.min(filters.page, pages);
  return { rows: matched.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE), total: matched.length, page, pages };
}
