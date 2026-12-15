# Tasks: homework app

> **Superseded on 15 Dec 2026.** The client changed the product to a group messaging app (see `PLAN.md` and `docs/decisions.md`). Do not build from this file. It is kept for reference until phase A rewrites it.

Status: draft for Gate 0, 13 Dec 2026. Read with `requirements.md` and `design.md`.

Task ids, agents, owned paths, order and "Done when" are copied word for word from `PLAN.md` section 6. If they ever differ, `PLAN.md` wins. Two columns are added: **Requirements** (what the task must satisfy or prove) and **Spec note**.

- A requirement can appear in several tasks: the one that builds the rule, the one that builds its screen, and the ones that test it.
- A task is done when its "Done when" holds **and** its requirements pass.
- Gates are people's decisions and are described in `PLAN.md`.

## Phase 0: Specs (week 1)

| ID | Task | Agent | After | Done when | Requirements | Spec note |
|---|---|---|---|---|---|---|
| 0.1 | Create the git repo, Next.js scaffold, `CLAUDE.md` (sections 1 and 5) and CI | Lead | – | CI passes on an empty app | R17.2 | CI that later runs the matrix tests |
| 0.2 | Write `requirements.md`, `design.md` and `tasks.md`; every PDF module has testable acceptance criteria | Planner | – | All 16 modules covered | – | Produces these three files |
| 0.3 | Write `docs/rls-matrix.md`: each table and bucket × admin, assigned teacher, other teacher, owner student, other student, suspended user, signed out × select, insert, update, delete | Planner | – | No blank cells | R17.1, R17.2 | Must also cover `message_flags`, `private.rate_events` and "no Storage policies for users" (C1, C23) |
| 0.4 | Wireframe the 12 screens below as static HTML in `docs/wireframes/`, phone-first | Builder | 0.1 | Each opens at 375 px and desktop width | R16.7, R17.7 | First check of width and accessibility |
| 0.5 | Write the WhatsApp template text, empty-state copy and a short interview guide | Builder | 0.1 | Template has subject, deadline and link | R5.9, R11.9, R12.4 | Texts only; built later |

**Order.** Run 0.2 and 0.3 together, then 0.4 and 0.5 together.

**Gate 0:** you approve the scope, the wireframes and the RLS matrix.

## Phase 1: Foundation (week 2)

