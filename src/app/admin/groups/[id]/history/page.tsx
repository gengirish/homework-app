import Link from "next/link";
import { notFound } from "next/navigation";

import { ButtonLink } from "@/components/ui/button";
import { Alert, Badge, StateBox } from "@/components/ui/feedback";
import { Icon } from "@/components/ui/icon";
import { LocalTime } from "@/components/ui/local-time";
import { PageHead } from "@/components/ui/page-head";
import { getGroup, isId } from "@/features/groups/queries";
import { initials } from "@/features/groups/people";
import { HistoryFiltersForm } from "@/features/moderation/components/history-filters-form";
import { OpenFileButton } from "@/features/moderation/components/open-file-button";
import { TimedText } from "@/features/moderation/components/timed-text";
import { historyHref, historySearch, type HistoryFilters } from "@/features/moderation/history-filters";
import {
  listChanges,
  listGroupMembers,
  listHistory,
  listSenders,
  type ChangeRow,
  type HistoryRow,
} from "@/features/moderation/queries";
import { flagReasonText } from "@/features/moderation/reasons";
import { requireRole } from "@/lib/auth/session";
import { t, type MessageKey } from "@/lib/copy";

export default async function HistoryPage({ params, searchParams }: PageProps<"/admin/groups/[id]/history">) {
  await requireRole("admin");
  const { id } = await params;
  if (!isId(id)) notFound();
  const filters = historySearch.parse(Object.fromEntries(Object.entries(await searchParams).map(([k, v]) => [k, Array.isArray(v) ? v[0] : v])));
  const group = await getGroup(id);
  if (!group) notFound();

  const tabs: { tab: HistoryFilters["tab"]; label: string }[] = [
    { tab: "messages", label: t("history.messages_tab") },
    { tab: "files", label: t("history.files_tab") },
    { tab: "members", label: t("history.members_tab") },
    { tab: "changes", label: t("history.change_log_title") },
  ];
  const cleared = { beforeAt: null, beforeId: null, beforeKey: null };

  return (
    <div className="page wide">
      <PageHead
        title={t("history.title", { group: group.name })}
        intro={`${group.subject} · ${group.className}`}
        back={{ href: `/admin/groups/${group.id}`, label: group.name }}
        actions={
          <ButtonLink href={`/admin/groups/${group.id}/export`}>
            <Icon name="download" />
            <span>{t("history.export.button")}</span>
          </ButtonLink>
        }
      />
      <Alert tone="info">{t("history.admin_banner")}</Alert>
      {group.archived && <Alert tone="warn">{t("agroups.archived.banner")}</Alert>}
      <ul className="chips" aria-label={t("common.show")}>
        {tabs.map(({ tab, label }) => (
          <li key={tab}>
            <Link
              href={historyHref(group.id, filters, { tab, ...cleared })}
              aria-current={filters.tab === tab ? "true" : undefined}
            >
              {label}
            </Link>
          </li>
        ))}
      </ul>
      {filters.tab === "members" ? (
        <MembersTab groupId={group.id} />
      ) : filters.tab === "changes" ? (
        <ChangesTab groupId={group.id} filters={filters} />
      ) : (
        <MessagesTab groupId={group.id} filters={filters} />
      )}
    </div>
  );
}

const hasFilters = (f: HistoryFilters) => Boolean(f.from || f.to || f.sender || (f.tab === "messages" && f.type !== "all"));

async function MessagesTab({ groupId, filters }: { groupId: string; filters: HistoryFilters }) {
  const [senders, history] = await Promise.all([listSenders(groupId), listHistory(groupId, filters)]);
  const filtered = hasFilters(filters);
  return (
    <>
      <HistoryFiltersForm
        key={`${filters.tab}|${filters.from}|${filters.to}|${filters.sender}|${filters.type}`}
        groupId={groupId}
        tab={filters.tab}
        from={filters.from}
        to={filters.to}
        sender={filters.sender}
        type={filters.type}
        senders={senders}
      />
      {history.rows.length === 0 ? (
        <StateBox
          icon={filters.tab === "files" ? "file" : "chat"}
          title={filters.tab === "files" ? t("history.files_empty") : filtered ? t("history.empty_filter") : t("history.empty")}
        />
      ) : (
        <ul className="review" aria-label={t("history.messages_tab")}>
          {history.rows.map((row) => (
            <HistoryItem key={row.message_id} row={row} />
          ))}
        </ul>
      )}
      {history.next && (
        <div className="actions">
          <ButtonLink
            variant="secondary"
            href={historyHref(groupId, filters, { beforeAt: history.next.at, beforeId: history.next.id })}
          >
            {t("history.load_more")}
          </ButtonLink>
        </div>
      )}
      {(filters.beforeAt || filters.beforeId) && (
        <div className="actions">
          <ButtonLink variant="quiet" href={historyHref(groupId, filters, { beforeAt: null, beforeId: null })}>
            <Icon name="back" />
            <span>{t("history.messages_tab")}</span>
          </ButtonLink>
        </div>
      )}
    </>
  );
}

