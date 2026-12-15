import { t } from "@/lib/copy";
import { formatDateTime } from "@/lib/format";

import { dueText } from "./due-text";
import type { DashboardItem } from "./items";

export type BadgeTone = "ok" | "warn" | "bad" | "accent" | "neutral";
export type ItemLines = {
  /** "Maths · Ms. Kavita Rao"; the teacher is left out when the name can't be read. */
  who: string;
  /** Shown for unfinished work when no teacher can be named. */
  noTeacher: boolean;
  deadline: string;
  badge: { tone: BadgeTone; icon: "star" | "clock" | "alert" | "lock" | "check" | "return"; text: string };
};

/** "17 / 20", "17", or a grade when there are no marks. Null when there is nothing to show. */
function resultText(result: NonNullable<DashboardItem["result"]>): string | null {
  if (result.marks !== null) return result.maxMarks !== null ? `${result.marks} / ${result.maxMarks}` : String(result.marks);
  return result.grade;
}

/** The words of one dashboard item. Pure, so every wording can be tested. */
export function itemLines(item: DashboardItem, now: Date = new Date()): ItemLines {
  const finished = item.section === "submitted" || item.section === "evaluated";
  const who = [item.subject, item.teacherName].filter(Boolean).join(" · ");
  const noTeacher = !finished && item.teacherName === null;

  switch (item.section) {
    case "overdue":
      return {
        who,
        noTeacher,
        deadline: t("student.dashboard.overdue_label", { deadline: formatDateTime(item.dueAt, now) }),
        badge: { tone: "bad", icon: "alert", text: "Overdue" },
      };
    case "new":
      return {
        who,
        noTeacher,
        deadline: t("student.dashboard.due_soon", { deadline: dueText(item.dueAt, now) }),
        badge: { tone: "accent", icon: "star", text: t("student.dashboard.new_label") },
      };
    case "upcoming":
      return {
        who,
        noTeacher,
        deadline: item.returned
          ? t("student.dashboard.returned_label", { deadline: dueText(item.dueAt, now) })
          : t("student.dashboard.due_soon", { deadline: dueText(item.dueAt, now) }),
        badge: item.returned
          ? { tone: "warn", icon: "return", text: "Sent back" }
          : { tone: "neutral", icon: "clock", text: "Upcoming" },
      };
    case "submitted": {
      const when = item.submittedAt ? `Handed in ${formatDateTime(item.submittedAt, now)}` : "Handed in";
      return {
        who,
        noTeacher: false,
        // Nothing here about marking, even when the teacher has saved marks (R5.8).
        deadline: item.isLate ? `${when} · Late` : when,
        badge: { tone: "neutral", icon: "lock", text: "Handed in, locked" },
      };
    }
    case "evaluated": {
      const shown = item.result ? resultText(item.result) : null;
      const published = item.result ? `Result published ${formatDateTime(item.result.publishedAt, now)}` : "Result published";
      return {
        who,
        noTeacher: false,
        deadline: item.isLate ? `${published} · Late` : published,
        badge: { tone: "ok", icon: "check", text: shown ? `Evaluated: ${shown}` : "Evaluated" },
      };
    }
  }
}
