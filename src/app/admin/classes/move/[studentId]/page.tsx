import { notFound } from "next/navigation";

import { Button, ButtonLink } from "@/components/ui/button";
import { Alert } from "@/components/ui/feedback";
import { Select, TextField } from "@/components/ui/field";
import { PageHead } from "@/components/ui/page-head";
import { first, uuidOf } from "@/features/allocation/params";
import { getStudent, listOpenSections } from "@/features/allocation/queries";
import { requireRole } from "@/lib/auth/session";
import { t } from "@/lib/copy";

/**
 * Step 1 of placing or moving a student, or of correcting a roll number (`?roll=1`: the same
 * section with a new number). It only collects the choice; step 2 explains it and does it.
 */
export default async function MoveStudentPage({
  params,
  searchParams,
}: PageProps<"/admin/classes/move/[studentId]">) {
  await requireRole("admin");
  const studentId = uuidOf((await params).studentId);
  const student = studentId && (await getStudent(studentId));
  if (!student) notFound();
  const rollMode = first((await searchParams).roll) === "1" && student.placement !== null;
  const sections = await listOpenSections();
  const current = student.placement;
  const confirm = `/admin/classes/move/${student.id}/confirm`;
  const back = {
    href: current ? `/admin/classes/${current.classId}/${current.sectionId}` : "/admin/classes",
    label: current ? current.label : "Classes and allocation",
  };
  const title = rollMode
    ? `Change roll number: ${student.name}`
    : current
      ? `Move ${student.name} to another section`
      : `Place ${student.name} in a section`;

  return (
    <div className="page">
      <PageHead title={title} back={back} />
      {sections.length === 0 ? (
        <Alert tone="info" title="There is no open section yet">
          <p>Add a section to a class first, then place the student in it.</p>
          <ButtonLink href="/admin/classes" variant="secondary">
            Go to classes
          </ButtonLink>
        </Alert>
      ) : (
        <form className="card" action={confirm} method="get">
          {current && (
            <p className="muted">
              {student.name} is now in {current.label}
              {current.rollNumber ? `, roll ${current.rollNumber}` : ""}.
            </p>
          )}
          {rollMode && current ? (
            <input type="hidden" name="section" value={current.sectionId} />
          ) : (
            <Select label="Section" name="section" defaultValue={current?.sectionId ?? ""} required>
              {!current && <option value="">Choose a section</option>}
              {sections.map((section) => (
                <option key={section.id} value={section.id}>
                  {section.label}
                </option>
              ))}
              {current && <option value="none">No section (take them out of their class)</option>}
            </Select>
          )}
          <TextField
            label="Roll number"
            name="roll"
            inputMode="numeric"
            defaultValue={current?.rollNumber ?? ""}
            hint="Optional. Each roll number can be used once in a section."
            autoComplete="off"
          />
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
