# Progress

## Replanned, 15 Dec 2026

After the scope meeting (`docs/client/2026-12-15-scope-meeting.md`) the product is a **group messaging app**. `PLAN.md` now has phases A–D (launch by 6 Jan 2027) and `docs/decisions.md` has M1–M18. The homework phases 2–5 have stopped: the gate 2 phone test is no longer needed. Section 3 of `PLAN.md` lists what is kept, reworked and removed.

| Phase | Gate | State | Date |
|---|---|---|---|
| A. Scope | A: client signs off scope, login approach and wireframes | **Approved by the owner** (relayed by the push-spike session; see below). A.1, A.3–A.6 done; A.2 skill rewrite done in phase B | 15 Dec 2026 |
| B. Foundation | B | In progress: B.1–B.9 done; the lockout decision is made (accepted as K6, 16 Dec 2026); Gate B waits for one owner decision, the account-timing risk (K1, B.9 item 1) | 15 Dec 2026 |
| C. Messaging | C | In progress: C.1 to C.4 built and merged (16 Dec, ahead of the 26 Dec start, on the owner's instruction while Gate B waited) and on production since 16 Dec 2026; C.5 (browser test), C.6 (review, fixes) and C.7 (test notification, first sign-in step, notification health, upload progress) done and on production 17 Dec; Gate C: the phone condition is met (owner, 18 Dec: pushes reached a real Android phone and an installed iPhone); the C.5 browser test has not been run against the live site, which needs the owner's OK because it writes test data there | 18 Dec 2026 |
| D. Pilot and launch | D | Started with the work that needs no approval: both guides (D.3) and a local load test (for D.2). Nothing on production has changed for D. See "Phase D" | 18 Dec 2026 |

## Phase A

| Task | Result |
|---|---|
| A.1 Login proposal | `docs/client/login-proposal.md`, also a private page for the owner to share |
| A.2 Repo | Tag `homework-phase-2`; CLAUDE.md, decisions, progress updated; old specs, copy and matrix marked superseded. The stopped alert queue is on branch `homework-phase-3-alerts`. Conventions skill rewritten for the messaging app on 15 Dec 2026, with times in the viewer's zone (`<LocalTime>`) |
| A.3 Specs | `.kiro/specs/messaging-app/`: 213 requirements in 15 modules, choices MC1–MC56, every requirement mapped to a task |
| A.4 Matrix | `docs/rls-matrix.md`: 57 objects × 11 actors, 1,254 cells, 76 attacks; open only MO-01 (archived groups), MO-17 (groups of two), MO-19 (rechecked in B.2) |
| A.5 Wireframes | `docs/wireframes/messaging/`: 9 screens, 107 states, checked at 375–1280 px |
| A.6 Copy | `docs/copy/messaging.md`: 745 texts with unique ids; 10 items need the client's or a lawyer's review |
| B.1 Login check | Supabase phone sign-in needs the phone provider on; we use an internal email address on `LOGIN_EMAIL_DOMAIN` (decisions.md) |

Specs and matrix use one set of function names (design.md section 20), checked by script on 15 Dec 2026.

**Gate A questions for the client:** M1 personal passwords; M2 the letter for a child on a parent's phone; M5 history for new members; M7 / MO-01 whether members can still read an archived group; M9 hide only, no edit; M10 flag or block contact details; M11 legal advice on keeping everything; M17 numbers; MO-17 whether a group of two is allowed; spreadsheet import of about 940 people (not in scope); push for coordinators on flags; Arabic; the app's name; Android shows the number on the icon on the tested phone, though some launchers (Pixel-style) show only a dot; the sender of a flagged message is not told.

**Gate A, 15 Dec 2026.** The owner said "Gate A is approved. Continue Building." with every decision as proposed: M1 personal passwords, M2 the letter, M5 full history for new members, M7 / MO-01 members lose an archived group, MO-17 groups of two allowed, M10 flag and do not block. This came through the session that ran the push spike, not directly to the building session; the owner can correct it here. The other Gate A questions (M11 legal advice, the app's name, Arabic, the spreadsheet import) stay open and do not block phase B.

## Phase B

| Task | Result |
|---|---|
| B.1 Login check | See phase A |
| B.2 Schema, policies, functions | `081bdc1`. Nine migrations replace the homework schema; `db reset` and `db lint` clean; objects match design.md section 20. Differences from the specs: push endpoints must be on the FCM, Mozilla, Apple or WNS hosts with no port; `record_push_result` takes a fifth argument, the subscription ids that worked; `erase_content` is not built (phase D, if the client asks) |
| B.3 Seed | `081bdc1`. 17 invented people, 4 groups, 11 messages, one flagged and hidden; smoke-tested over the REST API for each role |
| B.4 Contracts and routing | `f5a7fe8`. Homework code removed; types, copy (741 keys), contracts, session, shell and proxy rebuilt. Type-check, lint, 149 unit tests and build pass. Login IDs use `isPossible()`, because `isValid()` refuses the reserved +44 7700 900xxx range |
| A.2 Conventions skill | `ae8b4af`. Rewritten for the messaging app; times in the viewer's zone through `<LocalTime>` |
| B.5 Database and API tests | `8e6cb78`. 927 pgTAP assertions from the matrix (10 to-do for `erase_content`, P1) and 56 API tests. The lead's run found a harness bug (a function in the select list was never evaluated) and one database bug: `my_account` answered a token whose session had ended; fixed in migration `20261216201000` |
| B.6 Sign-in and profile | `a537a1e`. Phone and password, one message for a wrong number or password, failures counted per HMAC of the login ID, paused shown only after the right password, own password change. App name "Class Chat" until the client gives one; on 16 Dec 2026 the owner set the name to "ClassChat" (header, browser title, install name, offline page), after a brief rename to "Class Notes" that never reached production |
| B.7 Admin people | `6ab091d`. Create, edit, login change, reset, status, lead, parent links; only leads manage admins; a number search never reaches the address bar |
| B.8 Admin groups | `d4bcaf1`. Groups, members (linked parents offered on add and remove), archive, restore, subject and class labels. A label's archive time now comes from the database clock |
| B.9 Independent review | A new reviewer attacked the schema, policies, Auth and server actions on the local stack. No break of rules 1 and 3–8 in the database or server actions. Seven findings, below |

**B.9 findings and what was done**

1. *Medium, open (owner):* anyone can tell whether a phone number has an account: Auth's one-time-code and magic-link calls answer differently for a known login, and a wrong password takes about 0.1 s longer for a known one (K1, MO-19). Email codes and links are on locally, against G-config-02; the CLI can't switch them off, but the database already refuses those sessions (new API test). **Hosted: done 15 Dec 2026** (owner switched off "Enable magic links and email OTP"). Checked from outside: a code request for the confirmed lead login now gets `email_provider_disabled` (HTTP 422), and password sign-in still answers `invalid_credentials` for a wrong password. The timing difference is Auth's own and stays an accepted K1 risk unless the owner decides otherwise.
2. *Medium, partly fixed, rest accepted (K6):* the lockout (10 failures in 15 minutes per login) lives only in our server, so a direct call to Auth with the public key bypasses it, leaving Auth's 30 tries per 5 minutes per IP. Fixed: the own-password change now counts wrong current passwords and respects the lockout. The owner accepted the rest of the risk on 16 Dec 2026 (K6 in `docs/decisions.md`): no Team plan hook and no Turnstile for now; both stay available.
3. *Low, fixed:* the push spike's unauthenticated send route, `spike-sw.js` and the proxy matcher entries were on this branch; removed. Gone from production since the 15 Dec deploy; checked again on 16 Dec 2026 (`/spike-sw.js` now redirects to sign-in).
4. *Low, follow-up C.3/C.4:* the contact flagger misses spelled-out and non-Latin digits, and push previews show the first line. Fix with C.3: broaden `contact_reasons` across Unicode digit classes, or show no message text in pushes.
5. *Low, fixed:* after a failed password write, the one-minute approval stayed open for anyone holding the old password. Migration `20261216201100` adds `withdraw_password_change`, called by both password paths on failure.
6. *Low, fixed ahead of the files task:* `keepUpload` now takes the server-chosen folder and refuses any other path before the move.
7. *Low, accepted:* sign-in sends the first `x-forwarded-for` hop to Auth; safe on Vercel, which sets it. Recorded in `src/lib/supabase/auth.ts`.

**Full check after the B.9 fixes, 15 Dec 2026:** typecheck, lint, 220 unit tests, 57 API tests (1 to-do), db reset, db lint, 927 pgTAP assertions, build and 34 browser tests pass. The browser tests now run on two workers: four left pages stuck loading on this machine.

**Full check, 15 Dec 2026, on `8e6cb78`:** typecheck, lint, 226 unit tests, 56 API tests, db reset, db lint, 927 pgTAP assertions, build and 34 browser tests at phone and desktop size pass.

**Follow-ups noted at the merges:** texts the builders wrote inline need copy keys (people, groups and profile screens); `archive` and `search` icons; the admin "Open" chat link and the flag badge on the groups list wait for phase C; the generated types show `login_suffix` and `email` as never null; Realtime drops the first broadcast after a database restart, so the chat screen must refetch on reconnect (C.2).

**Push spike, 15 Dec 2026** (PR #4, tested by the owner on a real Android phone in Chrome and a real iPhone as a home-screen app on iOS 16.4+, against the production spike page): a notification sent while the phone was locked arrived on the lock screen of both; both showed the number on the app icon (`setAppBadge`, from the page and from the service worker on push). This lowers the risk for C.3 and covers half of Gate C's phone condition; Gate C still needs the real C.3 build to pass the same test. PR #4 lists the gotchas and the code to reuse. **Before the pilot:** the spike is removed from `replan-messaging` (B.9); set `VAPID_*` as project environment variables (C.3/D.1); today production serves the public spike routes and the VAPID keys are on that one deployment only.

## Phase C

| Task | Result |
|---|---|
| Before C.1 | PR #15: pgTAP helpers defer constraints again after each step (the `has_contacts` trigger fired early in later steps), two pgTAP tests for the rule, and a `contacts_required` message for admins. PR #16: the e2e helper picks another login number when one is taken (one run in five failed on it). Full check on main after both: 248 unit, 57 API (1 to-do), db lint, 929 pgTAP, build, 34 browser tests. PR #17 (another session, owner-approved): **CI runs on GitHub for the first time** and passes, in three jobs (types, lint and unit; database and API; browser tests), each on a fresh Supabase; each test file has its own block of login numbers; `scripts/local-env.mjs` now writes `LOGIN_EMAIL_DOMAIN`, without which every CI sign-in failed. Full check on main after it passed |
| C.1 Contracts, push sender, job, flag | Contracts `push.ts` (subscription form, claimed push, payload, error codes) and chat rows in `messages.ts` (`myGroupRow`, `chatMessageRow`, `groupPersonRow`, `markReadForm`). Push sender `src/features/push/server/sender.ts` (`web-push` 4: TTL 24 h, urgency high, a Topic per group, 20 recipients at a time, 10 s per device, errors as codes) and `announce(messageId)` for the send actions, which runs it in `after()`. Jobs `GET /api/jobs/push` (every minute: starts 20-recipient passes for up to 45 s) and `GET /api/jobs/sweep` (hourly: `sweep()`, then leftover uploads through `unlinked_files`, `src/features/files/sweep.ts`): both take `Authorization: Bearer $CRON_SECRET` compared in constant time and answer 404 to anyone else. Migration `20261216201300_contact_flag_wider`: digits of eight more Indian scripts, Arabic number words, numbers mixing digits and words (B.9 finding 4). `220_contact_flag.test.sql`: 30 must-flag and 14 must-not-flag examples; the new cases were checked to fail on the old function. The outbox trigger, `claim_push` and `record_push_result` were already built in B.2 and tested in 100 and 190 |
| C.2 to C.4 contracts (lead, PR #24, #25) | `src/features/files/actions.ts`: `requestUpload`, `sendAttachment`, `openFile` for chat, the only chat code with the secret key (the group's folder is read as the person first). `exportForm` and `EXPORT_MAX_ROWS`. Copy 9.4's un-hide texts removed (C13, MO-07). Migration `20261216201500_admin_history`: `admin_group_history` (G-fn-47) and `admin_group_events` (G-fn-48), admin-only reads so the history screen never works out labels or audit formats itself (raised by a read-only session; 38 pgTAP tests). PDFKit added, kept out of the bundle |
| C.2 My groups and chat (builder, PR #27) | `/chat` with unread counts ("99+"), `/chat/[groupId]` (live over the private Broadcast channel as a hint only; text with a client id kept across retries; photos and PDFs through the files actions; 60-second links on each tap; "Removed by admin"; mark as read, and the app badge follows the unread total), `/chat/[groupId]/info`. Full check: 431 unit, 57 API, 1,042 pgTAP, build, 34 e2e |
| C.3 Push client (builder, PR #26) | `/notifications` (install and allow; asks only on a tap), save and delete subscription actions, re-save on load, service worker v3 (push, one notification per group, badge, click to `/chat/{id}`). Sign-out in the header and on the paused page closes shown previews and unsubscribes first (3 s at most). Alerts nav item. Full check: 376 unit, 1,042 pgTAP, 34 e2e |
| C.4 Moderation (builder, PR #28) | `/admin/moderation` (flag queue: hide with a required reason, no un-hide; "This is fine"; hidden messages with originals), `/admin/groups/[id]/history` (filters, files, members, changes), `/admin/groups/[id]/export` (CSV and PDF built in memory by a POST route for admins from our own origin; Noto fonts for Latin, Devanagari and Arabic; 5,000 rows in about 10 s). "Messages to review" nav item; History and Export on the group page |
| C.5 Browser test (builder, PR #37) | `e2e/messaging.spec.ts`, at phone and desktop size, all through the screens: an admin creates a group and adds a teacher, student and parent; the teacher posts a PDF; the student sees it arrive live and opens it (signed link answered), as does the parent; member pages hold no other person's login ID or number; the admin hides a flagged message (the student sees "Removed by admin" and not the text); the student is removed (empty list, group URL not found); archive and restore. About 40 s alone, 1.6 min with both sizes in parallel. Full check on `ac7e854`: 509 unit, 57 API, 1,070 pgTAP, build, 36 e2e |
| C.6 Independent review | A fresh reviewer attacked groups, chat, files, push and export on the local stack (SQL as each person, real API, Storage and Realtime calls). Held: changing ids, removal, archive, suspension and dead sessions (reads, posts, uploads, live channels, with the socket's token swapped), posting to archived groups, forged times, editing or deleting, file links after leaving, push subscriptions for someone else, contact details through answers and errors, admin-only functions. **Medium, fixed (PR #39):** a number or email with uncommon separators (`07700•900•999`, keycap digits, `zero7700nine00999`, `name@school·com`) wasn't flagged and went to lock screens with the sender's name; the flag now takes any separator except a comma, colon, equals sign or slash, and `claim_push` shows "New message" for any first line with nine or more digits. **Low, rule clarified:** `add_members` adds a parent named among the people without a link; that matches the decisions and the screens, so MA-66 and G-fn-13 now say so, pinned by a test. Unverified by the reviewer: Realtime closing a channel when a never-refreshed token runs out (600 s); hosted `jwt_expiry`; a very small ordering window for messages that wait on the group lock |
| C.7 Push extras and upload progress (17 Dec, PRs #42 to #45, review fixes in #46) | Lead contracts (#42): migration `20261217110000_push_test_and_health` with the server-only `test_push_target` and `record_test_push` (G-fn-51, G-fn-52; a test goes only to the device that asked, if it is the person's own, at most 3 in 10 minutes, no outbox row) and `push_health(days, tz)` (whole days in the admin's zone, failures by code, devices, last delivery); `sendTest` in the sender. **C.7a** (#43): "Send me a test notification" on `/notifications`; a teacher, student or parent's first sign-in on a device goes to `/notifications?first=1` once (cookie `cc_onboarded`, R12.2, MC48), admins never; e2e sign-ins carry the cookie. **C.7b** (#44): `/admin/moderation/notifications`, notification health (R11.16, P1, MC41), counts and codes only. **C.7c** (#45): photo and PDF uploads sent with XMLHttpRequest (the same request as supabase-js) for real progress and a "Stop sending" that aborts. **Independent review:** no critical, high or medium; four lows fixed in #46: admins could get a test push (now refused in the database and the button hidden, R11.17); the last delivery counted admins' devices; the `push_subscriptions` matrix rows didn't list the new functions; "7 days" showed a part of an eighth day. Also a hand-typed zone that Intl accepts and Postgres doesn't now falls back to UTC. **On hosted since 17 Dec 2026** (owner's instruction): migration `20261217110000` applied after a dry run that listed only it; the hosted linter finds nothing and local and hosted histories match; `push_health(days, tz)` is `security definer` with an empty `search_path`, executable by `authenticated` and not `anon`; `test_push_target` and `record_test_push` likewise, executable by `service_role` only. Then `vercel deploy --prod` from main `a127f0d`, aliased to both addresses. Checked from outside on both: `/login` 200; `/notifications`, `/admin/moderation/notifications` and `/chat` redirect to sign-in; the push job answers 404 without or with a wrong secret; `sw.js` is v3; the `push` schedule ran 10 times since, with no failures. Not checked live: the test button on a real phone, the health page signed in, an upload with progress. Tester tracker: C.7a to C.7c `ready` |

**C.1 notes**

- *Independent review of C.1 (PR #18), 16 Dec 2026:* no critical or high findings; one medium and five low, all fixed before merging:
  1. *Medium:* the flag missed `050/1234567`, `O5O1234567` and similar, and an unflagged first line reaches lock screens (R11.4). Now a slash between groups of three or more digits, or an underscore or bar, may split a number, and O beside a digit is a zero.
  2. Errors web-push raises before sending (a subscription's malformed keys, a malformed `VAPID_SUBJECT`) were retried as `timeout`. VAPID settings are now checked once, the subject the way web-push checks it, and nothing is sent if they are wrong; any other error raised before sending fails that push (`bad_request`) without a retry.
  3. and 6. A pass of 200 could outlast the function and widen the gap between the membership check and the send. Claims are now 20 at a time (one pass is at most 10 s) and no pass starts after 45 s.
  4. `claim_push` counted skipped rows towards its limit, so a batch of only skipped rows returned nothing and the job stopped. Migration `20261216201400_push_pacing` lets it look up to five times further; and `record_push_result` now holds a retried row for one minute instead of releasing it, so the job never takes it straight back (matrix G-fn-35 updated, with its pgTAP test, and a new one for the limit).
  5. New false positives (`Do 12, 13, 14…`, `Room no 204, 205`, `triple 100`): "do", "no", "sat", "tin", "che", "ath" don't count in the mixed check, and "double/triple" repeat one digit. 65 flag examples now (40 flag, 24 don't).
  Also from its notes: the ESLint exception for the secret key is narrowed to `features/push/server/` (design.md 1.2), and the sweep has its own hourly route.
- *Second independent review (the fix commit), 16 Dec 2026:* one medium and four low, fixed:
  1. *Medium:* the first fix deleted a subscription on any error raised before sending, so a `VAPID_SUBJECT` that passed our check but not web-push's (`https://<your-site>`) would have deleted every device. Now only 404 or 410 deletes (as G-fn-35 says), the subject is checked with `new URL()` as web-push does, and only Node's network codes count as "no answer" (an invalid curve key fails instead of retrying).
  2. The comma, colon and "and/then" joiners flagged ordinary maths and history (`299,792,458`, `sum of 45678 and 12345`): removed. US and year-first dates are taken out before the check. **Accepted misses:** `98765,43210`, `98765 and 43210`, digits split by a word such as "do" or "x". 74 flag examples now (37 flag, 36 don't).
  3. Runs of O longer than two: the O-to-zero step now repeats (at most ten times).
  4. `claim_push` looks up to 1,000 rows ahead whatever its limit (it was five times the limit, 100 for a claim of 20).
  5. Matrix G-fn-34 and G-fn-35 wording brought up to date.
  Left as they are: the job routes answer 405 to other methods (R11.15 "refuse" holds); `record_push_result` has no claim token, so a run stalled over 2 minutes could double-send (as before C.1).
- *Environment:* `NEXT_PUBLIC_VAPID_PUBLIC_KEY` (as PLAN section 4 and design.md 9.1 say; the spike used `VAPID_PUBLIC_KEY`), `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT`, `CRON_SECRET`. Without the VAPID keys the sender logs once and leaves rows queued.
- *Ownership for the builders:* C.3 owns `features/push` except `features/push/server/` (lead). C.2's send actions call `announce()` with the new message id.
- **Applied to hosted, 16 Dec 2026** (owner's instruction): `20261216201300` and `20261216201400`, after a dry run that listed only those two. Afterwards the hosted linter found nothing, the local and hosted histories match, `claim_push` and `record_push_result` have the new bodies and are still `security definer` with an empty `search_path` and executable by `service_role` only, `contact_reasons` is executable by nobody else, and it flags `reach me 050/1234567` but not `299,792,458`.
- **Scheduler chosen by the owner, 17 Dec 2026:** a Vercel schedule (the owner is on Vercel Pro, which allows one a minute). `vercel.json` has two path schedules, sent as GET with `Authorization: Bearer $CRON_SECRET`, which the routes already check in constant time: `push` every minute on `/api/jobs/push`, `sweep` hourly on `/api/jobs/sweep`. Any other caller still gets 404, so G-config-13 holds and no `pg_cron` waiver is needed. Schedule names must stay the same: renaming one deletes it and its history. Check runs with `npx vercel@latest schedules executions list push --since 1d`.

**C.2 to C.4 notes**

- *Independent review of the admin reads and the files actions (PR #25), 16 Dec 2026:* one **high**, fixed before merging: `inFolder` took a file name of any uuid version, and members can read `messages.attachment_path` through the table grant, so a member could have the secret key move a file already linked to another message (taking it from that message, reposting a hidden message's file, or leaving it for the sweep to delete). Now only the version 4 names `prepare_upload` makes are accepted; a retry still finds its kept file. Two lows fixed: erasures are listed as `content.erased`, not as hides; more pgTAP for the events function.
- *Independent review of the three builders' branches, 16 Dec 2026:* no high. Fixed: (medium) sign-out left earlier previews in the notification tray, so the next person on a shared phone could read them; the paused-account page's sign-out didn't unsubscribe; a push without a group id showed nothing (`renotify` needs a tag); a full chat read now re-reads older pages too, so a missed hide never leaves words on screen; the change log's erasure text.
- *Follow-ups, not done:*
  1. *Done 17 Dec (PR #35):* the export reads `export_group_json`, one JSON array, so the 1,000-row cap is gone; more than 20,000 rows is refused with `too_many_rows` before anything is built or audited.
  2. *Done 17 Dec (PRs #35 and #36):* no person reads `messages.attachment_path`, admins included. `openFile` selects the message as the person, then asks the server-only `attachment_path_for` (G-fn-50), which checks the same right again. #35 first read the path with the secret key, which has no select on `messages`, so no file opened; C.5's first run caught it before any deploy and #36 fixed it. **On hosted since 17 Dec 2026:** migrations `20261217100000`, `20261217100100` and `20261217100200` (C.6 fixes), applied with the deploy of `7d96125` (see "Deploy, 17 Dec 2026" below).
  3. Copy: desktop install steps, the export PDF's labels (now English in code), a "no longer in the group" marker. Not built: "send me a test notification", the first-sign-in redirect to `/notifications` (R12.2), upload progress and cancel (needs XHR), flag notes.
- *Production deploy, 16 Dec 2026* (owner's instruction): migration `20261216201500_admin_history` applied to hosted after a dry run that listed only it; the hosted linter finds nothing, local and hosted histories match, and both new functions are `security definer` with an empty `search_path`, executable by `authenticated` and not by `anon`. Then `vercel deploy --prod` from main `5c6c682` (full check passed on `01ca5ec`; `5c6c682` adds only this file), aliased to both addresses. Checked from outside on both: `/login` answers 200 with the name ClassChat in the manifest; `/chat`, `/notifications` and `/admin/moderation` redirect to sign-in; `sw.js` is v3; the export route redirects without a session; the push and sweep jobs answer 404 without the secret. Not checked live yet: a signed-in chat, history and a PDF export (the fonts are traced into that one function). Tester tracker: C.2–C.4 `ready`.
- *Push keys, 16 Dec 2026* (owner's instruction): a new VAPID key pair (the spike's keys lived on one old deployment only), `VAPID_SUBJECT` set to the site's https address (no personal email) and a random `CRON_SECRET`, all four added to the Vercel project for Production as sensitive values; a copy is in `.env.production-push.local` in the main checkout (git ignores it). Production redeployed from main `80a9744` so the public key is built in. The push job still answers 404 to a wrong secret. Pushes go out from `announce()` when a message is sent; the one-minute job (retries and backlog) has nothing calling it until the owner picks the scheduler. No device had subscribed on hosted at the time (0 rows). **Owner, 16 Dec 2026:** notifications work on the live build. **Corrected 17 Dec:** a read-only check of hosted by another session found one subscribed device (Android, 18:10 UTC) with no successful push yet, and no outbox rows since the deploy with the keys: the last message came 12 s before the device subscribed. So the app's own pipeline (message, outbox, sender, device) has not yet delivered a push on hosted, and the owner's report is not yet backed by it. To prove it: another member sends one message to a group of the subscribed person; the outbox row should become `sent` and `last_success_at` get a time. 30 older outbox rows stay pending from before the keys; `claim_push` expires rows over 24 hours, so a scheduler started after 22:11 IST on 17 Dec won't send them late. Gate C still needs a real Android phone and a real iPhone (home-screen app).
- *Deploy, 17 Dec 2026* (owner's OK, run by the session that set up the schedules): the dry run listed only `20261217100000`, `20261217100100` and `20261217100200`; they were applied and the hosted linter found no errors. Straight after, `vercel deploy --prod` from main `7d96125` (PR #41, the schedules). Checked on hosted: `attachment_path_for` and `export_group_json` are `security definer` with an empty `search_path`; `export_group_json` is executable by `authenticated` and not `anon`, `attachment_path_for` by `service_role` only; `authenticated` has no select on `messages.attachment_path`. The `push` schedule answered 200 on all 22 runs checked and the first hourly `sweep` (13:00 UTC) answered 200; outside calls without the secret, or with a wrong one, got 404 on both routes and both addresses. **Not checked live yet:** a member opening a file and an admin exporting, signed in (no session holds a working login; the owner was asked). Tester tracker: build `7d96125`, notes on C.2 to C.4 updated.
- *Gate C phones, 18 Dec 2026:* the owner reports that pushes from the live build (`a127f0d`) reached a real Android phone and a real iPhone with the app on the Home Screen. Hosted records (read-only check): the Android device (`fcm.googleapis.com`) last received a push at 03:25 UTC 18 Dec, after two test notifications on 17 Dec and 11 message pushes `sent` in all. The iPhone person (a teacher) sent a test notification at 01:23 UTC; their current device (`web.push.apple.com`) subscribed at 03:26 UTC and replaced the one that test went to, so the iPhone delivery rests on the owner's report, and the current iPhone device has no recorded delivery yet. A test from that iPhone, or a message to one of its groups, would set its `last_success_at`. The tracker has no tester results yet. Gate C's last condition, the C.5 loop run against the live site, waits for the owner's OK (it creates groups, accounts and messages there).
- *Process:* agent worktrees start from `main`, not from the lead's branch, so a builder that needs unmerged lead work must fast-forward first; a worktree with no changes is removed when its agent stops.

## Phase D

| Task | Result |
|---|---|
| D.3 Guides | `docs/guides/family-guide.html` (15 Dec) and `docs/guides/coordinator-guide.html` (18 Dec): people, groups, password resets, remove / suspend / deactivate, reviewing messages, archive, history, export, who has no notifications. Labels checked against the text the screens really use. No sideways scrolling at 375 and 1280 px. Not yet tried by a coordinator |
| D.2 Load test, local part | `pnpm db:reset && pnpm load` (`scripts/load/`): 400 students, 500 parents, 40 teachers, 500 groups (M17), 100 people who have left, 139,000 messages, 1.1 million push rows. It plays what the app does against the database, the API and Realtime, and never contacts a push service. **The hosted run (R14.12) is still to do** |

**Load test, 18 Dec 2026, on one laptop running the whole Supabase stack.** 95th percentile:

| What | Result |
|---|---|
| One person, nobody else there | account 27 ms, My groups 30 ms, open a chat 53 ms, mark read 45 ms |
| 120 chats open, 300 more people on their list, one message a second | no failed requests; all 2,840 live events arrived, within 0.47 s of sending (R4.4 asks for 2 s); send 0.41 s; reading the new messages 0.59 s and marking them read 0.74 s, over our own 0.5 s target |
| Export of a 5,000-message group, database part | 1.1 s (R10.8 asks for 30 s for the whole file) |
| All 940 people open the app within a minute | **Not shown.** The laptop was full: requests queued for up to 27 s before they were sent. The slowest call was Auth's user check (3.6 s), not the chat reads |

Full check on the branch, 18 Dec: 556 unit, 57 API (1 to-do), db lint, 1,114 pgTAP, build, 40 browser tests (on port 3217: an old push-spike server holds 3100).

The script ends with FAILED on this machine, because of the rows over target above and finding 2. The rush must be measured on the hosted project.

**Findings**

1. *Fixed:* the API returns at most 1,000 rows and says nothing. The admin People list, the member picker and the parent links read everything in one call, so past 1,000 accounts (about 946 are planned, and accounts are never deleted) people would have vanished from the admin screens. They now read in pages (`src/lib/supabase/read-all.ts`); the test reads back all 1,057.
2. *Open:* `push_health` takes 2.4 s for 7 days and 3.6 to 5 s for 30 with a month of push rows at full scale. Only admins see it. It needs a migration.
3. *Open, owner (D.1):* Supabase Pro allows 500 live connections and 500 live messages a second while its spend cap is on; 10,000 and 2,500 with it off (checked in their documentation, 18 Dec 2026). Above 500 connections they charge US$10 per 1,000. Each person with a chat open is one connection. Over the limit, chats still refresh every 60 seconds, but not live.
4. *Open:* every page asks Auth for the person (`getUser`) and then reads `my_account`, which checks the live session itself. The Auth call was the slowest part of opening a page, alone (175 ms) and in the rush. Dropping it would change an access check, so it needs its own review.
5. *For D.2:* people, groups and messages can't be deleted, so load-test data can't be removed from a project one row at a time. Run the hosted test on the new production project before anything real is there, then reset that database from the migrations. The script refuses a hosted address today, because it signs its own tokens with the local secret.
6. *Open, found by the guide's builder:* **admins can't post in a group.** M15 and R5.14 say they can, labelled Admin, and the database allows it, but `/chat` and `sendMessage` refuse admins and the admin area has no message box. The hide screen still says "post the right version yourself". The coordinator guide describes the app as it is.

Everything below this line is the record of the homework app, kept because most of it is reused.

## Homework app phases (stopped)

| Phase | Gate | State | Date |
|---|---|---|---|
| 0. Specs | 0: owner approves scope, wireframes and RLS matrix | Done. Approved by the owner | 14 Dec 2026 |
| 1. Foundation | 1 | Done. The three gate conditions are met. CI has still never run (GitHub billing) | 14 Dec 2026 |
| 2. Homework loop | 2 | Online; phone test dropped at the replan. Pull request 2 (`phase-2` into `main`) merged | Online 15 Dec 2026 |

## Phase 0

| Task | Result |
|---|---|
| 0.1 Repo, scaffold, CI | Type-check, lint, unit test, build and browser smoke test pass on this machine. The CI workflow is written but has never run, because of the GitHub account's billing |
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
| 1.4 Database tests | Built: 43 files. Ids for functions not built yet are left for their phase |
| 1.5 Sign-in and profile | Built |
| 1.6 Admin users | Built |
| 1.7 Classes and transfers | Built |
| 1.8 Install as an app | Built. Not tried on a real phone |
| 1.10 Independent review | Done. 1 critical, 2 medium and 2 low findings, all fixed. The critical one: guardian phone numbers could be worked out from the API's row estimates |

**Final full check, 14 Dec 2026, on `21c71a3`** (the last Phase 1 code plus the Phase 2 contracts and reminder job): types, lint, 241 unit tests, 28 API tests, 3,918 database assertions, build, and 50 browser tests at phone and desktop size all pass.

**Checked by hand only:** a message sent while its chat is closing is refused and not stored.

**Not built yet, on purpose:** the five `report_…` functions and `erase_content` (4.1), `claim_alert`, `record_alert_result`, `apply_alert_status`, `stuck_alerts` (phase 3).

**Proven against the real local Auth, Storage and Realtime** (`pnpm test:api`):

- The trigger on `auth.users` blocks email and phone changes, and an admin's approval works once (C33, C46).
- A token stops working as soon as its session ends (C44), and a suspended user's very next request gets nothing.
- Live chat reaches only the pair, and holds no text. Someone suspended while connected hears nothing.
- No signed-in user can list, sign or upload a file directly.
- What Auth gives away about existing accounts: see "Accepted risks" in `decisions.md`.

**Still to measure:** what `has_live_session()` costs per query with 500 students (5.x, load test).

## Phase 2

| Task | State |
|---|---|
| 2.1 Contracts and database functions | Built |
| 2.2 File library | Built: uploads go straight to Storage, the server checks the stored file, links live 60 seconds |
| 2.4 Student dashboard | Built. "Overdue" is decided by the database's clock |
| 2.3 Teacher's homework and groups | Built: list, drafts, groups, choosing who gets it, publishing, deleting a draft |
| 2.5 Student's homework page | Built: open the PDF, add and check pages, hand in once, then read only |
| 2.6 Deadline reminders | Built by the lead: only a few lines were left. **To prove on Vercel:** that the hourly schedule in `vercel.json` reaches the route, and that the route has no public address there |
| 2.7 Browser tests of the loop | Built: `e2e/homework.spec.ts`, five tests at phone and desktop size |
| 2.8 Calls that bypass RLS, and an independent review | Done. The secret key is used only for accounts, files and the reminder job, as `design.md` 5.3 allows. The review found one serious hole, now closed: see below |
| Message when the connection drops | Fixed: it says to check the connection, instead of blaming our side |

**What the review found (14 Dec 2026)**

| Finding | What was done |
|---|---|
| **High.** After handing in, a student could still change the file for up to 2 hours, by using the old upload link as a "resumable" upload. Shown on the local Storage | Each upload is moved out of reach of its link before it is checked, and the database links only moved files (C48). Tested against the real Storage |
| A small packed file, or a PNG with thousands of tiny chunks, could use up the server's memory or time | The server reads no more than the recorded size, refuses packed files, and limits the chunks |
| No limit on how often a file is checked, or on uploads in a day | 60 checks in 10 minutes and 150 uploads in a day, for each person |
| Location data in unusual parts of a photo | Comments, other programs' blocks, place fields and unknown PNG chunks are now checked too |
| Leftover files are never deleted | **Still open.** The sweep is part of 3.4. It must be running before real students use the app |
| The reminder job doesn't check who calls it | **To prove on Vercel** (see 2.6). A stranger could only start the job early: it returns nothing, and a second run adds nothing |

**Added to the database in phase 2** (four migrations, on the hosted project since 15 Dec 2026):

- `save_homework`: a draft and its targets are saved in one step. Before, a draft that named a student who had since left the teacher could never be published, because the teacher couldn't see or remove that target.
- `count_homework_audience`, `my_students`, `my_homework_counts`: facts a teacher's screen can't work out alone, or would get wrong past the API's limit of 1,000 rows.
- `create_deadline_reminders`: the hourly job.
- `count_file_check`, a daily upload limit, and kept files (C48).

**Texts to move:** some short texts on the homework screens are written in the code instead of `docs/copy/ui-copy.md`. Move them before the copy review.

**Last full check, 14 Dec 2026, on `ab82343`** (all of Phase 2): types, lint, 496 unit tests, 34 API tests, 4,006 database assertions, build, and 60 browser tests at phone and desktop size all pass.

**Next:** gate 2. The owner follows `docs/gate-2-phone-test.md` on real phones.

**Proven against the real local Storage:** an upload link can't change a linked file, whichever way it is used; a disguised program and a long cache time are refused.

**Proven online, 15 Dec 2026** (lead checks after the deploy):
- **Reminder schedule.** `deadline-reminders` is active in production, targets the private function `api/jobs/reminders`, and a run started by hand succeeded. A request to `/api/jobs/reminders` with forged schedule headers gets the app's 404 page (`X-Matched-Path: /404`): the function has no public address.
- **60-second links.** A worksheet link served the file at 0, 5, 30 and 55 seconds (from Supabase's cache after the first) and was refused (400) at 65, 80 and 120 seconds. The cache does not keep it alive.
- **Old upload link after hand-in.** Riya's ticket could not reach the kept file, by plain or resumable upload (400, invalid signature). The handed-in file she and the teacher are served is unchanged. The ticket could still put a stray copy back under the old upload name, which nothing links to. The sweep in 3.4 must delete such files.
- The hosted database linter finds nothing after the four migrations.
- Left on the hosted project: one homework, "Lead check ec7f (please ignore)", from Anil to Riya, handed in.

**Still to prove at gate 2:** iPhone HEIC photos, compressing and opening files on real phones (the owner's phone test).

## Online (since 14 Dec 2026)

| What | Where |
|---|---|
| Code | Private GitHub repo `gengirish/homework-app`. Pull request 1 (`phase-1`) merged; pull request 2 (`phase-2`) open |
| App | https://homework-app-nine-ebon.vercel.app, and since 16 Dec 2026 also https://classchat-app.vercel.app (owner-approved second address; both open `/login`; sign-ins and installs are separate per address, so testers use this one), Vercel project `homework-app`, Mumbai. The owner chose Production for Phase 1 and Phase 2. Deployed by hand with `vercel deploy --prod`; pushes don't deploy. The `vercel schedules` command needs a newer CLI than this machine's 50.9.6: use `npx vercel@latest schedules ...` |
| Database | Supabase `homework-app-preview`, free plan, Mumbai. Invented people only. `seed.sql` was not run there |
| Test accounts | Random passwords in `.env.hosted-accounts.local` in the main checkout (git ignores it) |

- **These are the project owner's own accounts.** D12 proposes that the client owns them, so they may have to move before real data goes in.
- **CI has never run.** GitHub refuses to start jobs until the account's billing is fixed.
- **Invite and reset emails don't work online yet.** The free plan refuses our email templates without our own mail sender (D11). Use temporary passwords until then.
- **Applying migrations:** `supabase db push --project-ref pnyuzosqyayqyioewvwh --dry-run` first, then with `--yes`. The folder is not linked; lint with `supabase db lint --linked --project-ref pnyuzosqyayqyioewvwh`.
- **Applying settings:** `supabase config push` fails because of those templates. Until a mail sender exists, push a copy of `config.toml` without the three `[auth.email.template.*]` blocks.

**Proven online:** all seven migrations apply; the linter finds nothing; the security advisor has no errors (its warnings are the functions people are meant to call and the 24-hour email links). Sign-up is refused. Row estimates are refused. A password change that skips our server is refused. A token stops working at sign-out. Teachers see only their students and no contact details. Admin, teacher, student and suspended student each land on the right page at phone size.

**Hosted database moved to the messaging schema, 15 Dec 2026** (owner's OK): the homework tables and their invented test data are gone. The stopped Phase 3 alert migration had been applied there, so its history row was marked reverted and `20261216200050` drops its functions first. Every migration is applied, local and hosted histories match, and the hosted linter finds nothing. A data and schema dump from just before was kept on this machine, outside the repo. **Still to do:** the old Auth accounts use email logins, so test accounts are made again with phone login IDs (the first lead is done; the rest from People); check whether the homework file buckets were left because they held files; the messaging app was deployed to production the same day (`vercel deploy --prod` from `77340d5`, with `LOGIN_EMAIL_DOMAIN=login.example.com` added there for testing; the pilot needs the client's own subdomain, G-config-14). Sign-in page, redirects and the removed spike route checked live. Production was then redeployed from main `cf01a03` (PR #11) after a full check on main passed (220 unit, 57 API with 1 to-do, db reset and lint, 927 pgTAP, build, 34 browser tests). **First lead admin on hosted:** "Admin Lead", login +44 7700 900100, made like `seed.sql` does (Auth user and identity, then `profiles` with `is_lead` and `person_contacts`) through `supabase db query --linked`, without the secret key; the password went to the owner privately. Everyone else is made from People in the app. The 8 old homework profiles can't be deleted (`on delete restrict` and the `no_delete` trigger, rule 6); on the owner's OK they were deactivated on 15 Dec 2026 in one block that does what `set_user_status` does (status `deactivated`, their `auth.sessions` deleted, one `user.status_changed` row each in `audit_log` with a system actor). Admin Lead was left alone. The CLI now needs `--project-ref pnyuzosqyayqyioewvwh` next to `--linked`. B.6–B.8 are `ready` in the tracker.

## To set on the hosted project (not in `config.toml`)

- ~~Turn off "Enable magic links and email OTP" in Auth's email provider (B.9, MO-19).~~ Done 15 Dec 2026 and checked; password sign-in still works.
- Turn on Auth "IP address forwarding". Without it, the whole school shares one sign-in limit (30 tries in 5 minutes).
- Copy the three email templates (needs our own mail sender). The link lifetime and sign-up settings are done.
- Turn off Realtime "Allow public access". Leave only `public` among the exposed schemas.

## To prove on the hosted project (the first two at gate 1, file links again at gate 4)

- Changing a login email, or turning an account back on, ends the old sessions there too.
- Auth never re-hashes a password at sign-in. The password trigger would refuse that, and the person couldn't sign in. Normal sign-ins work.
- A file link really stops working after 60 seconds, with Supabase's cache in between (C31). Proven for a worksheet on 15 Dec 2026; check again for marked work at gate 4.

## This machine

- Docker 29.3.1 answers. About 2.4 GB of 15.8 GB RAM was free with the usual apps open, so run local Supabase with only the services needed.
- Playwright tests use port 3100.