| ID | Task | Agent | Owns | After | Done when | Requirements | Spec note |
|---|---|---|---|---|---|---|---|
| 1.1 | All tables, enums, indexes, helper functions, RLS, audit triggers and private buckets, including the section 3 changes | Lead | `supabase/migrations/` | Gate 0 | `supabase db reset` runs clean | R1.5, R1.13, R1.15, R1.16, R2.8, R2.9, R2.10, R2.11, R2.12, R2.13, R2.14, R2.16, R2.18, R2.19, R3.1, R3.2, R3.3, R3.4, R3.5, R3.6, R3.7, R3.8, R3.9, R3.12, R3.13, R3.14, R3.15, R3.16, R3.17, R3.18, R3.19, R3.20, R4.4, R4.5, R4.14, R4.18, R4.20, R4.21, R4.22, R6.14, R8.2, R8.3, R8.5, R8.6, R9.8, R9.17, R10.8, R10.9, R10.10, R10.13, R10.14, R13.7, R17.1, R17.2, R17.3, R17.6, R17.19 | Schema, policies, audit triggers. Also the allocation functions and account functions in `design.md` section 7, and the trigger that closes chats (section 4.2). **Prove the email trigger on `auth.users` here** (section 7.4), including what a user sees for an address that is taken |
| 1.2 | Seed: 1 admin, 2 teachers, 4 students, 2 classes, one unassigned student, one suspended and one deactivated user | Lead | `supabase/seed.sql` | 1.1 | Every matrix column has a user | R17.2 | – |
| 1.3 | Supabase clients, `proxy.ts`, role-based layouts, contracts and types, ESLint rule | Lead | shared files | 1.1 | Each role reaches only its own area | R1.12, R17.3, R17.4, R17.5 | The lint rule allows the four modules in `design.md` section 5.3 |
| 1.4 | pgTAP tests written from the **matrix**, without reading the policies | Builder | `supabase/tests/` | 1.2 | Every matrix cell has a test | R1.5, R1.13, R1.15, R1.16, R2.8, R2.9, R2.14, R2.15, R2.18, R2.19, R3.7, R3.15, R3.17, R3.19, R3.20, R4.20, R4.21, R4.22, R6.14, R8.5, R9.4, R9.8, R9.17, R10.8, R10.9, R10.14, R12.15, R13.6, R13.12, R15.7, R17.1, R17.2, R17.6, R17.19 | – |
| 1.5 | Login, logout, accept invite, forced change of temporary password, reset password, profile | Builder | `features/auth`, `app/(auth)` | 1.3 | No sign-up route; reset works locally | R1.1, R1.2, R1.3, R1.4, R1.5, R1.6, R1.7, R1.8, R1.9, R1.10, R1.11, R1.12, R1.15, R1.16, R16.7, R17.7 | R1.14 is task 4.8 |
| 1.6 | Admin users: create, invite (including plus-addresses), temporary password, edit, suspend, deactivate, contacts and consent | Builder | `features/users`, `app/admin/users` | 1.3 | Suspending blocks the next request | R2.1, R2.2, R2.3, R2.4, R2.5, R2.6, R2.7, R2.8, R2.9, R2.10, R2.11, R2.12, R2.13, R2.14, R2.15, R2.16, R2.17, R2.18, R10.13, R16.7, R17.7 | – |
| 1.7 | Classes, sections, subjects, assignments, transfers | Builder | `features/allocation`, `app/admin/classes` | 1.3 | Transfer follows D4 | R3.1, R3.2, R3.3, R3.4, R3.5, R3.6, R3.7, R3.8, R3.9, R3.10, R3.11, R3.12, R3.13, R3.14, R3.15, R3.16, R3.17, R3.18, R3.19, R16.7, R17.7 | R3.9 to R3.11 and R3.16 can be shown fully only once homework exists: retest in 2.7. When changing how one teacher is assigned, add the new assignment before ending the old one, or their chats close (C12) |
| 1.8 | Web manifest, icons, app-shell service worker, install prompt with iPhone steps | Builder | `public/`, `features/pwa`, `app/manifest.ts`, `app/icons` | 1.3 | Installs on Android, iPhone and desktop; after logout, the service worker's cache holds no page, API response or file from the last user | R16.1, R16.2, R16.3, R16.4, R16.5, R16.6, R16.7 | R16.8 is task 5.7 |
| 1.9 | Project skill `.claude/skills/homework-app-conventions/`: RLS patterns, file naming, statuses, audit rules | Lead | that folder | 1.1 | Added to the builder brief's reading list | R17.1, R17.2, R17.3, R17.4, R17.5 | – |
| 1.10 | Attack the schema and policies | Reviewer | read-only | 1.4 | Findings fixed and tested | R1.4, R1.5, R1.13, R1.15, R1.16, R2.8, R2.14, R2.15, R3.7, R3.15, R10.14, R17.1, R17.2, R17.6 | – |

**Order.** The lead does 1.1, 1.2, 1.3 and 1.9 first. Then run 1.4 to 1.7 together, then 1.8 and 1.10.

**Gate 1:** pgTAP passes for the whole matrix; Supabase's database linter (`supabase db lint`) and the dashboard Security Advisor show no unresolved errors; a Vercel preview works for all three roles.

## Phase 2: Homework loop (weeks 3–4)

