import { indiaInputs } from "@/lib/format";

import { buildChoices, keepFitting, type TeachingContext } from "./choices";
import type { Initial } from "./components/homework-form";
import type { HomeworkDetail } from "./queries";
import { valueOf } from "./target-text";

export function blankInitial(subjectId: string): Initial {
  return {
    homeworkId: null,
    title: "",
    subjectId,
    instructions: "",
    deadlineDate: "",
    deadlineTime: "",
    maxMarks: "",
    targets: [],
    pdfSize: null,
  };
}

/** The form's boxes for a saved draft. The deadline is shown in India time, whatever the server's own zone is. */
export function initialFor(draft: HomeworkDetail, context: TeachingContext): Initial {
  const deadline = draft.deadline ? indiaInputs(draft.deadline) : { date: "", time: "" };
  // A target that no longer fits (a student who left) is not shown. Saving again drops it in the database.
  const { kept } = keepFitting(draft.targets.map(valueOf), buildChoices(context, draft.subjectId));
  return {
    homeworkId: draft.id,
    title: draft.title,
    subjectId: draft.subjectId,
    instructions: draft.instructions ?? "",
    deadlineDate: deadline.date,
    deadlineTime: deadline.time,
    maxMarks: draft.maxMarks === null ? "" : String(draft.maxMarks),
    targets: kept,
    pdfSize: draft.hasPdf ? draft.pdfSize : null,
  };
}
