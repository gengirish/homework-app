"use client";

import { useActionState } from "react";

import { SubmitButton } from "@/components/ui/button";
import { Alert } from "@/components/ui/feedback";
import { Select } from "@/components/ui/field";
import { t } from "@/lib/copy";

import { linkStudent, unlinkStudent } from "../actions";
import { FormError } from "./form-result";

type Pair = { parentId: string; studentId: string };
type Option = { id: string; name: string };

/** Unlink one student from one parent. Sends at once, so the label says exactly which pair. */
export function UnlinkButton({ parentId, studentId, parentName, studentName }: Pair & { parentName: string; studentName: string }) {
  const [state, action] = useActionState(unlinkStudent, null);
  return (
    <form action={action}>
      <input type="hidden" name="parentId" value={parentId} />
      <input type="hidden" name="studentId" value={studentId} />
      <SubmitButton variant="quiet" small aria-label={`${t("people.link.remove")} ${studentName}`} pendingText={t("people.link.remove")}>
        {t("people.link.remove")}
      </SubmitButton>
      {state && !state.ok && <Alert tone="bad">{state.message}</Alert>}
      {state?.ok && <p className="hint" role="status">{t("people.link.removed", { parent: parentName, student: studentName })}</p>}
    </form>
  );
}

/**
 * Link another person. On a parent's page the choices are students; on a student's page, parents.
 * `fixed` is the person whose page it is. The choice is not kept, so the box is empty again after a link.
 */
export function LinkAdd({
  fixed,
  fixedIs,
  options,
  label,
}: {
  fixed: string;
  fixedIs: "parent" | "student";
  options: Option[];
  label: string;
}) {
  const [state, action] = useActionState(linkStudent, null);
  if (options.length === 0) return <p className="muted">{t("people.form.link_parent.none")}</p>;
  return (
    <form action={action}>
      <FormError state={state} />
      {state?.ok && <Alert tone="ok">{t("common.saved")}</Alert>}
      <input type="hidden" name={fixedIs === "parent" ? "parentId" : "studentId"} value={fixed} />
      <Select label={label} name={fixedIs === "parent" ? "studentId" : "parentId"} defaultValue="" required>
        <option value="">{t("people.link.search")}</option>
        {options.map((option) => (
          <option key={option.id} value={option.id}>
            {option.name}
          </option>
        ))}
      </Select>
      <div className="actions">
        <SubmitButton variant="secondary" pendingText={t("people.link.add")}>
          {t("people.link.add")}
        </SubmitButton>
      </div>
    </form>
  );
}
