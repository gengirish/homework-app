# Scope meeting with the client team, 15 Dec 2026

Notes as shared by the project owner. `PLAN.md` and `docs/decisions.md` are built from them.

Scope agreed for a simple, mobile-first group messaging app (masked numbers, no direct messages, admin-only deletion), built as a web app first; quotation expected by tomorrow, needed before the January student surge.

## LMS status and testing

- LMS ran smoothly for a single class, including video and whiteboard with no lag; concurrency (4 or 5 classes at once) still needs testing.
- Current LMS focus is three things: concurrency, seamless classes and attendance. Invoicing is deferred.
- Earlier whiteboard lag happened when two people presented as teachers; Pravin was expected to address that issue.

## Why the messaging app is needed

- Teachers and students need to message quickly about cancellations, reschedules and homework; WhatsApp works but exposes phone numbers, enabling teachers to poach parents.
- Teachers have signed non-solicitation agreements with fines and legal repercussions; written messages in the app serve as proof and a deterrent.
- Client called it the top priority over the LMS: without it, schedule changes across many teachers cause miscommunication.
- Needed before January, when students return, with more demand expected for IGCSE exams in February and March.

## Core requirements

- WhatsApp-like group chat where only names are visible; phone numbers fully masked and no direct messaging or cross-talk outside groups.
- Super admins (two leads plus four coordinators) create groups segregated by subject and class, adding parents, students and the teacher.
- A student taking 4 subjects sits in 4 separate groups, even if classmates are the same, since teachers differ.
- Messages support text, images and PDFs; content is kept permanently as an audit trail.
- Teachers and students cannot delete or edit messages; only super admins can, e.g. to remove a wrong solution or an image sent by mistake.
- Teachers and students must be able to do everything from a phone; LMS cancellation currently goes by email and is hard on mobile.

## Onboarding and login

- Admins onboard users from the backend with no invitations or OTP; profiles hold name, phone number and optionally email.
- Client prefers phone over email since many parents forget emails and passwords; users are international (UAE, US, UK).
- Client proposed username as the person's name and one common app-wide password, so forgotten passwords are not an issue.
- Vendor said some password is still required and a common one seems okay, but will check and propose a secure yet simple approach.
- Client is not worried about outsiders seeing content: no sensitive data, PDFs are largely public, and class links stay in the LMS.

## Platform and notifications

- Web app installs with a home-screen icon, works like a native app, and avoids APK security warnings that would deter parents.
- Push notifications and unread badges are needed so users are prompted to open the app; app would refresh about every minute.

## Out of scope and group lifecycle

- Fee reminders and automation (Supabase, templates) deferred; fee reminders fit better in the LMS.
- Voice notes rejected: they cannot be monitored, leave no written proof, and invite gossip.

## Communication going forward

- Pravin is the vendor's point of contact; both sides prefer a common WhatsApp group for clarifications.

## Next steps

- (Speaker 1) Teach tomorrow's class on the LMS with Mahi as the student
- (Speaker 1) Share contact details with Pravin so a common WhatsApp group can be created
- (Speaker 2) Propose a simple but secure login approach for the messaging app
- (Speaker 2) Send the quotation for the messaging app, hopefully by tomorrow
- (Speaker 3) Arrange an LMS concurrency test with multiple students and teachers in a day or two
- (Speaker 6) Prioritize the messaging app and keep the client posted on updates

## Decisions made

- Build a web-based app first; Android and iOS apps only later, based on requests
- No voice notes in the app
- No broadcast to all groups; communication is managed per group
- Groups will be archived rather than deleted, and can be restored
