import "server-only";

import type { PersonRow } from "@/lib/contracts/people";
import { createClient } from "@/lib/supabase/server";

/** Everyone, with phone and email: admins only, because the database function refuses anyone else. */
export async function getPeople(): Promise<PersonRow[]> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("admin_people");
  if (error) throw new Error("Could not read the people");
  return [...data].sort((a, b) => a.full_name.localeCompare(b.full_name, "en"));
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
  const { data, error } = await supabase.from("parent_links").select("parent_id, student_id").order("created_at");
  if (error) throw new Error("Could not read the links");
  return data;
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
