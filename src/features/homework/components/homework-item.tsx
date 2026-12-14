import Link from "next/link";

import { Badge } from "@/components/ui/feedback";
import { dueText } from "@/features/dashboard/due-text";
import { t } from "@/lib/copy";
import { formatDate, formatDateTime } from "@/lib/format";

import type { ListItem } from "../queries";
import { targetSummary, type Names } from "../target-text";

/** One row of the list. A homework the teacher did not write has no targets, and then that part is left out. */
export function HomeworkItem({ item, names }: { item: ListItem; names: Names }) {
  const counts = item.counts;
  const who = targetSummary(item.targets, names);
  const draft = item.status === "draft";
  const due = !item.deadline
    ? "no deadline set yet"
    : draft || counts?.isOpen
      ? `due ${dueText(item.deadline)}`
      : `closed ${formatDate(item.deadline)}`;
  const meta = [who, item.subjectName, due].filter(Boolean).join(" · ");
  const percent = counts && counts.recipients > 0 ? Math.round((counts.handedIn / counts.recipients) * 100) : 0;

  return (
    <li>
      <Link className="item" href={`/teacher/homework/${item.id}${draft ? "/edit" : ""}`}>
        <p className="item-title">{item.title}</p>
        <p className="item-meta">{meta}</p>
        {draft || !counts ? (
          <p className="item-meta">
            Last changed {formatDateTime(item.updatedAt)}. {t("teacher.homework_list.draft_label")}
          </p>
        ) : (
          <>
            <p className="item-meta">
              {counts.recipients === 0
                ? "0 students"
                : `${counts.handedIn} of ${counts.recipients} handed in`}
              {counts.waiting > 0 && ` · ${counts.waiting} waiting for evaluation`}
              {!counts.isOpen && counts.waiting === 0 && counts.handedIn > 0 && " · all evaluated"}
              {!counts.isOpen && counts.recipients > counts.handedIn && ` · ${counts.recipients - counts.handedIn} never handed in`}
            </p>
            <div className="meter" aria-hidden="true">
              <span style={{ width: `${percent}%` }} />
            </div>
          </>
        )}
        <div className="row">
          {draft || !counts ? (
            <Badge tone="neutral" icon="edit">
              Draft
            </Badge>
          ) : (
            <>
              {counts.isOpen && (
                <Badge tone="accent" icon="check">
                  Published
                </Badge>
              )}
              {counts.isOpen && item.deadline && /^(today|tomorrow)/.test(dueText(item.deadline)) && (
                <Badge tone="accent" icon="clock">
                  Due {dueText(item.deadline).split(",")[0]}
                </Badge>
              )}
              {counts.late > 0 && (
                <Badge tone="bad" icon="alert">
                  {counts.late} late
                </Badge>
              )}
              {!counts.isOpen && counts.waiting > 0 && (
                <Badge tone="warn" icon="clock">
                  Deadline passed
                </Badge>
              )}
              {!counts.isOpen && counts.waiting === 0 && (
                <Badge tone="ok" icon="check">
                  {counts.handedIn === 0 ? "Closed" : "All evaluated"}
                </Badge>
              )}
            </>
          )}
        </div>
      </Link>
    </li>
  );
}
