# Group messaging app: multi-agent build plan

**Replanned on 15 Dec 2026** from the scope meeting with the client team (notes in `docs/client/2026-12-15-scope-meeting.md`). The earlier plan was for a teacher–student homework app (`Teacher–Student Homework App — Build Plan.pdf`, Rakesh, 12 Dec 2026). The client has now said what they need first: a simple, mobile-first **group messaging app** that replaces WhatsApp for class communication without showing anyone's phone number. It must be live before students return in **January 2027**, ahead of the IGCSE rush in February and March.

For: Claude Code. The main session is the **lead**; it delegates to subagents as set out below.

This is the client's own separate app (decided 13 Dec 2026). Don't copy code from, or connect to, any other project on this machine (other projects' skill and agent files may be adapted; see rule 8). The old homework plan is in git history (`PLAN.md` at `32915a3`).

## How to use this plan

1. `docs/decisions.md` has the decisions, with defaults. Confirm the ones marked **Confirm** with the client in phase A.
2. Start a **new session for each phase** and paste that phase's kickoff prompt. The lead needs only sections 1–5 and the current phase.
3. Don't start a phase until the previous gate has passed. Record each gate result in `docs/progress.md`.

| Phase | Dates | Result | Gate |
|---|---|---|---|
| A. Scope | 16–18 Dec | Login proposal, quotation, updated specs and RLS matrix, 9 wireframes | **Client** signs off scope, login approach and wireframes |
| B. Foundation | 19–24 Dec | Schema reshaped for groups, phone login, admin users and groups | RLS test suite passes |
| C. Messaging | 26–31 Dec | Group chat with photos and PDFs, unread counts, push notifications, moderation | Full loop passes in Playwright and on a real Android phone and iPhone |
| D. Pilot and launch | 1–6 Jan | Pilot with the coordinators and two or three real groups, then launch | **Client** approves launch |

That is about 14 working days with the holidays in between. If it slips, section 6 says what moves to the week after launch.

---

## 1. Product rules that must never break

Put these in the project `CLAUDE.md` word for word.

1. A person can read or write messages only in groups they currently belong to. Admins can read every group. The database enforces this with RLS, not the screens.
2. Nobody but an admin ever sees another person's phone number or email, through any table, view, API response, push notification, error message or export. Members see only names and a role label.
3. Only admins create accounts and groups, and add or remove members. There is no self sign-up and no invitation.
4. There are no direct messages. Every message belongs to a group, and nobody can start a conversation with one person.
5. Message time comes from the database clock, never from the browser.
6. Only an admin can hide a message; nobody can edit or delete one. Messages and files are kept permanently, and a hidden message's original stays in `audit_log`.
7. Files are never public. Check group membership first, then issue a short-lived signed URL.
8. A suspended or deactivated user, or one removed from a group, loses access at once, even with a valid session token.

**Out of scope:** voice notes, calls, video, direct messages, broadcast to all groups, editing or deleting by members, fee reminders and automation, homework submission and marking, attendance, timetable, invoicing (these belong in the LMS), store apps for Android and iOS (later, on request), multi-school, data migration, PDF annotation.

**Not in the first release unless the client asks:** replies and quotes, reactions, read receipts, search, muting a group.

---

## 2. What the client asked for

From the meeting on 15 Dec 2026. Section 3 explains how each item is met.

| Need | In their words |
|---|---|
| Stop teachers poaching parents | WhatsApp shows phone numbers. Teachers have signed non-solicitation agreements; messages in the app are proof and a deterrent |
| Group chat only | WhatsApp-like groups, names only, numbers fully hidden, no direct messages or cross-talk outside groups |
| Admins run everything | Six super admins (two leads, four coordinators) create the groups by subject and class, and add the teacher, students and parents |
| One group per subject | A student taking four subjects is in four groups, even with the same classmates, because the teachers differ |
| Content | Text, images and PDFs, kept permanently as an audit trail |
| Moderation | Teachers, students and parents can't delete or edit. Admins can, for example to remove a wrong solution or a photo sent by mistake |
| Phone first | Everything works from a phone; today cancellations go by email, which is hard on a phone |
| Simple login | Admins create accounts with name, phone and optional email; no invitation or OTP. Parents forget emails and passwords. Users are in the UAE, US, UK and India |
| Feels like an app | Home-screen icon, no APK warnings, push notifications and unread badges |
| Groups end | Archived, not deleted, and can be restored |

---

## 3. From the homework plan to this one

Phases 0 and 1 and most of phase 2 are built and tested (`docs/progress.md`). This is what happens to that work.

| Built | What happens | Why |
|---|---|---|
| Next.js, Supabase, `proxy.ts`, role layouts, components (F1), test setup (pgTAP, API tests, Playwright) | **Keep** | Same stack and rules |
| Suspend and deactivate with effect on the next request (`is_active`, `has_live_session`) | **Keep** | Rule 8 |
| `audit_log`, rate limits, admin event log | **Keep** | Rule 6, proof |
| File library: direct upload, server check of the stored file, PDF/JPG/PNG only, HEIC conversion, 60-second links, kept files | **Keep**, with the path keyed by group instead of homework | Rule 7 |
| Install as an app: manifest, icons, app-shell service worker, iPhone steps | **Keep**, add a push handler | Push and badges |
| Sign-in with email and password, invite and reset emails | **Rework**: login ID is the phone number; no emails at all (decision M1) | Client wants phone, no invitation, no OTP |
| `profiles` roles `admin`, `teacher`, `student` | **Rework**: add `parent`; `is_lead` on admins | Parents are members |
| `student_contacts` (students only, guardian fields, WhatsApp consent) | **Rework** into `person_contacts` for everyone: phone, optional email, admins only | Rule 2 now covers everyone |
| `groups` made by a teacher from their students | **Rework**: made by admins, tagged with subject and class, members of any role | M4 |
| Pair chat (`conversations` between one teacher and one student) | **Rework**: messages belong to a group; one live channel per group | Rule 4 |
| `hide_message`, `message_flags`, contact flag | **Keep**, adjusted to groups | Rule 6, anti-poaching |
| In-app notifications (six homework types) | **Replace** with web push and unread counts | M12 |
| Homework, targets, recipients, submissions, evaluations, deadline reminders, student dashboard, teacher homework screens, `transfer_student`, teacher assignments, sections | **Remove** in phase B | Not in scope |
| WhatsApp alerts, `whatsapp_log`, Meta verification, Resend email | **Drop** | No WhatsApp or email in scope; saves Meta verification |

`.kiro/specs/homework-app/` and `docs/rls-matrix.md` describe the homework app until task A.3 rewrites them. Until then this plan and `docs/decisions.md` win.

---

## 4. Architecture

**Stack:** Next.js 16 (App Router, `proxy.ts`), TypeScript strict, Tailwind 4, our own components (F1), Supabase (Auth, Postgres, Storage, Realtime), Vercel, pnpm, Vitest, Playwright, pgTAP. Web push uses the standard Push API with VAPID keys. Look up library APIs in Context7 before writing code that uses them.

**Region:** Supabase and Vercel Functions stay in Mumbai. Users in the UAE and India are close; the US and UK see a little more delay, which is fine for chat.

```
src/
  app/(auth)/  app/admin/  app/chat/  app/api/
  features/<module>/    actions.ts, queries.ts, components/, *.test.ts
  lib/contracts/        Zod schemas and shared types (lead only)
  lib/supabase/         server.ts, client.ts, proxy.ts, admin.ts
  components/ui/        Shared components (lead only)
supabase/
  migrations/  tests/  seed.sql
e2e/
docs/                   rls-matrix.md, decisions.md, progress.md, wireframes/, client/
```

Teachers, students and parents share one area, `app/chat`: a list of their groups and the group screen. Admins have `app/admin` and can open any group.

**Data model**

| Table | Holds | Who can read |
|---|---|---|
| `profiles` | role (`admin`, `teacher`, `student`, `parent`), full name, display name, status, `is_lead` | Self; members of a shared group (name and role only); admins |
| `person_contacts` | phone (E.164), optional email | Admins only |
| `parent_links` | parent → student | Admins; used for the label "Parent of Riya" |
| `classes`, `subjects` | Labels for groups, such as "Year 10" and "IGCSE Physics" | Signed-in users |
| `groups` | name, subject, class, `archived_at` | Members and admins |
| `group_members` | group, person, `added_at`, `removed_at`, `last_read_at` | Members of that group (current rows); admins |
| `messages` | group, sender, text, attachment, database time, hidden fields | Current members, excluding hidden rows; admins |
| `message_flags` | contact flags for review | Admins |
| `push_subscriptions` | device endpoint and keys | Owner; the push sender |
| `push_outbox` | one row per message and recipient, with status and attempts | The push sender only |
| `audit_log` | every admin change and every hidden original | Admins |

**Data access**
- Normal queries use the signed-in user's Supabase client, so RLS applies.
- `lib/supabase/admin.ts` uses the secret key and bypasses RLS. Only these may import it: account creation and status changes, the push sender, scheduled jobs, and the server file module. The ESLint rule enforces this.
- All-or-nothing changes are Postgres functions that check the caller: `create_group`, `add_members` (adds a student's linked parents too, if asked), `remove_member`, `archive_group`, `restore_group`, `send_message`, `mark_read`, `hide_message`, `export_group`.
- Policies share helpers in the `private` schema: `is_active()`, `is_admin()`, `is_lead()`, `in_group(group)`. Every policy starts with `is_active()`.
- `my_groups()` returns each group with its last message, unread count and archived state, so the list needs one call. `group_people(group)` returns names and labels, never contacts.

**Login (M1):** the person types their phone number (with a country picker) and their own password. Behind it, Auth keeps an email-and-password account whose address is made from the login ID on a domain nobody receives mail for, so no SMS or email provider is needed and the phase 1 sign-in code stays. Task B.1 found that Supabase's own phone-and-password sign-in needs the phone provider turned on, which also opens its SMS-code endpoints, so this is the way (`docs/decisions.md`, "How M1 is built"). Sessions last until sign-out. A forgotten password is reset by a coordinator in the admin screens.

**Chat:** Realtime Broadcast on a private channel per group, sent by a database trigger, as now. The broadcast carries only the message id and event; the client fetches the message through RLS. The live channel is only a hint (F6): screens read again on join, on return to the front, and every 60 seconds while open.

**Push and badges (M12):** a trigger on `messages` writes `push_outbox` rows for every current member except the sender, in the same transaction. The send action delivers them straight after with `after()`, and a schedule every minute retries rows that are stuck, so a message that arrives some other way is still announced. A notification shows the group name, the sender's name and the first line of text or "Photo"/"PDF", never a phone number or file link. The app sets its icon badge to the total unread count where the phone supports it. Dead subscriptions (HTTP 404 or 410) are deleted. iPhones get push only from the home-screen app, on iOS 16.4 or later; the install screen says so.

**Service worker:** cache the app shell only, with our own rules. Never cache signed-in pages, API responses or signed URLs, because families share phones. Add `push` and `notificationclick` handlers that open the group.

**Times:** stored as `timestamptz` and shown in the viewer's own device time zone (M13).

**Environment variables:** `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY`, `NEXT_PUBLIC_VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT`, `APP_URL`, `LOGIN_EMAIL_DOMAIN` (a subdomain with no mail records, under the client's domain or the new one chosen in M16, for the internal login addresses), and `CRON_SECRET` if `pg_cron` has to call the push retry route because the Vercel plan won't run a one-minute schedule.

---

## 5. Agent team and working rules

| Role | Agent | Does | Never does |
|---|---|---|---|
| **Lead** | Main session | Contracts, migrations, RLS, briefs, merges, commits, gates | Hand off RLS design |
| **Builder** | `builder` (Sonnet), worktree isolation | One module from a full brief | Commit, push, deploy, migrate, or edit shared files |
| **Planner** | `general-purpose` | Specs and the RLS matrix, written straight to the one document it owns | Write code |
| **Searcher** | `Explore` | Read-only sweeps, such as "find every use of the admin client" | Judge security |
| **Reviewer** | `reviewer` (`.claude/agents/reviewer.md`), a new one each time | Tries to break the permission rules | Fix what it finds |

**Rules**
1. **Contracts first.** Before any parallel work, the lead commits the Zod schemas, function signatures and generated database types that the builders need.
2. **One owner per file.** Builders edit only the paths in their brief. These are lead only: `package.json`, the lockfile, `vercel.json`, `supabase/migrations/`, `src/lib/contracts/`, `src/lib/supabase/`, `src/components/`, `docs/copy/`, and the layouts and navigation. A builder that needs a change there asks for it in its report.
3. **Four builders at most** at one time. Don't use `fork`.
4. **One local database.** All worktrees share one local Supabase. Builders run type-check, lint and unit tests; only the lead resets the database and runs pgTAP and Playwright, after merging.
5. **Merge one branch at a time,** running the full checks after each. Open one PR per task.
6. **Independent review.** Give reviewers the code and the rules, not the lead's opinion of them.
7. **Two failures, then stop.** If a builder fails the same task twice, the lead takes it over. On a failing check, find the root cause first with `.claude/skills/systematic-debugging`; for migrations, RLS policies and slow queries, check `.claude/skills/postgres-best-practices`.
8. **Stay in this repo.** Don't copy from or edit other projects on this machine, or use their keys. Open-source packages are fine. One exception: you may read and adapt other projects' skill and agent files (`.claude/skills/`, `.claude/agents/`), which are process notes. Never copy their app code, keys, environment files, client data or anything else from them, and remove names, URLs and keys from what you adapt.
9. **Ask a person first** before anything that touches production, costs money, sends a real message or notification to real people, or deletes data.
10. **One building session at a time.** Only the lead session builds in this checkout. Before starting work, check the other Claude sessions and `git status`; if another session is building or has uncommitted work, stop and ask the owner. Other sessions only read.

**Full check (lead):**
```bash
pnpm typecheck && pnpm lint && pnpm test && pnpm test:api && pnpm db:reset && pnpm db:lint && pnpm db:test && pnpm build && pnpm e2e
```

**Builder brief template**
```
TASK <id>: <one sentence>
READ FIRST: CLAUDE.md, .claude/skills/homework-app-conventions/SKILL.md, docs/rls-matrix.md, src/lib/contracts/<file>, docs/wireframes/<screen>
YOU OWN: <paths>. Do not edit anything else.
USE: <contract types and database functions to call>
BUILD: <behaviour, including empty, loading, error and no-permission states>
DONE WHEN: <checks from the task row>
RUN: pnpm typecheck && pnpm lint && pnpm test <path>
REPORT: files changed, check results, assumptions, changes needed in shared files
```

---

## 6. Phases

### Phase A: Scope (16–18 Dec)

**For you:** send the login proposal (A.1) and the quotation; agree a WhatsApp group with Pravin for questions; confirm the decisions marked **Confirm** in `docs/decisions.md`; ask for the numbers in M17; show the wireframes to one coordinator, one teacher and one parent.

| ID | Task | Agent | After | Done when |
|---|---|---|---|---|
| A.1 | One-page login proposal for the client: phone number plus a personal password, why not one shared password, how a coordinator resets one | Lead | – | You approve it to send |
| A.2 | Tag the current code `homework-phase-2`; update `CLAUDE.md`, the conventions skill (time zone, roles) and `docs/progress.md` | Lead | – | Done |
| A.3 | Rewrite `.kiro/specs/` as `messaging-app/` (`requirements.md`, `design.md`, `tasks.md`) with testable acceptance criteria for every row of section 2 | Planner | A.2 | Every need in section 2 has criteria |
| A.4 | Rewrite `docs/rls-matrix.md`: each table, bucket and function × admin, lead, teacher in group, student in group, parent in group, member of another group, removed member, archived group, suspended user, signed out × select, insert, update, delete | Planner | A.2 | No blank cells |
| A.5 | Wireframe 9 screens as static HTML, phone first, from the current styles | Builder | A.2 | Each opens at 375 px and desktop width |
| A.6 | Copy: screen texts, empty states, push wording, install steps for Android and iPhone | Builder | A.2 | Reviewed by you |

**The 9 screens:** sign in · install and allow notifications · my groups (unread counts) · group chat (text, photo, PDF, "removed by admin") · group info (names and labels only) · admin people (create, edit, reset password, suspend, link parent) · admin groups (create, members, archive, restore) · admin flags and hidden messages · admin group history and export.

Run A.3 and A.4 together, then A.5 and A.6 together.

**Gate A:** the client signs off the scope, the login approach and the wireframes.

**Kickoff prompt**
```
Read PLAN.md sections 1-5 and Phase A, plus docs/decisions.md. You are the lead. Do A.1 and A.2
yourself, then run A.3-A.6 with the agents named. Show me the login proposal, wireframes, RLS
matrix and open decisions for Gate A. Do not start Phase B.
```

### Phase B: Foundation (19–24 Dec)

| ID | Task | Agent | Owns | After | Done when |
|---|---|---|---|---|---|
| B.1 | Check native phone-and-password sign-in without an SMS provider on the local Auth; choose the login mechanism; record it as a decision | Lead | – | Gate A | Decision written |
| B.2 | Migrations: drop the homework objects; add `parent`, `is_lead`, `person_contacts`, `parent_links`; rework `groups`, `group_members`, `messages`; add `push_subscriptions`, `push_outbox`; helpers, RLS, triggers, the functions in section 4 | Lead | `supabase/migrations/` | B.1 | `pnpm db:reset` and `pnpm db:lint` run clean |
| B.3 | Seed: 2 leads and 1 coordinator, 3 teachers, 6 students, 5 parents (one with two children), 2 subjects, 4 groups (one archived), one removed member, one suspended and one deactivated user | Lead | `supabase/seed.sql` | B.2 | Every matrix column has a user |
| B.4 | Contracts, types, role layouts, `proxy.ts` for the four roles | Lead | shared files | B.2 | Each role reaches only its own area |
| B.5 | pgTAP tests written from the **matrix**, without reading the policies | Builder | `supabase/tests/` | B.3 | Every matrix cell has a test |
| B.6 | Sign in with phone number and password; sign out; change own password; remove invite and reset pages | Builder | `features/auth`, `app/(auth)` | B.4 | No sign-up, invite or reset-by-email route; wrong password and suspended account give the right message |
| B.7 | Admin people: create with name, phone, optional email, role; set and reset password; edit; suspend; deactivate; link parents to students; leads manage admins | Builder | `features/users`, `app/admin/people` | B.4 | Suspending blocks the next request; a coordinator can't make an admin |
| B.8 | Admin groups: create with subject and class, add and remove members (offer linked parents), archive, restore | Builder | `features/groups`, `app/admin/groups` | B.4 | Removing a member blocks their next read |
| B.9 | Attack the schema and policies | Reviewer | read-only | B.5 | Findings fixed and tested |

The lead does B.1 to B.4 first. Then run B.5 to B.8 together, then B.9.

**Gate B:** pgTAP passes for the whole matrix; the database linter and Security Advisor show no unresolved errors; admins can create people and groups on the preview.

**Kickoff prompt**
```
Read PLAN.md sections 1-5 and Phase B, plus docs/decisions.md, docs/rls-matrix.md and docs/progress.md.
You are the lead. Do B.1-B.4 yourself and commit them before starting any builder. The B.5 builder must
work from the matrix, not the policies. Ask me before dropping anything on the hosted database. Stop at Gate B.
```

### Phase C: Messaging (26–31 Dec)

| ID | Task | Agent | Owns | After | Done when |
|---|---|---|---|---|---|
| C.1 | Contracts for chat and push; push sender module; outbox trigger; one-minute retry schedule; tests | Lead | shared files | Gate B | pgTAP and unit tests cover each |
| C.2 | My groups and group chat: list with unread counts, live updates, send text, photo and PDF, open files, "removed by admin", group info, mark as read, archived groups gone | Builder | `features/chat`, `app/chat` | C.1 | Live between two phones; a removed member stops seeing it at once |
| C.3 | Push: allow-notifications screen, subscribe and unsubscribe (also on sign-out), service worker handlers, icon badge, iPhone install steps | Builder | `features/push`, `features/pwa`, `public/` | C.1 | A message reaches a locked Android phone and an installed iPhone |
| C.4 | Admin moderation: flag queue, hide with reason, hidden originals, group history across members, export a group as PDF and CSV with database times | Builder | `features/moderation`, `app/admin/moderation`, `app/admin/groups/[id]` | C.1 | Hidden text is gone for members and kept in audit; export has no phone numbers |
| C.5 | Playwright: admin makes a group, teacher posts a PDF, parent and student read it, admin hides one, member removed, group archived and restored | Builder | `e2e/messaging.spec.ts` | C.2–C.4 | Passes at phone and desktop size |
| C.6 | Attack groups, files, push and export | Reviewer | read-only | C.2–C.4 | Findings fixed and tested |

**Must try in C.6:** reading a group you're not in by changing ids; reading after removal or archive with an old token or an open live channel; finding a phone number through `group_people`, errors, push payloads, file names or the export; posting to an archived group; sending with a forged time; editing or deleting your own message through the API; using a file link for a group you've left; subscribing push for someone else.

**Contact flag:** a database trigger checks each message for phone numbers (in any common format, including spelled-out digits), emails, links and phrases such as "WhatsApp me" or "call me". It flags the message for admins and does not block it (M10). It can't read text inside photos or PDFs.

**If late:** launch needs C.2, C.3 and hiding messages. The flag queue and export can follow in the first week after launch.

**Gate C:** the C.5 loop passes on the preview; a push notification reaches a real Android phone and a real iPhone; all earlier tests still pass.

**Kickoff prompt**
```
Read PLAN.md sections 1-5 and Phase C, plus docs/decisions.md and docs/progress.md. You are the lead.
Commit C.1 first, then run C.2-C.4 as three parallel builders in worktrees. Ask me before sending a
push notification to anyone's real phone except the test phones I name. Stop at Gate C.
```

### Phase D: Pilot and launch (1–6 Jan)

| ID | Task | Who | Done when |
|---|---|---|---|
| D.1 | Production in the project owner's accounts (M16): a dedicated Supabase Pro project and a Vercel project, the client's subdomain pointed at it, VAPID keys, backups, rollback plan | `vercel:deployment-expert` drafts, lead runs, **you approve** | A backup restore has been tested |
| D.2 | Production deploy and smoke test with test accounts, then remove the test data | Lead, **you approve** | Full loop works |
| D.3 | One-page guides: coordinator (people, groups, reset, moderation) and family (install, allow notifications, sign in) | Builder | Each fits on a phone screen with pictures |
| D.4 | Coordinators enter the people and groups for the pilot | **Client** | Pilot groups exist |
| D.5 | Pilot with two or three real groups for 2–3 days; check failed pushes and flags daily | **You**, client and lead | Issues logged by severity |
| D.6 | Fix pilot issues, rerun the full check | Lead and builders | No blockers open |

**Gate D:** the client approves launch. Then coordinators add the rest of the groups.

**Kickoff prompt**
```
Read PLAN.md sections 1-5 and Phase D, plus docs/decisions.md and docs/progress.md. You are the lead.
Prepare D.1 and show me the production checklist and rollback plan. Ask me before every production
change and before anything reaches real people.
```

---

## 7. Setup on this machine (checked 13 Dec 2026)

| Item | State | Action |
|---|---|---|
| Node 22, pnpm, git, GitHub CLI, Supabase CLI, Vercel CLI | Installed | None |
| Docker | Answers (29.3.1) | Run local Supabase with only the services needed |
| `vercel schedules` | Needs a newer CLI than 50.9.6 | Use `npx vercel@latest schedules ...`. Check that the plan allows a one-minute schedule; if not, use Supabase `pg_cron` with `pg_net` |
| Test phones | Needed for gate C | One Android phone with Chrome, one iPhone on iOS 16.4 or later |

## 8. Main risks

| Risk | Response |
|---|---|
| Two and a half weeks over the holidays | Most building blocks exist. Scope is fixed by section 1; anything new goes after launch. Flag queue and export can slip a week |
| iPhone users don't add the app to the home screen, so get no push | Install screen with pictures as the first step after sign-in; the app still shows unread counts on open; coordinators help in the pilot |
| A shared password or easy login lets someone post as a teacher | Personal passwords (M1); admins need longer ones; hidden messages and the audit log stay as evidence |
| A member finds another's phone number | Rule 2, a matrix test for every path, two independent reviews, the contact flag |
| A teacher shares a number inside a photo or PDF | The flag reads text only. Admins can review groups; the teacher's agreement covers it |
| Permanent retention conflicts with privacy law for users in the UK (UK GDPR), UAE and India (DPDP Act), with minors involved | Settle M11 with the client and legal advice before launch |
| Load at the January surge | Size from M17; one live channel per group; test with the expected number of groups before launch |
