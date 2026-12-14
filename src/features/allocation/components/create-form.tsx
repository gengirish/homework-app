"use client";

import { useActionState, useState } from "react";

import { SubmitButton } from "@/components/ui/button";
import { Alert } from "@/components/ui/feedback";
import { TextField } from "@/components/ui/field";

import { createClass, createSection, createSubject } from "../actions";

const actions = { class: createClass, section: createSection, subject: createSubject };

const labels = {
  class: { name: "Class name", hint: "For example Class 8", submit: "Add class" },
  section: { name: "Section name", hint: "For example B", submit: "Add section" },
  subject: { name: "Subject name", hint: "For example Maths", submit: "Add subject" },
} as const;

/** The year the school year starts in now, written as 2026-27. India's school year begins in April. */
export function defaultAcademicYear(now = new Date()) {
  const start = now.getMonth() >= 3 ? now.getFullYear() : now.getFullYear() - 1;
  return `${start}-${String((start + 1) % 100).padStart(2, "0")}`;
}

/** Adds a class, a section of one class, or a subject. A name that is taken shows on the name box. */
export function CreateForm({ kind, classId, year }: { kind: keyof typeof actions; classId?: string; year?: string }) {
  const [state, action] = useActionState(actions[kind], null);
  // React empties a form after it is sent. Keep what was typed when it did not work.
  const [name, setName] = useState("");
  const [academicYear, setAcademicYear] = useState(year ?? "");
  const [lastSeen, setLastSeen] = useState<typeof state>(null);
  if (state !== lastSeen) {
    setLastSeen(state);
    if (state?.ok) setName("");
  }
  const fields = state && !state.ok ? (state.fields ?? {}) : {};
  const text = labels[kind];
  return (
    <form action={action} noValidate>
      {classId && <input type="hidden" name="classId" value={classId} />}
      <TextField
        label={text.name}
        hint={text.hint}
        name="name"
        value={name}
        onChange={(event) => setName(event.target.value)}
        error={fields.name}
        autoComplete="off"
      />
      {kind === "class" && (
        <TextField
          label="Academic year"
          hint="Write it like 2026-27."
          name="academicYear"
          value={academicYear}
          onChange={(event) => setAcademicYear(event.target.value)}
          error={fields.academicYear}
          autoComplete="off"
        />
      )}
      {state && !state.ok && !Object.keys(fields).length && <Alert tone="bad" title={state.message} />}
      {state?.ok && <Alert tone="ok" title={state.data.message} />}
      <div className="actions">
        <SubmitButton variant="secondary" pendingText="Adding">
          {text.submit}
        </SubmitButton>
      </div>
    </form>
  );
}
