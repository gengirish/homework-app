"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";

import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/feedback";
import { Select, TextArea, TextField } from "@/components/ui/field";
import { OpenFileButton } from "@/features/files/components/open-file-button";
import { formatSize } from "@/features/files/size";
import { uploadFile } from "@/features/files/upload";
import type { UploadLimits } from "@/lib/contracts/files";
import { t } from "@/lib/copy";

import { saveHomework } from "../actions";
import { buildChoices, keepFitting, type TeachingContext } from "../choices";
import { TargetFields } from "./target-fields";

export type Initial = {
  homeworkId: string | null;
  title: string;
  subjectId: string;
  instructions: string;
  deadlineDate: string;
  deadlineTime: string;
  maxMarks: string;
  targets: string[];
  pdfSize: number | null;
};

type Intent = "draft" | "publish";
type Stage = "preparing" | "uploading" | "checking";

// The order the boxes come in on the page, for the list at the top.
const fieldOrder = ["title", "subjectId", "instructions", "deadlineDate", "deadlineTime", "maxMarks", "pdf", "targets"];

/**
 * One form for a new homework and for a draft. Both buttons save the draft first, then add the PDF
 * if one was picked. The draft's id is kept the moment it is known, so a second try changes the same
 * draft. Nothing typed is ever cleared: the boxes are never reset, whatever fails.
 */
