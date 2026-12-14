import Link from "next/link";

import { ButtonLink } from "@/components/ui/button";
import { StateBox } from "@/components/ui/feedback";
import { PageHead } from "@/components/ui/page-head";
import { ReactivateButton } from "@/features/users/components/reactivate-button";
import { StatusBadge } from "@/features/users/components/status-badge";
import { formatPhone, roleLabel } from "@/features/users/labels";
import { listUsers, pageSize } from "@/features/users/queries";
import { extra } from "@/features/users/text";
import { requireRole } from "@/lib/auth/session";
import { userFilters } from "@/lib/contracts/users";
import { t } from "@/lib/copy";

export default async function UsersPage({ searchParams }: PageProps<"/admin/users">) {
  const me = await requireRole("admin");
  const filters = userFilters.parse(await searchParams);
  const { rows, total } = await listUsers(filters);
  const filtered = Boolean(filters.q || filters.role || filters.status);
  const pages = Math.max(1, Math.ceil(total / pageSize));

  const link = (page: number) => {
    const query = new URLSearchParams();
    if (filters.q) query.set("q", filters.q);
    if (filters.role) query.set("role", filters.role);
    if (filters.status) query.set("status", filters.status);
    if (page > 1) query.set("page", String(page));
    const text = query.toString();
    return text ? `/admin/users?${text}` : "/admin/users";
  };

  return (
    <div className="page wide">
      <PageHead
        title="Users"
        intro="Only admins create accounts. A phone number is kept only for students: it is the guardian's."
        actions={
          <ButtonLink href="/admin/users/new">
            Add user
          </ButtonLink>
        }
      />
      <form className="card" role="search" aria-label="Find users" action="/admin/users" method="get">
        <div className="two three">
          <div className="field">
            <label htmlFor="ua-q">Search by name or email</label>
            <input
              id="ua-q"
              name="q"
              type="search"
              maxLength={100}
              defaultValue={filters.q}
              placeholder="Type a name"
              aria-describedby="ua-q-hint"
            />
            <p className="hint" id="ua-q-hint">
              {extra.searchHint}
            </p>
          </div>
          <div className="field">
            <label htmlFor="ua-role">Role</label>
            <select id="ua-role" name="role" defaultValue={filters.role ?? ""}>
              <option value="">All roles</option>
              <option value="student">Students</option>
              <option value="teacher">Teachers</option>
              <option value="admin">Admins</option>
            </select>
          </div>
          <div className="field">
            <label htmlFor="ua-status">Status</label>
            <select id="ua-status" name="status" defaultValue={filters.status ?? ""}>
              <option value="">All</option>
              <option value="active">Active</option>
              <option value="suspended">Paused</option>
              <option value="deactivated">Closed</option>
            </select>
          </div>
        </div>
        <div className="actions">
          <button type="submit" className="btn">
            Search
          </button>
          {filtered && (
            <ButtonLink href="/admin/users" variant="secondary">
              Clear filters
            </ButtonLink>
          )}
        </div>
      </form>

      {rows.length === 0 ? (
        filtered || total > 0 ? (
          // Same words as admin.users.empty_search, split into the wireframe's title and text.
          <StateBox icon="users" title="No one matches your search" text="Check the spelling or clear the search.">
            <ButtonLink href="/admin/users" variant="secondary">
              Clear filters
            </ButtonLink>
          </StateBox>
        ) : (
          <StateBox icon="users" title={t("admin.users.empty")}>
            <ButtonLink href="/admin/users/new">Add user</ButtonLink>
          </StateBox>
        )
      ) : (
        <>
          <p className="muted small" aria-live="polite">
            Showing {rows.length} of {total} users
          </p>
          <table className="rt rt-wide">
            <caption className="visually-hidden">Users</caption>
            <thead>
              <tr>
                <th scope="col">Name</th>
                <th scope="col">Role</th>
                <th scope="col">Email</th>
                <th scope="col">Phone</th>
                <th scope="col">Class or subjects</th>
                <th scope="col">Status</th>
                <th scope="col">Actions</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.id}>
                  <td className="cell-title" data-label="Name">
                    {row.name}
                  </td>
                  <td data-label="Role">{roleLabel[row.role]}</td>
                  <td data-label="Email">{row.email ?? "Not available"}</td>
                  <td data-label="Phone" className={row.guardianPhone ? undefined : "cell-empty"}>
                    {formatPhone(row.guardianPhone)}
                  </td>
                  <td data-label="Class or subjects">{row.placement}</td>
                  <td data-label="Status">
                    <StatusBadge status={row.status} />
                    {row.mustChangePassword && <p className="muted small">Temporary password not changed yet</p>}
                    {!row.emailDeliverable && <p className="muted small">Cannot receive mail</p>}
                  </td>
                  <td className="cell-actions">
                    <Link className="btn small secondary" href={`/admin/users/${row.id}`} aria-label={`Edit ${row.name}`}>
                      Edit
                    </Link>
                    {row.status === "active" ? (
                      row.id !== me.id && (
                        <Link className="btn small danger" href={`/admin/users/${row.id}/pause`} aria-label={`Pause ${row.name}`}>
                          Pause
                        </Link>
                      )
                    ) : (
                      <ReactivateButton userId={row.id} name={row.name} />
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {pages > 1 && (
            <nav className="row between" aria-label="Pages">
              {filters.page > 1 ? (
                <ButtonLink href={link(filters.page - 1)} variant="secondary" small>
                  Previous
                </ButtonLink>
              ) : (
                <span />
              )}
              <span className="muted small">
                Page {filters.page} of {pages}
              </span>
              {filters.page < pages ? (
                <ButtonLink href={link(filters.page + 1)} variant="secondary" small>
                  Next
                </ButtonLink>
              ) : (
                <span />
              )}
            </nav>
          )}
        </>
      )}
    </div>
  );
}
