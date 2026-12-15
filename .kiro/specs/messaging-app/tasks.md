# Tasks: group messaging app

Status: draft for Gate A, 15 Dec 2026. Read with `requirements.md` and `design.md`.

Task ids, agents, owned paths, order, "Done when" and the gate text are copied word for word from `PLAN.md` section 6, phases B to D. If they ever differ, `PLAN.md` wins. One column is added: **Requirements**, the requirement ids the task must satisfy or prove. Notes under each table explain mappings that aren't obvious.

- A requirement can appear in several tasks: the one that builds the rule, the one that builds its screen, and the ones that test or attack it.
- A task is done when its "Done when" holds **and** its requirements pass.
- Every task that builds a screen also carries R14.6 (375 px), R14.7 (WCAG 2.2 AA) and R14.10 (loading, empty, error and no-permission states).
- Phase A (scope) produces these specs, the RLS matrix, the wireframes and the copy; it has no requirements of its own here.

## Phase B: Foundation (19–24 Dec)

| ID | Task | Agent | Owns | After | Done when | Requirements |
|---|---|---|---|---|---|---|
| B.1 | Check native phone-and-password sign-in without an SMS provider on the local Auth; choose the login mechanism; record it as a decision | Lead | – | Gate A | Decision written | R1.4, R1.6, R1.11, R1.14, R1.19 |
| B.2 | Migrations: drop the homework objects; add `parent`, `is_lead`, `person_contacts`, `parent_links`; rework `groups`, `group_members`, `messages`; add `push_subscriptions`, `push_outbox`; helpers, RLS, triggers, the functions in section 4 | Lead | `supabase/migrations/` | B.1 | `pnpm db:reset` and `pnpm db:lint` run clean | R1.7, R1.11, R1.12, R1.14, R2.5, R2.9, R2.10, R2.11, R2.12, R2.13, R2.14, R2.15, R2.16, R2.17, R2.20, R3.1, R3.2, R3.3, R3.5, R3.6, R3.7, R3.9, R3.10, R3.11, R3.12, R3.13, R3.14, R3.17, R3.18, R3.19, R4.2, R4.3, R4.8, R5.3, R5.5, R5.6, R5.9, R5.10, R5.11, R5.12, R5.15, R5.16, R6.9, R6.12, R6.14, R7.2, R7.3, R7.4, R7.5, R7.6, R7.7, R8.1, R8.2, R8.3, R8.4, R13.1, R13.2, R13.3, R13.4, R14.1, R14.2, R14.3, R14.4, R14.11, R14.13, R14.18 |
| B.3 | Seed: 2 leads and 1 coordinator, 3 teachers, 6 students, 5 parents (one with two children), 2 subjects, 4 groups (one archived), one removed member, one suspended and one deactivated user | Lead | `supabase/seed.sql` | B.2 | Every matrix column has a user | R14.1, R14.19 |
| B.4 | Contracts, types, role layouts, `proxy.ts` for the four roles | Lead | shared files | B.2 | Each role reaches only its own area | R1.2, R1.3, R1.13, R14.4, R14.5, R14.9 |
| B.5 | pgTAP tests written from the **matrix**, without reading the policies | Builder | `supabase/tests/` | B.3 | Every matrix cell has a test | R1.7, R1.12, R1.14, R2.9, R2.10, R2.12, R2.13, R2.16, R2.17, R3.5, R3.7, R3.10, R3.11, R3.13, R3.14, R3.19, R4.8, R5.5, R5.9, R5.10, R5.12, R5.15, R6.9, R7.3, R7.4, R7.6, R8.2, R8.3, R13.2, R13.3, R14.1, R14.2, R14.11, R14.13, R14.18 |
| B.6 | Sign in with phone number and password; sign out; change own password; remove invite and reset pages | Builder | `features/auth`, `app/(auth)` | B.4 | No sign-up, invite or reset-by-email route; wrong password and suspended account give the right message | R1.1, R1.2, R1.3, R1.4, R1.5, R1.6, R1.8, R1.10, R1.12, R1.13, R1.15, R1.16, R1.17, R1.18, R1.20, R14.6, R14.7, R14.10, R14.17 |
| B.7 | Admin people: create with name, phone, optional email, role; set and reset password; edit; suspend; deactivate; link parents to students; leads manage admins | Builder | `features/users`, `app/admin/people` | B.4 | Suspending blocks the next request; a coordinator can't make an admin | R2.1, R2.2, R2.3, R2.4, R2.5, R2.6, R2.7, R2.8, R2.9, R2.10, R2.11, R2.12, R2.13, R2.14, R2.15, R2.16, R2.17, R2.18, R2.19, R2.20, R2.21, R2.22, R7.7, R7.8, R14.6, R14.7, R14.10 |
| B.8 | Admin groups: create with subject and class, add and remove members (offer linked parents), archive, restore | Builder | `features/groups`, `app/admin/groups` | B.4 | Removing a member blocks their next read | R3.1, R3.2, R3.3, R3.4, R3.5, R3.6, R3.7, R3.8, R3.9, R3.10, R3.11, R3.12, R3.13, R3.14, R3.15, R3.16, R3.17, R3.18, R3.19, R3.20, R14.6, R14.7, R14.10 |
| B.9 | Attack the schema and policies | Reviewer | read-only | B.5 | Findings fixed and tested | R1.6, R1.7, R1.11, R1.12, R1.14, R2.9, R2.13, R2.16, R3.7, R3.11, R3.14, R7.3, R7.6, R14.1, R14.2, R14.3, R14.18 |

