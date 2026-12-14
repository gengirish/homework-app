import { ButtonLink } from "@/components/ui/button";

import type { NamedAssignment } from "../queries";

/** Subjects and teachers for one class or section, each with "Change teacher" and "Remove". */
export function AssignmentTable({
  assignments,
  caption,
  scopeLabel,
}: {
  assignments: readonly NamedAssignment[];
  caption: string;
  /** What a row covers, for example "Whole class" or "This section". */
  scopeLabel: (assignment: NamedAssignment) => string;
}) {
  const sorted = [...assignments].sort(
    (a, b) => a.subjectName.localeCompare(b.subjectName) || a.teacherName.localeCompare(b.teacherName),
  );
  return (
    <table className="rt">
      <caption className="visually-hidden">{caption}</caption>
      <thead>
        <tr>
          <th scope="col">Subject</th>
          <th scope="col">Teacher</th>
          <th scope="col">Covers</th>
          <th scope="col">Actions</th>
        </tr>
      </thead>
      <tbody>
        {sorted.map((a) => (
          <tr key={a.id}>
            <td className="cell-title" data-label="Subject">
              {a.subjectName}
            </td>
            <td data-label="Teacher">
              {a.teacherName}
              {a.teacherStatus !== "active" && " (not active)"}
            </td>
            <td data-label="Covers">{scopeLabel(a)}</td>
            <td className="cell-actions">
              <ButtonLink
                small
                variant="secondary"
                href={`/admin/classes/replace/${a.id}`}
                aria-label={`Change teacher for ${a.subjectName}, now ${a.teacherName}`}
              >
                Change teacher
              </ButtonLink>
              <ButtonLink
                small
                variant="danger"
                href={`/admin/classes/end/${a.id}`}
                aria-label={`Remove ${a.teacherName} from ${a.subjectName}`}
              >
                Remove
              </ButtonLink>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
