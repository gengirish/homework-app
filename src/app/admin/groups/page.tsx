import Link from "next/link";

import { ButtonLink } from "@/components/ui/button";
import { LocalTime } from "@/components/ui/local-time";
import { Alert, Badge, StateBox } from "@/components/ui/feedback";
import { Icon } from "@/components/ui/icon";
import { PageHead } from "@/components/ui/page-head";
import { getGroup, listGroups, PAGE_SIZE } from "@/features/groups/queries";
import { labelTexts } from "@/features/groups/texts";
import { requireRole } from "@/lib/auth/session";
import { groupFilters } from "@/lib/contracts/groups";
import { t } from "@/lib/copy";

const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);

export default async function GroupsPage({ searchParams }: PageProps<"/admin/groups">) {
  await requireRole("admin");
  const params = await searchParams;
  const filters = groupFilters.parse({ q: first(params.q), archived: first(params.archived), page: first(params.page) });
  const { rows, total } = await listGroups(filters);
  const done = first(params.done);
  const doneGroup = done === "archived" || done === "restored" ? await getGroup(first(params.g) ?? "") : null;
  const filtered = filters.q !== "" || filters.archived === "yes";
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const link = (page: number) => {
    const next = new URLSearchParams();
    if (filters.q) next.set("q", filters.q);
    if (filters.archived === "yes") next.set("archived", "yes");
    if (page > 1) next.set("page", String(page));
    return `/admin/groups${next.size ? `?${next}` : ""}`;
  };

  return (
    <div className="page wide">
      <PageHead
        title={t("agroups.title")}
        actions={
          <>
            <ButtonLink variant="secondary" href="/admin/groups/labels">
              {labelTexts.manageLabels}
            </ButtonLink>
            <ButtonLink href="/admin/groups/new">
              <Icon name="plus" />
              <span>{t("agroups.add")}</span>
            </ButtonLink>
          </>
        }
      />
      {doneGroup && (
        <Alert tone="ok">
          {done === "archived"
            ? t("agroups.archive.success", { group: doneGroup.name })
            : t("agroups.restore.success", { group: doneGroup.name })}
        </Alert>
      )}
      <form className="filters" action="/admin/groups" role="search">
        <div className="field">
          <label htmlFor="gq">{labelTexts.searchLabel}</label>
          <input id="gq" name="q" type="search" defaultValue={filters.q} placeholder={t("agroups.search.placeholder")} />
        </div>
        <div className="field">
          <label htmlFor="gst">{labelTexts.statusLabel}</label>
          <select id="gst" name="archived" defaultValue={filters.archived}>
            <option value="no">{t("agroups.filter.active")}</option>
            <option value="yes">{t("agroups.filter.archived")}</option>
          </select>
        </div>
        <button className="btn" type="submit">
          <span>{labelTexts.filter}</span>
        </button>
      </form>
      {rows.length === 0 ? (
        filtered ? (
          <StateBox
            icon="info"
            title={labelTexts.noMatchTitle}
            text={filters.q ? t("agroups.empty_search") : t("agroups.empty_archived")}
          >
            <ButtonLink variant="secondary" href="/admin/groups">
              {labelTexts.clearFilters}
            </ButtonLink>
          </StateBox>
        ) : (
          <StateBox icon="chat" title={labelTexts.noGroupsTitle} text={t("agroups.empty")}>
            <ButtonLink href="/admin/groups/new">
              <Icon name="plus" />
              <span>{t("agroups.add")}</span>
            </ButtonLink>
          </StateBox>
        )
      ) : (
        <table className="rt rt-wide">
          <thead>
            <tr>
              <th scope="col">{labelTexts.groupHeader}</th>
              <th scope="col">{labelTexts.subjectHeader}</th>
              <th scope="col">{labelTexts.classHeader}</th>
              <th scope="col">{labelTexts.peopleHeader}</th>
              <th scope="col">{labelTexts.lastMessage}</th>
              <th scope="col">{labelTexts.statusHeader}</th>
              <th scope="col">
                <span className="visually-hidden">{labelTexts.actionsHeader}</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((group) => (
              <tr key={group.id}>
                <td className="cell-title">{group.name}</td>
                <td data-label={labelTexts.subjectHeader}>{group.subject}</td>
                <td data-label={labelTexts.classHeader}>{group.className}</td>
                <td data-label={labelTexts.peopleHeader}>{group.members}</td>
                <td data-label={labelTexts.lastMessage}>
                  {group.lastMessageAt ? (
                    <LocalTime iso={group.lastMessageAt} style="list" />
                  ) : (
                    t("agroups.row.no_messages")
                  )}
                </td>
                <td data-label={labelTexts.statusHeader}>
                  {group.archived ? (
                    <Badge icon="file">{t("agroups.row.archived_badge")}</Badge>
                  ) : (
                    <Badge tone="ok" icon="check">
                      {labelTexts.active}
                    </Badge>
                  )}
                </td>
                <td className="cell-actions">
                  <ButtonLink small variant="secondary" href={`/admin/groups/${group.id}`}>
                    {labelTexts.people}
                  </ButtonLink>
                  {group.archived ? (
                    <ButtonLink small variant="secondary" href={`/admin/groups/${group.id}/restore`}>
                      {t("agroups.restore.button")}
                    </ButtonLink>
                  ) : (
                    <ButtonLink small variant="danger" href={`/admin/groups/${group.id}/archive`}>
                      {t("agroups.archive.button")}
                    </ButtonLink>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {pages > 1 && (
        <nav className="row between" aria-label="Pages">
          {filters.page > 1 ? <Link href={link(filters.page - 1)}>Previous</Link> : <span />}
          <span className="muted">
            {filters.page} / {pages}
          </span>
          {filters.page < pages ? <Link href={link(filters.page + 1)}>Next</Link> : <span />}
        </nav>
      )}
    </div>
  );
}
