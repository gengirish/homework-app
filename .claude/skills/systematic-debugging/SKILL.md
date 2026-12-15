---
name: systematic-debugging
description: Find the root cause before changing code. Use for any test failure (unit, API, pgTAP, Playwright), build or CI failure, stack trace, or behaviour that doesn't match docs/rls-matrix.md, before proposing a fix.
---

# Systematic debugging

Adapted on 15 Dec 2026 from a debugging skill in another of the owner's projects.

**No fix without a proven root cause.** A guessed fix that happens to pass can hide a permission hole, and in this app a permission hole breaks a product rule.

## 1. Investigate (no edits yet)

1. **Read the whole error.** Note every file and line in the trace. Read that code with Read; find related definitions with Grep. Don't assume what a file holds.
2. **Reproduce it.** Prefer the narrowest existing test: `pnpm test <path>` for a unit test, a single pgTAP file for the database, a single Playwright spec. If no test covers it, write the smallest one that fails. That test then stays as the regression test. Put throwaway scripts in the session scratchpad, never in the repo.
3. **Find the layer.** Screen, then server action, then Supabase client, then RLS or database function. Check what crosses each boundary before blaming one. For "can't see" or "can see too much" bugs, query the local database as that role first: most are RLS, not screen code.
4. **Check the rules.** If the expected behaviour comes from `docs/rls-matrix.md` or a product rule in `CLAUDE.md`, quote the row. Sometimes the test is right and the code is wrong, sometimes the reverse. Never weaken a permission test to make it pass.

## 2. Fix

1. **State one hypothesis** before editing: "the root cause is X, because Y."
2. **Make the smallest change** that tests it. No clean-ups, renames or formatting in the same change.
3. **Rerun the reproduction**, then the checks next to it.

## 3. When it doesn't work

- **A failed fix is reverted** before you try the next one. Don't stack fixes.
- **A builder stops after two failed attempts** and reports what it tried, what it saw and its best hypothesis (`CLAUDE.md`, rule 7). The lead stops after three and writes the failure modes into `docs/progress.md` for the owner.
- **Stay in your lane.** A builder that traces the bug into a lead-only path (`supabase/migrations/`, `src/lib/supabase/`, `src/lib/contracts/` and the others in rule 2) reports it with the evidence rather than editing there. Only the lead resets the database or runs pgTAP and Playwright across the whole suite.

## Red flags: go back to step 1

- "Quick fix for now, look later."
- "Let me just change X and see."
- Proposing a fix in a file you haven't read.
- Several unrelated changes in one attempt.
- Each fix reveals a new, unrelated failure. That points to a wrong assumption, not bad luck.
