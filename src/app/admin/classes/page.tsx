import Link from "next/link";

import { ButtonLink } from "@/components/ui/button";
import { Badge, StateBox } from "@/components/ui/feedback";
import { PageHead } from "@/components/ui/page-head";
import { defaultAcademicYear } from "@/features/allocation/academic-year";
import { ArchiveButton } from "@/features/allocation/components/archive-button";
import { CreateForm } from "@/features/allocation/components/create-form";
import { countWaiting } from "@/features/allocation/needs-teacher";
import { listClasses, listNeedsTeacher, listSubjects, listUnplacedStudents } from "@/features/allocation/queries";
import { requireRole } from "@/lib/auth/session";
import { t } from "@/lib/copy";
import { formatDateTime } from "@/lib/format";

export default async function ClassesPage({ searchParams }: PageProps<"/admin/classes">) {
  await requireRole("admin");
  const showArchived = (await searchParams).archived === "1";
  const [groups, classes, subjects, unplaced] = await Promise.all([
    listNeedsTeacher(),
    listClasses(showArchived),
    listSubjects(showArchived),
    listUnplacedStudents(),
  ]);
  const waiting = countWaiting(groups);

  return (
    <div className="page wide">
      <PageHead
        title="Classes and allocation"
        intro="Only admins can enrol students, assign teachers or move a student. Teachers see only the students assigned to them."
        actions={
          <ButtonLink variant="secondary" href="#add-class">
            Add class
          </ButtonLink>
        }
      />

      <section className="card" aria-labelledby="nt-h">
        <h2 id="nt-h">
          {t("admin.classes.needs_teacher_title")} ({waiting})
        </h2>
        {groups.length === 0 ? (
          <StateBox icon="check" title="Nothing needs a teacher" text={t("admin.classes.needs_teacher_empty")} />
        ) : (
          <>
            <p className="muted small">{t("admin.classes.needs_teacher_intro")}</p>
            <ul className="list">
              {groups.map((group) => (
                <li className="item" key={group.homeworkId}>
                  <p className="item-title">{group.title}</p>
                  <p className="item-meta">
                    {group.subjectName} · due {formatDateTime(group.dueAt)}
                  </p>
                  <ul className="list" aria-label={`Students waiting for ${group.title}`}>
                    {group.students.map((student) => (
                      <li key={student.studentId}>
                        <p className="item-meta">
                          {student.studentName}
                          {student.placeLabel ? `, ${student.placeLabel}` : ""}.{" "}
                          {student.handedIn && student.submittedAt
                            ? t("admin.classes.needs_teacher_status_submitted", {
                                submitted_at: formatDateTime(student.submittedAt),
                              })
                            : t("admin.classes.needs_teacher_status_draft")}
                        </p>
                      </li>
                    ))}
                  </ul>
                  <div className="row">
                    <ButtonLink
                      small
                      href={`/admin/classes/give/${group.homeworkId}`}
                      aria-label={`Give ${group.title} (${group.students.length} ${group.students.length === 1 ? "student" : "students"}) to a teacher`}
                    >
                      Give to a teacher
                    </ButtonLink>
                  </div>
                </li>
              ))}
            </ul>
          </>
        )}
      </section>

      <section className="card" aria-labelledby="un-h" style={{ marginTop: "1rem" }}>
        <h2 id="un-h">Students in no section ({unplaced.length})</h2>
        {unplaced.length === 0 ? (
          <p className="muted">Every student is in a section.</p>
        ) : (
          <>
            <p className="muted small">They cannot see any homework until they are placed in a section.</p>
            <ul className="list">
              {unplaced.map((student) => (
                <li className="item" key={student.id}>
                  <div className="row between">
                    <p className="item-title">{student.name}</p>
                    <ButtonLink small variant="secondary" href={`/admin/classes/move/${student.id}`}>
                      Place in a section
                      <span className="visually-hidden">: {student.name}</span>
                    </ButtonLink>
                  </div>
                </li>
              ))}
            </ul>
          </>
        )}
      </section>

      <div className="two" style={{ marginTop: "1rem" }}>
        <section aria-labelledby="c-h">
          <div className="row between">
            <h2 id="c-h">Classes</h2>
            <Link className="small" href={showArchived ? "/admin/classes" : "/admin/classes?archived=1"}>
              {showArchived ? "Hide archived" : "Show archived"}
            </Link>
          </div>
          {classes.length === 0 ? (
            <StateBox icon="book" title="No classes yet" text={t("admin.classes.empty")} />
          ) : (
            <ul className="list" aria-label="Classes">
              {classes.map((klass) => (
                <li className="item" key={klass.id}>
                  <div className="row between">
                    <div>
                      <p className="item-title">
                        <Link href={`/admin/classes/${klass.id}`}>{klass.name}</Link>{" "}
                        {klass.archived && (
                          <Badge tone="neutral" icon="minus">
                            Archived
                          </Badge>
                        )}
                      </p>
                      <p className="item-meta">
                        {klass.academicYear} · {klass.students} {klass.students === 1 ? "student" : "students"} ·{" "}
                        {klass.subjects} {klass.subjects === 1 ? "subject" : "subjects"}
                      </p>
                    </div>
                    <ArchiveButton kind="class" id={klass.id} archived={klass.archived} name={klass.name} />
                  </div>
                  {klass.sections.length === 0 ? (
                    <p className="item-meta">{t("admin.classes.empty_section")}</p>
                  ) : (
                    <ul className="chips" aria-label={`Sections of ${klass.name}`}>
                      {klass.sections.map((section) => (
                        <li key={section.id}>
                          <Link href={`/admin/classes/${klass.id}/${section.id}`}>
                            {klass.name}-{section.name} ({section.students}){section.archived ? ", archived" : ""}
                          </Link>
                        </li>
                      ))}
                    </ul>
                  )}
                </li>
              ))}
            </ul>
          )}
          <div className="card" id="add-class" style={{ marginTop: "1rem" }}>
            <h3>Add a class</h3>
            <CreateForm kind="class" year={defaultAcademicYear()} />
          </div>
        </section>

        <section aria-labelledby="s-h">
          <h2 id="s-h">Subjects</h2>
          {subjects.length === 0 ? (
            <p className="muted">No subjects yet. Add one below.</p>
          ) : (
            <ul className="list" aria-label="Subjects">
              {subjects.map((subject) => (
                <li className="item" key={subject.id}>
                  <div className="row between">
                    <p className="item-title">
                      {subject.name}{" "}
                      {subject.archived && (
                        <Badge tone="neutral" icon="minus">
                          Archived
                        </Badge>
                      )}
                    </p>
                    <ArchiveButton kind="subject" id={subject.id} archived={subject.archived} name={subject.name} />
                  </div>
                </li>
              ))}
            </ul>
          )}
          <div className="card" style={{ marginTop: "1rem" }}>
            <h3>Add a subject</h3>
            <CreateForm kind="subject" />
          </div>
        </section>
      </div>
    </div>
  );
}
