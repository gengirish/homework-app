"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { Alert, StateBox } from "@/components/ui/feedback";
import { Icon } from "@/components/ui/icon";
import { LocalTime } from "@/components/ui/local-time";
import { PageHead } from "@/components/ui/page-head";
import type { MyGroupRow } from "@/lib/contracts/messages";
import { t } from "@/lib/copy";

import { readMyGroups } from "../api";
import { useRefresh } from "../hooks";
import { initials, previewLine, sortGroups, totalUnread, unreadLabel, unreadText } from "../model";

/**
 * My groups (R4). The first list comes from the server; after that the page reads again when it comes
 * back to the front and every 60 seconds, so a new group appears and a removed or archived one goes
 * (no event exists for those). It keeps the last list when a read fails.
 */
export function GroupList({
  initial,
  myName,
  gone = false,
}: {
  initial: MyGroupRow[];
  myName: string;
  gone?: boolean;
}) {
  const router = useRouter();
  const [rows, setRows] = useState(initial);
  const [problem, setProblem] = useState<"offline" | "failed" | null>(null);
  const busy = useRef(false);

  const load = useCallback(async () => {
    if (busy.current) return;
    busy.current = true;
    try {
      const result = await readMyGroups();
      if (result.ok) {
        setRows(sortGroups(result.data));
        setProblem(null);
      } else if (result.kind === "session") {
        // The sign-in ended or the account was paused: the server decides where to send them (rule 8).
        router.refresh();
      } else {
        setProblem(result.kind === "offline" ? "offline" : "failed");
      }
    } finally {
      busy.current = false;
    }
  }, [router]);

  useRefresh(load);

  const unread = totalUnread(rows);
  const count = rows.length;
  const intro =
    count === 0
      ? undefined
      : `${t(count === 1 ? "groups.subtitle_one" : "groups.subtitle", { count })}${unread > 0 ? `. ${t("groups.unread_total", { count: unreadLabel(unread) })}` : ""}`;

  return (
    <div className="page centered">
      <PageHead title={t("groups.title")} intro={intro} />
      {gone && (
        <Alert tone="info">
          <p>{t("groups.notice.removed")}</p>
        </Alert>
      )}
      {problem && (
        <Alert tone={problem === "offline" ? "warn" : "bad"} title={problem === "offline" ? undefined : t("groups.err.load")}>
          <p>{t(problem === "offline" ? "groups.err.offline" : "err.load_failed")}</p>
          <Button variant="secondary" small onClick={() => void load()}>
            {t("common.retry")}
          </Button>
        </Alert>
      )}
      {count === 0 ? (
        <StateBox icon="users" title={t("groups.empty.title")} text={t("groups.empty.body")}>
          <Button variant="secondary" onClick={() => void load()}>
            <Icon name="return" />
            <span>{t("groups.empty.action")}</span>
          </Button>
        </StateBox>
      ) : (
        <ul className="list" aria-label={t("groups.title")}>
          {rows.map((row) => (
            <GroupItem key={row.group_id} row={row} myName={myName} />
          ))}
        </ul>
      )}
    </div>
  );
}

function GroupItem({ row, myName }: { row: MyGroupRow; myName: string }) {
  const unread = row.unread_count > 0;
  return (
    <li>
      <Link className={`item g-item${unread ? " has-unread" : ""}`} href={`/chat/${row.group_id}`}>
        <span className="avatar" aria-hidden="true">
          {initials(row.name)}
        </span>
        <div className="g-main">
          <p className="item-title">{row.name}</p>
          <p className="item-meta">{t("groups.row.label_subject_class", { subject: row.subject_name, class: row.class_name })}</p>
          <p className="preview">{previewLine(row, myName)}</p>
        </div>
        <div className="g-side">
          {row.last_message_at && <LocalTime className="g-time" iso={row.last_message_at} style="list" />}
          {unread && (
            <span className="count-badge" aria-label={unreadText(row.unread_count)}>
              {unreadLabel(row.unread_count)}
            </span>
          )}
        </div>
      </Link>
    </li>
  );
}
