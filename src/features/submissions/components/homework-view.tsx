import { Alert, Badge } from "@/components/ui/feedback";
import { PageHead } from "@/components/ui/page-head";
import { OpenFileButton } from "@/features/files/components/open-file-button";
import type { UploadLimits } from "@/lib/contracts/files";
import { t } from "@/lib/copy";
import { formatDate, formatDateTime } from "@/lib/format";

import { lateBy } from "../lateness";
import type { PageView } from "../state";
import { AddFiles } from "./add-files";
import { DraftFiles, EarlierVersion, LockedFiles, recorded, StatusBadge } from "./parts";

type Props = { view: PageView & { hasPdf: boolean }; homeworkId: string; limits: UploadLimits | null };

function Summary({ view }: { view: Props["view"] }) {
  const { homework, teacherName } = view;
  const intro = [
    homework.subject_name,
    teacherName,
    homework.max_marks !== null ? `${homework.max_marks} marks` : null,
  ]
    .filter(Boolean)
    .join(" · ");
  return <PageHead title={homework.title} intro={intro || undefined} back={{ href: "/student", label: "My homework" }} />;
}

function Instructions({ view, homeworkId }: Props) {
  const draft = view.editable;
  return (
    <section className="card" aria-label="About this homework">
      <dl className="dl">
        <div>
          <dt>Deadline</dt>
          <dd>{formatDateTime(view.current.dueAt)}</dd>
        </div>
        {draft && (
          <div>
            <dt>Status</dt>
            <dd>
              <StatusBadge overdue={view.overdue} />
            </dd>
          </div>
        )}
      </dl>
      {view.homework.instructions && (
        <>
          <h2 style={{ marginTop: "1rem" }}>Instructions</h2>
          {/* Line breaks in the teacher's text are kept. React escapes the text itself. */}
          <p style={{ whiteSpace: "pre-line" }}>{view.homework.instructions}</p>
        </>
      )}
      {view.hasPdf && (
        <>
          <OpenFileButton file={{ kind: "homework_pdf", id: homeworkId }} variant="secondary">
            Open worksheet (PDF)
          </OpenFileButton>
          <p className="hint">Opens a private link. Tap again if it stops working.</p>
        </>
      )}
    </section>
  );
}

function Returned({ view }: { view: Props["view"] }) {
  const returned = view.returned;
  if (!returned) return null;
  const deadline = formatDateTime(returned.newDeadline);
  return (
    <>
      <Alert tone="warn" title={t("student.homework.returned_title")}>
        <p>{t("student.homework.returned_note", { deadline })}</p>
      </Alert>
      <section className="card" aria-label="Your teacher's comments">
        <h2>Your teacher says</h2>
        <p style={{ whiteSpace: "pre-line" }}>{returned.feedback ?? t("student.homework.result_feedback_empty")}</p>
        <dl className="dl">
          <div>
            <dt>New deadline</dt>
            <dd>{deadline}</dd>
          </div>
          {returned.returnedAt && (
            <div>
              <dt>Returned</dt>
              <dd>{formatDateTime(returned.returnedAt)}</dd>
            </div>
          )}
        </dl>
      </section>
    </>
  );
}

function Result({ view }: { view: Props["view"] }) {
  const result = view.result;
  if (!result) return null;
  const max = view.homework.max_marks;
  const marks =
    result.marks === null ? null : max === null ? String(result.marks) : t("student.homework.result_marks", { marks: result.marks, max_marks: max });
  return (
    <>
      <Alert tone="ok" title="Your result is ready">
        <p>Published {recorded(result.publishedAt)}.</p>
      </Alert>
      <section className="card" aria-labelledby="result-h">
        <h2 id="result-h">{t("student.homework.result_title")}</h2>
        {marks && <p style={{ fontSize: "2rem", fontWeight: 700, margin: 0 }}>{marks}</p>}
        <p>
          {result.grade && (
            <>
              Grade: <strong>{result.grade}</strong>{" "}
            </>
          )}
          <Badge tone="ok" icon="check">
            Evaluated
          </Badge>
        </p>
        {result.correctedAt && <p className="muted">{t("student.homework.result_corrected", { date: formatDate(result.correctedAt) })}</p>}
        <h3>Feedback from your teacher</h3>
        <p style={{ whiteSpace: "pre-line" }}>{result.feedback?.trim() ? result.feedback : t("student.homework.result_feedback_empty")}</p>
      </section>
    </>
  );
}

/** The handed-in details: the time the database recorded, how late, and the files, read-only. */
function HandedIn({ view }: { view: Props["view"] }) {
  const { current } = view;
  if (!current.submittedAt) return null;
  const late = current.isLate ? lateBy(current.submittedAt, current.dueAt) : null;
  return (
    <>
      {view.kind === "submitted" && (
        <Alert tone={current.isLate ? "warn" : "ok"} title={current.isLate ? "Handed in late and locked" : "Handed in and locked"}>
          <p>
            {current.isLate
              ? "This was after the deadline, so your teacher can see it is late."
              : "Your teacher can see it now. You cannot change these files."}
          </p>
        </Alert>
      )}
      <section className="card" aria-label="Your submission">
        <dl className="dl">
          <div>
            <dt>Handed in</dt>
            <dd>{recorded(current.submittedAt)}</dd>
          </div>
          <div>
            <dt>Version</dt>
            <dd>{current.version}</dd>
          </div>
          <div>
            <dt>Deadline</dt>
            <dd>{formatDateTime(current.dueAt)}</dd>
          </div>
          {current.isLate && (
            <div>
              <dt>Status</dt>
              <dd>
                <Badge tone="bad" icon="alert">
                  {late ? `Late by ${late}` : "Late"}
                </Badge>
              </dd>
            </div>
          )}
        </dl>
        <p className="hint">The time is recorded by the school&apos;s server.</p>
        <p>{t("student.homework.locked_note", { submitted_at: recorded(current.submittedAt) })}</p>
        {view.kind === "submitted" && <p>{t("student.homework.waiting_note")}</p>}
        <h2 style={{ marginTop: "1rem" }}>Files you handed in</h2>
        <LockedFiles files={current.files} label="Files you handed in" />
      </section>
    </>
  );
}

function Draft({ view, homeworkId, limits }: Props) {
  const title = view.kind === "returned" ? `Try ${view.current.version}: your new work` : "Your work";
  return (
    <section className="card" aria-labelledby="work-h">
      <h2 id="work-h">{title}</h2>
      {limits ? (
        <AddFiles
          submissionId={view.current.id}
          savedCount={view.current.files.length}
          limits={limits}
          handInHref={`/student/homework/${homeworkId}/hand-in`}
        >
          <DraftFiles files={view.current.files} homeworkId={homeworkId} />
          <p className="hint">Only you can see it until you hand in.</p>
        </AddFiles>
      ) : null}
    </section>
  );
}

/** One page for every state of the latest version. The server decides which; this only explains it. */
export function HomeworkView(props: Props) {
  const { view } = props;
  return (
    <div className="page">
      <Summary view={view} />
      <Returned view={view} />
      {view.editable && view.overdue && (
        <Alert tone="warn" title="The deadline has passed">
          <p>It was {formatDateTime(view.dueAt)}. You can still hand in. Your teacher will see that it is late.</p>
        </Alert>
      )}
      <Result view={view} />
      {view.editable && <Instructions {...props} />}
      {view.earlier.map((version) => (
        <EarlierVersion key={version.id} version={version} />
      ))}
      {view.editable ? <Draft {...props} /> : <HandedIn view={view} />}
      {!view.editable && <Instructions {...props} />}
    </div>
  );
}
