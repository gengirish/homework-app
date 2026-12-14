import { notFound } from "next/navigation";

import { Alert } from "@/components/ui/feedback";
import { PageHead } from "@/components/ui/page-head";
import { AssignForm } from "@/features/allocation/components/assign-form";
import { uuidOf } from "@/features/allocation/params";
import { getAssignTarget, listActiveTeachers, listSubjects } from "@/features/allocation/queries";
import { requireRole } from "@/lib/auth/session";

/** `?class=`, `?section=` or `?student=`: what the teacher will teach. The database names it, not the link. */
export default async function AssignPage({ searchParams }: PageProps<"/admin/classes/assign">) {
  await requireRole("admin");
  const query = await searchParams;
  const target = await getAssignTarget({
    classId: uuidOf(query.class),
    sectionId: uuidOf(query.section),
    studentId: uuidOf(query.student),
  });
  if (!target) notFound();
  const [teachers, subjects] = await Promise.all([listActiveTeachers(), listSubjects(false)]);
  const back = { href: "/admin/classes", label: "Back to classes and allocation" };
  const intro = {
    class: `The teacher will teach one subject to every student in ${target.label}.`,
    section: `The teacher will teach one subject to every student in ${target.label}.`,
    student: `The teacher will teach one subject to ${target.label} only.`,
  }[target.target];

  return (
    <div className="page">
      <PageHead
        title={`Assign a teacher: ${target.label}`}
        back={{ href: back.href, label: "Classes and allocation" }}
        intro={intro}
      />
      {teachers.length === 0 || subjects.length === 0 ? (
        <Alert tone="info" title="Nothing to choose from yet">
          <p>
            {teachers.length === 0 ? "No teacher has an active account. " : ""}
            {subjects.length === 0 ? "Add a subject first. " : ""}
          </p>
        </Alert>
      ) : (
        <>
          <AssignForm
            target={target.target}
            ids={target.ids}
            teachers={teachers}
            subjects={subjects}
            back={{ href: back.href, label: back.label }}
          />
        </>
      )}
    </div>
  );
}
