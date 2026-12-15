import { t } from "@/lib/copy";
import type { Role } from "@/lib/auth/session";

/** One person as the Groups screens need them: a name and a role. Never a phone or an email. */
export type Person = { id: string; name: string; role: Role; status: "active" | "suspended" | "deactivated" };

/** The first word of a name, for "Parent of Riya". */
function firstName(name: string): string {
  return name.trim().split(/\s+/)[0] ?? name;
}

/** "Parent of Riya", "Parent of Riya and Kabir", "Parent of Riya and 2 others", or "Parent". */
export function parentLabel(childNames: string[]): string {
  const [a, b] = childNames.map(firstName);
  if (!a) return t("role.parent_unlinked");
  if (childNames.length === 1) return t("role.parent", { first_name: a });
  if (childNames.length === 2 && b) return t("role.parent_two", { first_name: a, second_first_name: b });
  return t("role.parent_many", { first_name: a, count: childNames.length - 1 });
}

/** The words under a person's name. `children` are the linked students to name, if any. */
export function roleLabel(person: Pick<Person, "role">, children: string[] = []): string {
  switch (person.role) {
    case "teacher":
      return t("role.teacher");
    case "student":
      return t("role.student");
    case "parent":
      return parentLabel(children);
    case "admin":
      return t("role.admin");
  }
}

export type Link = { parentId: string; studentId: string };

/** The linked students of each parent, by parent id, naming only those in `students`. */
export function childrenByParent(links: Link[], students: Map<string, string>): Map<string, string[]> {
  const result = new Map<string, string[]>();
  for (const { parentId, studentId } of links) {
    const name = students.get(studentId);
    if (name) result.set(parentId, [...(result.get(parentId) ?? []), name]);
  }
  return result;
}

/**
 * Parents to remove together with a student (MC16): current members, linked to that student, with no
 * other linked child still in the group.
 */
export function parentsToRemove(studentId: string, links: Link[], memberIds: Set<string>): string[] {
  return links
    .filter((link) => link.studentId === studentId && memberIds.has(link.parentId))
    .map((link) => link.parentId)
    .filter(
      (parentId) =>
        !links.some(
          (other) => other.parentId === parentId && other.studentId !== studentId && memberIds.has(other.studentId),
        ),
    );
}

const order: Record<Role, number> = { teacher: 0, student: 1, parent: 2, admin: 3 };

/** Teachers first, then students, then parents; by name inside each. */
export function byRoleThenName<T extends { role: Role; name: string }>(a: T, b: T): number {
  return order[a.role] - order[b.role] || a.name.localeCompare(b.name);
}

export function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0]?.toUpperCase())
    .join("");
}
