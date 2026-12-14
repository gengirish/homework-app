import { notFound } from "next/navigation";

import { Alert } from "@/components/ui/feedback";
import { Button, ButtonLink } from "@/components/ui/button";
import { Select } from "@/components/ui/field";
import { PageHead } from "@/components/ui/page-head";
import { uuidOf } from "@/features/allocation/params";
import { getAssignment, listActiveTeachers } from "@/features/allocation/queries";
import { requireRole } from "@/lib/auth/session";
import { t } from "@/lib/copy";

/** Step 1 of replacing the teacher on a class, section or single-student assignment. */
export default async function ReplacePage({ params }: PageProps<"/admin/classes/replace/[assignmentId]">) {
  await requireRole("admin");
  const assignmentId = uuidOf((await params).assignmentId);
  const assignment = assignmentId && (await getAssignment(assignmentId));
  if (!assignment) notFound();
  const teachers = (await listActiveTeachers()).filter((teacher) => teacher.id !== assignment.teacherId);
  const back = { href: "/admin/classes", label: "Classes and allocation" };

  return (
    <div className="page">
      <PageHead title={`Change the ${assignment.subjectName} teacher for ${assignment.target}`} back={back} />
      {teachers.length === 0 ? (
        <Alert tone="info" title="There is no other teacher to choose">
          <p>Only teachers whose account is active can be chosen.</p>
        </Alert>
      ) : (
        <form className="card" action={`/admin/classes/replace/${assignment.id}/confirm`} method="get">
          <dl className="dl">
            <div>
              <dt>Subject</dt>
              <dd>{assignment.subjectName}</dd>
            </div>
            <div>
              <dt>Covers</dt>
              <dd>{assignment.target}</dd>
            </div>
            <div>
              <dt>Teacher now</dt>
              <dd>{assignment.teacherName}</dd>
            </div>
          </dl>
          <Select label="New teacher" name="teacher" required>
            <option value="">Choose a teacher</option>
            {teachers.map((teacher) => (
              <option key={teacher.id} value={teacher.id}>
                {teacher.name}
              </option>
            ))}
          </Select>
          <div className="actions">
            <Button type="submit">Continue</Button>
            <ButtonLink variant="secondary" href={back.href}>
              {t("common.cancel")}
            </ButtonLink>
          </div>
        </form>
      )}
    </div>
  );
}
