"use client";

import Link from "next/link";
import { useActionState, useState } from "react";

import { ButtonLink, SubmitButton } from "@/components/ui/button";
import { Alert } from "@/components/ui/feedback";
import { Select, TextField } from "@/components/ui/field";
import { t } from "@/lib/copy";

import { createGroup, updateGroup } from "../actions";
import type { Label } from "../queries";

type Props =
  | { mode: "create"; subjects: Label[]; classes: Label[] }
  | {
      mode: "edit";
      subjects: Label[];
      classes: Label[];
      group: { id: string; name: string; subjectId: string; classId: string };
    };

/** Subjects and classes that are archived can't be chosen for a new group, but the group's own stays. */
const choices = (labels: Label[], keep?: string) => labels.filter((label) => !label.archived || label.id === keep);

export function GroupForm(props: Props) {
  const edit = props.mode === "edit";
  const [state, action] = useActionState(edit ? updateGroup : createGroup, null);
  // The form is cleared after every send. Keeping the values here keeps what was typed after a failure.
  const [name, setName] = useState(edit ? props.group.name : "");
  const [subjectId, setSubjectId] = useState(edit ? props.group.subjectId : "");
  const [classId, setClassId] = useState(edit ? props.group.classId : "");
  const fields = state && !state.ok ? (state.fields ?? {}) : {};

  return (
    <form action={action} className="card" noValidate>
      {edit && <input type="hidden" name="groupId" value={props.group.id} />}
      <h2>{t(edit ? "agroups.form.edit_title" : "agroups.form.create_title")}</h2>
      {state?.ok && edit && <Alert tone="ok">{t("agroups.form.saved")}</Alert>}
      {state && !state.ok && !state.fields && <Alert tone="bad">{state.message}</Alert>}
      <TextField
        label={t("agroups.form.name.label")}
        hint={t("agroups.form.name.helper")}
        name="name"
        value={name}
        onChange={(event) => setName(event.target.value)}
        maxLength={60}
        autoComplete="off"
        error={fields.name}
        required
      />
      <Select
        label={t("agroups.form.subject.label")}
        name="subjectId"
        value={subjectId}
        onChange={(event) => setSubjectId(event.target.value)}
        error={fields.subjectId}
        required
      >
        <option value="">{t("agroups.form.subject.placeholder")}</option>
        {choices(props.subjects, edit ? props.group.subjectId : undefined).map((subject) => (
          <option key={subject.id} value={subject.id}>
            {subject.name}
          </option>
        ))}
      </Select>
      <Select
        label={t("agroups.form.class.label")}
        name="classId"
        value={classId}
        onChange={(event) => setClassId(event.target.value)}
        error={fields.classId}
        required
      >
        <option value="">{t("agroups.form.class.placeholder")}</option>
        {choices(props.classes, edit ? props.group.classId : undefined).map((label) => (
          <option key={label.id} value={label.id}>
            {label.academicYear ? `${label.name} (${label.academicYear})` : label.name}
          </option>
        ))}
      </Select>
      <p className="hint">
        <Link href="/admin/groups/labels">{t("agroups.form.subject.add_new")}</Link>
        {" · "}
        <Link href="/admin/groups/labels">{t("agroups.form.class.add_new")}</Link>
      </p>
      <div className="actions">
        <SubmitButton pendingText={t("common.loading")}>
          {t(edit ? "agroups.form.submit_save" : "agroups.form.submit_create")}
        </SubmitButton>
        {!edit && (
          <ButtonLink variant="secondary" href="/admin/groups">
            {t("common.cancel")}
          </ButtonLink>
        )}
      </div>
    </form>
  );
}
