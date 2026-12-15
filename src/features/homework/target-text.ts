/** Who a homework was given to, in words: "Class 8-B, Revision group A, 3 chosen students". */
export type TargetRow = {
  class_id: string | null;
  section_id: string | null;
  group_id: string | null;
  student_id: string | null;
};

export type Names = {
  classes: Map<string, string>;
  sections: Map<string, { name: string; classId: string }>;
  groups: Map<string, string>;
};

/**
 * Students are only counted, never named. A homework the teacher did not write has no targets
 * for them to read, and then this says nothing (an empty string).
 */
export function targetSummary(targets: TargetRow[], names: Names): string {
  const parts: string[] = [];
  let students = 0;
  for (const target of targets) {
    if (target.section_id) {
      const section = names.sections.get(target.section_id);
      const className = names.classes.get(target.class_id ?? section?.classId ?? "");
      if (section && className) parts.push(`${className}-${section.name}`);
    } else if (target.class_id) {
      const className = names.classes.get(target.class_id);
      if (className) parts.push(`${className}, all sections`);
    } else if (target.group_id) {
      const group = names.groups.get(target.group_id);
      if (group) parts.push(group);
    } else if (target.student_id) {
      students += 1;
    }
  }
  if (students > 0) parts.push(students === 1 ? "1 chosen student" : `${students} chosen students`);
  return parts.join(", ");
}

/** The value a tick box sends for a saved target (the same text `targetValue` makes in the contract). */
export function valueOf(row: TargetRow): string {
  if (row.section_id) return `section:${row.class_id}:${row.section_id}`;
  if (row.class_id) return `class:${row.class_id}`;
  return row.group_id ? `group:${row.group_id}` : `student:${row.student_id}`;
}
