# Homework App: multi-agent build plan

Source: `Teacher–Student Homework App — Build Plan.pdf` (Rakesh, 12 Dec 2026).
For: Claude Code. The main session is the **lead**; it delegates to subagents as set out below.

This is the client's own separate app, built from scratch (decided 13 Dec 2026). Don't copy code from, or connect to, any other project on this machine.

## How to use this plan

1. The decisions in section 2 are set to defaults. Confirm D1, D4 and D12 with the client before phase 1.
2. Start a **new session for each phase** and paste that phase's kickoff prompt. The lead needs only sections 1–5 and the current phase.
3. Don't start a phase until the previous gate has passed. Record each gate result in `docs/progress.md`, so the next session knows where things stand.

The PDF numbers its phases 1–6 in one place and 0–5 in another. This plan uses 0–5.

| Phase | Weeks | Result | Gate |
|---|---|---|---|
| 0. Specs | 1 | Specs, RLS matrix, wireframes, repo | **You** sign off scope and wireframes |
| 1. Foundation | 2 | Full schema with RLS, login, admin users and allocation | RLS test suite passes |
| 2. Homework loop | 3–4 | Publish → student uploads → locked submission | Loop passes end to end in Playwright |
| 3. Evaluation, chat, alerts | 5 | Marks, resubmission, chat, WhatsApp, notifications | Full six-step loop passes |
| 4. Admin and hardening | 6 | Moderation, reports, settings, reviews | No open permission findings |
| 5. Pilot and launch | 7 | One-class pilot, then launch | **You** approve launch |

Meta business verification runs alongside phases 0–3 and only a person can do it. Start it on day 1.

---

## 1. Product rules that must never break

Put these in the project `CLAUDE.md` word for word.

1. A teacher can read or write data only for students currently assigned to them. The database enforces this with RLS, not the screens.
2. Teachers never see a student's phone, email or address, through any table, view, API response, error message or export.
3. Only admins create accounts. There is no self sign-up.
4. A submitted version is locked. Changes need a new version, opened by the teacher returning the work.
5. Submission time comes from the database clock, never from the browser.
6. Only an admin can hide or delete a chat message, and the original stays in `audit_log`.
7. Files are never public. Check access first, then issue a short-lived signed URL.
8. A suspended or deactivated user loses access at once, even with a valid session token.

**Out of scope:** PDF annotation, calls, voice notes, exams, plagiarism checks, attendance, timetable, fees, parent accounts, multi-school, app-store listing, data migration.

---

## 2. Decisions needed from you or the client

**Status, 13 Dec 2026:** the project owner accepted the defaults. `docs/decisions.md` has the full wording and takes priority over this table. D12 is a newer proposal that the owner has not accepted yet. Confirm D1, D4 and D12 with the client before phase 1, because they are the most expensive to change.

| # | Question | Needed by | Default |
|---|---|---|---|
| D1 | **Do all students have their own email?** Login is email + password, and each email can belong to only one account, so siblings can't share a parent's. *(Not in the PDF.)* | **Phase 1** | One unique email each; siblings use plus-addresses (`parent+riya@example.com`) |
| D2 | Is a "group" made by the teacher or the admin? | **Phase 1** | Teacher makes it from their assigned students |
| D3 | Grades: fixed scale or free text? | **Phase 1** | Free text (max 10 characters) beside numeric marks |
| D4 | **When a student changes teacher, what does each teacher see?** *(Not in the PDF.)* | **Phase 1** | Old teacher loses access at once. Admin can reassign homework to the new teacher |
| D5 | How long are messages and files kept, and who approves erasure? | Phase 4 | Keep everything; only an admin can erase |
| D6 | Whose phone gets the WhatsApp alert: student or guardian? *(Not in the PDF.)* | Phase 3 | Guardian's, with recorded consent |
| D7 | Does the school have a WhatsApp Business number and verified Meta account? | Day 1 | No; start verification |
| D8 | How many students and teachers, at launch and in year one? | Phase 1 | 500 students, 30 teachers (a placeholder for sizing) |
| D9 | Custom domain? Who pays Supabase, Vercel and Meta? | Phase 5 | Vercel subdomain for the pilot |
| D10 | Is the Android APK needed for the pilot? | Phase 5 | No |
| D11 | Which email sender for invites and password resets? | Phase 1 | Resend, through Supabase custom SMTP |
| D12 | **Whose name are the accounts in?** *(Not in the PDF.)* | **Phase 0** | Proposed: the client owns the accounts and data, and gives you admin access |

