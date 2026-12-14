# Decisions

**Settled on 13 Dec 2026:** this is the client's own separate app, built from scratch with no code from other projects.

The project owner accepted sensible defaults for D1–D11 on 13 Dec 2026. The client has **not** confirmed them. D12 was added later and is only a proposal.
Agents: build to these and don't ask again. If an answer changes, update this file first.

| # | Decision | Cost of changing it later |
|---|---|---|
| D1 | Each student logs in with a unique email. Siblings who share a parent's inbox use plus-addresses (`parent+riya@example.com`). If an address can't receive mail, the admin sets a temporary password, which must be changed at first login | **High:** login design |
| D2 | Teachers create groups, only from students assigned to them | Medium: schema and policies |
| D3 | Numeric marks out of `max_marks`, plus an optional free-text grade of up to 10 characters | Low |
| D4 | On transfer, the old teacher loses access to the student, their work and the chat at once. The admin can reassign homework to the new teacher. Chat history stays visible to admins only; the student starts a new chat with the new teacher | **High:** policies |
| D5 | Keep messages and files; no automatic deletion. Only an admin can erase, and the log records that it happened without the erased content | Medium: needs legal advice before phase 4 |
| D6 | WhatsApp alerts go to the guardian's phone, only with recorded opt-in and consent | Low |
| D7 | Assume there is no WhatsApp Business number or verified Meta account; start verification now | None |
| D8 | Plan for 500 students and 30 teachers | Low: plan size only |
| D9 | Use a Vercel subdomain for the pilot. Who pays for the services is still open | Low |
| D10 | No Android APK for the pilot | Low |
| D11 | Resend for invites and password resets, through Supabase custom SMTP | Low |
| D12 | **Proposed, not yet accepted.** The client owns the Supabase, Vercel, GitHub and Meta accounts and all the data, and gives the project owner admin access | **High:** moving live accounts |

## Confirm with the client before phase 1
D1, D4 and D12, because they are the most expensive to change.

## Only the client can settle
D5 (retention and erasure), D7 (Meta account) and D9 (billing and domain).

## Working choices from phase 0
`.kiro/specs/homework-app/design.md` section 12 lists 47 smaller choices (C1-C47). The lead made them, and the owner accepted them at Gate 0 on 14 Dec 2026. Confirm these with the client, because families and teachers will notice them:

- **C5** Late work is always accepted and marked late.
- **C9** Published homework can't be edited, extended or withdrawn.
- **C12** When a student changes teacher, the student loses the old chat too, for good, even if the change was a mistake.
- **C15** If WhatsApp isn't ready, alerts go by email to the student's login address, which a guardian may not read.
- **C40** If homework text names a student who has left, its author still sees the name.
- **C42** How to erase everything about one student is still open. It needs legal advice before phase 4.

## Choices made in phase 1

| # | Choice | Why |
|---|---|---|
| F1 | The approved wireframe styles are the component library (`src/app/components.css`, `src/components/ui`). **shadcn/ui is not used** | The owner approved these exact screens, checked at every width. A second library would only be restyled to match |
| F2 | Confirmations are pages, not pop-ups, as in the wireframes | Works with the back button and small phones |
| F3 | A suspended user is **not** also banned in Supabase Auth. `profiles.status` alone blocks them | Auth answers "banned" even to a wrong password, so anyone could learn that an account is suspended. R1.3 asks for the explanation only after the right password. Replaces the second layer in `design.md` 7.2 |
| F4 | Invite and reset links go to a page that uses the token only when the form is sent, and live 24 hours | Mail scanners open links in advance and would use them up. Supabase has one lifetime for both kinds. Its Security Advisor may warn about anything over an hour |
| F5 | New code `archived`: nobody can be assigned to an archived class, section or subject | Missing from the matrix |
| F6 | The live channel is only a hint. Screens read messages again after joining and when the app comes back to the front | For a few seconds after Realtime starts, it accepts joins but misses events |

## Accepted risks (the owner should know)

Supabase Auth is a public service, and no setting or trigger of ours closes these. Tested on 14 Dec 2026 against the local Auth server.

| # | What someone could do | Why it is limited |
|---|---|---|
| K1 | Without signing in, test whether an email address has an account: Auth's one-time-code call answers differently, and so does a second reset request within a short time | Shows only "an account exists": no name, role or school data. Auth limits tries per source, and the CAPTCHA in task 4.8 covers both calls. **Our own screens give the same answer in every case** |
| K2 | While signed in, test the same thing by asking to change their own email to a guessed address | As K1. The change itself is always refused |
| K3 | While signed in, make the app's sender email any address, through the same call. Auth sends the message before our trigger refuses | The message says that nothing was changed, and Auth limits how many are sent |
| K4 | Closed on 14 Dec 2026. A sign-in with a link or code sent by email gives nothing, because only a sign-in with a password counts. (The address could be a stranger's, typed by mistake) | - |
| K5 | Closed on 14 Dec 2026. Auth let anyone with a signed-in phone set a new password without the old one, even while paused. The database now refuses a password that our server hasn't approved | - |

If K1 is not acceptable, the fix is to put every Auth call behind our own server with a CAPTCHA, which Supabase doesn't support directly. Raise it before task 4.8.
