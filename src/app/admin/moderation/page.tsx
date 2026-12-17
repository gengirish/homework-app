import Link from "next/link";

import { ButtonLink } from "@/components/ui/button";
import { Alert, Badge, StateBox } from "@/components/ui/feedback";
import { Icon } from "@/components/ui/icon";
import { LocalTime } from "@/components/ui/local-time";
import { PageHead } from "@/components/ui/page-head";
import { MessageQuote } from "@/features/moderation/components/message-quote";
import { ReviewButton } from "@/features/moderation/components/review-button";
import { TimedText } from "@/features/moderation/components/timed-text";
import { flagReasonText } from "@/features/moderation/reasons";
import { listHidden, listOpenFlags, moderationCounts, PAGE_SIZE } from "@/features/moderation/queries";
import { requireRole } from "@/lib/auth/session";
import { t } from "@/lib/copy";

const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);

export default async function ModerationPage({ searchParams }: PageProps<"/admin/moderation">) {
  await requireRole("admin");
  const query = await searchParams;
  const showHidden = first(query.show) === "hidden";
  const page = Math.max(1, Math.floor(Number(first(query.page))) || 1);
  const done = first(query.done);
  const counts = await moderationCounts();

  return (
    <div className="page wide">
      <PageHead
        title={t("flags.title")}
        intro={showHidden ? t("flags.hidden.title") : t("flags.subtitle", { count: counts.open })}
      />
      {done === "hidden" && <Alert tone="ok">{t("flags.hide.success")}</Alert>}
      {done === "reviewed" && <Alert tone="ok">{t("flags.detail.mark_ok_success")}</Alert>}
      <ul className="chips" aria-label={t("common.show")}>
        <li>
          <Link href="/admin/moderation" aria-current={showHidden ? undefined : "true"}>
            {t("flags.filter.open")} <span className="count">{counts.open}</span>
          </Link>
        </li>
        <li>
          <Link href="/admin/moderation?show=hidden" aria-current={showHidden ? "true" : undefined}>
            {t("flags.filter.hidden")} <span className="count">{counts.hidden}</span>
          </Link>
        </li>
        <li>
          <Link href="/admin/moderation/notifications">{t("flags.push.tab")}</Link>
        </li>
      </ul>
      {showHidden ? <HiddenList page={page} /> : <FlagQueue />}
    </div>
  );
}

async function FlagQueue() {
  const flags = await listOpenFlags();
  if (flags.length === 0) return <StateBox icon="check" title={t("flags.empty")} text={t("flags.limit_note")} />;
  return (
    <>
      <p className="hint">{t("flags.limit_note")}</p>
      <ul className="review" aria-label={t("flags.title")}>
        {flags.map((flag) => (
          <li key={flag.messageId}>
            <p className="meta">
              {t("flags.row.from", { sender: flag.senderName, group: flag.groupName })} ·{" "}
              <LocalTime iso={flag.createdAt} />
            </p>
            {flag.reasons.map((reason) => (
              <Badge key={reason} tone="warn" icon="flag">
                {flagReasonText(reason)}
              </Badge>
            ))}
            <MessageQuote body={flag.body} mime={flag.attachmentMime} />
            {flag.hidden ? (
              <p className="meta">{t("flags.detail.already_hidden")}</p>
            ) : (
              <div className="row">
                <ButtonLink small variant="danger" href={`/admin/moderation/hide/${flag.messageId}`}>
                  <Icon name="eyeoff" />
                  <span>{t("flags.detail.hide")}</span>
                </ButtonLink>
                <ReviewButton messageId={flag.messageId} />
                <ButtonLink small variant="quiet" href={`/admin/groups/${flag.groupId}/history`}>
                  <Icon name="file" />
                  <span>{t("flags.detail.context")}</span>
                </ButtonLink>
              </div>
            )}
          </li>
        ))}
      </ul>
    </>
  );
}

async function HiddenList({ page }: { page: number }) {
  const { rows, total } = await listHidden(page);
  if (rows.length === 0) return <StateBox icon="eyeoff" title={t("flags.empty_hidden")} />;
  const pages = Math.ceil(total / PAGE_SIZE);
  return (
    <>
      <p className="hint">{t("flags.hidden.permanent")}</p>
      <ul className="review" aria-label={t("flags.hidden.title")}>
        {rows.map((row) => (
          <li key={row.messageId}>
            <p className="meta">
              {t("flags.row.from", { sender: row.senderName, group: row.groupName })} · <LocalTime iso={row.sentAt} />
            </p>
            <div className="orig">
              <span className="label">{t("flags.hidden.original_title")}</span>
              {row.erased ? (
                <p>{t("history.export.removed_label")}</p>
              ) : (
                <MessageQuote body={row.body} mime={row.attachmentMime} />
              )}
              <p className="hint">{t("flags.hidden.original_note")}</p>
            </div>
            <p className="meta" style={{ marginTop: ".5rem" }}>
              <TimedText id="flags.hidden.row" values={{ admin: row.hiddenByName }} iso={row.hiddenAt} />
            </p>
            <p className="meta">{t("flags.hidden.reason", { reason: row.reason })}</p>
            <div className="row">
              <ButtonLink small variant="quiet" href={`/admin/groups/${row.groupId}/history`}>
                <Icon name="file" />
                <span>{t("flags.detail.open_group")}</span>
              </ButtonLink>
            </div>
          </li>
        ))}
      </ul>
      {pages > 1 && (
        <div className="row between">
          {page > 1 ? (
            <ButtonLink variant="secondary" href={`/admin/moderation?show=hidden&page=${page - 1}`}>
              <Icon name="back" />
              <span>{t("common.back")}</span>
            </ButtonLink>
          ) : (
            <span />
          )}
          {page < pages && (
            <ButtonLink variant="secondary" href={`/admin/moderation?show=hidden&page=${page + 1}`}>
              {t("history.load_more")}
            </ButtonLink>
          )}
        </div>
      )}
    </>
  );
}