---

## 3. Changes to the PDF's design

Building the PDF's data model exactly as written would break some of its own requirements. Apply these changes in phase 1.

| Gap in the PDF | What to build |
|---|---|
| `profiles` is "own row; admin all", so teachers couldn't see student names, nor students their teacher's | Assigned pairs can also read each other's `profiles` row. That table must never hold contact details |
| `homework_targets` uses `group_id`, but there is no groups table | Add `groups` and `group_members` |
| There is no record of who received a homework, so overdue lists, reports and alerts have no fixed list | Add `homework_recipients`, filled at publish |
| `late` is a status, so it is lost once work is evaluated and the late report is wrong | Status is `draft`, `submitted`, `evaluated` or `resubmit`; lateness is a separate `is_late` column |
| "Student reads once published" has nothing to check | Add `evaluations.published_at`; also `homework.published_at` and `homework.max_marks` |
| "Overdue" would need a job to keep it current | Work it out at read time from deadline and submission. The scheduled job only sends reminders |
| RLS hides rows, not columns, so a hidden message's text could still reach the pair | Pair policy excludes hidden rows. The UI shows "Message removed" from a function that returns no text |
| Supabase checks policies when a signed **upload** URL is created, not when it is used, so a URL obtained earlier could be used after submitting | Use a new unique path for each file, with no overwriting. `submit_submission` checks every file exists and records its details; later uploads are never linked |
| Bucket MIME limits can't be relied on to prove what a file really is | On submit, the server checks the file's first bytes against PDF, JPG and PNG signatures |
| `whatsapp_log` has no state before "sent" | Add `queued`, `read`, `error_code` and `attempts`; unique on (`homework_id`, `student_id`, `template`) |
| Permission tests arrive in week 6 | Write them in phase 1 and run them on every PR |

**Beta services:** Vercel Queues and Vercel Schedules are both in beta. Publishing therefore writes `queued` rows to `whatsapp_log` first, and a sweep re-sends any that get stuck. If either service causes trouble, switch to Supabase `pg_cron` without changing the schema.

---

## 4. Architecture

**Detailed design:** `.kiro/specs/homework-app/design.md`. Where it differs from this section, it wins.

**Stack:** Next.js 16 (App Router, `proxy.ts`), TypeScript strict, Tailwind 4, our own components from the approved wireframes (F1), Supabase (Auth, Postgres, Storage, Realtime), Vercel, pnpm, Vitest, Playwright, pgTAP. Look up library APIs in Context7 before writing code that uses them.

**Region:** Put Supabase and Vercel Functions in Mumbai, if the chosen plans offer it. The users are in India and the data is about minors.

```
src/
  app/(auth)/  app/admin/  app/teacher/  app/student/  app/api/
  features/<module>/    actions.ts, queries.ts, components/, *.test.ts
  lib/contracts/        Zod schemas and shared types (lead only)
  lib/supabase/         server.ts, client.ts, proxy.ts, admin.ts
  components/ui/        Shared components (lead only)
supabase/
  migrations/  tests/  seed.sql
e2e/
docs/                   rls-matrix.md, decisions.md, progress.md, wireframes/
.kiro/specs/homework-app/   requirements.md, design.md, tasks.md
```

**Data access**
- Normal queries use the signed-in user's Supabase client, so RLS applies.
- `lib/supabase/admin.ts` uses the secret key and bypasses RLS. Only four places may import it: account creation and status changes, the WhatsApp worker and webhook, scheduled jobs, and the server file module in `features/files`. Add an ESLint rule that blocks it everywhere else.
- State changes that must be all-or-nothing are Postgres functions: `publish_homework`, `submit_submission`, `publish_evaluation`, `return_submission`, `hide_message`, `transfer_student`. Each one checks the caller's role and assignment.
- Policies share helper functions in a `private` schema: `is_active()`, `is_admin()`, `teaches(student, subject)`. Every policy starts with `is_active()`.

**Files:** The browser uploads straight to Supabase Storage with a signed link, not through a Vercel Function. Signed-in users have no Storage policies: with ordinary read access, a user could sign their own link with any lifetime, and it would outlive a transfer or suspension. The server file module signs 60-second links after the database has approved the user. Paths are in `design.md` section 5.1.

**Chat:** Use Realtime Broadcast on private channels, sent by a database trigger. The broadcast carries only the message id and event type; the client then fetches the message through RLS.

**Service worker:** Cache the app shell only, with our own rules; library defaults often cache pages and API responses. Never cache signed-in pages, API responses or signed URLs, because families share phones.

