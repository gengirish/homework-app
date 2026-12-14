import Link from "next/link";
import { notFound } from "next/navigation";

import { ButtonLink } from "@/components/ui/button";
import { Badge } from "@/components/ui/feedback";
import { PageHead } from "@/components/ui/page-head";
import { ArchiveButton } from "@/features/allocation/components/archive-button";
import { AssignmentTable } from "@/features/allocation/components/assignment-table";
import { CreateForm } from "@/features/allocation/components/create-form";
import { uuidOf } from "@/features/allocation/params";
import { getClass } from "@/features/allocation/queries";
import { requireRole } from "@/lib/auth/session";
import { t } from "@/lib/copy";

export default async function ClassPage({ params }: PageProps<"/admin/classes/[classId]">) {
  await requireRole("admin");
  const classId = uuidOf((await params).classId);
  const klass = classId && (await getClass(classId));
  if (!klass) notFound();

  const wholeClass = klass.assignments.filter((a) => a.sectionId === null);
  const bySection = klass.assignments.filter((a) => a.sectionId !== null);
  const sectionName = new Map(klass.sections.map((s) => [s.id, s.name]));

  return (
    <div className="page wide">
      <PageHead
        title={`${klass.name} (${klass.academicYear})`}
        back={{ href: "/admin/classes", label: "Classes and allocation" }}
        actions={
          <>
            <ButtonLink href={`/admin/classes/assign?class=${klass.id}`}>Assign a teacher to the whole class</ButtonLink>
            <ArchiveButton kind="class" id={klass.id} archived={klass.archived} name={klass.name} />
          </>
        }
      />
      {klass.archived && (
        <p>
          <Badge tone="neutral" icon="minus">
            Archived
          </Badge>
        </p>
      )}

      <section aria-labelledby="sec-h">
        <h2 id="sec-h">Sections</h2>
        {klass.sections.length === 0 ? (
          <p className="muted">{t("admin.classes.empty_section")}</p>
        ) : (
          <ul className="list">
            {klass.sections.map((section) => (
              <li className="item" key={section.id}>
                <div className="row between">
                  <div>
                    <p className="item-title">
                      <Link href={`/admin/classes/${klass.id}/${section.id}`}>
                        {klass.name}-{section.name}
                      </Link>{" "}
                      {section.archived && (
                        <Badge tone="neutral" icon="minus">
                          Archived
                        </Badge>
                      )}
                    </p>
                    <p className="item-meta">
                      {section.students} {section.students === 1 ? "student" : "students"}
                    </p>
                  </div>
                  <ArchiveButton
                    kind="section"
                    id={section.id}
                    archived={section.archived}
                    name={`${klass.name}-${section.name}`}
                  />
                </div>
              </li>
            ))}
          </ul>
        )}
        <div className="card" style={{ marginTop: "1rem" }}>
          <h3>Add a section</h3>
          <CreateForm kind="section" classId={klass.id} />
        </div>
      </section>

      <section aria-labelledby="whole-h" style={{ marginTop: "1.5rem" }}>
        <h2 id="whole-h">Teachers for the whole class</h2>
        {wholeClass.length === 0 ? (
          <p className="muted">No teacher is assigned to the whole class.</p>
        ) : (
          <AssignmentTable
            assignments={wholeClass}
            caption={`Subjects and teachers for the whole of ${klass.name}`}
            scopeLabel={() => "Whole class"}
          />
        )}
      </section>

      {bySection.length > 0 && (
        <section aria-labelledby="by-h" style={{ marginTop: "1.5rem" }}>
          <h2 id="by-h">Teachers for one section</h2>
          <AssignmentTable
            assignments={bySection}
            caption={`Subjects and teachers for single sections of ${klass.name}`}
            scopeLabel={(a) => `${klass.name}-${sectionName.get(a.sectionId ?? "") ?? "section"}`}
          />
        </section>
      )}
    </div>
  );
}
