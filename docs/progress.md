# Progress

| Phase | Gate | State | Date |
|---|---|---|---|
| 0. Specs | 0: owner approves scope, wireframes and RLS matrix | Done. Approved by the owner | 14 Dec 2026 |
| 1. Foundation | 1 | **In progress** | Started 14 Dec 2026 |

## Phase 0

| Task | Result |
|---|---|
| 0.1 Repo, scaffold, CI | Type-check, lint, unit test, build and browser smoke test pass on this machine. The CI workflow is written but has never run, because of the GitHub account's billing |
| 0.2 Specs | 16 modules, 257 requirements, each covered by a task. Choices C1-C47 are in `design.md` section 12 |
| 0.3 Permission matrix | 24 tables, 3 buckets, 42 functions, 519 rules. Matches `design.md` in both directions. No SQL exists yet |
| 0.4 Wireframes | 12 screens. Every state checked in Chromium: no sideways scrolling at 375, 768, 1024 and 1280 px; no small buttons or text under 14 px at 375 px |
| 0.5 Copy | 324 texts, WhatsApp templates, emails, interview guide. Hindi needs a native speaker; consent wording needs a lawyer |

## Phase 1

| Task | State |
|---|---|
| 1.1 Schema, RLS, functions | Built. `supabase db reset` runs clean and `supabase db lint` finds nothing. The database side of 2.1 and 3.1 (publish, submit, evaluate, return, chat, files) is built too |
| 1.2 Seed | Built |
| 1.3 Shared app code | Built |
| 1.9 Project skill | Built |
| 1.4 Database tests | Built: 43 files. Ids for functions not built yet are left for their phase |
| 1.5 Sign-in and profile | Built |
| 1.6 Admin users | Built |
| 1.7 Classes and transfers | Built |
| 1.8 Install as an app | Built. Not tried on a real phone |
| 1.10 Independent review | Done. 1 critical, 2 medium and 2 low findings, all fixed. The critical one: guardian phone numbers could be worked out from the API's row estimates |

**The final full check is not finished.** It was stopped on 14 Dec 2026 because this machine ran low on memory. Gate 1 stays open until it passes.

| Check | On the final code (`860873e`) | Before that |
|---|---|---|
| Types, lint, unit tests | Pass (216 tests) | - |
| `pnpm test:api` | Stopped after the database reset | 28 of 28 |
| `pnpm db:lint`, `pnpm db:test`, `pnpm build` | Not run | Pass (3,894 assertions) |
| `pnpm e2e` | Not run | Last full run, before the security fixes: 44 of 48, and the other 4 passed after fixes. Since the security fixes, only the sign-in tests at phone size: 10 of 10 |

**Checked by hand only:** a message sent while its chat is closing is refused and not stored.

**Not built yet, on purpose:** the five `report_…` functions and `erase_content` (4.1), `claim_alert`, `record_alert_result`, `apply_alert_status`, `stuck_alerts` (phase 3), `create_deadline_reminders` (2.6).

**Proven against the real local Auth, Storage and Realtime** (`pnpm test:api`):

- The trigger on `auth.users` blocks email and phone changes, and an admin's approval works once (C33, C46).
- A token stops working as soon as its session ends (C44), and a suspended user's very next request gets nothing.
- Live chat reaches only the pair, and holds no text. Someone suspended while connected hears nothing.
- No signed-in user can list, sign or upload a file directly.
- What Auth gives away about existing accounts: see "Accepted risks" in `decisions.md`.

**Still to measure:** what `has_live_session()` costs per query with 500 students (5.x, load test).

## Online (since 14 Dec 2026)

| What | Where |
|---|---|
| Code | Private GitHub repo `gengirish/homework-app`, pull request 1 (`phase-1` into `main`) |
| App | https://homework-app-nine-ebon.vercel.app, Vercel project `homework-app`, Mumbai. The owner chose to put Phase 1 in Production. Deployed by hand with `vercel deploy --prod`; pushes don't deploy |
| Database | Supabase `homework-app-preview`, free plan, Mumbai. Invented people only. `seed.sql` was not run there |
| Test accounts | Random passwords in `.env.hosted-accounts.local` in the main checkout (git ignores it) |

- **These are the project owner's own accounts.** D12 proposes that the client owns them, so they may have to move before real data goes in.
- **CI has never run.** GitHub refuses to start jobs until the account's billing is fixed.
- **Invite and reset emails don't work online yet.** The free plan refuses our email templates without our own mail sender (D11). Use temporary passwords until then.
- **Applying settings:** `supabase config push` fails because of those templates. Until a mail sender exists, push a copy of `config.toml` without the three `[auth.email.template.*]` blocks.

**Proven online:** all seven migrations apply; the linter finds nothing; the security advisor has no errors (its warnings are the functions people are meant to call and the 24-hour email links). Sign-up is refused. Row estimates are refused. A password change that skips our server is refused. A token stops working at sign-out. Teachers see only their students and no contact details. Admin, teacher, student and suspended student each land on the right page at phone size.

**Found online:** when the network fails during sign-in, the app says "Something went wrong on our side". It should say to check the connection. Fix in phase 2.

## To set on the hosted project (not in `config.toml`)

- Turn on Auth "IP address forwarding". Without it, the whole school shares one sign-in limit (30 tries in 5 minutes).
- Copy the three email templates (needs our own mail sender). The link lifetime and sign-up settings are done.
- Turn off Realtime "Allow public access". Leave only `public` among the exposed schemas.

## To prove on the hosted project (the first two at gate 1, file links at gates 2 and 4)

- Changing a login email, or turning an account back on, ends the old sessions there too.
- Auth never re-hashes a password at sign-in. The password trigger would refuse that, and the person couldn't sign in. Normal sign-ins work.
- A file link really stops working after 60 seconds, with Supabase's cache in between (C31).

## This machine

- Docker 29.3.1 answers. About 2.4 GB of 15.8 GB RAM was free with the usual apps open, so run local Supabase with only the services needed.
- Playwright tests use port 3100.
