# Progress

| Phase | Gate | State | Date |
|---|---|---|---|
| 0. Specs | 0: owner approves scope, wireframes and RLS matrix | **Built, waiting for the owner's approval** | 13 Dec 2026 |
| 1. Foundation | 1 | Not started | – |

## Phase 0

| Task | Result |
|---|---|
| 0.1 Repo, scaffold, CI | Type-check, lint, unit test, build and browser smoke test pass on this machine. The CI workflow is written but has never run, because there is no GitHub repo yet |
| 0.2 Specs | 16 modules, 257 requirements, each covered by a task. Choices C1-C47 are in `design.md` section 12 |
| 0.3 Permission matrix | 24 tables, 3 buckets, 42 functions, 519 rules. Matches `design.md` in both directions. No SQL exists yet |
| 0.4 Wireframes | 12 screens. Every state checked in Chromium: no sideways scrolling at 375, 768, 1024 and 1280 px; no small buttons or text under 14 px at 375 px |
| 0.5 Copy | 324 texts, WhatsApp templates, emails, interview guide. Hindi needs a native speaker; consent wording needs a lawyer |

## To prove in phase 1 (task 1.1)

- A trigger on `auth.users` can block email and phone changes made outside the server (C33, C46).
- What Supabase answers when an address is already taken (C33).
- `has_live_session()` can read `auth.sessions`, and how much it costs per query (C44).

## To prove on the hosted project (gates 2 and 4)

- A file link really stops working after 60 seconds, with Supabase's cache in between (C31).

## This machine

- Docker 29.3.1 answers. About 2.4 GB of 15.8 GB RAM was free with the usual apps open, so run local Supabase with only the services needed.
- Playwright tests use port 3100.
