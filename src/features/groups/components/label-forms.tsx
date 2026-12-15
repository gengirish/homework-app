"use client";

import { useActionState, useState } from "react";

import { SubmitButton } from "@/components/ui/button";
import { Alert, Badge } from "@/components/ui/feedback";
import { TextField } from "@/components/ui/field";
import { t } from "@/lib/copy";

import {
  createClass,
  createSubject,
  renameClass,
  renameSubject,
  setClassArchived,
  setSubjectArchived,
} from "../actions";
import type { Label } from "../queries";
import { labelTexts } from "../texts";

export type Kind = "subject" | "class";

const actions = {
  subject: { create: createSubject, rename: renameSubject, archive: setSubjectArchived },
  class: { create: createClass, rename: renameClass, archive: setClassArchived },
} as const;

/** A new subject or class. The form is cleared after a good save and keeps its text after a bad one. */
export function LabelCreateForm({ kind }: { kind: Kind }) {
  const [state, action] = useActionState(actions[kind].create, null);
  const [name, setName] = useState("");
  const [year, setYear] = useState("");
  const fields = state && !state.ok ? (state.fields ?? {}) : {};
  return (
    <form action={action} className="card" noValidate>
      {state && !state.ok && !state.fields && <Alert tone="bad">{state.message}</Alert>}
      <TextField
        label={kind === "subject" ? labelTexts.subjectName : labelTexts.className}
        name="name"
        value={name}
        onChange={(event) => setName(event.target.value)}
        maxLength={50}
        error={fields.name}
        required
      />
      {kind === "class" && (
        <TextField
          label={labelTexts.academicYear}
          hint={labelTexts.academicYearHint}
          name="academicYear"
          value={year}
          onChange={(event) => setYear(event.target.value)}
          placeholder="2026-27"
          maxLength={7}
          error={fields.academicYear}
          required
        />
      )}
      <div className="actions">
        <SubmitButton pendingText={t("common.loading")}>
          {kind === "subject" ? labelTexts.addSubject : labelTexts.addClass}
        </SubmitButton>
      </div>
    </form>
  );
}

/** One existing label: rename it, and archive or restore it. */
export function LabelRow({ kind, label }: { kind: Kind; label: Label }) {
  const [renamed, rename] = useActionState(actions[kind].rename, null);
  const [archived, archive] = useActionState(actions[kind].archive, null);
  const [name, setName] = useState(label.name);
  const [year, setYear] = useState(label.academicYear ?? "");
  const failure = [renamed, archived].find((state) => state && !state.ok);
  const fields = renamed && !renamed.ok ? (renamed.fields ?? {}) : {};
  return (
    <div className="card">
      <div className="row between">
        <strong>{label.name}</strong>
        {label.archived && (
          <Badge icon="file">{labelTexts.archivedBadge}</Badge>
        )}
      </div>
      {failure && !failure.ok && !failure.fields && <Alert tone="bad">{failure.message}</Alert>}
      {renamed?.ok && <p className="hint" role="status">{t("common.saved")}</p>}
      <form action={rename} noValidate>
        <input type="hidden" name="labelId" value={label.id} />
        <TextField
          label={kind === "subject" ? labelTexts.subjectName : labelTexts.className}
          name="name"
          value={name}
          onChange={(event) => setName(event.target.value)}
          maxLength={50}
          error={fields.name}
          required
        />
        {kind === "class" && (
          <TextField
            label={labelTexts.academicYear}
            name="academicYear"
            value={year}
            onChange={(event) => setYear(event.target.value)}
            maxLength={7}
            error={fields.academicYear}
            required
          />
        )}
        <div className="actions">
          <SubmitButton variant="secondary" pendingText={t("common.loading")}>
            {labelTexts.rename}
          </SubmitButton>
        </div>
      </form>
      <form action={archive}>
        <input type="hidden" name="labelId" value={label.id} />
        <input type="hidden" name="archive" value={label.archived ? "no" : "yes"} />
        <div className="actions">
          <SubmitButton variant={label.archived ? "secondary" : "danger"} pendingText={t("common.loading")}>
            {label.archived ? labelTexts.restore : labelTexts.archive}
          </SubmitButton>
        </div>
      </form>
    </div>
  );
}
