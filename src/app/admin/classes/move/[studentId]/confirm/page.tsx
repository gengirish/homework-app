import { notFound } from "next/navigation";

import { ButtonLink } from "@/components/ui/button";
import { Alert, StateBox } from "@/components/ui/feedback";
import { PageHead } from "@/components/ui/page-head";
import { ConfirmForm } from "@/features/allocation/components/confirm-form";
import { first, uuidOf } from "@/features/allocation/params";
import { getStudent, getStudentAssignments, listOpenSections, listOpenWork } from "@/features/allocation/queries";
import { accessAfterMove } from "@/features/allocation/teaching";
import { moveOpenLabel } from "@/features/allocation/texts";
import { requireRole } from "@/lib/auth/session";
import { moveStudentForm } from "@/lib/contracts/allocation";
import { t } from "@/lib/copy";

function joinNames(names: string[]) {
  return names.length <= 2 ? names.join(" and ") : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`;
}

/** Step 2: says who loses access and that it happens at once, then does it in one database call. */
export default async function MoveConfirmPage({
  params,
  searchParams,
}: PageProps<"/admin/classes/move/[studentId]/confirm">) {
  await requireRole("admin");
  const studentId = uuidOf((await params).studentId);
  const student = studentId && (await getStudent(studentId));
  if (!student) notFound();
  const query = await searchParams;
  const stepOne = `/admin/classes/move/${student.id}`;

  const wanted = first(query.section);
  const parsed = moveStudentForm.safeParse({
    studentId: student.id,
    sectionId: wanted === "none" || wanted === undefined ? "" : wanted,
    rollNumber: first(query.roll) ?? "",
  });
  if (!parsed.success) {
    return (
      <div className="page">
        <PageHead title="Check the details" back={{ href: stepOne, label: "Change details" }} />
        <Alert tone="bad" title={parsed.error.issues[0]?.message ?? "Check the details and try again."} />
      </div>
    );
  }
  const { sectionId, rollNumber } = parsed.data;
  const current = student.placement;
  const sections = await listOpenSections();
  const target = sectionId ? sections.find((s) => s.id === sectionId) : null;
  if (sectionId && !target) {
    return (
      <div className="page">
        <StateBox icon="alert" title={t("admin.classes.error_section_archived")} heading="h1">
          <ButtonLink href={stepOne}>Choose another section</ButtonLink>
        </StateBox>
      </div>
    );
  }
  const sameSection = current?.sectionId === sectionId;
  const back = {
    href: current ? `/admin/classes/${current.classId}/${current.sectionId}` : "/admin/classes",
    label: "Back to classes",
  };

  // Who loses and who gains, worked out here only to explain. The database decides.
  const assignments = await getStudentAssignments(
    student.id,
    [current?.classId, target?.classId].filter((id): id is string => Boolean(id)),
  );
  const active = new Set(assignments.filter((a) => a.teacherStatus === "active").map((a) => a.teacherId));
  const names = new Map(assignments.map((a) => [a.teacherId, a.teacherName]));
  const change = sameSection
    ? { lose: [] as string[], gain: [] as string[] }
    : accessAfterMove({
        assignments,
        studentId: student.id,
        from: current ? { classId: current.classId, sectionId: current.sectionId } : null,
        to: target ? { classId: target.classId, sectionId: target.id } : null,
        activeTeachers: active,
      });
  const losing = change.lose.map((id) => names.get(id) ?? "A teacher");
  const open = losing.length > 0 ? await listOpenWork({ studentId: student.id }) : [];
  const openCount = open.filter((work) => change.lose.includes(work.teacherId)).length;
  const label = target?.label ?? "no section";
  // Nothing to do. Also the case right after the move is done, when the form shows only its result.
  const nothing =
    (!current && !sectionId) || (sameSection && (rollNumber === null || rollNumber === current?.rollNumber));

  return (
    <div className="page">
      <ConfirmForm
        kind="move"
        fields={{ studentId: student.id, sectionId: sectionId ?? "", rollNumber: rollNumber ? String(rollNumber) : "" }}
        tick={losing.length > 0 ? { label: moveOpenLabel(openCount), hint: t("admin.classes.move_open_hint") } : undefined}
        submitLabel={sameSection ? "Change roll number" : sectionId ? "Move student now" : "Take out of section"}
        pendingText="Saving"
        danger={losing.length > 0}
        back={back}
        unavailable={nothing ? t("admin.classes.error_same_section") : undefined}
        head={
          <>
            <PageHead
              title={
                sameSection
                  ? `Change ${student.name}'s roll number to ${rollNumber}?`
                  : sectionId
                    ? `Move ${student.name} to ${label}?`
                    : `Take ${student.name} out of ${current?.label}?`
              }
              back={{ href: stepOne, label: "Change details" }}
            />
            {!sameSection && (
              <Alert tone="warn" title="This takes effect at once">
                {losing.length > 0 ? (
                  <>
                    <p>
                      {t("admin.classes.move_section_confirm", {
                        student: student.name,
                        section: label,
                        teacher: joinNames(losing),
                      })}
                    </p>
                    <p>
                      {joinNames(losing)} will lose access to {student.name} and their work at once.
                    </p>
                  </>
                ) : (
                  <p>No teacher loses access to {student.name}, so no chat closes.</p>
                )}
              </Alert>
            )}
          </>
        }
      >
        {change.gain.length > 0 && (
          <p>
            {joinNames(change.gain.map((id) => names.get(id) ?? "A teacher"))} will be able to see {student.name} and
            their work from the moment this is done.
          </p>
        )}
        {sameSection && (
          <p>
            {student.name} stays in {label}. Only the roll number changes, from {current?.rollNumber ?? "none"} to{" "}
            {rollNumber}. No teacher loses access.
          </p>
        )}
      </ConfirmForm>
    </div>
  );
}
