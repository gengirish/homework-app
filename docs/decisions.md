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