The lead does B.1 to B.4 first. Then run B.5 to B.8 together, then B.9.

**Gate B:** pgTAP passes for the whole matrix; the database linter and Security Advisor show no unresolved errors; admins can create people and groups on the preview.

**Notes**

- B.1 is done: every login is an internal email address made from the login ID, and the phone provider stays off (`docs/decisions.md`, "How M1 is built"; `design.md` section 6.2, MC1). B.2 checks that hosted Auth accepts the domain in `LOGIN_EMAIL_DOMAIN` (a subdomain the client owns with no mail records, MC3) and repeats the K1–K3 tests against hosted Auth with login IDs.
- B.2: "the functions in section 4" means `PLAN.md` section 4. `design.md` sections 2 and 7 list every object to drop, keep, rework and add, including the functions this spec adds (`update_group`, `group_messages`, `set_lead`, `link_parent`, `unlink_parent`, `admin_people`, `approve_login_change`, `save_push_subscription`, `delete_push_subscription`, `push_health`, `sweep`) and the helper `admin_target_ok`. `design.md` section 20 is the one list of final names (MC50). Access tokens are set to 10 minutes (MC32). `erase_content` is written only if the legal advice requires it (MC44). The push functions and the outbox trigger may wait for C.1; their tables are created here. Ask the owner before dropping anything on the hosted database.
- B.4 holds the login ID contract (`design.md` section 6.1) and the time formatting helper (section 15), since both are shared files.
- B.6 carries R14.17 because it removes the invite and reset email paths. There is no forced password change at first sign-in (R1.12, MC5).
- B.8 also manages subjects and classes (R3.2), which live on the admin groups screens.

## Phase C: Messaging (26–31 Dec)

| ID | Task | Agent | Owns | After | Done when | Requirements |
|---|---|---|---|---|---|---|
| C.1 | Contracts for chat and push; push sender module; outbox trigger; one-minute retry schedule; tests | Lead | shared files | Gate B | pgTAP and unit tests cover each | R6.15, R8.10, R9.1, R9.2, R9.3, R9.4, R9.5, R9.6, R9.7, R9.8, R9.11, R9.12, R11.3, R11.4, R11.6, R11.7, R11.8, R11.15, R11.17, R11.18, R11.19, R13.8, R14.17 |
| C.2 | My groups and group chat: list with unread counts, live updates, send text, photo and PDF, open files, "removed by admin", group info, mark as read, archived groups gone | Builder | `features/chat`, `app/chat` | C.1 | Live between two phones; a removed member stops seeing it at once | R4.1, R4.2, R4.3, R4.4, R4.5, R4.6, R4.7, R4.8, R4.9, R5.1, R5.2, R5.3, R5.4, R5.5, R5.6, R5.7, R5.8, R5.9, R5.10, R5.11, R5.12, R5.13, R5.14, R5.15, R5.16, R5.17, R5.18, R5.19, R5.20, R5.21, R5.22, R6.1, R6.2, R6.3, R6.4, R6.5, R6.6, R6.7, R6.8, R6.9, R6.10, R6.11, R6.12, R6.13, R6.14, R6.16, R7.1, R7.2, R7.4, R7.5, R8.11, R9.9, R14.4, R14.6, R14.7, R14.8, R14.10 |
| C.3 | Push: allow-notifications screen, subscribe and unsubscribe (also on sign-out), service worker handlers, icon badge, iPhone install steps | Builder | `features/push`, `features/pwa`, `public/` | C.1 | A message reaches a locked Android phone and an installed iPhone | R1.9, R4.9, R11.1, R11.2, R11.5, R11.9, R11.10, R11.11, R11.12, R11.13, R11.14, R11.20, R11.21, R12.1, R12.2, R12.3, R12.4, R12.5, R12.6, R12.7, R12.8, R14.6, R14.7, R14.10 |
| C.4 | Admin moderation: flag queue, hide with reason, hidden originals, group history across members, export a group as PDF and CSV with database times | Builder | `features/moderation`, `app/admin/moderation`, `app/admin/groups/[id]` | C.1 | Hidden text is gone for members and kept in audit; export has no phone numbers | R5.14, R8.1, R8.4, R8.5, R8.6, R8.7, R8.8, R8.9, R9.10, R10.1, R10.2, R10.3, R10.4, R10.5, R10.6, R10.7, R10.8, R10.9, R11.16, R13.5, R13.6, R14.6, R14.7, R14.10 |
| C.5 | Playwright: admin makes a group, teacher posts a PDF, parent and student read it, admin hides one, member removed, group archived and restored | Builder | `e2e/messaging.spec.ts` | C.2–C.4 | Passes at phone and desktop size | R3.7, R3.11, R3.12, R5.3, R6.6, R8.1, R14.6, R15.1, R15.2, R15.3, R15.4, R15.5, R15.6, R15.7 |
| C.6 | Attack groups, files, push and export | Reviewer | read-only | C.2–C.4 | Findings fixed and tested | R3.7, R5.5, R5.9, R5.10, R5.15, R6.6, R6.7, R6.8, R6.9, R6.14, R7.3, R10.3, R10.5, R11.4, R11.8, R11.13, R11.15, R11.19, R13.6, R14.2, R14.3, R14.13 |

