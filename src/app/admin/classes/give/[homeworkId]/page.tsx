import { notFound } from "next/navigation";

import { Alert } from "@/components/ui/feedback";
import { Button, ButtonLink } from "@/components/ui/button";
import { Choice, Select } from "@/components/ui/field";
import { PageHead } from "@/components/ui/page-head";
import { uuidOf, uuidsOf } from "@/features/allocation/params";
import { getGiveOptions } from "@/features/allocation/queries";
import { requireRole } from "@/lib/auth/session";
import { formatDateTime } from "@/lib/format";
import { t } from "@/lib/copy";

/**
 * Step 1 of giving homework to a teacher. Students of one homework who still wait are listed together,
 * so that several can be given to one teacher at once.
 */
export default async function GiveHomeworkPage({
  params,
  searchParams,
}: PageProps<"/admin/classes/give/[homeworkId]">) {
  await requireRole("admin");
  const homeworkId = uuidOf((await params).homeworkId);
  const options = homeworkId ? await getGiveOptions(homeworkId) : null;
  if (!options) notFound();
  const { group, teachers } = options;
  const wanted = uuidsOf((await searchParams).student);
  const preselected = wanted.length > 0 ? new Set(wanted) : null;
  const back = { href: "/admin/classes", label: "Classes and allocation" };

  return (
    <div className="page">
      <PageHead title={t("admin.classes.reassign_title")} back={back} />
      <form className="card" action={`/admin/classes/give/${group.homeworkId}/confirm`} method="get">
        <dl className="dl">
          <div>
            <dt>Homework</dt>
            <dd>{group.title}</dd>
          </div>
          <div>
            <dt>Subject</dt>
            <dd>{group.subjectName}</dd>
          </div>
          <div>
            <dt>Deadline</dt>
            <dd>{formatDateTime(group.dueAt)}</dd>
          </div>
        </dl>
        <fieldset className="field">
          <legend className="label">Students who are waiting</legend>
          <div className="choices-box">
            {group.students.map((student) => (
              <Choice
                key={student.studentId}
                name="student"
                value={student.studentId}
                defaultChecked={!preselected || preselected.has(student.studentId)}
                label={student.placeLabel ? `${student.studentName}, ${student.placeLabel}` : student.studentName}
              />
            ))}
          </div>
        </fieldset>
        {teachers.length === 0 ? (
          <Alert tone="info" title="Nobody teaches these students this subject now">
            <p>Assign a teacher to their class, section or to each student first. Then come back here.</p>
          </Alert>
        ) : (
          <Select
            label="Teacher who will be responsible"
            name="teacher"
            required
            hint="The teacher can then read these students' work for this homework and mark it. Only active teachers who teach a student this subject now are listed. A teacher who teaches only some of the students you tick will be refused."
          >
            <option value="">Choose a teacher</option>
            {teachers.map((teacher) => (
              <option key={teacher.id} value={teacher.id}>
                {teacher.name} (teaches {teacher.teaches} of {group.students.length})
              </option>
            ))}
          </Select>
        )}
        <div className="actions">
          {teachers.length > 0 && <Button type="submit">Continue</Button>}
          <ButtonLink variant="secondary" href={back.href}>
            {t("common.cancel")}
          </ButtonLink>
        </div>
      </form>
    </div>
  );
}
