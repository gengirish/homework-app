---
name: postgres-best-practices
description: Supabase's Postgres performance rules (indexes, RLS performance, locking, pagination, connection pooling). Use when writing or reviewing a migration, an RLS policy, a database function or a slow query in this repo. Performance guidance only; docs/rls-matrix.md decides who may do what.
---

# Supabase Postgres best practices

From Supabase's open-source [agent-skills](https://github.com/supabase/agent-skills) (MIT, see `LICENSE`), version 1.0.0, January 2026. Adapted for this repo on 15 Dec 2026.

## How this fits this repo

- **Permissions come first.** `docs/rls-matrix.md` is the authority on who can read or write what, and the product rules in `CLAUDE.md` never bend for speed. Use these rules to make a correct policy fast, never to change what it allows.
- **Migrations are lead only** (`supabase/migrations/`). A builder that spots a missing index or a slow policy reports it; it doesn't write the migration.
- **Helper functions live in the `private` schema**, as security definer with `set search_path = ''`, as the existing migrations do. The examples below put helpers in `public`; don't copy that part, because functions in `public` can be called through the API.
- **Prove it with pgTAP** (`supabase/tests/`), and use `explain analyze` on the local database for performance claims.

## Rules by priority

| Priority | Category | Impact | Prefix |
| --- | --- | --- | --- |
| 1 | Query performance | Critical | `query-` |
| 2 | Connection management | Critical | `conn-` |
| 3 | Security and RLS | Critical | `security-` |
| 4 | Schema design | High | `schema-` |
| 5 | Concurrency and locking | Medium-high | `lock-` |
| 6 | Data access patterns | Medium | `data-` |
| 7 | Monitoring and diagnostics | Low-medium | `monitor-` |
| 8 | Advanced features | Low | `advanced-` |

Read only the rule you need, in `rules/<prefix>-<topic>.md`. Each has a wrong and a right SQL example. `rules/_sections.md` lists them all, and `AGENTS.md` has every rule in one file.

The ones this app hits most:

- `security-rls-performance.md`: wrap `auth.uid()` and helper calls in `(select ...)` so they run once per query, not once per row; index every column a policy filters on.
- `security-rls-basics.md`, `security-privileges.md`
- `schema-foreign-key-indexes.md`: `group_members` and `messages` are joined on foreign keys constantly.
- `data-pagination.md`: keyset pagination for message history, not `offset`.
- `query-composite-indexes.md`, `query-partial-indexes.md`: for example group and time on messages, or current rows of `group_members` only.
- `lock-short-transactions.md`, `data-upsert.md`