**Environment variables:** `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY`, `WHATSAPP_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID`, `WHATSAPP_APP_SECRET`, `WHATSAPP_VERIFY_TOKEN`, `WHATSAPP_GRAPH_VERSION`, `APP_URL`. Task 3.4 adds a key for the email fallback and task 4.8 the Turnstile keys.

---

## 5. Agent team and working rules

| Role | Agent | Does | Never does |
|---|---|---|---|
| **Lead** | Main session | Contracts, migrations, RLS, briefs, merges, commits, gates | Hand off RLS design |
| **Builder** | `builder` (Sonnet), worktree isolation | One module from a full brief | Commit, push, deploy, migrate, or edit shared files |
| **Planner** | `general-purpose` | Specs and the RLS matrix, written straight to the one document it owns | Write code |
| **Searcher** | `Explore` | Read-only sweeps, such as "find every use of the admin client" | Judge security |
| **Reviewer** | New `general-purpose` agent | Tries to break the permission rules | Fix what it finds |

**Rules**
1. **Contracts first.** Before any parallel work, the lead commits the Zod schemas, function signatures and generated database types that the builders need.
2. **One owner per file.** Builders edit only the paths in their brief. These are lead only: `package.json`, the lockfile, `vercel.json`, `supabase/migrations/`, `src/lib/contracts/`, `src/lib/supabase/`, `src/components/ui/`, and the layouts and navigation. A builder that needs a change there asks for it in its report.
3. **Four builders at most** at one time. Don't use `fork`.
4. **One local database.** All worktrees share one local Supabase. Builders run type-check, lint and unit tests; only the lead resets the database and runs pgTAP and Playwright, after merging.
5. **Merge one branch at a time,** running the full checks after each. Open one PR per task.
6. **Independent review.** Give reviewers the code and the rules, not the lead's opinion of them.
7. **Two failures, then stop.** If a builder fails the same task twice, the lead takes it over.
8. **Stay in this repo.** Don't read, copy from or edit other projects on this machine, or use their keys. Open-source packages are fine.
9. **Ask a person first** before anything that touches production, costs money, sends a real email or WhatsApp message, or deletes data.

**Full check (lead):**
```bash
pnpm typecheck && pnpm lint && pnpm test && supabase db reset && supabase test db && pnpm build && pnpm e2e
```

**Builder brief template**
```
TASK <id>: <one sentence>
READ FIRST: CLAUDE.md, docs/rls-matrix.md, src/lib/contracts/<file>, docs/wireframes/<screen>
YOU OWN: <paths>. Do not edit anything else.
USE: <contract types and database functions to call>
BUILD: <behaviour, including empty, loading, error and no-permission states>
DONE WHEN: <checks from the task row>
RUN: pnpm typecheck && pnpm lint && pnpm test <path>
REPORT: files changed, check results, assumptions, changes needed in shared files
```

---

## 6. Phases

### Phase 0: Specs (week 1)

**For you:** confirm D1, D4 and D12 with the client; start verification of the school's own Meta account; have the Supabase, Vercel and GitHub accounts created in the name agreed under D12, with access for you; show the wireframes to one teacher and two students.

| ID | Task | Agent | After | Done when |
|---|---|---|---|---|
| 0.1 | Create the git repo, Next.js scaffold, `CLAUDE.md` (sections 1 and 5) and CI | Lead | – | CI passes on an empty app |
| 0.2 | Write `requirements.md`, `design.md` and `tasks.md`; every PDF module has testable acceptance criteria | Planner | – | All 16 modules covered |
| 0.3 | Write `docs/rls-matrix.md`: each table and bucket × admin, assigned teacher, other teacher, owner student, other student, suspended user, signed out × select, insert, update, delete | Planner | – | No blank cells |
| 0.4 | Wireframe the 12 screens below as static HTML in `docs/wireframes/`, phone-first | Builder | 0.1 | Each opens at 375 px and desktop width |
| 0.5 | Write the WhatsApp template text, empty-state copy and a short interview guide | Builder | 0.1 | Template has subject, deadline and link |

Run 0.2 and 0.3 together, then 0.4 and 0.5 together.

**The 12 screens** (proposed; the PDF gives the number but not the list): login and reset · admin users · admin classes and allocation · admin chat moderation · admin reports · teacher homework list · teacher create homework · teacher submission list · teacher evaluation · student dashboard · student homework, submission and result · chat.

**Gate 0:** you approve the scope, the wireframes and the RLS matrix.

