# Progress

| Phase | Gate | State | Date |
|---|---|---|---|
| 0. Specs | 0: owner approves scope, wireframes and RLS matrix | Done. Approved by the owner | 14 Dec 2026 |
| 1. Foundation | 1 | Done. The three gate conditions are met. CI has still never run (GitHub billing) | 14 Dec 2026 |
| 2. Homework loop | 2 | **In progress** on the `phase-2` branch | Started 14 Dec 2026 |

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

**Final full check, 14 Dec 2026, on `21c71a3`** (the last Phase 1 code plus the Phase 2 contracts and reminder job): types, lint, 241 unit tests, 28 API tests, 3,918 database assertions, build, and 50 browser tests at phone and desktop size all pass.

**Checked by hand only:** a message sent while its chat is closing is refused and not stored.

**Not built yet, on purpose:** the five `report_…` functions and `erase_content` (4.1), `claim_alert`, `record_alert_result`, `apply_alert_status`, `stuck_alerts` (phase 3).

**Proven against the real local Auth, Storage and Realtime** (`pnpm test:api`):

- The trigger on `auth.users` blocks email and phone changes, and an admin's approval works once (C33, C46).
- A token stops working as soon as its session ends (C44), and a suspended user's very next request gets nothing.
- Live chat reaches only the pair, and holds no text. Someone suspended while connected hears nothing.
- No signed-in user can list, sign or upload a file directly.
- What Auth gives away about existing accounts: see "Accepted risks" in `decisions.md`.

**Still to measure:** what `has_live_session()` costs per query with 500 students (5.x, load test).

## Phase 2

| Task | State |
|---|---|
| 2.1 Contracts and database functions | Built |
| 2.2 File library | Built: uploads go straight to Storage, the server checks the stored file, links live 60 seconds |
| 2.4 Student dashboard | Built. "Overdue" is decided by the database's clock |
| 2.3 Teacher's homework and groups | Built: list, drafts, groups, choosing who gets it, publishing, deleting a draft |
| 2.5 Student's homework page | Built: open the PDF, add and check pages, hand in once, then read only |
| 2.6 Deadline reminders | Built by the lead: only a few lines were left. **To prove on Vercel:** that the hourly schedule in `vercel.json` reaches the route, and that the route has no public address there |
| 2.7 Browser tests of the loop | Built: `e2e/homework.spec.ts`, five tests at phone and desktop size |
| 2.8 Calls that bypass RLS, and an independent review | Done. The secret key is used only for accounts, files and the reminder job, as `design.md` 5.3 allows. The review found one serious hole, now closed: see below |
| Message when the connection drops | Fixed: it says to check the connection, instead of blaming our side |

**What the review found (14 Dec 2026)**

| Finding | What was done |
|---|---|
| **High.** After handing in, a student could still change the file for up to 2 hours, by using the old upload link as a "resumable" upload. Shown on the local Storage | Each upload is moved out of reach of its link before it is checked, and the database links only moved files (C48). Tested against the real Storage |
| A small packed file, or a PNG with thousands of tiny chunks, could use up the server's memory or time | The server reads no more than the recorded size, refuses packed files, and limits the chunks |
| No limit on how often a file is checked, or on uploads in a day | 60 checks in 10 minutes and 150 uploads in a day, for each person |
| Location data in unusual parts of a photo | Comments, other programs' blocks, place fields and unknown PNG chunks are now checked too |
| Leftover files are never deleted | **Still open.** The sweep is part of 3.4. It must be running before real students use the app |
| The reminder job doesn't check who calls it | **To prove on Vercel** (see 2.6). A stranger could only start the job early: it returns nothing, and a second run adds nothing |

**Added to the database in phase 2** (four migrations, not yet on the hosted project):

- `save_homework`: a draft and its targets are saved in one step. Before, a draft that named a student who had since left the teacher could never be published, because the teacher couldn't see or remove that target.
- `count_homework_audience`, `my_students`, `my_homework_counts`: facts a teacher's screen can't work out alone, or would get wrong past the API's limit of 1,000 rows.
- `create_deadline_reminders`: the hourly job.
- `count_file_check`, a daily upload limit, and kept files (C48).

**Texts to move:** some short texts on the homework screens are written in the code instead of `docs/copy/ui-copy.md`. Move them before the copy review.

**Last full check, 14 Dec 2026, on `ab82343`** (all of Phase 2): types, lint, 496 unit tests, 34 API tests, 4,006 database assertions, build, and 60 browser tests at phone and desktop size all pass.

**Next:** gate 2. Put the four migrations and the app online, then follow `docs/gate-2-phone-test.md`.

**Proven against the real local Storage:** an upload link can't change a linked file, whichever way it is used; a disguised program and a long cache time are refused.

**Still to prove at gate 2:** a 60-second link really expires on the hosted project; iPhone HEIC photos, compressing and opening files on real phones; the reminder schedule on Vercel.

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