| ID | Task | Agent | Owns | After | Done when | Requirements | Spec note |
|---|---|---|---|---|---|---|---|
| 2.1 | `publish_homework` and `submit_submission`, with contracts and pgTAP tests | Lead | shared files | Gate 1 | Submitting twice, or after locking, fails | R4.7, R4.8, R4.9, R4.10, R4.11, R4.12, R4.13, R4.14, R4.15, R6.1, R6.9, R6.10, R6.11, R6.12, R6.13, R6.16, R6.17, R6.18, R6.19, R6.20, R8.2, R8.3, R12.1, R12.2, R12.3, R12.18, R13.1, R13.3, R13.9, R17.17, R17.19 | Also `start_submission` and the alert rows written at publish. The notification triggers themselves are listed under 3.1 |
| 2.2 | File library: signed upload and download, image compression, type check | Builder | `features/files` | 2.1 | A disguised `.exe` is rejected | R4.2, R4.3, R5.5, R5.6, R6.2, R6.3, R6.4, R6.5, R6.6, R6.7, R6.8, R6.14, R6.15, R6.21, R15.2, R15.9, R17.5, R17.6, R17.9, R17.16, R17.17 | Server part uses the secret key (C1). Holds the file check in `design.md` section 5.2: read the object id before the content. **Gate 2, on the hosted project:** open a file link, wait until it has expired, and open it again. It must fail (C31). Local tests can't show this |
| 2.3 | Teacher: groups, create, edit draft, choose class, group or student, publish | Builder | `features/homework`, `app/teacher/homework` | 2.2 | Can't target an unassigned student | R3.17, R4.1, R4.2, R4.3, R4.4, R4.5, R4.6, R4.7, R4.8, R4.9, R4.10, R4.11, R4.12, R4.13, R4.14, R4.15, R4.16, R4.17, R4.18, R4.19, R4.22, R16.7, R17.7 | – |
| 2.4 | Student dashboard: new, upcoming, overdue, submitted, evaluated | Builder | `features/dashboard`, `app/student/page.tsx` | 2.1 | Correct around midnight in India time | R5.1, R5.2, R5.3, R5.4, R5.7, R5.8, R5.9, R16.7, R17.7 | – |
| 2.5 | Student homework page: open PDF, add and review files, submit | Builder | `features/submissions`, `app/student/homework` | 2.2 | Shows server time; read-only afterwards | R5.5, R5.6, R5.7, R6.1, R6.2, R6.3, R6.4, R6.5, R6.6, R6.7, R6.8, R6.9, R6.10, R6.11, R6.12, R6.13, R6.16, R6.17, R6.18, R6.19, R6.20, R6.21, R8.4, R16.7, R17.7 | – |
| 2.6 | Deadline reminder job | Builder | `features/reminders`, `app/api/jobs` | 2.1 | Running it twice notifies once | R13.2, R13.3, R13.10 | The reminders show on screen only after 3.5 |
| 2.7 | Playwright tests for the loop | Builder | `e2e/homework.spec.ts` | 2.3, 2.5 | Passes on phone and desktop sizes | R3.9, R3.10, R3.11, R3.16, R4.7, R4.11, R4.13, R5.2, R5.3, R6.9, R6.12, R6.13, R6.16, R6.19, R17.16, R18.1, R18.2, R18.3, R18.4 | These tests run locally, so they don't cover the link expiry on the hosted project. See 2.2 |
| 2.8 | List every database and storage call; flag any that bypass RLS | Searcher | read-only | 2.5 | Only the four allowed uses remain | R17.5, R17.6 | Expect the four uses in `design.md` section 5.3 (C1) |

**Order.** Run 2.2, 2.4 and 2.6 together, then 2.3 and 2.5, then 2.7 and 2.8.

**Gate 2:** a teacher publishes and a student submits on a real phone using the preview; a file link stops working after it expires; all earlier tests still pass.

## Phase 3: Evaluation, chat, alerts (week 5)