**Kickoff prompt**
```
Read PLAN.md sections 1-5 and Phase 0. You are the lead. The decisions are in
docs/decisions.md; build to them. Run tasks 0.1-0.5 with the agents named in the table,
then show me the wireframes, RLS matrix and open decisions for Gate 0. Do not start Phase 1.
```

### Phase 1: Foundation (week 2)

| ID | Task | Agent | Owns | After | Done when |
|---|---|---|---|---|---|
| 1.1 | All tables, enums, indexes, helper functions, RLS, audit triggers and private buckets, including the section 3 changes | Lead | `supabase/migrations/` | Gate 0 | `supabase db reset` runs clean |
| 1.2 | Seed: 1 admin, 2 teachers, 4 students, 2 classes, one unassigned student, one suspended and one deactivated user | Lead | `supabase/seed.sql` | 1.1 | Every matrix column has a user |
| 1.3 | Supabase clients, `proxy.ts`, role-based layouts, contracts and types, ESLint rule | Lead | shared files | 1.1 | Each role reaches only its own area |
| 1.4 | pgTAP tests written from the **matrix**, without reading the policies | Builder | `supabase/tests/` | 1.2 | Every matrix cell has a test |
| 1.5 | Login, logout, accept invite, forced change of temporary password, reset password, profile | Builder | `features/auth`, `app/(auth)` | 1.3 | No sign-up route; reset works locally |
| 1.6 | Admin users: create, invite (including plus-addresses), temporary password, edit, suspend, deactivate, contacts and consent | Builder | `features/users`, `app/admin/users` | 1.3 | Suspending blocks the next request |
| 1.7 | Classes, sections, subjects, assignments, transfers | Builder | `features/allocation`, `app/admin/classes` | 1.3 | Transfer follows D4 |
| 1.8 | Web manifest, icons, app-shell service worker, install prompt with iPhone steps | Builder | `public/`, `features/pwa`, `app/manifest.ts`, `app/icons` | 1.3 | Installs on Android, iPhone and desktop; after logout, the service worker's cache holds no page, API response or file from the last user |
| 1.9 | Project skill `.claude/skills/homework-app-conventions/`: RLS patterns, file naming, statuses, audit rules | Lead | that folder | 1.1 | Added to the builder brief's reading list |
| 1.10 | Attack the schema and policies | Reviewer | read-only | 1.4 | Findings fixed and tested |

The lead does 1.1, 1.2, 1.3 and 1.9 first. Then run 1.4 to 1.7 together, then 1.8 and 1.10.

**Gate 1:** pgTAP passes for the whole matrix; Supabase's database linter (`supabase db lint`) and the dashboard Security Advisor show no unresolved errors; a Vercel preview works for all three roles.

**Kickoff prompt**
```
Read PLAN.md sections 1-5 and Phase 1, plus docs/decisions.md, docs/rls-matrix.md and docs/progress.md.
You are the lead. Do 1.1-1.3 and 1.9 yourself and commit them before starting any builder. Then run the builders
in worktrees as described. The 1.4 builder must work from the matrix, not the policies. Ask me before
creating a paid Supabase or Vercel resource. Stop at Gate 1 and report test results.
```

### Phase 2: Homework loop (weeks 3–4)

| ID | Task | Agent | Owns | After | Done when |
|---|---|---|---|---|---|
| 2.1 | `publish_homework` and `submit_submission`, with contracts and pgTAP tests | Lead | shared files | Gate 1 | Submitting twice, or after locking, fails |
| 2.2 | File library: signed upload and download, image compression, type check | Builder | `features/files` | 2.1 | A disguised `.exe` is rejected |
| 2.3 | Teacher: groups, create, edit draft, choose class, group or student, publish | Builder | `features/homework`, `app/teacher/homework` | 2.2 | Can't target an unassigned student |
| 2.4 | Student dashboard: new, upcoming, overdue, submitted, evaluated | Builder | `features/dashboard`, `app/student/page.tsx` | 2.1 | Correct around midnight in India time |
| 2.5 | Student homework page: open PDF, add and review files, submit | Builder | `features/submissions`, `app/student/homework` | 2.2 | Shows server time; read-only afterwards |
| 2.6 | Deadline reminder job | Builder | `features/reminders`, `app/api/jobs` | 2.1 | Running it twice notifies once |
| 2.7 | Playwright tests for the loop | Builder | `e2e/homework.spec.ts` | 2.3, 2.5 | Passes on phone and desktop sizes |
| 2.8 | List every database and storage call; flag any that bypass RLS | Searcher | read-only | 2.5 | Only the four allowed uses remain |