export function HomeworkForm({
  context,
  initial,
  limits,
  mode,
  notice: firstNotice,
}: {
  context: TeachingContext;
  initial: Initial;
  limits: UploadLimits;
  mode: "new" | "edit";
  notice?: string;
}) {
  const router = useRouter();
  const formRef = useRef<HTMLFormElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const summaryRef = useRef<HTMLDivElement>(null);
  // The ref is what the next save reads at once; the state is what the page shows.
  const homeworkId = useRef(initial.homeworkId);
  const [savedId, setSavedId] = useState(initial.homeworkId);
  const busy = useRef(false);
  const uploaded = useRef<File | null>(null);

  const [subjectId, setSubjectId] = useState(initial.subjectId);
  const [selected, setSelected] = useState(() => new Set(initial.targets));
  const [pdfSize, setPdfSize] = useState(initial.pdfSize);
  const [working, setWorking] = useState(false);
  const [stage, setStage] = useState<Stage | null>(null);
  const [fields, setFields] = useState<Record<string, string>>({});
  const [problem, setProblem] = useState<string | null>(null);
  const [partial, setPartial] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(firstNotice ?? null);
  const [cleared, setCleared] = useState("");

  const choices = useMemo(() => buildChoices(context, subjectId), [context, subjectId]);

  function changeSubject(next: string) {
    setSubjectId(next);
    const { kept, removed } = keepFitting([...selected], buildChoices(context, next));
    setSelected(new Set(kept));
    setCleared(
      removed === 0
        ? ""
        : `${removed} ${removed === 1 ? "choice was cleared because it does" : "choices were cleared because they do"} not fit this subject.`,
    );
  }

  function toggle(value: string) {
    setSelected((now) => {
      const next = new Set(now);
      if (!next.delete(value)) next.add(value);
      return next;
    });
  }

  function focusField(name: string) {
    const form = formRef.current;
    const target =
      name === "targets"
        ? form?.querySelector<HTMLElement>("[data-first-target]")
        : (form?.elements.namedItem(name) as HTMLElement | null);
    target?.focus();
  }

  function showProblems(next: Record<string, string>, message: string | null) {
    setFields(next);
    setProblem(message);
  }

  // Move to the messages, so that a screen reader reads them and each line leads to its box.
  useEffect(() => {
    if (Object.keys(fields).length > 0 || problem || partial) summaryRef.current?.focus();
  }, [fields, problem, partial]);

  async function run(intent: Intent) {
    if (busy.current || !formRef.current) return;
    busy.current = true;
    setWorking(true);
    setNotice(null);
    setPartial(null);
    setFields({});
    setProblem(null);
    try {
      const data = new FormData(formRef.current);
      data.delete("pdf"); // the file goes straight to storage, never through the server action
      data.set("homeworkId", homeworkId.current ?? "");
      data.set("subjectId", subjectId);
      for (const value of selected) data.append("targets[]", value);

      let saved: Awaited<ReturnType<typeof saveHomework>>;
      try {
        saved = await saveHomework(data);
      } catch {
        showProblems({}, t("common.error_offline"));
        return;
      }
      if (!saved.ok) {
        showProblems(saved.fields ?? {}, saved.fields ? null : saved.message);
        return;
      }
      homeworkId.current = saved.data.id;
      setSavedId(saved.data.id);

      const file = fileRef.current?.files?.[0];
      if (file && file !== uploaded.current) {
        const result = await uploadFile({
          kind: "homework_pdf",
          parentId: saved.data.id,
          file,
          limits,
          onStage: setStage,
        });
        setStage(null);
        if (!result.ok) {
          setPartial(result.message);
          return;
        }
        uploaded.current = file;
        setPdfSize(result.data.size);
      }

      // From "new", the address is replaced: going back to an empty form would invite a second draft.
      const path = `/teacher/homework/${saved.data.id}`;
      if (mode === "new") {
        router.replace(intent === "publish" ? `${path}/publish` : `${path}/edit?saved=1`);
      } else if (intent === "publish") {
        router.push(`${path}/publish`);
      } else {
        setNotice(t("teacher.homework_create.draft_saved"));
        router.refresh();
      }
    } finally {
      busy.current = false;
      setWorking(false);
    }
  }

  const listed = fieldOrder.filter((name) => fields[name]);

  return (
    <form ref={formRef} className="card" noValidate onSubmit={(event) => event.preventDefault()}>
      <div ref={summaryRef} tabIndex={-1}>
        {listed.length > 0 && (
          <Alert tone="bad" title={`Please fix ${listed.length} ${listed.length === 1 ? "thing" : "things"} first`}>
            <ul style={{ margin: ".25rem 0 0", paddingLeft: "1.2rem" }}>
              {listed.map((name) => (
                <li key={name}>
                  <a
                    href={`#${name}`}
                    onClick={(event) => {
                      event.preventDefault();
                      focusField(name);
                    }}
                  >
                    {fields[name]}
                  </a>
                </li>
              ))}
            </ul>
          </Alert>
        )}
        {problem && <Alert tone="bad" title={problem} />}
        {partial && (
          <Alert tone="warn" title="Your draft is saved, but the PDF was not added.">
            <p>{partial}</p>
          </Alert>
        )}
        {notice && <Alert tone="ok" title={notice} />}
      </div>

      <TextField label="Title" name="title" defaultValue={initial.title} error={fields.title} autoComplete="off" />
      <Select
        label="Subject"
        name="subjectId"
        value={subjectId}
        onChange={(event) => changeSubject(event.target.value)}
        error={fields.subjectId}
        hint="You can only choose subjects you teach."
      >
        {context.subjects.map((subject) => (
          <option key={subject.id} value={subject.id}>
            {subject.name}
          </option>
        ))}
      </Select>
      <TextArea
        label="Instructions for students"
        name="instructions"
        rows={5}
        defaultValue={initial.instructions}
        error={fields.instructions}
      />
      <fieldset>
        <legend>Deadline (India time)</legend>
        <div className="two">
          <TextField label="Date" name="deadlineDate" type="date" defaultValue={initial.deadlineDate} error={fields.deadlineDate} />
          <TextField label="Time" name="deadlineTime" type="time" defaultValue={initial.deadlineTime} error={fields.deadlineTime} />
        </div>
      </fieldset>
      <TextField
        label="Maximum marks"
        name="maxMarks"
        type="number"
        step="0.01"
        inputMode="decimal"
        defaultValue={initial.maxMarks}
        error={fields.maxMarks}
        hint="Marks are out of this number."
      />
      <div>
        <TextField
          label="Worksheet (one PDF)"
          name="pdf"
          type="file"
          accept="application/pdf"
          ref={fileRef}
          onChange={() => setPartial(null)}
          error={fields.pdf}
          hint={`${t("teacher.homework_create.pdf_hint")} Up to ${limits.maxFileMb} MB.${
            pdfSize ? ` Worksheet (PDF), ${formatSize(pdfSize)}, is attached. Choosing another PDF replaces it.` : ""
          }`}
          disabled={working}
        />
        {savedId && pdfSize !== null && (
          <OpenFileButton file={{ kind: "homework_pdf", id: savedId }} variant="secondary" small>
            Open the worksheet
          </OpenFileButton>
        )}
      </div>

      <TargetFields choices={choices} selected={selected} onToggle={toggle} error={fields.targets} subjectId={subjectId} />
      <p className="hint" role="status" aria-live="polite">
        {cleared}
      </p>

      <div role="status" aria-live="polite">
        {stage && (
          <>
            <p className="muted small">{t("teacher.homework_create.pdf_uploading")} Please keep this page open.</p>
            <progress aria-label={t("teacher.homework_create.pdf_uploading")} style={{ width: "100%" }} />
          </>
        )}
      </div>

      <div className="actions">
        <Button disabled={working} onClick={() => void run("publish")}>
          Review and publish
        </Button>
        <Button variant="secondary" disabled={working} onClick={() => void run("draft")}>
          Save as draft
        </Button>
      </div>
    </form>
  );
}
