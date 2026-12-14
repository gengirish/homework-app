import { Alert } from "@/components/ui/feedback";
import { PageHead } from "@/components/ui/page-head";
import { ConfirmForm } from "@/features/allocation/components/confirm-form";
import { uuidOf } from "@/features/allocation/params";
import {
  currentPlacements,
  getAssignment,
  listActiveTeachers,
  listOpenWork,
} from "@/features/allocation/queries";
import { replaceOpenLabel } from "@/features/allocation/texts";
import { requireRole } from "@/lib/auth/session";
import { t } from "@/lib/copy";

/** Step 2 of a replacement: the old row ends and the new one starts in one database call. */
export default async function ReplaceConfirmPage({
  params,
  searchParams,
}: PageProps<"/admin/classes/replace/[assignmentId]/confirm">) {
  await requireRole("admin");
  const assignmentId = uuidOf((await params).assignmentId);
  const back = { href: "/admin/classes", label: "Back to classes" };
  const assignment = assignmentId ? await getAssignment(assignmentId) : null;
  const newId = uuidOf((await searchParams).teacher);

  // Gone: right after the replacement is done the old row has ended, and the form shows only its result.
  if (!assignment || !assignmentId) {
    return (
      <div className="page">
        <ConfirmForm
          kind="replace"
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
  const next = (await listActiveTeachers()).find((teacher) => teacher.id === newId);
  if (!next) {
    return (
      <div className="page">
        <PageHead title="Choose a teacher" back={{ href: `/admin/classes/replace/${assignment.id}`, label: "Change details" }} />
        <Alert tone="bad" title="Choose a teacher from the list." />
      </div>
    );
  }

  // How much open homework the old teacher has in this group, to show beside the tick.
  const [work, places] = await Promise.all([
    listOpenWork({ teacherId: assignment.teacherId, subjectId: assignment.subjectId }),
    currentPlacements(),
  ]);
  const count = work.filter((item) => {
    if (assignment.studentId) return item.studentId === assignment.studentId;
    const place = places.get(item.studentId);
    return place?.classId === assignment.classId && (!assignment.sectionId || place.sectionId === assignment.sectionId);
  }).length;

  return (
    <div className="page">
      <ConfirmForm
        kind="replace"
        fields={{ assignmentId: assignment.id, toTeacherId: next.id }}
        tick={{ label: replaceOpenLabel(count, next.name), hint: t("admin.classes.move_open_hint") }}
        submitLabel="Replace teacher now"
        pendingText="Replacing"
        danger
        back={back}
        head={
          <>
            <PageHead
              title={`Replace ${assignment.teacherName} with ${next.name}?`}
              back={{ href: `/admin/classes/replace/${assignment.id}`, label: "Change details" }}
            />
            <Alert tone="warn" title="This takes effect at once">
              <p>
                {t("admin.classes.replace_teacher_confirm", {
                  old_teacher: assignment.teacherName,
                  new_teacher: next.name,
                  target: `${assignment.target} (${assignment.subjectName})`,
                })}
              </p>
            </Alert>
          </>
        }
      />
    </div>
  );
}