Run 2.2, 2.4 and 2.6 together, then 2.3 and 2.5, then 2.7 and 2.8.

Test with real phone photos, including iPhone HEIC. Only PDF, JPG and PNG are allowed, so convert HEIC or show a clear message.

**Gate 2:** a teacher publishes and a student submits on a real phone using the preview; a file link stops working after it expires; all earlier tests still pass.

**Kickoff prompt**
```
Read PLAN.md sections 1-5 and Phase 2, plus docs/decisions.md and docs/progress.md. You are the lead.
Finish and commit 2.1 first, then run the builders in the order given. Merge one branch at a time with the
full check after each. Stop at Gate 2 and give me the preview link and a phone test checklist.
```

### Phase 3: Evaluation, chat, alerts (week 5)

This is the busiest week. The four modules don't depend on each other, so they run in parallel once 3.1 is done.

| ID | Task | Agent | Owns | After | Done when |
|---|---|---|---|---|---|
| 3.1 | `publish_evaluation`, `return_submission`, chat triggers, channel policies, notification triggers, contracts, tests | Lead | shared files | Gate 2 | pgTAP covers each |
| 3.2 | Evaluation: open answers, marks, grade, feedback, publish, or return with new deadline | Builder | `features/evaluation`, `app/teacher/submissions` | 3.1 | Returning opens version 2; version 1 stays unchanged |
| 3.3 | Chat for assigned pairs, with attachments and flagging | Builder | `features/chat`, chat routes | 3.1 | Live in both directions; stops when unassigned |
| 3.4 | WhatsApp: queue worker, delivery webhook, sweep for stuck messages | Builder | `features/whatsapp`, `app/api/whatsapp`, `app/api/queues` | 3.1 | Tested against a fake Meta API |
| 3.5 | In-app notifications: six types, unread count, mark as read | Builder | `features/notifications` | 3.1 | Each event notifies the right person once |
| 3.6 | Playwright test of the full six-step loop | Builder | `e2e/full-loop.spec.ts` | 3.2–3.5 | Passes, including one resubmission |
| 3.7 | Attack chat, the webhook and evaluation access | Reviewer | read-only | 3.3, 3.4 | Findings fixed and tested |

**Extra requirements**
- **Contact flag:** a database trigger checks each message for phone numbers, emails, links and spelled-out numbers, so no client can skip it. It marks the message for review and does not block it. It can't read text inside images.
- **WhatsApp sending:** send only with opt-in and guardian consent. Queue delivery can repeat, so check the log before sending. Make one send attempt per queue delivery, stop after five, and mark the message failed. Never put a phone number in an error message or log.
- **WhatsApp link:** it opens the homework page, which needs login. Never send a signed file URL.
- **Webhook:** verify Meta's signature on the raw request body. Handle each event separately, so one unknown type doesn't discard the rest. Save Meta's failure code and timestamp. Ignore a status that arrives late and would move a message backwards.
- **If Meta approval is late:** ship with in-app and email alerts, and keep WhatsApp behind a setting.

**Gate 3:** the six-step loop passes on the preview, and one real WhatsApp message reaches a test number (or the fallback is recorded in `docs/decisions.md`).

**Kickoff prompt**
```
Read PLAN.md sections 1-5 and Phase 3, plus docs/decisions.md and docs/progress.md. You are the lead.
Commit 3.1 first, then run 3.2-3.5 as four parallel builders in worktrees. Use the fake Meta API in tests,
and ask me before sending any real WhatsApp message. Stop at Gate 3.
```

### Phase 4: Admin and hardening (week 6)

| ID | Task | Agent | Owns | After | Done when |
|---|---|---|---|---|---|
| 4.1 | Report functions, `hide_message`, settings, contracts, tests | Lead | shared files | Gate 3 | Admin only, with tests |
| 4.2 | Moderation, flag queue, audit log, all submission versions (P0, do first) | Builder | `features/moderation`, `app/admin/moderation`, `app/admin/audit` | 4.1 | Hidden text is gone for the pair, kept in audit |
| 4.3 | Five reports with CSV: homework status, late work, performance, teacher evaluation, activity | Builder | `features/reports`, `app/admin/reports` | 4.1 | Totals match the seed; CSV formulas neutralised; Indian-language names open correctly in Excel |
| 4.4 | Settings: templates, file size, file types, general | Builder | `features/settings`, `app/admin/settings` | 4.1 | Server enforces limits |
| 4.5 | Permission-bypass review as every role, through the API rather than the screens | Reviewer | read-only | 4.2–4.4 | Report with steps to reproduce |
| 4.6 | Accessibility review of the 12 screens to WCAG 2.2 AA | Reviewer | read-only | 4.2–4.4 | No blocking issues left |
| 4.7 | Student dashboard speed on a mid-range Android phone | `vercel:performance-optimizer` | read-only | 4.2–4.4 | LCP under 2.5 s on 4G |
| 4.8 | Login protection, rate limits on chat and uploads, security headers | Lead | shared files | 4.2 | Repeated logins are blocked, including direct calls to Supabase |