| ID | Task | Agent | Owns | After | Done when | Requirements | Spec note |
|---|---|---|---|---|---|---|---|
| 3.1 | `publish_evaluation`, `return_submission`, chat triggers, channel policies, notification triggers, contracts, tests | Lead | shared files | Gate 2 | pgTAP covers each | R7.2, R7.3, R7.4, R7.5, R7.6, R7.7, R7.8, R7.9, R7.10, R7.11, R7.12, R7.13, R7.14, R7.15, R8.1, R8.3, R8.4, R8.6, R9.1, R9.2, R9.4, R9.5, R9.6, R9.7, R9.8, R9.11, R9.12, R9.13, R9.15, R9.16, R9.17, R9.18, R11.1, R11.2, R11.3, R11.4, R11.5, R11.6, R11.7, R13.1, R13.3, R13.4, R13.7, R13.9, R13.11, R13.13, R17.17, R17.19 | – |
| 3.2 | Evaluation: open answers, marks, grade, feedback, publish, or return with new deadline | Builder | `features/evaluation`, `app/teacher/submissions` | 3.1 | Returning opens version 2; version 1 stays unchanged | R7.1, R7.2, R7.3, R7.4, R7.5, R7.6, R7.7, R7.8, R7.9, R7.10, R7.11, R7.12, R7.13, R7.14, R7.15, R8.4, R16.7, R17.7 | – |
| 3.3 | Chat for assigned pairs, with attachments and flagging | Builder | `features/chat`, chat routes | 3.1 | Live in both directions; stops when unassigned | R2.19, R6.21, R9.1, R9.2, R9.3, R9.4, R9.5, R9.6, R9.7, R9.8, R9.9, R9.10, R9.11, R9.12, R9.13, R9.14, R9.15, R9.16, R11.2, R11.9, R16.7, R17.7 | – |
| 3.4 | WhatsApp: queue worker, delivery webhook, sweep for stuck messages | Builder | `features/whatsapp`, `app/api/whatsapp`, `app/api/queues` | 3.1 | Tested against a fake Meta API | R12.1, R12.2, R12.3, R12.4, R12.5, R12.6, R12.7, R12.8, R12.9, R12.10, R12.11, R12.12, R12.13, R12.14, R12.15, R12.16, R12.17, R12.18, R17.14, R17.18 | Email fallback (R12.16) belongs here too: `PLAN.md` names it but gives it no task. The sweep also deletes leftover uploads (C37), using the file module from 2.2, and expired email approvals |
| 3.5 | In-app notifications: six types, unread count, mark as read | Builder | `features/notifications` | 3.1 | Each event notifies the right person once | R13.1, R13.4, R13.5, R13.6, R13.7, R13.8, R13.9, R13.11, R13.12, R13.13, R16.7, R17.7 | – |
| 3.6 | Playwright test of the full six-step loop | Builder | `e2e/full-loop.spec.ts` | 3.2–3.5 | Passes, including one resubmission | R7.5, R7.7, R8.1, R18.1, R18.2, R18.3, R18.4, R18.5, R18.6, R18.7 | – |
| 3.7 | Attack chat, the webhook and evaluation access | Reviewer | read-only | 3.3, 3.4 | Findings fixed and tested | R7.11, R7.13, R9.4, R9.5, R9.6, R9.12, R9.16, R9.17, R9.18, R12.11, R12.14, R12.15, R13.6, R13.7, R13.12, R13.13, R17.1, R17.18 | – |

**Gate 3:** the six-step loop passes on the preview, and one real WhatsApp message reaches a test number (or the fallback is recorded in `docs/decisions.md`).

## Phase 4: Admin and hardening (week 6)

