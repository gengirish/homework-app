import "server-only";

import { cache } from "react";
import { z } from "zod";

import type { groupFilters } from "@/lib/contracts/groups";
import { readAll } from "@/lib/supabase/read-all";
import { createClient } from "@/lib/supabase/server";

import {
  byRoleThenName,
  childrenByParent,
  parentsToRemove,
  roleLabel,
  type Link,
  type Person,
} from "./people";

export const PAGE_SIZE = 25;

/** An id from the address that isn't a uuid is the same as a row that isn't there. */
export const isId = (value: string): boolean => z.uuid().safeParse(value).success;

export type GroupRow = {
  id: string;
  name: string;
  subject: string;
  className: string;
  members: number;
  archived: boolean;
  lastMessageAt: string | null;
};

/** `%`, `_` and `\` mean something to ilike. A search for them must find them as written. */
function likeText(text: string): string {
  return text.replace(/[\\%_]/g, (char) => `\\${char}`);
}

export async function listGroups(filters: z.output<typeof groupFilters>) {
  const supabase = await createClient();
  const from = (filters.page - 1) * PAGE_SIZE;
  let query = supabase
    .from("groups")
    .select("id, name, archived_at, last_message_at, subjects(name), classes(name), group_members(count)", {
      count: "exact",
    })
    .is("group_members.removed_at", null)
    .order("last_message_at", { ascending: false, nullsFirst: false })
    .order("name")
    .range(from, from + PAGE_SIZE - 1);
  query = filters.archived === "yes" ? query.not("archived_at", "is", null) : query.is("archived_at", null);
  if (filters.q) query = query.ilike("name", `%${likeText(filters.q)}%`);
  const { data, count, error } = await query;
  if (error) throw new Error("Could not read the groups");
  const rows: GroupRow[] = data.map((group) => ({
    id: group.id,
    name: group.name,
    subject: group.subjects?.name ?? "",
    className: group.classes?.name ?? "",
    members: group.group_members[0]?.count ?? 0,
    archived: group.archived_at !== null,
    lastMessageAt: group.last_message_at,
  }));
  return { rows, total: count ?? rows.length };
}

export type GroupDetails = {
  id: string;
  name: string;
  subjectId: string;
  classId: string;
  subject: string;
  className: string;
  archived: boolean;
};

/** Null when there is no such group. Admins read archived groups too. */
export async function getGroup(groupId: string): Promise<GroupDetails | null> {
  if (!isId(groupId)) return null;
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("groups")
    .select("id, name, subject_id, class_id, archived_at, subjects(name), classes(name)")
    .eq("id", groupId)
    .maybeSingle();
  if (error) throw new Error("Could not read the group");
  if (!data) return null;
  return {
    id: data.id,
    name: data.name,
    subjectId: data.subject_id,
    classId: data.class_id,
    subject: data.subjects?.name ?? "",
    className: data.classes?.name ?? "",
    archived: data.archived_at !== null,
  };
}

export type Label = { id: string; name: string; archived: boolean; academicYear?: string };

export async function listLabels(): Promise<{ subjects: Label[]; classes: Label[] }> {
  const supabase = await createClient();
  const [subjects, classes] = await Promise.all([
    supabase.from("subjects").select("id, name, archived_at").order("name"),
    supabase.from("classes").select("id, name, academic_year, archived_at").order("name"),
  ]);
  if (subjects.error || classes.error) throw new Error("Could not read the labels");
  return {
    subjects: subjects.data.map((row) => ({ id: row.id, name: row.name, archived: row.archived_at !== null })),
    classes: classes.data.map((row) => ({
      id: row.id,
      name: row.name,
      academicYear: row.academic_year,
      archived: row.archived_at !== null,
    })),
  };
}

/**
 * Everyone, by id. Takes only the name and the role from `admin_people`: the phone and the email in
 * the same rows stay on the server and never reach a screen (rule 2).
 */
export const listPeople = cache(async (): Promise<Map<string, Person>> => {
  const supabase = await createClient();
  const data = await readAll("Could not read the people", (from, to) =>
    supabase.rpc("admin_people").order("full_name").order("person_id").range(from, to),
  );
  return new Map(
    data.map((row) => [row.person_id, { id: row.person_id, name: row.full_name, role: row.role, status: row.status }]),
  );
});

/** Every parent link, read in pages because the server stops at 1000 rows per request. */
async function readLinks(filter?: { column: "parent_id" | "student_id"; ids: string[] }): Promise<Link[]> {
  const supabase = await createClient();
  const links: Link[] = [];
  for (let from = 0; ; from += 1000) {
    let query = supabase.from("parent_links").select("parent_id, student_id").order("parent_id").order("student_id");
    if (filter) query = query.in(filter.column, filter.ids);
    const { data, error } = await query.range(from, from + 999);
    if (error) throw new Error("Could not read the parent links");
    links.push(...data.map((row) => ({ parentId: row.parent_id, studentId: row.student_id })));
    if (data.length < 1000) return links;
  }
}

export type MemberRow = { id: string; name: string; role: Person["role"]; label: string };

async function currentMemberIds(groupId: string): Promise<string[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("group_members")
    .select("person_id")
    .eq("group_id", groupId)
    .is("removed_at", null);
  if (error) throw new Error("Could not read the members");
  return data.map((row) => row.person_id);
}

