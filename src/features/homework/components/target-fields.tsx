"use client";

import Link from "next/link";

import { Choice } from "@/components/ui/field";
import { Icon } from "@/components/ui/icon";
import { t } from "@/lib/copy";

import { allValues, type Choices, type Option } from "../choices";

const kinds: { key: keyof Choices; legend: string }[] = [
  { key: "classes", legend: "A whole class" },
  { key: "sections", legend: "One section" },
  { key: "groups", legend: "A group I made" },
  { key: "students", legend: "Chosen students" },
];

/**
 * Tick boxes for classes, sections, groups and single students, in any mix. The boxes have no
 * `name`: the form sends the ticked values itself, so that nothing typed depends on the page.
 */
export function TargetFields({
  choices,
  selected,
  onToggle,
  error,
  subjectId,
}: {
  choices: Choices;
  selected: Set<string>;
  onToggle: (value: string) => void;
  error?: string;
  subjectId: string;
}) {
  const first = allValues(choices)[0];
  const render = (option: Option) => (
    <Choice
      key={option.value}
      label={option.label}
      checked={selected.has(option.value)}
      onChange={() => onToggle(option.value)}
      data-first-target={option.value === first ? "" : undefined}
      aria-describedby={error ? "targets-error" : undefined}
    />
  );
  return (
    <fieldset className="field">
      <legend>Give this homework to</legend>
      <p className="hint">Tick as many as you like. Only students you teach this subject are listed.</p>
      {first === undefined && <p className="muted">{t("teacher.homework_create.target_empty")}</p>}
      {kinds.map(({ key, legend }) =>
        choices[key].length === 0 ? null : (
          <fieldset className="field" key={key}>
            <legend className="label">{legend}</legend>
            <div className="choices-box">{choices[key].map(render)}</div>
          </fieldset>
        ),
      )}
      {error && (
        <p className="error-text" id="targets-error">
          <Icon name="alert" />
          {error}
        </p>
      )}
      <p className="hint">
        <Link href={`/teacher/homework/groups/new?subject=${subjectId}`}>Make a new group</Link>. Save your draft
        first: what you have typed here is not kept when you leave this page.
      </p>
    </fieldset>
  );
}
