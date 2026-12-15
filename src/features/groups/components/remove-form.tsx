"use client";

import { useActionState } from "react";

import { ButtonLink, SubmitButton } from "@/components/ui/button";
import { Alert } from "@/components/ui/feedback";
import { Choice } from "@/components/ui/field";
import { t } from "@/lib/copy";

import { removeMember } from "../actions";
import type { RemovalOffer } from "../queries";
import { labelTexts } from "../texts";

/** The page before a removal: parents with no other child in the group are listed, ticked (MC16). */
export function RemoveForm({ groupId, offer }: { groupId: string; offer: RemovalOffer }) {
  const [state, action] = useActionState(removeMember, null);
  const { person, parents, onlyTeacher } = offer;
  return (
    <form action={action} className="card">
      <input type="hidden" name="groupId" value={groupId} />
      <input type="hidden" name="personId" value={person.id} />
      {state && !state.ok && <Alert tone="bad">{state.message}</Alert>}
      <p>{t("agroups.members.remove_body", { name: person.name })}</p>
      {onlyTeacher && <Alert tone="warn">{t("agroups.members.remove_last_teacher")}</Alert>}
      {parents.length > 0 && (
        <fieldset>
          <legend>{labelTexts.parentsToRemove}</legend>
          <p className="hint">{labelTexts.parentsToRemoveHint}</p>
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
      <div className="actions">
        <SubmitButton variant="danger" pendingText={t("common.loading")}>
          {t("agroups.members.remove_confirm", { name: person.name })}
        </SubmitButton>
        <ButtonLink variant="secondary" href={`/admin/groups/${groupId}`}>
          {t("common.cancel")}
        </ButtonLink>
      </div>
    </form>
  );
}
