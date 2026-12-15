"use client";

import { useActionState } from "react";

import { ButtonLink, SubmitButton } from "@/components/ui/button";
import { Alert } from "@/components/ui/feedback";
import { TextArea } from "@/components/ui/field";
import { t } from "@/lib/copy";

import { archiveGroup, restoreGroup } from "../actions";
import { labelTexts } from "../texts";

export function ArchiveForm({ groupId, groupName }: { groupId: string; groupName: string }) {
  const [state, action] = useActionState(archiveGroup, null);
  return (
    <form action={action} className="card">
      <input type="hidden" name="groupId" value={groupId} />
      {state && !state.ok && <Alert tone="bad">{state.message}</Alert>}
      <p>{t("agroups.archive.body")}</p>
      <TextArea label={labelTexts.reason} name="reason" maxLength={500} rows={3} error={state && !state.ok ? state.fields?.reason : undefined} />
      <div className="actions">
        <SubmitButton variant="danger" pendingText={t("common.loading")}>
          {t("agroups.archive.confirm", { group: groupName })}
        </SubmitButton>
        <ButtonLink variant="secondary" href={`/admin/groups/${groupId}`}>
          {t("common.cancel")}
        </ButtonLink>
      </div>
    </form>
  );
}

export function RestoreForm({ groupId, groupName }: { groupId: string; groupName: string }) {
  const [state, action] = useActionState(restoreGroup, null);
  return (
    <form action={action} className="card">
      <input type="hidden" name="groupId" value={groupId} />
      {state && !state.ok && <Alert tone="bad">{state.message}</Alert>}
      <p>{t("agroups.restore.body")}</p>
      <div className="actions">
        <SubmitButton pendingText={t("common.loading")}>{t("agroups.restore.confirm", { group: groupName })}</SubmitButton>
        <ButtonLink variant="secondary" href={`/admin/groups/${groupId}`}>
          {t("common.cancel")}
        </ButtonLink>
      </div>
    </form>
  );
}
