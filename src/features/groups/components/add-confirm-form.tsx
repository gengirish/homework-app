"use client";

import { useActionState } from "react";

import { ButtonLink, SubmitButton } from "@/components/ui/button";
import { Alert } from "@/components/ui/feedback";
import { Choice } from "@/components/ui/field";
import { t } from "@/lib/copy";

import { addMembers } from "../actions";
import type { ChosenPerson, ParentOffer } from "../queries";
import { labelTexts } from "../texts";

/** The page after picking: who is being added, and which linked parents come too (ticked by default). */
export function AddConfirmForm({
  groupId,
  chosen,
  parents,
}: {
  groupId: string;
  chosen: ChosenPerson[];
  parents: ParentOffer[];
}) {
  const [state, action] = useActionState(addMembers, null);
  const count = chosen.length;
  return (
    <form action={action} className="card">
      <input type="hidden" name="groupId" value={groupId} />
      {state && !state.ok && <Alert tone="bad">{state.message}</Alert>}
      <h2>{labelTexts.chosen}</h2>
      <ul className="people">
        {chosen.map((person) => (
          <li key={person.id}>
            <input type="hidden" name="personIds[]" value={person.id} />
            <div className="who">
              <b>{person.name}</b>
              <span>{person.label}</span>
            </div>
          </li>
        ))}
      </ul>
      {parents.length > 0 && (
        <fieldset>
          <legend>{t("agroups.members.add_parents_title")}</legend>
          <p>
            {parents.length === 1
              ? t("agroups.members.add_parents_body_one")
              : t("agroups.members.add_parents_body", { count: parents.length })}
          </p>
          <div className="choices-box">
            {parents.map((parent) => (
              <Choice
                key={parent.id}
                name="parentIds[]"
                value={parent.id}
                defaultChecked
                label={`${parent.name} · ${parent.label}`}
              />
            ))}
          </div>
        </fieldset>
      )}
      <p className="hint">{t("agroups.members.add_history_note")}</p>
      <div className="actions">
        {parents.length > 0 ? (
          <>
            <SubmitButton pendingText={t("common.loading")}>{t("agroups.members.add_parents_yes")}</SubmitButton>
            <SubmitButton variant="secondary" name="mode" value="students_only" pendingText={t("common.loading")}>
              {t("agroups.members.add_parents_no")}
            </SubmitButton>
          </>
        ) : (
          <SubmitButton pendingText={t("common.loading")}>
            {count === 1 ? t("agroups.members.add_selected_one") : t("agroups.members.add_selected", { count })}
          </SubmitButton>
        )}
        <ButtonLink variant="secondary" href={`/admin/groups/${groupId}/add`}>
          {t("common.cancel")}
        </ButtonLink>
      </div>
    </form>
  );
}
