"use client";

import { useActionState, useState } from "react";

import { ButtonLink, SubmitButton } from "@/components/ui/button";
import { Alert } from "@/components/ui/feedback";
import { Choice, Select, TextField } from "@/components/ui/field";
import { t } from "@/lib/copy";

import { archiveGroup, createGroup, updateGroup } from "../actions";
import { peopleFor, personLabel, type Person } from "../choices";

type Props = {
  people: Person[];
  subjects: { id: string; name: string }[];
  /** Set when editing. A group's subject can't change, so then it is only shown. */
  group?: { id: string; name: string; subjectId: string; memberIds: string[] };
  /** The subject a new group starts with. */
  startSubjectId?: string;
};

/**
 * Makes a group or changes one. The people shown depend on the subject, and the ticks that no
 * longer fit are dropped when it changes. The name and ticks stay when saving fails.
 */
export function GroupForm({ people, subjects, group, startSubjectId }: Props) {
  const [state, action] = useActionState(group ? updateGroup : createGroup, null);
  const [removal, removeAction] = useActionState(archiveGroup, null);
  const [subjectId, setSubjectId] = useState(group?.subjectId ?? startSubjectId ?? subjects[0]?.id ?? "");
  const [name, setName] = useState(group?.name ?? "");
  const [ticked, setTicked] = useState(() => new Set(group?.memberIds ?? []));

  const shown = peopleFor(people, subjectId);
  const shownIds = new Set(shown.map((person) => person.id));
  const fields = state && !state.ok ? (state.fields ?? {}) : {};

  function changeSubject(next: string) {
    setSubjectId(next);
    const fit = new Set(peopleFor(people, next).map((person) => person.id));
    setTicked((now) => new Set([...now].filter((personId) => fit.has(personId))));
  }

  function toggle(personId: string) {
    setTicked((now) => {
      const next = new Set(now);
      if (!next.delete(personId)) next.add(personId);
      return next;
    });
  }

  // Only students who are shown are sent, so a student who no longer fits can never slip through.
  // Members who are not shown (a paused student) stay in the group: editing must not drop them silently.
  const sent = [
    ...[...ticked].filter((personId) => shownIds.has(personId)),
    ...(group?.memberIds.filter((personId) => !shownIds.has(personId)) ?? []),
  ];

  return (
    <>
      <form className="card" action={action} noValidate>
        {group ? (
          <input type="hidden" name="groupId" value={group.id} />
        ) : (
          <input type="hidden" name="subjectId" value={subjectId} />
        )}
        <TextField
          label="Group name"
          name="name"
          value={name}
          onChange={(event) => setName(event.target.value)}
          error={fields.name}
          placeholder="For example: Revision group C"
          autoComplete="off"
        />
        {group ? (
          <p className="muted">Subject: {subjects.find((subject) => subject.id === group.subjectId)?.name}</p>
        ) : (
          <Select label="Subject" value={subjectId} onChange={(event) => changeSubject(event.target.value)}>
            {subjects.map((subject) => (
              <option key={subject.id} value={subject.id}>
                {subject.name}
              </option>
            ))}
          </Select>
        )}
        <fieldset className="field">
          <legend>Choose students</legend>
          <p className="hint">Groups can only include students you teach this subject. You will not see anyone&apos;s contact details.</p>
          {shown.length === 0 ? (
            <p className="muted">{t("teacher.homework_create.target_empty")}</p>
          ) : (
            <div className="choices-box">
              {shown.map((person) => (
                <Choice
                  key={person.id}
                  label={personLabel(person)}
                  checked={ticked.has(person.id)}
                  onChange={() => toggle(person.id)}
                />
              ))}
            </div>
          )}
          {fields.studentIds && <p className="error-text">{fields.studentIds}</p>}
        </fieldset>
        {sent.map((personId) => (
          <input key={personId} type="hidden" name="studentIds[]" value={personId} />
        ))}
        {state && !state.ok && !fields.name && !fields.studentIds && <Alert tone="bad" title={state.message} />}
        <div className="actions">
          <SubmitButton pendingText="Saving">Save group</SubmitButton>
          <ButtonLink variant="secondary" href="/teacher/homework/groups">
            {t("common.cancel")}
          </ButtonLink>
        </div>
      </form>

      {group && (
        <form className="card" action={removeAction} noValidate>
          <h2>Remove this group</h2>
          <p className="muted">
            The group disappears from your lists. Homework already given to it is not changed.
          </p>
          <input type="hidden" name="groupId" value={group.id} />
          {removal && !removal.ok && <Alert tone="bad" title={removal.message} />}
          <div className="actions">
            <SubmitButton variant="danger" pendingText="Removing">
              Remove group
            </SubmitButton>
          </div>
        </form>
      )}
    </>
  );
}