/** The current members: teachers first, then students, then parents. */
export async function listMembers(groupId: string): Promise<MemberRow[]> {
  const [ids, people] = await Promise.all([currentMemberIds(groupId), listPeople()]);
  const inGroup = new Set(ids);
  const parents = ids.filter((id) => people.get(id)?.role === "parent");
  const links = parents.length > 0 ? await readLinks({ column: "parent_id", ids: parents }) : [];
  // A parent's label names only the children who are in this group (MC24).
  const students = new Map(
    [...inGroup].flatMap((id) => {
      const person = people.get(id);
      return person?.role === "student" ? [[id, person.name] as const] : [];
    }),
  );
  const children = childrenByParent(links, students);
  return ids
    .flatMap((id) => {
      const person = people.get(id);
      return person ? [{ id, name: person.name, role: person.role, label: roleLabel(person, children.get(id)) }] : [];
    })
    .sort(byRoleThenName);
}

export type PickRow = { id: string; name: string; role: Person["role"]; label: string; inGroup: boolean };

/** Everyone who can be added (not admins, not closed accounts), with those already in marked. */
export async function listPickable(groupId: string): Promise<PickRow[]> {
  const [ids, people] = await Promise.all([currentMemberIds(groupId), listPeople()]);
  const inGroup = new Set(ids);
  const eligible = [...people.values()].filter((person) => person.role !== "admin" && person.status !== "deactivated");
  const links = await readLinks();
  const students = new Map(eligible.filter((p) => p.role === "student").map((p) => [p.id, p.name]));
  const children = childrenByParent(links, students);
  return eligible
    .map((person) => ({
      id: person.id,
      name: person.name,
      role: person.role,
      label: roleLabel(person, children.get(person.id)),
      inGroup: inGroup.has(person.id),
    }))
    .sort(byRoleThenName);
}

export type ChosenPerson = { id: string; name: string; label: string };
export type ParentOffer = { id: string; name: string; label: string };

/**
 * For the confirmation page: the people picked, and the parents linked to the picked students who
 * aren't picked or in the group already (MC16). Ids that aren't people to add are dropped.
 */
export async function offerParents(groupId: string, pickedIds: string[]) {
  const [members, people] = await Promise.all([currentMemberIds(groupId), listPeople()]);
  const inGroup = new Set(members);
  const picked = [...new Set(pickedIds)]
    .map((id) => people.get(id))
    .filter((p): p is Person => !!p && p.role !== "admin" && p.status !== "deactivated" && !inGroup.has(p.id));
  const studentIds = picked.filter((p) => p.role === "student").map((p) => p.id);
  const links = studentIds.length > 0 ? await readLinks({ column: "student_id", ids: studentIds }) : [];
  const pickedSet = new Set(picked.map((p) => p.id));
  const students = new Map(picked.filter((p) => p.role === "student").map((p) => [p.id, p.name]));
  const children = childrenByParent(links, students);
  const parents: ParentOffer[] = [...children.entries()]
    .filter(([parentId]) => !pickedSet.has(parentId) && !inGroup.has(parentId))
    .flatMap(([parentId, names]) => {
      const parent = people.get(parentId);
      return parent && parent.status !== "deactivated"
        ? [{ id: parentId, name: parent.name, label: roleLabel(parent, names) }]
        : [];
    })
    .sort((a, b) => a.name.localeCompare(b.name));
  const chosen: ChosenPerson[] = picked
    .map((p) => ({ id: p.id, name: p.name, label: roleLabel(p) }))
    .sort((a, b) => a.name.localeCompare(b.name));
  return { chosen, parents };
}

export type RemovalOffer = {
  person: { id: string; name: string; role: Person["role"] };
  parents: ParentOffer[];
  onlyTeacher: boolean;
};

/** Null when this person isn't a current member of the group. */
export async function removalOffer(groupId: string, personId: string): Promise<RemovalOffer | null> {
  if (!isId(personId)) return null;
  const [ids, people] = await Promise.all([currentMemberIds(groupId), listPeople()]);
  const person = people.get(personId);
  if (!person || !ids.includes(personId)) return null;
  const memberSet = new Set(ids);
  let parents: ParentOffer[] = [];
  if (person.role === "student") {
    const memberParents = ids.filter((id) => people.get(id)?.role === "parent");
    const links = memberParents.length > 0 ? await readLinks({ column: "parent_id", ids: memberParents }) : [];
    parents = parentsToRemove(personId, links, memberSet).flatMap((parentId) => {
      const parent = people.get(parentId);
      return parent ? [{ id: parentId, name: parent.name, label: roleLabel(parent, [person.name]) }] : [];
    });
  }
  const teachers = ids.filter((id) => people.get(id)?.role === "teacher");
  const onlyTeacher = person.role === "teacher" && teachers.length === 1;
  return { person: { id: person.id, name: person.name, role: person.role }, parents, onlyTeacher };
}

/** A person's name for a message after an action, or null. */
export async function nameOf(personId: string | undefined): Promise<string | null> {
  if (!personId || !isId(personId)) return null;
  return (await listPeople()).get(personId)?.name ?? null;
}