| ID | Task | Agent | Owns | After | Done when | Requirements | Spec note |
|---|---|---|---|---|---|---|---|
| 4.1 | Report functions, `hide_message`, settings, contracts, tests | Lead | shared files | Gate 3 | Admin only, with tests | R10.2, R10.3, R10.4, R10.5, R10.6, R10.7, R10.11, R10.12, R14.1, R14.2, R14.3, R14.4, R14.5, R14.10, R14.13, R15.2, R15.3, R15.4, R15.6, R15.7, R15.8 | Includes `erase_content`, once D5 has legal advice |
| 4.2 | Moderation, flag queue, audit log, all submission versions (P0, do first) | Builder | `features/moderation`, `app/admin/moderation`, `app/admin/audit` | 4.1 | Hidden text is gone for the pair, kept in audit | R8.1, R8.5, R10.1, R10.2, R10.3, R10.4, R10.5, R10.6, R10.7, R10.8, R10.9, R10.10, R10.11, R10.12, R10.13, R11.8, R11.10, R16.7, R17.7 | – |
| 4.3 | Five reports with CSV: homework status, late work, performance, teacher evaluation, activity | Builder | `features/reports`, `app/admin/reports` | 4.1 | Totals match the seed; CSV formulas neutralised; Indian-language names open correctly in Excel | R14.1, R14.2, R14.3, R14.4, R14.5, R14.6, R14.7, R14.8, R14.9, R14.10, R14.11, R14.12, R14.13, R16.7, R17.7 | – |
| 4.4 | Settings: templates, file size, file types, general | Builder | `features/settings`, `app/admin/settings` | 4.1 | Server enforces limits | R15.1, R15.2, R15.3, R15.4, R15.5, R15.6, R15.7, R15.8, R15.9, R16.7, R17.7 | – |
| 4.5 | Permission-bypass review as every role, through the API rather than the screens | Reviewer | read-only | 4.2–4.4 | Report with steps to reproduce | R1.4, R1.13, R1.15, R1.16, R2.8, R2.14, R2.15, R2.16, R3.19, R3.20, R4.20, R6.14, R6.15, R6.17, R6.18, R6.21, R8.5, R9.4, R9.8, R9.12, R9.18, R10.4, R10.8, R10.9, R10.12, R10.14, R12.11, R12.15, R13.13, R14.10, R15.7, R17.1, R17.4, R17.6, R17.16, R17.17, R17.18 | **Gate 4, on the hosted project:** repeat the link expiry test from 2.2, also with a file uploaded with its own cache time (C31) |
| 4.6 | Accessibility review of the 12 screens to WCAG 2.2 AA | Reviewer | read-only | 4.2–4.4 | No blocking issues left | R16.7, R17.7 | – |
| 4.7 | Student dashboard speed on a mid-range Android phone | `vercel:performance-optimizer` | read-only | 4.2–4.4 | LCP under 2.5 s on 4G | R17.8, R17.13 | – |
| 4.8 | Login protection, rate limits on chat and uploads, security headers | Lead | shared files | 4.2 | Repeated logins are blocked, including direct calls to Supabase | R1.14, R9.13, R17.9, R17.10 | – |

**Order.** Run 4.2 to 4.4 together, then 4.5 to 4.7 together. The lead fixes findings and adds a test for each permission issue.

**Gate 4:** every attack in 4.5 fails and has an automated test; the full check passes; no critical or high findings are open.

## Phase 5: Pilot and launch (week 7)

| ID | Task | Who | Done when | Requirements | Spec note |
|---|---|---|---|---|---|
| 5.1 | Production Supabase, environment variables, backups, rollback plan | `vercel:deployment-expert` drafts, lead runs, **you approve** | A backup restore has been tested | R17.11, R17.13 | Also creates the first admin (C21) |
| 5.2 | Production deploy and smoke test with test accounts | Lead, **you approve** | Full loop works, then test data is removed | R12.17, R17.15, R18.7 | Test data can't be deleted row by row, because history is protected. Reset the empty production database after the smoke test instead |
| 5.3 | Admin training guide with screenshots | Builder | Covers every admin task | R17.12 | – |
| 5.4 | Pilot invites and guardian consent | **You** | Consent recorded before any alert | R2.12, R12.2, R17.14 | – |
| 5.5 | Pilot with one class for 3–4 days; check logs and failed messages daily | **You** and lead | Issues logged by severity | R12.5, R12.14, R17.14, R18.7 | – |
| 5.6 | Fix pilot issues, rerun the full check | Lead and builders | No blockers open | R17.2, R18.7 | – |
| 5.7 | Optional APK with Bubblewrap (D10) | Builder | Installs and opens without a browser bar | R16.8 | Not in the pilot (D10) |

**Gate 5:** you approve launch. A 3–4 day pilot leaves one or two days for fixes in the same week, so be ready to move the launch into week 8.

## Coverage

Checked by script on 13 Dec 2026, comparing the ids defined in `requirements.md` with the Requirements column above.

| Check | Result |
|---|---|
| Requirements defined | 257 (231 in the 16 modules, 19 in R17, 7 in R18) |
| Requirements in at least one task | 257 of 257 |
| Ids in tasks or design that don't exist | 0 |
| Requirements reached only by test or review tasks | R18.1–R18.6. They are the end-to-end scenario, so the tasks that test them are the right place |
| Tasks in `PLAN.md` and here | 45 and 45, with wording unchanged |

This shows that every requirement has a home. It doesn't show that a task covers it well; that is for the task's own tests and the two reviews (1.10 and 4.5).
