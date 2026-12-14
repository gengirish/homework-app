"use client";

import { useActionState } from "react";

import { SubmitButton } from "@/components/ui/button";
import { Alert } from "@/components/ui/feedback";

import { setArchived } from "../actions";

/**
 * Archive, or bring back. Nothing can be deleted. A class, section or subject that still has
 * students or teachers says so, in words, and stays as it was.
 */
export function ArchiveButton({
  kind,
  id,
  archived,
  name,
}: {
  kind: "class" | "section" | "subject";
  id: string;
  archived: boolean;
  /** For the screen reader: which one the button is for. */
  name: string;
}) {
  const [state, action] = useActionState(setArchived, null);
  return (
    <form action={action}>
      <input type="hidden" name="kind" value={kind} />
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="archived" value={archived ? "no" : "yes"} />
      <SubmitButton variant="secondary" small pendingText={archived ? "Bringing back" : "Archiving"}>
        {archived ? "Bring back" : "Archive"}
        <span className="visually-hidden"> {name}</span>
      </SubmitButton>
      {state && !state.ok && <Alert tone="bad" title={state.message} />}
    </form>
  );
}
