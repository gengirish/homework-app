# Group Messaging App

A mobile-first group messaging app for one tutoring institute: admins, teachers, students and parents, in groups by subject and class, with phone numbers hidden. Replanned from the earlier homework app on 15 Dec 2026. Read `PLAN.md` for the phases, `docs/decisions.md` for settled decisions and `docs/progress.md` for where things stand. If `PLAN.md` and `docs/decisions.md` disagree, `docs/decisions.md` wins.

## Product rules that must never break

1. A person can read or write messages only in groups they currently belong to. Admins can read every group. The database enforces this with RLS, not the screens.
2. Nobody but an admin ever sees another person's phone number or email, through any table, view, API response, push notification, error message or export. Members see only names and a role label.
3. Only admins create accounts and groups, and add or remove members. There is no self sign-up and no invitation.
4. There are no direct messages. Every message belongs to a group, and nobody can start a conversation with one person.
5. Message time comes from the database clock, never from the browser.
6. Only an admin can hide a message; nobody can edit or delete one. Messages and files are kept permanently, and a hidden message's original stays in `audit_log`.
7. Files are never public. Check group membership first, then issue a short-lived signed URL.
8. A suspended or deactivated user, or one removed from a group, loses access at once, even with a valid session token.

**Out of scope:** voice notes, calls, video, direct messages, broadcast to all groups, editing or deleting by members, fee reminders and automation, homework submission and marking, attendance, timetable, invoicing (these belong in the LMS), store apps for Android and iOS (later, on request), multi-school, data migration, PDF annotation.

## Agent team and working rules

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

## Feature test tracker

Testers record results at https://claude.ai/artifact/P7VuoxUk3SZZPHNi9f7feG (slug `b3115472-abf4-4cbd-b03c-05bf63f66ed9`). Features live in its database, so update them with `db_write`, not by republishing.

1. **The lead keeps it current.** When a user-facing task changes state, update `features/<id>` (id like `b6`) in the same turn as the commit or deploy: `planned` → `building` (a builder starts) → `built` (merged, not on the test site) → `ready` (on the test site; also set `meta/info.build`) → `released`. Add a row when a task is planned, and set `updated` to the date. At each test deploy, fill in `testers/access` (`site`, `build`, `features`, and `accounts` as role, login ID and use) and set `path` on any new feature.
2. **Write for testers.** Each row has `code`, `title`, `phase`, `order`, `area`, `status`, `summary`, `who`, `steps`, `expect`, `path` (the screen to start at, such as `/login`) and optional `notes`. Write steps a non-developer can follow; take the expected results from the task's "done when" column and the product rules.
3. **The page is public.** Never put in it real phone numbers, emails, passwords, real or client names, keys, or anything from `docs/client/`. The test-site link and the invented test-account login IDs go only in `testers/access`, which only invited testers can read. Passwords go to testers privately, never on the page.
4. **Read results at every gate.** Before a gate or a deploy, read `results` with `db_list`. A `fail` or `blocked` on that gate's features is an open issue: record it in `docs/progress.md`, then fix it or get the owner's waiver.
5. **Never edit or delete testers' results** (`results/<their id>`).
6. **Sharing belongs to the owner.** Testers who record results must be invited as Editors. Republish only to change the layout, with `edit_version` and `shared_live: "public"`.
7. Only the building session writes to the tracker; other sessions only read it (rule 10).

## Conventions

- Next.js 16 App Router, TypeScript strict, Tailwind 4, Supabase, pnpm, and our own small components in `src/components/ui` (no shadcn/ui, F1). Architecture is in `PLAN.md` section 4.
- Look up library APIs in Context7 before writing code that uses them.
- Show every date and time in the viewer's own device time zone (users are in the UAE, US, UK and India); store them as `timestamptz`.
- Use invented names and `example.com` addresses in seeds, tests and wireframes. Never use a real person's details.

@AGENTS.md
