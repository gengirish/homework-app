---
name: homework-app-conventions
description: How code in this repo is written - pages, server actions, forms, errors, the database and its tests. Read before writing any code here.
---

# Homework App conventions

> **Replanned on 15 Dec 2026:** the product is now a group messaging app, and the product rules in `CLAUDE.md` changed. The patterns for pages, actions, forms, errors and tests below still apply. Lines about homework, submissions, WhatsApp, reminders or India time do not: follow `PLAN.md` section 4 instead. `docs/rls-matrix.md` describes the homework app until task A.4 rewrites it. Task A.2 rewrites this file.

The database decides who can do what. Screens only explain it. `docs/rls-matrix.md` is the authority.

## A page

```tsx
export default async function UsersPage({ searchParams }: PageProps<"/admin/users">) {
  await requireRole("admin");                      // first line of every page AND every action
  const users = await listUsers(userFilters.parse(await searchParams));
  ...
}
```

- `requireRole()` is in `@/lib/auth/session`. Layouts don't run again on navigation, so calling it there isn't enough.
- Read in `features/<module>/queries.ts` (`import "server-only"`), with `createClient()` from `@/lib/supabase/server`. Throw on an error you can't explain; `error.tsx` shows it.
- Every page has four states: `loading.tsx` (`<Loading text=…>`), `error.tsx` (`<ErrorPanel title=… retry={retry}>`, a client component), empty (`<StateBox>`), and no permission (`requireRole` does it).
- A row that is missing and a row that isn't allowed look the same: `notFound()`.
- Confirmations are pages or in-page forms, never pop-ups (F2).

## A server action

```ts
"use server";
export async function renameUser(_: ActionState, form: FormData): Promise<ActionResult> {
  await requireRole("admin");
  const input = parseForm(userNamesForm, form);       // contract from @/lib/contracts
  if (!input.ok) return input;
  const supabase = await createClient();
  const { error } = await supabase.from("profiles").update({ ... }).eq("id", input.data.userId).select("id").single();
  if (error) return failed(errorText(error));         // never error.message
  revalidatePath("/admin/users");
  return { ok: true, data: undefined };
}
```

- Use with `useActionState` in a small client component. Field errors are in `state.fields[name]`. React clears the form after an action, so pass what was typed back through `defaultValue` when it fails. Never send a password back.
- An update that row policies block changes **no rows and gives no error**. Always add `.select("id").single()` so that it fails.
- Take the actor's id from `requireRole()`, never from the form.
- `redirect()` works by throwing: don't call it inside `try`.
- `createAdminClient()` skips every policy. ESLint allows it only in `features/users`, `features/auth`, `features/files`, `features/whatsapp`, `features/reminders` and `app/api/jobs`. Even there, it can only read tables and call functions, and it must never be used to read what the user's own client could read.

## Errors

- Database functions raise `P0001` with a short code as the message. `errorText(error, overrides, values)` in `@/lib/errors` turns it into the right text. Pass `overrides` where `docs/copy/ui-copy.md` gives the screen its own wording.
- Never show or log a raw error, an id, an email or a phone number.

## Words

- Messages, confirmations, empty and error texts come from `t("key")` in `@/lib/copy`. Short labels, such as "Full name", can be written in the JSX as in the wireframe. Need a new message? Ask the lead.
- Plain words, sentence case, no exclamation marks. People see **Paused** and **Closed**; the database says `suspended` and `deactivated`.
- Dates only through `@/lib/format` (India time).

## Look

- Build from `@/components/ui` and the classes in `src/app/components.css`, which are the approved wireframes. Copy the markup of the matching file in `docs/wireframes/`. Use Tailwind only for small spacing.
- Tables are `<table className="rt">`, and each cell needs `data-label`. Add `rt-wide` for more than five columns.
- Must work at 375 px with no sideways scrolling, by keyboard, and with a screen reader. Touch targets are 44 px.

## Database (lead only)

- Every table has RLS. Policies use the helpers in `private`, which check `may_act` first: active, no temporary password, live session.
- `anon` has nothing. `authenticated` has only the columns the matrix lists. `service_role` can read, and writes only through functions.
- `service_role` functions take `p_actor` and check it with `private.check_admin_actor`.
- Insert rules that aren't about permission run as AFTER triggers, so someone who isn't allowed always gets `42501`.
- A change that matters writes to `audit_log` in the same transaction, with no contact details and no message text.
- Statuses: homework `draft → published`; submission `draft → submitted → evaluated` or `resubmit` (then a new version). `is_late` is separate. "Overdue" is worked out when reading.

## Files and tests

- `features/<module>/{queries.ts, actions.ts, components/*.tsx, *.test.ts}`. File names in kebab-case. Named exports, except pages.
- Comments say why, not what.
- Unit tests sit next to the code and need no database. `tests/api` runs against the local Supabase, `supabase/tests` holds pgTAP, `e2e` is Playwright. Only the lead runs those three.
- Only invented people and `example.com` addresses.
