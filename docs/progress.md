# Progress

| Phase | Gate | State | Date |
|---|---|---|---|
| 0. Specs | 0: owner approves scope, wireframes and RLS matrix | Done. Approved by the owner | 14 Dec 2026 |
| 1. Foundation | 1 | **In progress** | Started 14 Dec 2026 |

## Phase 0

| Task | Result |
|---|---|
| 0.1 Repo, scaffold, CI | Type-check, lint, unit test, build and browser smoke test pass on this machine. The CI workflow is written but has never run, because there is no GitHub repo yet |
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
| 1.4-1.7, then 1.8 and 1.10 | Not started |

**Not built yet, on purpose:** the five `report_…` functions and `erase_content` (4.1), `claim_alert`, `record_alert_result`, `apply_alert_status`, `stuck_alerts` (phase 3), `create_deadline_reminders` (2.6).

**Proven against the real local Auth, Storage and Realtime** (`pnpm test:api`):

- The trigger on `auth.users` blocks email and phone changes, and an admin's approval works once (C33, C46).
- A token stops working as soon as its session ends (C44), and a suspended user's very next request gets nothing.
- Live chat reaches only the pair, and holds no text. Someone suspended while connected hears nothing.
- No signed-in user can list, sign or upload a file directly.
- What Auth gives away about existing accounts: see "Accepted risks" in `decisions.md`.

**Still to measure:** what `has_live_session()` costs per query with 500 students (5.x, load test).

## To set on the hosted project (not in `config.toml`)

- Turn on Auth "IP address forwarding". Without it, the whole school shares one sign-in limit (30 tries in 5 minutes).
- Copy the three email templates and the 24-hour link lifetime. Turn off sign-ups and anonymous sign-in.
- Turn off Realtime "Allow public access". Leave only `public` among the exposed schemas.

## To prove on the hosted project (gates 2 and 4)

- A file link really stops working after 60 seconds, with Supabase's cache in between (C31).

## This machine

- Docker 29.3.1 answers. About 2.4 GB of 15.8 GB RAM was free with the usual apps open, so run local Supabase with only the services needed.
- Playwright tests use port 3100.
