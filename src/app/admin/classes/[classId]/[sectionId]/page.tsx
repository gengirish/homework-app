import Link from "next/link";
import { notFound } from "next/navigation";

import { ButtonLink } from "@/components/ui/button";
import { Badge, StateBox } from "@/components/ui/feedback";
import { Icon } from "@/components/ui/icon";
import { PageHead } from "@/components/ui/page-head";
import { ArchiveButton } from "@/features/allocation/components/archive-button";
import { AssignmentTable } from "@/features/allocation/components/assignment-table";
import { first, uuidOf } from "@/features/allocation/params";
import { getSection } from "@/features/allocation/queries";
import { subjectsFor, teachersFor } from "@/features/allocation/teaching";
import { requireRole } from "@/lib/auth/session";
import { t } from "@/lib/copy";

const PAGE_SIZE = 50;

export default async function SectionPage({
  params,
  searchParams,
}: PageProps<"/admin/classes/[classId]/[sectionId]">) {
  await requireRole("admin");
  const { classId: rawClass, sectionId: rawSection } = await params;
  const classId = uuidOf(rawClass);
  const sectionId = uuidOf(rawSection);
  const section = classId && sectionId && (await getSection(classId, sectionId));
  if (!section) notFound();

  const showAll = first((await searchParams).all) === "1";
  const label = `${section.className}-${section.name}`;
  const teacherNames = new Map(section.assignments.map((a) => [a.teacherId, a.teacherName]));
  const subjectNames = new Map(section.assignments.map((a) => [a.subjectId, a.subjectName]));
  const active = new Set(section.assignments.filter((a) => a.teacherStatus === "active").map((a) => a.teacherId));
  // Whole-class and section rows. Single-student rows are shown beside the student.
  const groupRows = section.assignments.filter((a) => a.studentId === null && (a.sectionId === null || a.sectionId === section.id));
  const shown = showAll ? section.students : section.students.slice(0, PAGE_SIZE);

  return (
    <div className="page wide">
      <PageHead
        title={label}
        back={{ href: `/admin/classes/${section.classId}`, label: `${section.className} (${section.academicYear})` }}
        actions={
          <>
            <ButtonLink href={`/admin/classes/assign?section=${section.id}`}>Assign a teacher to this section</ButtonLink>
            <ArchiveButton kind="section" id={section.id} archived={section.archived} name={label} />
          </>
        }
      />
      {section.archived && (
        <p>
          <Badge tone="neutral" icon="minus">
            Archived
          </Badge>
        </p>
      )}

      <section aria-labelledby="st-h">
        <h2 id="st-h">Subjects and teachers in {label}</h2>
        {groupRows.length === 0 ? (
          <p className="muted">No teacher is assigned to this section or its class yet.</p>
        ) : (
          <AssignmentTable
            assignments={groupRows}
            caption={`Subjects and teachers in ${label}`}
            scopeLabel={(a) => (a.sectionId === null ? `Whole ${section.className}` : "This section")}
          />
        )}
      </section>

      <section aria-labelledby="stu-h" style={{ marginTop: "1.5rem" }}>
        <h2 id="stu-h">Students in {label}</h2>
        {section.students.length === 0 ? (
          <StateBox icon="users" title={t("admin.classes.empty_students")} />
        ) : (
          <>
            <ul className="list">
              {shown.map((student) => {
                const subjects = subjectsFor(section.assignments, student.id, section.placement);
                return (
                  <li className="item" key={student.id}>
                    <div className="row between">
                      <div>
                        <p className="item-title">{student.name}</p>
                        <p className="item-meta">{student.rollNumber ? `Roll ${student.rollNumber}` : "No roll number"}</p>
                      </div>
                      <div className="row">
                        <ButtonLink small variant="secondary" href={`/admin/classes/move/${student.id}`}>
                          <Icon name="swap" />
                          Move<span className="visually-hidden"> {student.name} to another section</span>
                        </ButtonLink>
                        <ButtonLink small variant="secondary" href={`/admin/classes/move/${student.id}?roll=1`}>
                          Change roll number<span className="visually-hidden"> for {student.name}</span>
                        </ButtonLink>
                      </div>
                    </div>
                    {subjects.length > 0 && (
                      <ul className="list" aria-label={`Teachers of ${student.name}`}>
                        {subjects
                          .sort((a, b) => (subjectNames.get(a) ?? "").localeCompare(subjectNames.get(b) ?? ""))
                          .map((subjectId) => {
                            const teachers = teachersFor({
                              assignments: section.assignments,
                              studentId: student.id,
                              subjectId,
                              placement: section.placement,
                              activeTeachers: active,
                            });
                            return (
                              <li key={subjectId} className="row">
                                <span className="item-meta">
                                  {subjectNames.get(subjectId)}:{" "}
                                  {teachers.length > 0
                                    ? teachers.map((id) => teacherNames.get(id)).join(", ")
                                    : "no active teacher"}
                                </span>
                                <Link
                                  className="small"
                                  href={`/admin/classes/transfer/${student.id}?subject=${subjectId}`}
                                >
                                  Change teacher
                                  <span className="visually-hidden">
                                    {" "}
                                    for {student.name}, {subjectNames.get(subjectId)}
                                  </span>
                                </Link>
                              </li>
                            );
                          })}
                      </ul>
                    )}
                    <p className="item-meta">
                      <Link className="small" href={`/admin/classes/assign?student=${student.id}`}>
                        Assign a teacher for {student.name} only
                      </Link>
                    </p>
                  </li>
                );
              })}
            </ul>
            {!showAll && section.students.length > PAGE_SIZE ? (
              <p className="muted small">
                Showing {PAGE_SIZE} of {section.students.length}.{" "}
                <Link href={`/admin/classes/${section.classId}/${section.id}?all=1`}>Show all students</Link>
              </p>
            ) : (
              <p className="muted small">
                {section.students.length} {section.students.length === 1 ? "student" : "students"}.
              </p>
            )}
          </>
        )}
      </section>
    </div>
  );
}
