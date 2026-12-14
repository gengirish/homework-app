import { notFound } from "next/navigation";

import { Alert } from "@/components/ui/feedback";
import { Button, ButtonLink } from "@/components/ui/button";
import { Select } from "@/components/ui/field";
import { PageHead } from "@/components/ui/page-head";
import { uuidOf } from "@/features/allocation/params";
import { getStudent, getStudentAssignments, listActiveTeachers, listSubjects } from "@/features/allocation/queries";
import { teachersFor } from "@/features/allocation/teaching";
import { requireRole } from "@/lib/auth/session";
import { t } from "@/lib/copy";

/** Step 1 of moving one student to another teacher for one subject. */
export default async function TransferPage({
  params,
  searchParams,
}: PageProps<"/admin/classes/transfer/[studentId]">) {
  await requireRole("admin");
  const studentId = uuidOf((await params).studentId);
  const student = studentId && (await getStudent(studentId));
  if (!student) notFound();
  const chosen = uuidOf((await searchParams).subject);
  const place = student.placement ? { classId: student.placement.classId, sectionId: student.placement.sectionId } : null;
  const [assignments, subjects, teachers] = await Promise.all([
    getStudentAssignments(student.id, place ? [place.classId] : []),
    listSubjects(false),
    listActiveTeachers(),
  ]);
  const names = new Map(assignments.map((a) => [a.teacherId, a.teacherName]));
  const active = new Set(assignments.filter((a) => a.teacherStatus === "active").map((a) => a.teacherId));
  const back = {
    href: place ? `/admin/classes/${place.classId}/${place.sectionId}` : "/admin/classes",
    label: student.placement?.label ?? "Classes and allocation",
  };

  return (
    <div className="page">
      <PageHead title={t("admin.classes.transfer_title", { student: student.name })} back={back} />
      {teachers.length === 0 || subjects.length === 0 ? (
        <Alert tone="info" title="Nothing to choose from yet">
          <p>You need at least one subject and one teacher with an active account.</p>
        </Alert>
      ) : (
        <form className="card" action={`/admin/classes/transfer/${student.id}/confirm`} method="get">
          <Select label="Subject" name="subject" defaultValue={chosen ?? ""} required>
            <option value="">Choose a subject</option>
            {subjects.map((subject) => {
              const now = teachersFor({
                assignments,
                studentId: student.id,
                subjectId: subject.id,
                placement: place,
                activeTeachers: active,
              }).map((id) => names.get(id));
              return (
                <option key={subject.id} value={subject.id}>
                  {subject.name}
                  {now.length > 0 ? ` (now ${now.join(", ")})` : " (no teacher now)"}
                </option>
              );
            })}
          </Select>
          <Select
            label="New teacher"
            name="teacher"
            required
            hint="Only teachers whose account is active are listed. Several teachers can share a subject: add another one from the class page instead."
          >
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
