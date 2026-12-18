import "server-only";

import { personRow, type PersonRow } from "@/lib/contracts/people";
import { toE164 } from "@/lib/phone";
import { readAll } from "@/lib/supabase/read-all";
import { createClient } from "@/lib/supabase/server";

/**
 * Checks each row on its own, so one bad row can't fail the list. A row with no usable phone is kept
 * (the screens show "—"); a row that can't be read at all is left out. Both are counted in a server
 * warning that names no person: no id, phone or email is logged (rule 2).
 */
export function readPeople(data: readonly unknown[]): PersonRow[] {
  const people: PersonRow[] = [];
  let unreadable = 0;
  let noPhone = 0;
  for (const raw of data) {
    const parsed = personRow.safeParse(raw);
    if (!parsed.success) {
      unreadable += 1;
      continue;
    }
    if (toE164(parsed.data.phone) === null) noPhone += 1;
    people.push(parsed.data);
  }
  if (unreadable > 0 || noPhone > 0) {
    console.warn(`admin_people: ${noPhone} without a usable phone, ${unreadable} unreadable and left out`);
  }
  return people.sort((a, b) => a.full_name.localeCompare(b.full_name, "en"));
}

/** Everyone, with phone and email: admins only, because the database function refuses anyone else. */
export async function getPeople(): Promise<PersonRow[]> {
  const supabase = await createClient();
  const data = await readAll("Could not read the people", (from, to) =>
    supabase.rpc("admin_people").order("full_name").order("person_id").range(from, to),
  );
  return readPeople(data);
}

/** One person, or null when there is no one with that id. A missing id and one that is not allowed look the same. */
export async function getPerson(id: string): Promise<PersonRow | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const people = await getPeople();
  return people.find((person) => person.person_id === id) ?? null;
}

export type ParentLink = { parent_id: string; student_id: string };

export async function getParentLinks(): Promise<ParentLink[]> {
  const supabase = await createClient();
  return readAll("Could not read the links", (from, to) =>
    supabase
      .from("parent_links")
      .select("parent_id, student_id")
      .order("created_at")
      .order("parent_id")
      .order("student_id")
      .range(from, to),
  );
}

/** parent id to the full names of their students. */
export function childNamesByParent(people: PersonRow[], links: ParentLink[]): Map<string, string[]> {
  const names = new Map(people.map((person) => [person.person_id, person.full_name]));
  const map = new Map<string, string[]>();
  for (const { parent_id, student_id } of links) {
    const name = names.get(student_id);
    if (name) map.set(parent_id, [...(map.get(parent_id) ?? []), name]);
  }
  return map;
}
