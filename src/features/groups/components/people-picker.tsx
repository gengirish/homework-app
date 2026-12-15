"use client";

import { useId, useState } from "react";

import { Button, ButtonLink } from "@/components/ui/button";
import { Choice, Select, TextField } from "@/components/ui/field";
import { StateBox } from "@/components/ui/feedback";
import { t } from "@/lib/copy";

import type { PickRow } from "../queries";
import { labelTexts } from "../texts";

type RoleFilter = "all" | "teacher" | "student" | "parent";

/**
 * Finds and ticks people on this page, so a tick survives a new search. The next page asks about the
 * linked parents; this form only carries the ids there (GET, so the page can be reloaded).
 */
export function PeoplePicker({ groupId, people }: { groupId: string; people: PickRow[] }) {
  const [q, setQ] = useState("");
  const [role, setRole] = useState<RoleFilter>("all");
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const listId = useId();

  const needle = q.trim().toLowerCase();
  const shown = people.filter(
    (person) => (role === "all" || person.role === role) && person.name.toLowerCase().includes(needle),
  );
  const shownIds = new Set(shown.map((person) => person.id));
  const hidden = [...picked].filter((id) => !shownIds.has(id));

  function toggle(personId: string, on: boolean) {
    setPicked((current) => {
      const next = new Set(current);
      if (on) next.add(personId);
      else next.delete(personId);
      return next;
    });
  }

  return (
    <form className="card" action={`/admin/groups/${groupId}/add/confirm`} method="get">
      <div className="filters">
        <TextField
          label={t("agroups.members.add_search")}
          type="search"
          value={q}
          onChange={(event) => setQ(event.target.value)}
          autoComplete="off"
        />
        <Select
          label={t("agroups.members.add_role_filter")}
          value={role}
          onChange={(event) => setRole(event.target.value as RoleFilter)}
        >
          <option value="all">{labelTexts.roleAll}</option>
          <option value="teacher">{labelTexts.roleTeacher}</option>
          <option value="student">{labelTexts.roleStudent}</option>
          <option value="parent">{labelTexts.roleParent}</option>
        </Select>
      </div>
      {hidden.map((personId) => (
        <input key={personId} type="hidden" name="p" value={personId} />
      ))}
      {shown.length === 0 ? (
        <StateBox icon="info" title={t("agroups.members.empty_search")} />
      ) : (
        <div className="choices-box people-pick" id={listId}>
          {shown.map((person) => (
            <Choice
              key={person.id}
              name="p"
              value={person.id}
              disabled={person.inGroup}
              checked={picked.has(person.id)}
              onChange={(event) => toggle(person.id, event.target.checked)}
              label={`${person.name} · ${person.label}`}
              hint={person.inGroup ? t("agroups.members.already_in") : undefined}
            />
          ))}
        </div>
      )}
      <p className="hint" role="status" aria-live="polite">
        {picked.size === 0
          ? ""
          : picked.size === 1
            ? t("agroups.members.add_selected_one")
            : t("agroups.members.add_selected", { count: picked.size })}
      </p>
      <p className="hint">{t("agroups.members.add_history_note")}</p>
      <div className="actions">
        <Button type="submit" disabled={picked.size === 0}>
          {t("common.continue")}
        </Button>
        <ButtonLink variant="secondary" href={`/admin/groups/${groupId}`}>
          {t("common.cancel")}
        </ButtonLink>
      </div>
    </form>
  );
}
