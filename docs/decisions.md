# Decisions

**Settled on 13 Dec 2026:** this is the client's own separate app, built from scratch with no code from other projects.

**Changed by the owner on 15 Dec 2026:** other projects' skill and agent files (`.claude/skills/`, `.claude/agents/`) may be read and adapted, to build faster. They are process notes, not app code. Their app code, keys, environment files and client data stay off limits, and adapted files must not carry another project's names, URLs or keys. Adapted the same day: `.claude/agents/reviewer.md`, `.claude/skills/systematic-debugging` and Supabase's MIT-licensed `.claude/skills/postgres-best-practices`. Looked at and left out: other projects' Playwright, accessibility, CI, Next.js and deployment skills (written for those apps, or already covered by `homework-app-conventions`, `ci.yml` and the Next.js docs in `node_modules`).

**Replanned on 15 Dec 2026:** after the scope meeting (`docs/client/2026-12-15-scope-meeting.md`) the product is a group messaging app, not the homework app. Decisions M1–M18 replace D1–D12. Agents: build to these and don't ask again. If an answer changes, update this file first.

## Decided by the client at the meeting (15 Dec 2026)

- Web app first, installed from the browser to the home screen. Android and iOS store apps only later, on request.
- Group chat only: names visible, phone numbers fully hidden, no direct messages.
- Admins create every account from the back end, with name, phone and optional email. No invitation, no OTP.
- Admins create groups by subject and class and add the teacher, students and parents. A student in four subjects is in four groups.
- Text, images and PDFs. Everything is kept permanently as an audit trail.
- Teachers, students and parents can't delete or edit messages; only admins can remove them.
- No voice notes. No broadcast to all groups; communication is per group.
- Groups are archived, not deleted, and can be restored.
- Fee reminders and automation are out; they fit better in the LMS.

## Decisions with defaults

