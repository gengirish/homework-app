"use client";

import { useActionState, useState } from "react";

import { ButtonLink, SubmitButton } from "@/components/ui/button";
import { Alert } from "@/components/ui/feedback";
import { Select } from "@/components/ui/field";
import { t } from "@/lib/copy";

import { assignTeacher } from "../actions";
import { Failure, Success } from "./outcome";

type Option = { id: string; name: string };

/**
 * Gives one teacher one subject for the target the page names: a whole class, a section or a single
 * student. The target comes in as hidden boxes, so it cannot be changed on this page.
 */
export function AssignForm({
  target,
  ids,
  teachers,
  subjects,
  back,
}: {
  target: "class" | "section" | "student";
  ids: { classId?: string; sectionId?: string; studentId?: string };
  teachers: Option[];
  subjects: Option[];
  back: { href: string; label: string };
}) {
  const [state, action] = useActionState(assignTeacher, null);
  const [teacher, setTeacher] = useState("");
  const [subject, setSubject] = useState("");
  if (state?.ok) return <Success state={state} back={back} />;
  const fields = state && !state.ok ? (state.fields ?? {}) : {};
  return (
    <form action={action} noValidate className="card">
      <input type="hidden" name="target" value={target} />
      {Object.entries(ids).map(([name, value]) => value && <input key={name} type="hidden" name={name} value={value} />)}
      <Select
        label="Teacher"
        name="teacherId"
        value={teacher}
        onChange={(event) => setTeacher(event.target.value)}
        error={fields.teacherId}
        hint="Only teachers whose account is active are listed."
      >
        <option value="">Choose a teacher</option>
        {teachers.map((option) => (
          <option key={option.id} value={option.id}>
            {option.name}
          </option>
        ))}
      </Select>
      <Select
        label="Subject"
        name="subjectId"
        value={subject}
        onChange={(event) => setSubject(event.target.value)}
        error={fields.subjectId}
      >
        <option value="">Choose a subject</option>
        {subjects.map((option) => (
          <option key={option.id} value={option.id}>
            {option.name}
          </option>
        ))}
      </Select>
      {target === "student" && (
        <Alert tone="info">
          An assignment for a single student replaces the class or section teacher for this subject, for that
          student only.
        </Alert>
      )}
      <Failure state={state} />
      <div className="actions">
        <SubmitButton pendingText="Assigning">Assign teacher</SubmitButton>
        <ButtonLink variant="secondary" href={back.href}>
          {t("common.cancel")}
        </ButtonLink>
      </div>
    </form>
  );
}
