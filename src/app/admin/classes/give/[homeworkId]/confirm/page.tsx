import { Alert } from "@/components/ui/feedback";
import { PageHead } from "@/components/ui/page-head";
import { ConfirmForm } from "@/features/allocation/components/confirm-form";
import { uuidOf, uuidsOf } from "@/features/allocation/params";
import { getGiveOptions } from "@/features/allocation/queries";
import { requireRole } from "@/lib/auth/session";
import { t } from "@/lib/copy";

/** Step 2 of giving homework to a teacher. */
export default async function GiveConfirmPage({
  params,
  searchParams,
}: PageProps<"/admin/classes/give/[homeworkId]/confirm">) {
  await requireRole("admin");
  const homeworkId = uuidOf((await params).homeworkId);
  const query = await searchParams;
  const options = homeworkId ? await getGiveOptions(homeworkId) : null;
  const back = { href: "/admin/classes", label: "Back to classes" };

  // Gone: right after it is done nobody waits for this homework, and the form shows only its result.
  if (!options || !homeworkId) {
    return (
      <div className="page">
        <ConfirmForm
          kind="give"
          fields={{}}
          submitLabel=""
          pendingText=""
          back={back}
          unavailable={t("common.not_available")}
          head={null}
        />
      </div>
    );
  }
  const { group, teachers } = options;
  const stepOne = `/admin/classes/give/${homeworkId}`;
  const chosen = new Set(uuidsOf(query.student));
  const students = group.students.filter((student) => chosen.has(student.studentId));
  const teacher = teachers.find((option) => option.id === uuidOf(query.teacher));
  if (students.length === 0 || !teacher) {
    return (
      <div className="page">
        <PageHead title="Choose students and a teacher" back={{ href: stepOne, label: "Change details" }} />
        <Alert tone="bad" title="Tick at least one student, and choose a teacher from the list." />
      </div>
    );
  }

  return (
    <div className="page">
      <ConfirmForm
        kind="give"
        fields={{ homeworkId, "studentIds": students.map((s) => s.studentId), toTeacherId: teacher.id }}
        submitLabel={`Give to ${teacher.name}`}
        pendingText="Giving"
        back={back}
        head={
          <PageHead
            title={`Give ${group.title} to ${teacher.name}?`}
            back={{ href: stepOne, label: "Change details" }}
          />
        }
      >
        <p>
          {t("admin.classes.reassign_confirm", {
            count: students.length,
            title: group.title,
            teacher: teacher.name,
          })}
        </p>
        <ul>
          {students.map((student) => (
            <li key={student.studentId}>{student.studentName}</li>
          ))}
        </ul>
      </ConfirmForm>
    </div>
  );
}
