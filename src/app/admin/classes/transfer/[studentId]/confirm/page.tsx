import { notFound } from "next/navigation";

import { Alert } from "@/components/ui/feedback";
import { PageHead } from "@/components/ui/page-head";
import { ConfirmForm } from "@/features/allocation/components/confirm-form";
import { uuidOf } from "@/features/allocation/params";
import {
  getStudent,
  getStudentAssignments,
  listActiveTeachers,
  listOpenWork,
  listSubjects,
} from "@/features/allocation/queries";
import { teachersFor } from "@/features/allocation/teaching";
import { texts } from "@/features/allocation/texts";
import { requireRole } from "@/lib/auth/session";
import { t } from "@/lib/copy";

/** Step 2 of a transfer: what changes, at once, and then the one database call that does it. */
export default async function TransferConfirmPage({
  params,
  searchParams,
}: PageProps<"/admin/classes/transfer/[studentId]/confirm">) {
  await requireRole("admin");
  const studentId = uuidOf((await params).studentId);
  const student = studentId && (await getStudent(studentId));
  if (!student) notFound();
  const query = await searchParams;
  const subjectId = uuidOf(query.subject);
  const teacherId = uuidOf(query.teacher);
  const stepOne = `/admin/classes/transfer/${student.id}${subjectId ? `?subject=${subjectId}` : ""}`;
  const place = student.placement
    ? { classId: student.placement.classId, sectionId: student.placement.sectionId }
    : null;
  const back = {
    href: place ? `/admin/classes/${place.classId}/${place.sectionId}` : "/admin/classes",
    label: "Back to classes",
  };

  const [assignments, subjects, teachers] = await Promise.all([
    getStudentAssignments(student.id, place ? [place.classId] : []),
    listSubjects(false),
    listActiveTeachers(),
  ]);
  const subject = subjects.find((s) => s.id === subjectId);
  const next = teachers.find((teacher) => teacher.id === teacherId);
  if (!subject || !next) {
    return (
      <div className="page">
        <PageHead title="Choose a subject and a teacher" back={{ href: stepOne, label: "Change details" }} />
        <Alert tone="bad" title="Choose a subject and a teacher from the lists." />
      </div>
    );
  }
  const names = new Map(assignments.map((a) => [a.teacherId, a.teacherName]));
  const before = teachersFor({ assignments, studentId: student.id, subjectId: subject.id, placement: place });
  const old = before.filter((id) => id !== next.id);
  // Also the case right after the move is done, when the form shows only its result.
  const already = before.length === 1 && before[0] === next.id;
  const oldNames = old.map((id) => names.get(id) ?? "A teacher");
  const open = old.length > 0 ? await listOpenWork({ studentId: student.id, subjectId: subject.id }) : [];
  const openCount = open.filter((work) => work.teacherId !== next.id).length;

  return (
    <div className="page">
      <ConfirmForm
        kind="transfer"
        fields={{ studentId: student.id, subjectId: subject.id, toTeacherId: next.id }}
        tick={
          old.length > 0
            ? {
                label: t("admin.classes.transfer_reassign_option", { count: openCount, new_teacher: next.name }),
                hint: texts.moveOpenHint,
              }
            : undefined
        }
        submitLabel="Move student now"
        pendingText="Moving"
        danger={old.length > 0}
        back={back}
        unavailable={
          already ? t("admin.classes.transfer_error_same", { teacher: next.name, student: student.name }) : undefined
        }
        head={
          <>
            <PageHead
              title={`Move ${student.name} to ${next.name} for ${subject.name}?`}
              back={{ href: stepOne, label: "Change details" }}
            />
            <Alert tone="warn" title="This takes effect at once">
              {oldNames.length > 0 ? (
                <p>
                  {t("admin.classes.transfer_confirm", {
                    student: student.name,
                    old_teacher: oldNames.join(" and "),
                    new_teacher: next.name,
                  })}
                </p>
              ) : (
                <p>
                  Nobody teaches {student.name} {subject.name} now. {next.name} will start teaching {student.name},
                  with a new, empty chat.
                </p>
              )}
            </Alert>
          </>
        }
      >
        <h2>What happens</h2>
        <ul>
          <li>
            {next.name} can see {student.name} and their {subject.name} work from the moment this is done.
          </li>
          <li>Work already marked stays on {student.name}&apos;s record.</li>
        </ul>
      </ConfirmForm>
    </div>
  );
}
