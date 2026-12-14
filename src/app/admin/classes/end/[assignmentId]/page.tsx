import { Alert } from "@/components/ui/feedback";
import { ButtonLink } from "@/components/ui/button";
import { PageHead } from "@/components/ui/page-head";
import { ConfirmForm } from "@/features/allocation/components/confirm-form";
import { uuidOf } from "@/features/allocation/params";
import { getAssignment } from "@/features/allocation/queries";
import { requireRole } from "@/lib/auth/session";
import { t } from "@/lib/copy";

/** Removing a teacher from a subject. The chat of any student they stop teaching closes for good (C12). */
export default async function EndAssignmentPage({ params }: PageProps<"/admin/classes/end/[assignmentId]">) {
  await requireRole("admin");
  const assignmentId = uuidOf((await params).assignmentId);
  const assignment = assignmentId ? await getAssignment(assignmentId) : null;
  const back = { href: "/admin/classes", label: "Back to classes" };

  // Gone: right after it is ended, the form shows only its result.
  if (!assignment) {
    return (
      <div className="page">
        <ConfirmForm
          kind="end"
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
  const addNew = new URLSearchParams(
    assignment.studentId
      ? { student: assignment.studentId }
      : assignment.sectionId
        ? { section: assignment.sectionId }
        : { class: assignment.classId ?? "" },
  );

  return (
    <div className="page">
      <ConfirmForm
        kind="end"
        fields={{ assignmentId: assignment.id }}
        submitLabel="Remove teacher now"
        pendingText="Removing"
        danger
        back={back}
        head={
          <>
            <PageHead
              title={`Remove ${assignment.teacherName} from ${assignment.subjectName}?`}
              back={{ href: "/admin/classes", label: "Classes and allocation" }}
            />
            <Alert tone="warn" title="This takes effect at once">
              <p>{t("admin.classes.add_new_first_advice")}</p>
            </Alert>
          </>
        }
      >
        <p>
          {t("admin.classes.unassign_confirm", {
            teacher: assignment.teacherName,
            subject: assignment.subjectName,
            target: assignment.target,
          })}
        </p>
        <p>
          <ButtonLink variant="secondary" href={`/admin/classes/assign?${addNew}`}>
            Add a new teacher first
          </ButtonLink>
        </p>
      </ConfirmForm>
    </div>
  );
}
