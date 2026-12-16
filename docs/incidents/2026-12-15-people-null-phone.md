# /admin/people crashed: "We could not load the people" (15 Dec 2026)

## What happened

On production, every load of `/admin/people` failed on the server with
`TypeError: A text for parsing must be a string.` from libphonenumber-js, inside the `rows.map` that draws
the list. The browser only saw React error #441, and the error screen told the admin to check their
connection, which was wrong. A person's own page and their change-login page failed the same way.

## Root cause

- `admin_people()` left-joins `person_contacts`, so a profile with no contacts row comes back with
  `phone`, `login_suffix` and `email` all null.
- The 8 old homework-app profiles on the hosted database have no contacts row. They were made before
  login by mobile number, and they can't be deleted (rule 6). They were deactivated on 15 Dec 2026,
  but they are still in the list.
- `showLogin()` and `splitLogin()` passed the phone straight to `parsePhoneNumberFromString()`. It
  returns `undefined` for text it can't read, but throws on `null`, so one row took down the whole list.
- The generated type for `admin_people` says `phone: string`. Supabase's type generator doesn't mark the
  columns of a function's result as nullable, so TypeScript never warned.
- The error screen's wording was hardcoded in `ErrorPanel` and blamed the connection for every error on
  a titled screen.

## Fix (branch `fix/people-null-phone-crash`)

- `src/lib/phone.ts`: `displayPhone(value: unknown)` returns "—" for anything that isn't a non-empty string,
  and `toE164(value: unknown)` returns the number or null. Neither can throw. `showLogin` and `splitLogin` use them.
- `src/lib/contracts/people.ts`: `PersonRow` now comes from a Zod schema, `personRow`, with `phone`,
  `login_suffix` and `email` nullable. A contact field that isn't text becomes null.
- `src/features/users/queries.ts`: `getPeople()` checks each row on its own (`readPeople`). A row with no
  usable phone is kept and shows "—". A row that can't be read at all is left out. One server warning
  gives the counts only, and never an id, phone or email (rule 2).
- `ErrorPanel` mentions the connection only when the browser is offline. Otherwise a screen that can't
  load says "Something went wrong on our side. Nothing was changed. Try again, and if it keeps happening,
  contact support." (`err.load_failed`).
- Tests: `src/lib/phone.test.ts`, `src/features/users/{queries,format}.test.ts`,
  `src/app/admin/people/page.test.tsx` (the People page with a mixed dataset; it fails with the
  production error on the old code), and a new case in `error-panel.test.tsx`.

## Finding the rows (read only)

Returns ids and the problem, never a phone or a name. Run it with the read-only SQL editor or
`supabase db query --linked --project-ref <ref>`.

```sql
select p.id, p.role, p.status, p.is_lead, p.created_at,
       case when c.person_id is null then 'no contacts row'
            when c.phone is null then 'null phone'
            when c.phone !~ '^\+[1-9][0-9]{7,14}$' then 'not E.164'
       end as problem
from public.profiles p
left join public.person_contacts c on c.person_id = p.id
where c.person_id is null or c.phone is null or c.phone !~ '^\+[1-9][0-9]{7,14}$'
order by p.created_at;
```

Expected on hosted, 15 Dec 2026: 8 rows, all `no contacts row` and `deactivated`. The other two problems
can't happen while the column's check is in place.

## Data hardening: `supabase/migrations/20261216201200_profiles_have_contacts.sql`

`person_contacts.phone` is already `NOT NULL` with an E.164 check, so the hardening that was missing is
"every profile that isn't deactivated has a contacts row". The migration adds a deferred constraint trigger
for that (`contacts_required` at commit), on inserting a profile, on changing its status, and on changing
a contacts row's `person_id`. It refuses to run while any active or suspended profile has no contacts row.

**Applied to hosted on 16 Dec 2026** with `supabase db push`, on the owner's instruction, before any local
run or pgTAP test. Before the push, the read-only query found 8 profiles without contacts, all deactivated
(1 admin, 2 teachers, 5 students), and the hosted and local migration histories matched. Afterwards both
triggers and the function were present, the migration was recorded on hosted, the 8 profiles were
unchanged, and `supabase db lint` on hosted found nothing.

Still to do:

1. Merge this branch to main soon. Until then hosted has a migration that main doesn't, and a
   `supabase db push` from main stops with "Remote migration versions not found in local migrations directory".
2. Add its pgTAP tests to `supabase/tests/010_profiles.test.sql` and raise that file's `plan()` count to match:
   - a profile inserted with no contacts row is refused with `E:P0001:contacts_required` (model it on
     `G-profiles-06`: `t.mkauth`, then the insert as `su`);
   - reactivating a deactivated profile with no contacts row is refused the same way.
3. Map `contacts_required` in `errorKeys` (`src/lib/contracts/result.ts`). An admin reaches it by
   reactivating one of the 8 old profiles, and sees the generic error until then.
4. Run the full check locally (`pnpm db:reset` applies the migration, `pnpm db:test` runs the new tests).

The 8 old profiles stay in the People list with "—" for the phone. Leaving them that way is fine: they are
deactivated and can't sign in.
