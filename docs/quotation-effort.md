# Effort breakdown for the messaging app quotation

For the project owner, to price the quotation due 16 Dec 2026. Internal: not for the client as written. Phases and tasks are in `PLAN.md` section 6.

## Build

Days are working days of the owner's time (leading the agents, reviewing, testing on phones, talking to the client), not calendar days.

| Phase | Dates | Days | What the client gets |
|---|---|---|---|
| A. Scope | 16–18 Dec | 2 | Login proposal, screen designs for 9 screens, written scope they sign off |
| B. Foundation | 19–24 Dec | 4 | Phone-number sign-in; admin screens for people (create, reset password, suspend, link parents) and groups (create, members, archive, restore) |
| C. Messaging | 26–31 Dec | 5 | Group chat with text, photos and PDFs; unread counts; push notifications on Android and iPhone; hiding messages; contact-sharing flags; export of a group's history as proof |
| D. Pilot and launch | 1–6 Jan | 3 | Production set-up in the client's accounts, coordinator and family guides, a 2–3 day pilot, fixes, launch |
| **Total** | | **14** | |

**Already built and reused** (sign-in, admin users, instant suspension, secure files, audit log, live chat, installable app, test suite) is why this fits in 14 days. Decide whether the quote reflects that or prices the app as new.

## After launch (price separately)

| Item | Suggested basis |
|---|---|
| Support and fixes, January to March (the IGCSE rush) | Monthly retainer, or a block of days |
| Changes outside the agreed scope (replies, reactions, read receipts, search, muting, store apps) | Per change, quoted when asked |
| Store apps for Android and iOS (decided: only later, on request) | Separate quote |

## Running costs (the client pays, in their own accounts: M16)

Check current prices before quoting; plans change.

| Service | Why the free plan isn't enough |
|---|---|
| Supabase (database, sign-in, files) | Photos and PDFs are kept forever, and the free plan's storage is small; it also pauses after a week without use and has no daily backups |
| Vercel (hosting) | The free Hobby plan is for non-commercial use only; a one-minute schedule for retrying push notifications may also need a paid plan |
| Domain (optional) | A Vercel subdomain works for the pilot |

No SMS, email or WhatsApp costs: push notifications are free, and no messages are sent through paid providers.

## Assumptions to state in the quote

- Scope is `PLAN.md` section 1, with the client's decisions confirmed in phase A. Anything else is a change.
- Numbers up to about 400 students, 500 parents, 40 teachers and 500 groups (M17); more needs a load check.
- The client gives quick answers during phase A, and coordinators enter people and groups for the pilot.
- iPhone push needs iOS 16.4 or later and the app added to the home screen.
- Legal advice on keeping messages forever (UK, UAE, India; minors) is the client's responsibility.