**Confirm** = ask the client in phase A, because it is expensive to change or they will notice it. Gate A (15 Dec 2026, owner's approval relayed by another session) approved M1, M2, M5, M7 and M10 as written, and groups of two (MO-17). M9 is built as written and still to be shown to the client.

| # | Decision | Cost of changing it later |
|---|---|---|
| M1 | **Approved at Gate A, 15 Dec 2026.** Login ID is the person's mobile number, typed with a country picker (UAE, US, UK, India first). Each person has their **own** password, set by a coordinator when the account is made and given to them on an existing channel. People stay signed in on their phone until they sign out, so they rarely type it. A forgotten password is reset by a coordinator in seconds; no email or SMS is involved. Admins need at least 12 characters. **Not one common password:** anyone who knew it and a name could sign in as that teacher or parent, and even as a coordinator, and post in their name, which destroys the messages' value as proof; and one person's access can't be removed without changing everyone's | **High:** login design |
| M2 | **Approved at Gate A, 15 Dec 2026.** A login ID belongs to one person. If a student has no phone or shares a parent's, the coordinator gives the student the parent's number with a letter added (for example `+971501234567b`) | Medium |
| M3 | Roles: `admin` (the two leads and four coordinators, with equal powers, except that only a lead can add or remove an admin), `teacher`, `student`, `parent`. Members see each other's name and a label: Teacher, Student, or "Parent of Riya" | Medium: schema and policies |
| M4 | Only admins create, name and tag groups (subject and class) and add or remove members. Adding a student offers to add their linked parents too. A teacher can be in many groups | Medium |
| M5 | **Approved at Gate A, 15 Dec 2026.** Someone added to a group later sees its whole history, so a replacement teacher has the context | Low |
| M6 | Someone removed from a group loses access to all of it at once, history included. Their earlier messages stay, under their name | Medium: policies |
| M7 | **Approved at Gate A, 15 Dec 2026.** An archived group is read-only and disappears from members' lists; admins can still read and export it. Restoring brings it back with its history. Groups are never deleted | Low |
| M8 | Messages: text up to 2,000 characters; photos (JPG, PNG; iPhone HEIC converted) and PDFs up to 10 MB. No other file types, no video or audio | Low: a setting |
| M9 | **Confirm.** Admins can **hide** a message: members see "Removed by admin", and the original stays in `audit_log` for admins. Admins can't change someone else's words, because an edited message is no longer proof of what was sent; to correct one, an admin hides it and posts the right version. (The client said "delete or edit") | Low |
| M10 | **Approved at Gate A, 15 Dec 2026.** A message with a phone number, email, link or phrases like "WhatsApp me" is flagged for admins, not blocked. Blocking such messages from teachers is a one-line change if the client prefers | Low |
| M11 | Keep all messages and files permanently; no automatic deletion. Only an admin can erase content, for a legal request, and the log records that it happened. **Needs legal advice before launch:** users are in the UK, UAE and India, and many are minors | Medium |
| M12 | Alerts are web push only: every new message notifies every member except the sender, showing the group name, the sender's name and the first line. Unread counts in the app, and on the icon where the phone supports it. iPhones need iOS 16.4 or later and the app added to the home screen. No WhatsApp, SMS or email alerts | Low |
| M13 | Times are shown in each viewer's own device time zone (replaces "always India time") | Low |
| M14 | Teachers, students and parents use the same screens; admins have their own area and can open any group | Low |
| M15 | Admins post in a group like anyone else, labelled Admin. There is no way to post to many groups at once | Low |
| M16 | **Changed by the owner's team on 15 Dec 2026** (quotation call); offered to the client in the quotation, settled when they sign it. **We host and run the app.** Production goes in accounts the project owner controls, not the client's: its own dedicated Supabase project on the Pro plan, sized for peak load, and a Vercel project on the owner's team. The client pays a fixed monthly charge (₹5,999 in the quotation) for hosting, database, storage and upkeep; the quotation says it depends on actual usage and may be revised. The client gives us a subdomain of their own domain (such as `chat.` plus their domain), which we recommend, or chooses a new domain. Our own worst-case cost is about US$35 a month (Supabase Pro $25 plus a share of Vercel Pro), so price any later change from that. Client-facing documents name no providers and never mention free plans; they say "pilot" and "production". **Not settled:** who holds the GitHub repository, and what happens to the data and the accounts if the client stops paying. Replaces the earlier proposal (was D12) that the client owns the accounts | **High:** moving live accounts |
| M17 | **Ask the client.** Numbers at launch and by March: students, parents, teachers, groups. Until then, plan for 400 students, 500 parents, 40 teachers and 500 groups | Low: sizing only |
| M18 | The homework app's phases 2–5 stop. Its code stays in git (tag `homework-phase-2`); phase B removes the homework tables and screens. The pilot site runs on the free plans until the client signs the quotation; production then moves to the paid plans in M16 | Low |
| M19 | **Set by the owner on 16 Dec 2026.** The app is called **ClassChat**: header, browser title, install name and offline page. Replaces the working name "Class Chat"; the brief rename to "Class Notes" never reached production. Change it only if the client asks for their own name | Low: copy and icons |
| M20 | **Chosen by the owner on 17 Dec 2026.** The one-minute push job and the hourly sweep run on a Vercel schedule (Vercel Pro), not `pg_cron`. Path schedules `push` and `sweep` in `vercel.json` call the job routes with the `CRON_SECRET` header; the secret stays in Vercel's server environment only (G-config-13). Settles MC38 | Low: one file |

## How M1 is built (task B.1, checked 15 Dec 2026)

Supabase's own phone-and-password sign-in refuses with `phone_provider_disabled` unless the phone provider is turned on, and turning it on also opens Auth's SMS-code endpoints, which we don't want and have no SMS provider for. Checked against the local Auth: an admin can create a user with a phone and password, but that user can't sign in.

**So:** the person types their phone number; our server turns it into the login ID (E.164 digits, plus the letter from M2 if any) and signs in to an Auth email-and-password account whose address is made from that ID on a domain that receives no mail. The phone provider stays off. This keeps the phase 1 sign-in code and its tests (K4, K5, the password trigger). The real phone number lives only in `person_contacts`. Changing someone's number changes their login ID and ends their sessions (as C33/C46 did for emails).

## Superseded on 15 Dec 2026

D1 (email login) → M1. D2 (teachers make groups) → M4. D3 (marks) and D4 (teacher transfer) → no longer apply. D5 (retention) → M11. D6 and D7 (WhatsApp, Meta) → dropped by M12. D8 → M17. D9 (domain and billing) → M16: we host and bill monthly, on the client's subdomain. D10 (APK) → the client decided on the web app first. D11 (Resend email) → dropped: no email is sent. D12 → M16.

Choices C1–C47 in `.kiro/specs/homework-app/design.md` were for the homework app. Phase A rewrites the specs; carry over only those that still apply.

## Choices made in phase 1 that still apply

| # | Choice | Why |
|---|---|---|
| F1 | The approved wireframe styles are the component library (`src/app/components.css`, `src/components/ui`). **shadcn/ui is not used** | The owner approved these exact screens, checked at every width. A second library would only be restyled to match |
| F2 | Confirmations are pages, not pop-ups, as in the wireframes | Works with the back button and small phones |
| F3 | A suspended user is **not** also banned in Supabase Auth. `profiles.status` alone blocks them | Auth answers "banned" even to a wrong password, so anyone could learn that an account is suspended |
| F5 | New code `archived`: nobody can be added to an archived class, subject or group | Missing from the matrix |
| F6 | The live channel is only a hint. Screens read messages again after joining, when the app comes back to the front, and every 60 seconds while open | For a few seconds after Realtime starts, it accepts joins but misses events. The client expects a refresh about every minute |

F4 (invite and reset links) no longer applies: there are no emailed links.

## Accepted risks (the owner should know)

Tested on 14 Dec 2026 against the local Auth server, for email logins. **Check again in task B.1** once the login ID is a phone number: K1 would then let someone test whether a phone number has an account, which hints that the family is a client.

| # | What someone could do | Why it is limited |
|---|---|---|
| K1 | Without signing in, test whether a login has an account: Auth's one-time-code call answers differently, and so does a second reset request within a short time | Shows only "an account exists": no name, role or group. Auth limits tries per source. **Our own screens give the same answer in every case** |
| K2 | While signed in, test the same thing by asking to change their own email to a guessed address | As K1. The change itself is always refused |
| K3 | While signed in, make Auth send a message to any address, through the same call | Moot if no mail sender is configured (M12); check in B.1 |
| K4 | Closed on 14 Dec 2026. A sign-in with a link or code gives nothing, because only a sign-in with a password counts | - |
| K5 | Closed on 14 Dec 2026. The database refuses a password change that our server hasn't approved | - |
| K6 | **Accepted by the owner on 16 Dec 2026** (Gate B, finding B.9-2). Call Auth directly with the public key and guess a password, skipping our sign-in lockout (10 failures in 15 minutes per login), which lives only in our server | Auth still allows only 30 tries per 5 minutes from one address. Admins need 12-character passwords (M1). Our own sign-in and password-change screens still count failures and lock. The two fixes stay available: Supabase's password-verification hook (Team plan, paid) or a free CAPTCHA on Auth (Turnstile, some friction for families) |