function sizeText(bytes: number | null): string {
  if (bytes === null) return "";
  return bytes >= 1_000_000 ? t("file.size_mb", { size: (bytes / 1_000_000).toFixed(1) }) : `${Math.max(1, Math.round(bytes / 1000))} KB`;
}

function HistoryItem({ row }: { row: HistoryRow }) {
  const hidden = row.status !== "shown";
  const text = row.status === "erased" ? t("history.export.removed_label") : row.body;
  return (
    <li>
      <p className="meta">
        {row.sender_name} · {row.sender_label} · <LocalTime iso={row.created_at} />
      </p>
      {row.flag_reasons?.map((reason) => (
        <Badge key={reason} tone="warn" icon="flag">
          {flagReasonText(reason)}
        </Badge>
      ))}
      {hidden ? (
        <div className="orig">
          <span className="label">{t("flags.hidden.original_title")}</span>
          {text && <p style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>{text}</p>}
          <p className="hint">{t("flags.hidden.original_note")}</p>
        </div>
      ) : (
        text && <div className="quote" style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>{text}</div>
      )}
      {row.file_name && row.status !== "erased" && (
        <div className="row">
          <Icon name="file" />
          <span>
            {row.file_name}
            {row.attachment_size ? ` · ${sizeText(row.attachment_size)}` : ""}
          </span>
          <OpenFileButton messageId={row.message_id} label={t("flags.row.open")} />
        </div>
      )}
      {hidden && row.hidden_at && (
        <>
          <p className="meta">
            <TimedText id="flags.hidden.row" values={{ admin: row.hidden_by_name ?? "" }} iso={row.hidden_at} />
          </p>
          {row.hidden_reason && <p className="meta">{t("flags.hidden.reason", { reason: row.hidden_reason })}</p>}
        </>
      )}
    </li>
  );
}

async function MembersTab({ groupId }: { groupId: string }) {
  const { current, removed } = await listGroupMembers(groupId);
  return (
    <>
      {current.length === 0 ? (
        <StateBox icon="users" title={t("agroups.members.empty")} />
      ) : (
        <ul className="people" aria-label={t("history.members_tab")}>
          {current.map((person) => (
            <li key={person.personId}>
              <span className="avatar" aria-hidden="true">
                {initials(person.name)}
              </span>
              <div className="who">
                <b>{person.name}</b>
                <span>{person.label}</span>
              </div>
            </li>
          ))}
        </ul>
      )}
      <h2>{t("history.members_removed_title")}</h2>
      {removed.length === 0 ? (
        <p className="muted">{t("history.members_removed_empty")}</p>
      ) : (
        <ul className="people">
          {removed.map((person) => (
            <li key={person.personId}>
              <span className="avatar" aria-hidden="true">
                {initials(person.name)}
              </span>
              <div className="who">
                <TimedText id="history.members_removed_row" values={{ name: person.name }} iso={person.removedAt} />
              </div>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

const changeKeys: Record<string, MessageKey> = {
  "member.added": "history.change_log_added",
  "member.removed": "history.change_log_removed",
  "group.archived": "history.change_log_archived",
  "group.restored": "history.change_log_restored",
  "message.hidden": "history.change_log_hidden",
  // TODO(lead): placeholder. Switch to the new copy key history.change_log_erased at merge.
  "content.erased": "history.change_log_hidden",
};

async function ChangesTab({ groupId, filters }: { groupId: string; filters: HistoryFilters }) {
  const before = filters.beforeAt && filters.beforeKey ? { at: filters.beforeAt, key: filters.beforeKey } : null;
  const { rows, next } = await listChanges(groupId, before);
  return (
    <>
      <h2>{t("history.change_log_title")}</h2>
      {rows.length === 0 ? (
        <StateBox icon="clock" title={t("history.empty")} />
      ) : (
        <ul className="review">
          {rows.map((row: ChangeRow) => {
            const key = changeKeys[row.action];
            return (
              key && (
                <li key={row.event_key}>
                  <p className="meta">
                    <TimedText id={key} values={{ admin: row.actor_name ?? "", name: row.person_name ?? "" }} iso={row.at} />
                  </p>
                  {row.reason && <p className="meta">{t("flags.hidden.reason", { reason: row.reason })}</p>}
                </li>
              )
            );
          })}
        </ul>
      )}
      {next && (
        <div className="actions">
          <ButtonLink
            variant="secondary"
            href={historyHref(groupId, filters, { beforeAt: next.at, beforeKey: next.key, beforeId: null })}
          >
            {t("history.load_more")}
          </ButtonLink>
        </div>
      )}
    </>
  );
}
