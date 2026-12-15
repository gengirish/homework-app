import Link from "next/link";

import { Badge, StateBox } from "@/components/ui/feedback";
import { ButtonLink, SubmitButton } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { PageHead } from "@/components/ui/page-head";
import { requireRole } from "@/lib/auth/session";
import { peopleFilters, roles, statuses } from "@/lib/contracts/people";
import { t } from "@/lib/copy";
import { searchPeople } from "@/features/users/actions";
import { roleLabel, showLogin, statusLabel } from "@/features/users/format";
import { childNamesByParent, getParentLinks, getPeople } from "@/features/users/queries";
import { filterPeople } from "@/features/users/search";

const roleOptions = {
  teacher: "people.filter.teachers",
  student: "people.filter.students",
  parent: "people.filter.parents",
  admin: "people.filter.admins",
} as const;

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function PeoplePage({ searchParams }: PageProps<"/admin/people">) {
  await requireRole("admin");
  const raw = await searchParams;
  const filters = peopleFilters.parse(raw);
  // A search by number arrives as the ids of the people it found, never as the number (rule 2).
  const ids = typeof raw.ids === "string" ? raw.ids.split(",").filter((id) => uuid.test(id)) : undefined;

  const [people, links] = await Promise.all([getPeople(), getParentLinks()]);
  const childNames = childNamesByParent(people, links);
  const { rows, total, page, pages } = filterPeople(people, filters, ids);
  const filtered = Boolean(filters.q || filters.role || filters.status || ids);

  const pageHref = (target: number) => {
    const params = new URLSearchParams();
    if (filters.q) params.set("q", filters.q);
    if (filters.role) params.set("role", filters.role);
    if (filters.status) params.set("status", filters.status);
    if (ids) params.set("ids", ids.join(","));
    if (target > 1) params.set("page", String(target));
    return params.size > 0 ? `/admin/people?${params}` : "/admin/people";
  };

  return (
    <div className="page wide">
      <PageHead
        title={t("people.title")}
        intro={`${filtered ? `${total} of ${people.length}` : total} people. Admins see phone numbers here. Nobody else does.`}
        actions={
          <ButtonLink href="/admin/people/new">
            <Icon name="plus" />
            {t("people.add")}
          </ButtonLink>
        }
      />

      {people.length > 0 && (
        <form className="filters three" action={searchPeople} role="search">
          <div className="field">
            <label htmlFor="q">{t("people.search.placeholder")}</label>
            <input id="q" name="q" type="search" defaultValue={filters.q} autoComplete="off" maxLength={100} />
          </div>
          <div className="field">
            <label htmlFor="role">Role</label>
            <select id="role" name="role" defaultValue={filters.role ?? ""}>
              <option value="">All roles</option>
              {roles.map((role) => (
                <option key={role} value={role}>
                  {t(roleOptions[role])}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label htmlFor="status">{t("people.status.label")}</label>
            <select id="status" name="status" defaultValue={filters.status ?? ""}>
              <option value="">Any status</option>
              {statuses.map((status) => (
                <option key={status} value={status}>
                  {statusLabel(status)}
                </option>
              ))}
            </select>
          </div>
          <SubmitButton>{t("common.search")}</SubmitButton>
        </form>
      )}

      {people.length === 0 ? (
        <StateBox icon="users" title={t("people.empty")}>
          <ButtonLink href="/admin/people/new">{t("people.add")}</ButtonLink>
        </StateBox>
      ) : rows.length === 0 ? (
        <StateBox icon="info" title={t(filters.q || ids ? "people.empty_search" : "people.empty_filter")}>
          <ButtonLink href="/admin/people" variant="secondary">
            Clear filters
          </ButtonLink>
        </StateBox>
      ) : (
        <table className="rt rt-wide">
          <thead>
            <tr>
              <th scope="col">Name</th>
              <th scope="col">Role</th>
              <th scope="col">Phone</th>
              <th scope="col">{t("people.status.label")}</th>
              <th scope="col">
                <span className="visually-hidden">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((person) => (
              <tr key={person.person_id}>
                <td className="cell-title">{person.full_name}</td>
                <td data-label="Role">{roleLabel(person, childNames.get(person.person_id))}</td>
                <td data-label="Phone">{showLogin(person.phone, person.login_suffix)}</td>
                <td data-label={t("people.status.label")}>
                  <Badge
                    tone={person.status === "active" ? "ok" : person.status === "suspended" ? "warn" : "bad"}
                    icon={person.status === "active" ? "check" : person.status === "suspended" ? "clock" : "minus"}
                  >
                    {statusLabel(person.status)}
                  </Badge>
                </td>
                <td className="cell-actions">
                  <Link className="btn small secondary" href={`/admin/people/${person.person_id}`} aria-label={`Edit ${person.full_name}`}>
                    Edit
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      {pages > 1 && (
        <nav className="actions" aria-label="Pages">
          {page > 1 && (
            <ButtonLink href={pageHref(page - 1)} variant="secondary">
              Previous
            </ButtonLink>
          )}
          <span className="muted" aria-current="page">{`Page ${page} of ${pages}`}</span>
          {page < pages && (
            <ButtonLink href={pageHref(page + 1)} variant="secondary">
              Next
            </ButtonLink>
          )}
        </nav>
      )}
    </div>
  );
}