**Must try in C.6:** reading a group you're not in by changing ids; reading after removal or archive with an old token or an open live channel; finding a phone number through `group_people`, errors, push payloads, file names or the export; posting to an archived group; sending with a forged time; editing or deleting your own message through the API; using a file link for a group you've left; subscribing push for someone else.

**Contact flag:** a database trigger checks each message for phone numbers (in any common format, including spelled-out digits), emails, links and phrases such as "WhatsApp me" or "call me". It flags the message for admins and does not block it (M10). It can't read text inside photos or PDFs.

**If late:** launch needs C.2, C.3 and hiding messages. The flag queue and export can follow in the first week after launch.

**Gate C:** the C.5 loop passes on the preview; a push notification reaches a real Android phone and a real iPhone; all earlier tests still pass.

**Notes**

- C.1 carries the contact flag (R9.1–R9.8, R9.12): `PLAN.md` describes the trigger in phase C but gives it no task, and C.1 is the lead's database task in this phase. The trigger may already exist from B.2; C.1 extends it as in `design.md` section 11 and adds the example tables to pgTAP.
- C.1 also carries the hourly sweep (R6.15, R13.8) on the same schedule as push retries (MC49). The phase 2 review requires leftover files to be deleted before real people use the app.
- C.2 uses the file library built in phase 2 (`features/files`); if a change is needed there, the builder asks for it in its report.
- C.4 carries erasure of a single message by a lead through `erase_content` (R13.5, R13.6, MC44), built only if the legal advice requires it, and the push health panel (R11.16, MC41). Both are P1, like the flag queue and export, and follow the "If late" rule above.
- C.5's R15.3 checks the queued push rows, not delivery to a real phone; Gate C covers real phones.

## Phase D: Pilot and launch (1–6 Jan)

| ID | Task | Who | Done when | Requirements |
|---|---|---|---|---|
| D.1 | Production Supabase and Vercel in the agreed owner's accounts (M16), VAPID keys, backups, rollback plan | `vercel:deployment-expert` drafts, lead runs, **you approve** | A backup restore has been tested | R11.18, R13.7, R14.16 |
| D.2 | Production deploy and smoke test with test accounts, then remove the test data | Lead, **you approve** | Full loop works | R13.9, R14.12, R14.14, R15.7 |
| D.3 | One-page guides: coordinator (people, groups, reset, moderation) and family (install, allow notifications, sign in) | Builder | Each fits on a phone screen with pictures | R11.11, R14.15 |
| D.4 | Coordinators enter the people and groups for the pilot | **Client** | Pilot groups exist | R2.1, R3.1, R3.4 |
| D.5 | Pilot with two or three real groups for 2–3 days; check failed pushes and flags daily | **You**, client and lead | Issues logged by severity | R8.5, R11.16 |
| D.6 | Fix pilot issues, rerun the full check | Lead and builders | No blockers open | R14.1 |

**Gate D:** the client approves launch. Then coordinators add the rest of the groups.

**Notes**

- D.2 carries the load test (R14.12): `PLAN.md` section 8 asks for a test "with the expected number of groups before launch" but gives it no task. Run it on the production project before real people are added, then remove its data with the smoke-test data.
- D.2 also carries R13.9: launch with real people waits for the legal advice on retention (M11), recorded in `docs/decisions.md`.
- D.4 is done by the client's coordinators; its requirements are the admin flows they use.

## Coverage

Checked by script on 15 Dec 2026, comparing the ids defined in `requirements.md` with the Requirements column above.

| Check | Result |
|---|---|
| Requirements defined | 213 in 15 modules |
| Requirements in at least one task | 213 of 213 |
| Ids in this file that don't exist in `requirements.md` | 0 |
| `PLAN.md` section 2 needs with at least one requirement | 10 of 10 (table at the end of `requirements.md`) |
| `PLAN.md` section 1 product rules with at least one requirement | 8 of 8 |
| Tasks in `PLAN.md` phases B–D and here | 21 and 21, with wording unchanged |

This shows that every requirement has a home. It doesn't show that a task covers it well; that is for the task's own tests and the two reviews (B.9 and C.6).