**Login protection (4.8):** anyone can call Supabase's login endpoint directly, so a limit in our own code isn't enough. Turn on Supabase Auth's CAPTCHA (Turnstile) and its rate limits. If login runs on our server, also turn on Supabase's IP address forwarding; otherwise Supabase counts every login against our server's address.

Run 4.2 to 4.4 together, then 4.5 to 4.7 together. The lead fixes findings and adds a test for each permission issue.

**4.5 must try:** changing ids in URLs and API calls; calling database functions directly; reading contacts through joins and error messages; joining another pair's chat channel; using a signed upload URL after submitting; editing a submitted version; using a token after suspension; reading `audit_log` as a teacher; changing your own role.

**Gate 4:** every attack in 4.5 fails and has an automated test; the full check passes; no critical or high findings are open.

**Kickoff prompt**
```
Read PLAN.md sections 1-5 and Phase 4, plus docs/decisions.md and docs/progress.md. You are the lead.
Build 4.1-4.4, then run 4.5-4.7 with fresh agents; give them the product rules and the code, not your own
assessment. Fix the findings, add a test for each permission issue, and report every finding at Gate 4.
```

### Phase 5: Pilot and launch (week 7)

| ID | Task | Who | Done when |
|---|---|---|---|
| 5.1 | Production Supabase, environment variables, backups, rollback plan | `vercel:deployment-expert` drafts, lead runs, **you approve** | A backup restore has been tested |
| 5.2 | Production deploy and smoke test with test accounts | Lead, **you approve** | Full loop works, then test data is removed |
| 5.3 | Admin training guide with screenshots | Builder | Covers every admin task |
| 5.4 | Pilot invites and guardian consent | **You** | Consent recorded before any alert |
| 5.5 | Pilot with one class for 3–4 days; check logs and failed messages daily | **You** and lead | Issues logged by severity |
| 5.6 | Fix pilot issues, rerun the full check | Lead and builders | No blockers open |
| 5.7 | Optional APK with Bubblewrap (D10) | Builder | Installs and opens without a browser bar |

**Gate 5:** you approve launch. A 3–4 day pilot leaves one or two days for fixes in the same week, so be ready to move the launch into week 8.

**Kickoff prompt**
```
Read PLAN.md sections 1-5 and Phase 5, plus docs/decisions.md and docs/progress.md. You are the lead.
Prepare 5.1 and show me the production checklist and rollback plan. Ask me before every production change
and before sending any message to real people.
```

---

## 7. Setup on this machine (checked 13 Dec 2026)

| Item | State | Action |
|---|---|---|
| Node 22, pnpm, git, GitHub CLI, Supabase CLI, Vercel CLI, Kiro, Java 17 | Installed | None |
| Docker | Installed, but the engine did not respond | Start Docker Desktop; local Supabase needs it |
| Supabase connector (named in the PDF) | Not connected | Use the Supabase CLI, or connect it |
| `frontend-design`, `skill-creator`, `design:*` skills (named in the PDF) | Turned off in your settings | Plan works without them. `ui-ux-pro-max` and `modern-web-guidance` cover the UI work |
| `vercel:ai-architect` (named in the PDF) | Available | Not used; it specialises in AI apps. Task 1.10 covers the review |

## 8. Main risks

| Risk | Response |
|---|---|
| Meta approval is slow | Start on day 1; in-app and email alerts are the fallback |
| A policy gap exposes a student | Matrix before code, tests written separately, two independent reviews |
| Week 5 overruns | Evaluation and notifications come first, then chat, then WhatsApp. If it still overruns, WhatsApp moves to week 6 |
| Erasure requests conflict with the permanent audit log (India's DPDP Act) | Settle D5 with the client, with legal advice, before phase 4 |
| Contact details shared in images, instructions or feedback | The flag covers chat text only. Admins can review the rest; the teacher contract has the non-solicitation clause |
