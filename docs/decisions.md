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
`.kiro/specs/homework-app/design.md` section 12 lists 47 smaller choices (C1-C47). The lead made them, and the owner hasn't accepted them yet. Build to them unless one is overruled at Gate 0. Confirm these with the client, because families and teachers will notice them:

- **C5** Late work is always accepted and marked late.
- **C9** Published homework can't be edited, extended or withdrawn.
- **C12** When a student changes teacher, the student loses the old chat too, for good, even if the change was a mistake.
- **C15** If WhatsApp isn't ready, alerts go by email to the student's login address, which a guardian may not read.
- **C40** If homework text names a student who has left, its author still sees the name.
- **C42** How to erase everything about one student is still open. It needs legal advice before phase 4.
