# Homework App

A homework app for one school: admins, teachers and students. Read `PLAN.md` for the phases, `docs/decisions.md` for settled decisions and `docs/progress.md` for where things stand. If `PLAN.md` and `docs/decisions.md` disagree, `docs/decisions.md` wins.

## Product rules that must never break

1. A teacher can read or write data only for students currently assigned to them. The database enforces this with RLS, not the screens.
2. Teachers never see a student's phone, email or address, through any table, view, API response, error message or export.
3. Only admins create accounts. There is no self sign-up.
4. A submitted version is locked. Changes need a new version, opened by the teacher returning the work.
5. Submission time comes from the database clock, never from the browser.
6. Only an admin can hide or delete a chat message, and the original stays in `audit_log`.
7. Files are never public. Check access first, then issue a short-lived signed URL.
8. A suspended or deactivated user loses access at once, even with a valid session token.

**Out of scope:** PDF annotation, calls, voice notes, exams, plagiarism checks, attendance, timetable, fees, parent accounts, multi-school, app-store listing, data migration.

## Agent team and working rules

| Role | Agent | Does | Never does |
|---|---|---|---|
| **Lead** | Main session | Contracts, migrations, RLS, briefs, merges, commits, gates | Hand off RLS design |
| **Builder** | `builder` (Sonnet), worktree isolation | One module from a full brief | Commit, push, deploy, migrate, or edit shared files |
| **Planner** | `general-purpose` | Specs and the RLS matrix, written straight to the one document it owns | Write code |
| **Searcher** | `Explore` | Read-only sweeps, such as "find every use of the admin client" | Judge security |
| **Reviewer** | New `general-purpose` agent | Tries to break the permission rules | Fix what it finds |

**Rules**
1. **Contracts first.** Before any parallel work, the lead commits the Zod schemas, function signatures and generated database types that the builders need.
2. **One owner per file.** Builders edit only the paths in their brief. These are lead only: `package.json`, the lockfile, `vercel.json`, `supabase/migrations/`, `src/lib/contracts/`, `src/lib/supabase/`, `src/components/`, `docs/copy/`, and the layouts and navigation. A builder that needs a change there asks for it in its report.
3. **Four builders at most** at one time. Don't use `fork`.
4. **One local database.** All worktrees share one local Supabase. Builders run type-check, lint and unit tests; only the lead resets the database and runs pgTAP and Playwright, after merging.
5. **Merge one branch at a time,** running the full checks after each. Open one PR per task.
6. **Independent review.** Give reviewers the code and the rules, not the lead's opinion of them.
7. **Two failures, then stop.** If a builder fails the same task twice, the lead takes it over.
8. **Stay in this repo.** Don't read, copy from or edit other projects on this machine, or use their keys. Open-source packages are fine.
9. **Ask a person first** before anything that touches production, costs money, sends a real email or WhatsApp message, or deletes data.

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

## Conventions

- Next.js 16 App Router, TypeScript strict, Tailwind 4, Supabase, pnpm, and our own small components in `src/components/ui` (no shadcn/ui, F1). Architecture is in `PLAN.md` section 4.
- Look up library APIs in Context7 before writing code that uses them.
- Show every date and time in India time (`Asia/Kolkata`); store them as `timestamptz`.
- Use invented names and `example.com` addresses in seeds, tests and wireframes. Never use a real person's details.

@AGENTS.md
