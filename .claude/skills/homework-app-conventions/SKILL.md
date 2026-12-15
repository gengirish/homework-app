---
name: homework-app-conventions
description: How code in this repo (the group messaging app) is written - pages, server actions, forms, errors, times, the database and its tests. Read before writing any code here.
---

# Messaging app conventions

The folder keeps its old name so that briefs and `CLAUDE.md` still find it. The product is a group messaging app for one tutoring institute (`CLAUDE.md`, `PLAN.md`). Specs: `.kiro/specs/messaging-app/` (`design.md` section 20 has every database name). Permissions: `docs/rls-matrix.md`, the authority. Words: `docs/copy/messaging.md`. Screens: `docs/wireframes/messaging/`.

The database decides who can do what. Screens only explain it.

## A page

```tsx
export default async function PeoplePage({ searchParams }: PageProps<"/admin/people">) {
  await requireRole("admin");                      // first line of every page AND every action
  const people = await listPeople(peopleFilters.parse(await searchParams));
  ...
}
```

- `requireRole(...roles)` is in `@/lib/auth/session`. Roles: `admin`, `teacher`, `student`, `parent`. Layouts don't run again on navigation, so calling it there isn't enough. `account.is_lead` marks the two leads.
- Admins live under `/admin` (People, Groups, Flags); teachers, students and parents under `/chat`. Both layouts exist; the shell and nav are lead only.
- Read in `features/<module>/queries.ts` (`import "server-only"`), with `createClient()` from `@/lib/supabase/server`. Prefer the database functions (`my_groups`, `group_messages`, `group_people`, `admin_people`) to raw selects: they apply the rules for labels, placeholders and previews. Throw on an error you can't explain; `error.tsx` shows it.
- Every page has four states: `loading.tsx` (`<Loading>`), `error.tsx` (`<ErrorPanel>`, a client component), empty (`<StateBox>`), and no permission (`requireRole` does it).
- A row that is missing and a row that isn't allowed look the same: the functions raise `not_found` for both, and the page calls `notFound()`.
- Confirmations are pages or in-page forms, never pop-ups.

## A server action

```ts
"use server";
export async function renameGroup(_: ActionState, form: FormData): Promise<ActionResult> {
  await requireRole("admin");
  const input = parseForm(editGroupForm, form);         // contract from @/lib/contracts
  if (!input.ok) return input;
  const supabase = await createClient();
  const { error } = await supabase.rpc("update_group", { p_group_id: input.data.groupId, ... });
  if (error) return failed(errorText(error));           // never error.message
  revalidatePath("/admin/groups");
  return { ok: true, data: undefined };
}
```

- Use with `useActionState` in a small client component. Field errors are in `state.fields[name]`. React clears the form after an action, so pass what was typed back through `defaultValue` when it fails. Never send a password back.
- Most writes go through database functions. A direct update that row policies block changes **no rows and gives no error**: add `.select("id").single()` so that it fails.
- Take the actor's id from `requireRole()`, never from the form.
- `redirect()` works by throwing: don't call it inside `try`.
- Ticked boxes are named `name[]` (`personIds[]`); `parseForm` turns them into a list.
- `createAdminClient()` skips every policy. ESLint allows it only in `features/users`, `features/auth`, `features/files`, `features/push` and `app/api/jobs` (design.md 1.2). Even there it only calls the server-only functions (`create_user_records`, `approve_password_change`, `approve_login_change`, `send_attachment`, `claim_push`, ...) and the Auth admin API, and it is never used to read what the user's own client could read. Server-only functions take `p_actor`: pass the id from `requireRole()`.

## Login IDs and contracts

- A login ID is the phone in E.164 plus an optional letter (M2): `+447700900131b`. `toLoginId(country, typed)` in `@/lib/contracts/fields` reads what was typed; `loginEmail(loginId, LOGIN_EMAIL_DOMAIN)` makes the Auth address. The address is server only: never show or log it.
- Contracts live in `src/lib/contracts/` (lead only): `auth`, `people`, `groups`, `messages`, `files`, `fields`, `result`. Need a change? Ask the lead in your report.

## Errors

- Database functions raise `P0001` with a short code as the whole message (`not_found`, `not_allowed`, `invalid_value`, `name_taken`, `group_archived`, `group_full`, `phone_taken`, `rate_limited`, `wrong_state`, ...). `errorText(error, overrides, values)` in `@/lib/errors` turns it into text; `errorKeys` in `@/lib/contracts/result` has the default for each. Pass `overrides` where the copy gives the screen its own wording.
- Never show or log a raw error, an id, an email, a phone number or a login ID (rule 2).

## Words

- Messages, confirmations, empty and error texts come from `t("key")` in `@/lib/copy`, generated from `docs/copy/messaging.md` by `pnpm copy`. Short labels such as "Full name" can be written in the JSX as in the wireframe. Need a new message? Ask the lead.
- Plain words, sentence case, no exclamation marks. Families read "coordinator"; admin screens say "admin". People see **Paused** and **Closed**; the database says `suspended` and `deactivated`.
- Members see names and a role label only (Teacher, Student, "Parent of Riya", Admin). Use `display_name` in groups; `full_name` only on admin screens.

## Times

- Every time is the viewer's own device time zone (M13): the people are in the UAE, US, UK and India. The server doesn't know the zone, so show times with `<LocalTime iso={...} style="time|date|datetime|day|list">` from `@/components/ui/local-time`. Never format a time on the server.
- `@/lib/format` has the formatters (`formatTime`, `formatDate`, `formatDateTime`, `dayKey`, `relativeDay`); they take an optional zone for tests and exports.
- Times that count come from the database clock (rule 5). The browser never sends a time.

## Look

- Build from `@/components/ui` and the classes in `src/app/components.css`. Copy the markup of the matching file in `docs/wireframes/messaging/`; `messaging.css` there shows the new classes, which the lead moves into `components.css` (ask in your report if one is missing). Use Tailwind only for small spacing.
- Tables are `<table className="rt">`, and each cell needs `data-label`. Add `rt-wide` for more than five columns.
- Mobile first: must work at 375 px with no sideways scrolling, by keyboard, and with a screen reader. Touch targets are 44 px.

## Database (lead only)

- Every table has RLS. Policies use the helpers in `private` (`may_act`, `is_admin`, `in_group`, `may_read_group`, `admin_target_ok`, ...), security definer with an empty search path. `may_act` is: active and a live session.
- `anon` has nothing. `authenticated` has only the columns the matrix lists. `service_role` writes only through functions.
- Refusals are `P0001` with a code. Insert rules that aren't about permission run as AFTER triggers, so someone who isn't allowed always gets `42501`.
- Messages are never edited or deleted (`guard_message`, `no_delete`): only hidden by an admin, with the original in `audit_log`.
- A change that matters writes to `audit_log` in the same transaction, with no contact details and no message text (the hidden message's original is the one exception, admin only).

## Files and tests

- `features/<module>/{queries.ts, actions.ts, components/*.tsx, *.test.ts}`. File names in kebab-case. Named exports, except pages.
- Comments say why, not what.
- Unit tests sit next to the code and need no database. `tests/api` runs against the local Supabase, `supabase/tests` holds pgTAP (include `helpers.sqlinc`), `e2e` is Playwright. Builders write those; only the lead runs them, after merging.
- Seed people (`supabase/seed.sql`) are invented, with phones in +44 7700 900000–900999, logins on `login.example.com` and the password `messaging-local-1`. Use only invented people and `example.com` addresses.
