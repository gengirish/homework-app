# Requirements: homework app

> **Superseded on 15 Dec 2026.** The client changed the product to a group messaging app (see `PLAN.md` and `docs/decisions.md`). Do not build from this file. It is kept for reference until phase A rewrites it.

Status: draft for Gate 0, 13 Dec 2026. Read with `design.md` (how) and `tasks.md` (when and who).

Order of authority: `docs/decisions.md`, then `PLAN.md`, then the PDF "Teacher–Student Homework App — Build Plan". Where those left a question open, this spec picks the simplest behaviour that keeps the eight product rules. Each pick is listed in `design.md`, section 12 "Choices made here", as C1, C2 and so on, and is cited here in brackets.

## How to read this

- Ids are stable. `R6.12` is criterion 12 of module 6. Never renumber; add new ids at the end of a module.
- Criteria use EARS form: WHEN (event), WHILE (state), IF (unwanted case), then THE SYSTEM SHALL.
- **P0** = needed for the pilot. **P1** = before full launch. The PDF defines no P2, so none is used. A criterion has its module's priority unless it says otherwise.
- "Refuse" means the server or database rejects the request, even when it is sent straight to the API. Hiding a button is never enough.

| Term | Meaning |
|---|---|
| Active | The account's status is `active`: not suspended and not deactivated |
| Assigned | The teacher currently teaches this student at least one subject, directly or through the student's class or section. The exact rule is `design.md` section 4 |
| Pair | A teacher and a student who are assigned now, where the teacher is active and the student isn't deactivated |
| Recipient | A student who was given a homework when it was published |
| Responsible teacher | The one teacher who handles a given recipient's work. At first this is the teacher who published it |
| Version | One attempt at a homework, numbered from 1 |
| DB time | The database clock |

## Modules

All 16 come from the rows of the table under the PDF heading **Requirements** (pages 1–2). The count in `PLAN.md` is right.

| # | Module (PDF row name) | Role in PDF | Priority | Criteria |
|---|---|---|---|---|
| 1 | Auth and profiles | All | P0 | R1.1–R1.16 |
| 2 | Users | Admin | P0 | R2.1–R2.19 |
| 3 | Classes and allocation | Admin | P0 | R3.1–R3.20 |
| 4 | Homework | Teacher | P0 | R4.1–R4.22 |
| 5 | Student dashboard | Student | P0 | R5.1–R5.9 |
| 6 | Submission | Student | P0 | R6.1–R6.21 |
| 7 | Evaluation | Teacher | P0 | R7.1–R7.15 |
| 8 | Versions | Admin | P0 | R8.1–R8.6 |
| 9 | Chat | Teacher, Student | P0 | R9.1–R9.18 |
| 10 | Moderation and audit | Admin | P0 | R10.1–R10.14 |
| 11 | Contact-sharing flag | System | P1 | R11.1–R11.10 |
| 12 | WhatsApp alert | System | P0 | R12.1–R12.18 |
| 13 | In-app notifications | All | P0 | R13.1–R13.13 |
| 14 | Reports and export | Admin | P1 | R14.1–R14.13 |
| 15 | Configuration | Admin | P1 | R15.1–R15.9 |
| 16 | PWA delivery | All | P0 (APK P1) | R16.1–R16.8 |

Two further groups are not PDF modules: **R17** (rules that apply everywhere) and **R18** (the six-step loop, end to end).

---

## R1. Auth and profiles (P0)

- As any user, I want to sign in, sign out and reset my password, so that only I can use my account.
- As a student whose email can't receive mail, I want to start with a temporary password, so that I can still sign in (D1).
- As an admin, I want accounts to exist only when the school makes them, so that no stranger gets in.

| Id | Acceptance criterion |
|---|---|
| R1.1 | WHEN an active user enters the right email and password, THE SYSTEM SHALL sign them in and open the home page for their role. |
| R1.2 | IF the email is unknown or the password is wrong, THE SYSTEM SHALL refuse with one message that is the same in both cases. |
| R1.3 | IF a suspended or deactivated user signs in with the right password, THE SYSTEM SHALL give no access to any page or data and SHALL tell them to speak to the school office. |
| R1.4 | THE SYSTEM SHALL have no sign-up page, and IF someone calls the Auth sign-up endpoint directly, THE SYSTEM SHALL refuse. |
| R1.5 | IF a signed-in Auth user has no `profiles` row, THE SYSTEM SHALL treat them as not active and return no data. |
| R1.6 | WHEN anyone asks for a password reset, THE SYSTEM SHALL show the same reply whether or not the email matches an account. |
| R1.7 | IF a reset or invite link has expired or been used, THE SYSTEM SHALL refuse it and say how to get a new one. |
| R1.8 | WHEN an invited user opens a valid invite link and chooses a password of at least 10 characters, THE SYSTEM SHALL save it and let them sign in. |
| R1.9 | WHILE a user still has a temporary password, THE SYSTEM SHALL send every page request to the change-password page, SHALL ask for the temporary password again on that page (C44), and SHALL refuse a new password equal to the temporary one. WHEN the server has saved the new password, THE SYSTEM SHALL give normal access. |
| R1.10 | WHEN a user signs out, THE SYSTEM SHALL end the session on that device, send later page requests to sign-in, and refuse the old token in direct API calls (C44). |
| R1.11 | WHEN a user opens their profile, THE SYSTEM SHALL show their own name, role, class and section (students), and login email, and SHALL let them change only their password (C20). |
| R1.12 | IF a user opens a page for another role, THE SYSTEM SHALL show the no-permission page and return none of that page's data. |
| R1.13 | IF a user tries to change their own role, status or name through the API, THE SYSTEM SHALL refuse. |
| R1.14 | IF logins fail repeatedly from one source, including direct calls to Supabase Auth, THE SYSTEM SHALL require a CAPTCHA and block further tries for a time. |
| R1.15 | WHILE a user still has a temporary password, THE SYSTEM SHALL return no data from the database and refuse every function, file link and live channel, also to direct API calls. The one exception is the user's own account status (C29). |
| R1.16 | IF a signed-in user tries to change their own login email, or to add a phone number to their login (C46), by calling Supabase Auth directly, THE SYSTEM SHALL refuse, and SHALL leave the login and the contact record unchanged (C33). |

## R2. Users (P0)

- As an admin, I want to create, edit, suspend and deactivate teachers and students, so that access always matches who is at the school.
- As an admin, I want to record a guardian's phone and consent, so that alerts go only to people who agreed (D6).
- As a student, I want my contact details kept from teachers.

| Id | Acceptance criterion |
|---|---|
| R2.1 | WHEN an admin creates a teacher, a student or another admin with a name and a login email, THE SYSTEM SHALL create the login, the profile and, for a student, the contact record. |
| R2.2 | IF the email already belongs to an account (ignoring case), THE SYSTEM SHALL refuse, create nothing, and suggest a plus-address for siblings. |
| R2.3 | WHEN two emails differ only in the part after `+`, THE SYSTEM SHALL accept them as two accounts (D1). |
| R2.4 | WHEN an admin sends or resends an invite, THE SYSTEM SHALL email a one-use link, and a resend SHALL cancel the earlier link. |
| R2.5 | WHEN an admin marks an address as unable to receive mail, THE SYSTEM SHALL let the admin set a temporary password, require a change at first login, and send no email to that address. |
| R2.6 | IF any step of creating an account fails, THE SYSTEM SHALL leave no account that can reach data, and SHALL tell the admin it failed. |
| R2.7 | WHEN an admin edits a name, login email or contact detail, THE SYSTEM SHALL save it and write an audit entry with the admin's id. The entry SHALL NOT hold an email, phone or address. |
| R2.8 | WHEN an admin suspends a user, THE SYSTEM SHALL refuse that user's very next request of any kind (page, API, database call, file link, chat), even with a valid session token, and SHALL keep their allocations. |
| R2.9 | WHEN an admin deactivates a user, THE SYSTEM SHALL do the same as for suspension, SHALL remove the person from the other side of every pair at once, and SHALL keep all records for admins (C10). |
| R2.10 | WHEN an admin activates a suspended or deactivated user, THE SYSTEM SHALL restore access with the same allocations as before. |
| R2.11 | IF an admin tries to suspend or deactivate their own account, or the last admin who can still sign in and act, THE SYSTEM SHALL refuse (C21). |
| R2.12 | WHEN an admin records or withdraws guardian consent, THE SYSTEM SHALL store the DB time, the method, the language and which admin recorded it. |
| R2.13 | IF an admin turns on WhatsApp opt-in without a valid guardian phone and recorded consent, THE SYSTEM SHALL refuse. |
| R2.14 | IF a teacher or student asks for contact details through any table, join, function, error message, realtime event or export, THE SYSTEM SHALL return none. |
| R2.15 | IF a teacher or student tries to create, edit, suspend or activate an account, THE SYSTEM SHALL refuse. |
| R2.16 | THE SYSTEM SHALL fix a user's role at creation. IF anyone tries to change it, THE SYSTEM SHALL refuse. |
| R2.17 | WHEN an admin sends an existing user a password reset, THE SYSTEM SHALL email a one-use link. WHEN the admin sets a new temporary password instead, THE SYSTEM SHALL show it once, end all of that user's sessions and require a change at the next sign-in. |
| R2.18 | WHEN an admin account is created, THE SYSTEM SHALL write an audit entry that says who created it and for whom. No one is notified in the first release (C21). |
| R2.19 | WHILE a student is suspended, THE SYSTEM SHALL let teachers in a pair with them see that status (C40). |

## R3. Classes and allocation (P0)

- As an admin, I want to set up classes, sections and subjects, place students and assign teachers, so that each teacher sees the right students and no others.
- As an admin, I want to transfer a student or replace a teacher in one step, so that nobody keeps access they shouldn't have (D4).
- As a student, I want to finish my homework even if my teacher changes.

| Id | Acceptance criterion |
|---|---|
| R3.1 | WHEN an admin creates a class (name and academic year), a section in a class, or a subject, THE SYSTEM SHALL save it, and IF the same name already exists in that scope, THE SYSTEM SHALL refuse. |
| R3.2 | WHEN an admin archives a class, section or subject, THE SYSTEM SHALL stop offering it for new work and keep its history. IF it still has current students or assignments, THE SYSTEM SHALL refuse with `in_use`. IF anyone, admins included, tries to delete one, THE SYSTEM SHALL refuse (C39). |
| R3.3 | THE SYSTEM SHALL keep each student in at most one section at a time. |
| R3.4 | WHEN an admin moves a student to another section, THE SYSTEM SHALL end access for teachers who taught them only through the old section and start it for teachers of the new one, in one step. |
| R3.5 | WHEN an admin assigns a teacher, THE SYSTEM SHALL require one subject and exactly one of: a whole class, a section, or a single student. |
| R3.6 | IF an identical current assignment exists, THE SYSTEM SHALL refuse the duplicate. |
| R3.7 | WHILE a student has a direct assignment for a subject, THE SYSTEM SHALL ignore class and section assignments for that student and subject (C2). |
| R3.8 | WHEN an admin transfers a student to a new teacher for a subject, THE SYSTEM SHALL at once end the old teacher's access to that student's work in that subject. IF they share no other subject, THE SYSTEM SHALL also end access to the student's profile and close their chat for good. The new teacher SHALL gain access in the same step. |
| R3.9 | WHEN the admin ticks "also move open homework" in a transfer, THE SYSTEM SHALL make the new teacher responsible for every homework in that subject whose latest version has no published result, and SHALL leave finished homework as it was (C3). |
| R3.10 | WHEN a transfer leaves open homework without a teacher, THE SYSTEM SHALL still let the student open, finish and submit it, and SHALL list it for admins as "needs a teacher" (C4). |
| R3.11 | WHEN an admin later reassigns a student's homework, THE SYSTEM SHALL make the chosen teacher responsible, and IF that teacher doesn't teach the student that subject now, THE SYSTEM SHALL refuse. |
| R3.12 | WHEN an admin replaces the teacher on a class, section or student assignment, THE SYSTEM SHALL end the old assignment and start the new one in one step, with the same choice about open homework. |
| R3.13 | WHEN an admin ends an assignment, THE SYSTEM SHALL end the access it gave at once. |
| R3.14 | IF any part of a move, transfer or replacement fails, THE SYSTEM SHALL change nothing. |
| R3.15 | IF a teacher or student tries to enrol, assign, move or transfer anyone, THE SYSTEM SHALL refuse. |
| R3.16 | WHEN an admin opens allocation, THE SYSTEM SHALL show all open homework that needs a teacher, with its student, subject and deadline. It SHALL leave out deactivated students (C41). |
| R3.17 | WHEN a teacher stops teaching a student a subject, THE SYSTEM SHALL at once leave that student out of the teacher's groups for that subject, both on screen and when publishing (C6). |
| R3.18 | WHEN an admin places a student in a section, THE SYSTEM SHALL accept an optional roll number, and IF another current student in that section has it, THE SYSTEM SHALL refuse (C28). |
| R3.19 | WHEN an assignment has ended, THE SYSTEM SHALL stop the teacher reading that assignment. Only admins keep its history (C36). |
| R3.20 | THE SYSTEM SHALL let teachers and students read only the classes, sections and subjects that apply to them, not the school's full list (C39). |

## R4. Homework (P0)

- As a teacher, I want to set homework with one PDF for a class, section, group or student, so that each student gets the right work.
- As a teacher, I want to make groups from my own students (D2).
- As a student, I want to see homework only once it is ready.

| Id | Acceptance criterion |
|---|---|
| R4.1 | WHEN a teacher saves a homework with at least a title and a subject they teach, THE SYSTEM SHALL keep it as a draft that no student can see. |
| R4.2 | WHEN a teacher adds a PDF to a draft, THE SYSTEM SHALL store it as the homework's only file, and a second PDF SHALL replace the first. |
| R4.3 | IF the file isn't a PDF by its first bytes, or is larger than the limit, THE SYSTEM SHALL refuse it and leave the draft as it was. |
| R4.4 | WHEN a teacher makes a group, THE SYSTEM SHALL require a name and one subject, and SHALL offer only students they teach that subject to. |
| R4.5 | IF a teacher adds a student to a group, or targets one, without teaching that student that subject now, THE SYSTEM SHALL refuse. |
| R4.6 | WHEN a teacher chooses who gets a homework, THE SYSTEM SHALL accept any mix of classes, sections, groups and single students. |
| R4.7 | WHEN a teacher publishes, THE SYSTEM SHALL, in one step, lock the homework, stamp `published_at` from DB time, create exactly one recipient per student however many targets include them, and create their notifications and alerts. |
| R4.8 | IF the title, subject, PDF, deadline, maximum marks or targets are missing, THE SYSTEM SHALL refuse to publish and say what is missing. |
| R4.9 | IF the deadline isn't later than DB time, THE SYSTEM SHALL refuse to publish. |
| R4.10 | IF a single-student target is no longer taught that subject by the teacher, THE SYSTEM SHALL refuse to publish, create nothing, and say so without naming the student. |
| R4.11 | WHEN the target is a class, section or group, THE SYSTEM SHALL include only active students whom the teacher teaches that subject now. |
| R4.12 | IF the targets contain no such student, THE SYSTEM SHALL refuse to publish. |
| R4.13 | IF a homework is published twice (double tap, two tabs, retry), THE SYSTEM SHALL publish once, and the second call SHALL change nothing. |
| R4.14 | IF anyone tries to edit, unpublish or delete a published homework, its PDF or its targets, THE SYSTEM SHALL refuse (C9). |
| R4.15 | WHEN a student joins a class or group after publishing, THE SYSTEM SHALL NOT add them to earlier homework (C8). |
| R4.16 | WHEN a teacher deletes their own draft, THE SYSTEM SHALL remove it, its targets and its PDF. |
| R4.17 | WHEN a teacher opens their list, THE SYSTEM SHALL show their own homework and any they are now responsible for, with counts that cover only students they currently teach. |
| R4.18 | IF a teacher opens homework that they neither wrote nor are responsible for, THE SYSTEM SHALL answer as if it didn't exist. |
| R4.19 | WHEN a teacher enters a deadline, THE SYSTEM SHALL read it as India time and show it back in India time, whatever the device's time zone. |
| R4.20 | IF a student asks for groups or group members, including groups they are in, THE SYSTEM SHALL return none (C39). |
| R4.21 | THE SYSTEM SHALL let admins read groups and draft homework, and IF an admin tries to change them, THE SYSTEM SHALL refuse (C39). |
| R4.22 | WHEN every recipient of a homework has left its author, THE SYSTEM SHALL still let the author read the homework they wrote, and SHALL show them nothing about those students (C40). |

## R5. Student dashboard (P0)

- As a student, I want to see what is new, due, overdue, handed in and marked, so that I know what to do next.

| Id | Acceptance criterion |
|---|---|
| R5.1 | WHEN a student opens the dashboard, THE SYSTEM SHALL show each of their homeworks in exactly one of New, Upcoming, Overdue, Submitted and Evaluated, by the rules in `design.md` section 6.3. |
| R5.2 | THE SYSTEM SHALL work out "overdue" at read time from the deadline, the submission and DB time. An item SHALL move to Overdue as soon as its deadline passes, with no job needed. |
| R5.3 | WHEN the dashboard says "today" or "tomorrow", THE SYSTEM SHALL use the India date, and SHALL be right at 11:59 pm and 12:01 am India time. |
| R5.4 | WHEN work has been returned, THE SYSTEM SHALL show it as open again with the new deadline and a "sent back" label. |
| R5.5 | WHEN a recipient opens the homework PDF, THE SYSTEM SHALL check access and then give a signed link that lasts at most 60 seconds. |
| R5.6 | IF a file link is used after it expires, THE SYSTEM SHALL refuse it, also when a copy was cached on the way (R17.16), and the app SHALL offer to open the file again with a fresh check. |
| R5.7 | IF a student opens homework they weren't given, or a draft, THE SYSTEM SHALL give the same answer as for homework that doesn't exist. |
| R5.8 | WHILE a teacher has marked work but not published the result, THE SYSTEM SHALL keep it under Submitted and show nothing about the marking. |
| R5.9 | WHEN a section has no items, THE SYSTEM SHALL show its empty-state text. |

## R6. Submission (P0)

- As a student, I want to add photos or PDFs, check them, and hand in once, so that I have proof of what I sent and when.
- As a teacher, I want handed-in work to stay exactly as it was sent.

| Id | Acceptance criterion |
|---|---|
| R6.1 | WHEN a student first opens a homework, THE SYSTEM SHALL create version 1 as an empty draft, and opening it again SHALL show the same draft. |
| R6.2 | WHILE a version is a draft, THE SYSTEM SHALL let the student add, view and remove files, and keep them in order. |
| R6.3 | WHEN a student adds a photo, THE SYSTEM SHALL compress and re-encode it in the browser, so that the stored image carries no location data. |
| R6.4 | WHEN a student picks an iPhone HEIC photo, THE SYSTEM SHALL convert it to JPG or explain how to get a JPG. It SHALL never store a HEIC file. |
| R6.5 | IF a file's first bytes don't match PDF, JPG or PNG, whatever its name or stated type, THE SYSTEM SHALL refuse it and never link it. The unlinked object SHALL be removed as in R17.18. |
| R6.6 | IF a file is larger than the limit, THE SYSTEM SHALL refuse it before upload in the browser, and SHALL also refuse it on the server if the browser check is skipped. |
| R6.7 | IF a student adds more files than the limit for one version, THE SYSTEM SHALL refuse the extra file. |
| R6.8 | IF an upload stops part-way, THE SYSTEM SHALL keep the files already added and let the student try that file again. |
| R6.9 | WHEN a student submits a draft, THE SYSTEM SHALL, in one step, stamp `submitted_at` from DB time, work out lateness, lock the version and notify the responsible teacher. |
| R6.10 | IF the draft has no files, THE SYSTEM SHALL refuse to submit. |
| R6.11 | IF a linked file is missing from storage, THE SYSTEM SHALL refuse to submit and leave the draft open. |
| R6.12 | WHEN a student submits after the deadline, THE SYSTEM SHALL warn them first, accept the work and mark it late for good. Work stamped exactly at the deadline SHALL be on time (C5). |
| R6.13 | IF the same draft is submitted twice (double tap, two tabs, retry), THE SYSTEM SHALL record one submission and one time, and the second call SHALL change nothing. |
| R6.14 | IF anyone tries to add, replace, reorder or remove a file, or change the time, on a version that isn't a draft, THE SYSTEM SHALL refuse. |
| R6.15 | IF a file is uploaded after submission with an upload link issued earlier, THE SYSTEM SHALL never link it or show it. |
| R6.16 | WHEN a submission succeeds, THE SYSTEM SHALL show the time that the database recorded and a read-only view of the files. |
| R6.17 | THE SYSTEM SHALL accept no submission time from the browser, and a wrong device clock SHALL change nothing. |
| R6.18 | IF a student tries to start, upload to or submit a homework they weren't given, or another student's, THE SYSTEM SHALL refuse. |
| R6.19 | WHEN a student is transferred or unassigned while holding a draft, THE SYSTEM SHALL keep the draft, its files and its deadline, and SHALL let the student submit it (C4). |
| R6.20 | IF a student is suspended while holding a draft, THE SYSTEM SHALL refuse uploads and submission, and SHALL keep the draft for when they are active again. The deadline SHALL NOT move. |
| R6.21 | IF a JPG or PNG still holds location data, or any data after the end of the image (C45), when the server checks it, in a homework answer or in chat, THE SYSTEM SHALL refuse it with `photo_location` and never link it. Photos inside a PDF aren't checked (C32). |

## R7. Evaluation (P0)

- As a teacher, I want to open answers, give marks, a grade and comments, and then publish or send the work back.
- As a student, I want to see my result only when my teacher has finished.

| Id | Acceptance criterion |
|---|---|
| R7.1 | WHEN the responsible teacher opens a submission, THE SYSTEM SHALL show its files, its submitted time, whether it was late, and every earlier version. |
| R7.2 | WHEN the teacher saves marks or comments without publishing, THE SYSTEM SHALL keep them as a draft, and the student SHALL still see "submitted" and nothing else (C7). |
| R7.3 | WHEN the teacher publishes, THE SYSTEM SHALL require marks from 0 to the homework's maximum, and SHALL accept an optional grade of up to 10 characters and optional comments (D3). |
| R7.4 | IF the marks are missing or out of range, or the grade is too long, THE SYSTEM SHALL refuse and change nothing. |
| R7.5 | WHEN a result is published, THE SYSTEM SHALL set the version to `evaluated`, show the result to the student and notify them once. |
| R7.6 | WHEN the responsible teacher corrects a published result, THE SYSTEM SHALL save it, keep the old values in `audit_log`, record the time of the correction, and send no second notification (C11). |
| R7.7 | WHEN the teacher returns a submission, THE SYSTEM SHALL require comments and a new deadline, set the version to `resubmit`, open the next version as an empty draft with that deadline, and notify the student, in one step. |
| R7.8 | IF the comments are empty or the new deadline isn't later than DB time, THE SYSTEM SHALL refuse the return. |
| R7.9 | WHEN work is returned, THE SYSTEM SHALL leave the earlier version's files, time and lateness unchanged, and SHALL record no marks for it. |
| R7.10 | IF a teacher evaluates or returns a draft, or returns a version that was already evaluated or returned, THE SYSTEM SHALL refuse. |
| R7.11 | IF the student stops being assigned to the teacher while the teacher has the work open, THE SYSTEM SHALL refuse the save, publish or return and release no more files. |
| R7.12 | WHEN homework moves to a new responsible teacher, THE SYSTEM SHALL let them open every version, see any unpublished marks and evaluate the work. |
| R7.13 | IF a teacher who is assigned to the student but isn't responsible for this homework opens the work, THE SYSTEM SHALL refuse (C3). |
| R7.14 | IF a stored file can't be opened, THE SYSTEM SHALL say so and let the teacher return the work. |
| R7.15 | WHEN a student opens a result that was corrected, THE SYSTEM SHALL show "Corrected on" with the date of the last correction. Saving the same values again SHALL NOT count as a correction (C11). |

## R8. Versions (P0)

- As an admin, I want to see every version and its status, so that I can settle a dispute.
- As a teacher or student, I want earlier versions kept.

| Id | Acceptance criterion |
|---|---|
| R8.1 | WHEN an admin opens a student's homework, THE SYSTEM SHALL show every version with its status, deadline, submitted time, lateness, files, evaluation (published or not) and responsible teacher. |
| R8.2 | THE SYSTEM SHALL number versions 1, 2, 3 and so on for each student and homework, never reuse a number and never delete a submitted version. |
| R8.3 | THE SYSTEM SHALL allow at most one version at a time that is a draft or awaiting a result. |
| R8.4 | WHEN a student opens their own homework, or the responsible teacher opens it, THE SYSTEM SHALL show earlier versions as read-only. |
| R8.5 | IF anyone, admins included, tries to change a locked version, THE SYSTEM SHALL refuse. Erasure under R10.11 is the only exception. |
| R8.6 | WHEN a late version is evaluated or returned, THE SYSTEM SHALL keep it marked late. |

## R9. Chat (P0)

- As a student, I want to ask my teacher about homework.
- As a teacher, I want to answer my students without seeing or sharing contact details.
- As an admin, I want a chat to stop as soon as the two people are no longer assigned (D4).

| Id | Acceptance criterion |
|---|---|
| R9.1 | WHEN either person in a pair opens a chat, THE SYSTEM SHALL open the pair's one open conversation, and create an empty one if there is none. |
| R9.2 | WHEN a message of 1 to 2,000 characters is sent, THE SYSTEM SHALL store it and show it to the other person without a page refresh. |
| R9.3 | WHEN someone attaches a file, THE SYSTEM SHALL allow one PDF, JPG or PNG per message, with the same size and first-bytes checks as homework answers. |
| R9.4 | IF two people aren't a pair, THE SYSTEM SHALL refuse to open, read or send, and SHALL answer as if the conversation didn't exist. |
| R9.5 | WHEN a pair stops being assigned while the chat is open, THE SYSTEM SHALL refuse the next send and the next fetch from either person. |
| R9.6 | WHEN a transfer, section move, replaced teacher or ended assignment means that two people are no longer a pair, THE SYSTEM SHALL close their conversation for good and hide it from both, the student included. Admins SHALL still see it (D4, C12). |
| R9.7 | WHEN the same two people are paired again later, THE SYSTEM SHALL start an empty conversation and keep the closed one for admins only (C12). |
| R9.8 | IF a teacher or student tries to edit or delete any message, including their own, THE SYSTEM SHALL refuse. |
| R9.9 | IF a message is sent again after a lost connection, THE SYSTEM SHALL store it once. |
| R9.10 | THE SYSTEM SHALL show only names in chat, never a phone, email or address. |
| R9.11 | WHEN a device reconnects, THE SYSTEM SHALL fetch every message missed while it was offline. |
| R9.12 | IF anyone except the two people in an open conversation tries to join its live channel, admins included, THE SYSTEM SHALL refuse. Live events SHALL carry only an id and an event type (C30). |
| R9.13 | IF a user sends more than 20 messages in a minute, THE SYSTEM SHALL refuse the extra ones and say why. |
| R9.14 | WHEN a user opens a chat, THE SYSTEM SHALL tell them that school admins can read it. |
| R9.15 | WHILE a student is suspended, THE SYSTEM SHALL give the student no access to the chat, and SHALL still let their teacher read and send. |
| R9.16 | WHILE a teacher is suspended or deactivated, THE SYSTEM SHALL hide the chat from both people and refuse new messages. WHEN the teacher is active again, THE SYSTEM SHALL bring the same conversation back (C10). |
| R9.17 | IF a change in allocation leaves the two people a pair when the change is complete, THE SYSTEM SHALL keep their conversation open. Suspension or deactivation alone SHALL NOT close it (C12). |
| R9.18 | IF either person can't act (suspended, deactivated or still on a temporary password), or the two are no longer a pair, THE SYSTEM SHALL send no live event on their conversation, also to a device that was already connected (C30). |

## R10. Moderation and audit (P0; R10.11 and R10.12 are P1)

- As an admin, I want to read all chats and remove harmful messages, with the original kept as evidence.
- As an admin, I want to erase content for good when the law or a guardian requires it (D5).

| Id | Acceptance criterion |
|---|---|
| R10.1 | WHEN an admin opens moderation, THE SYSTEM SHALL let them read every conversation, including ended ones, hidden messages and attachments. |
| R10.2 | WHEN an admin hides a message and gives a reason, THE SYSTEM SHALL at once stop both people from fetching its text or attachment by any route, and SHALL show "Message removed" in its place. |
| R10.3 | WHEN a message is hidden, THE SYSTEM SHALL write its original text, attachment path, sender, time and reason to `audit_log` in the same step. |
| R10.4 | IF a teacher or student tries to hide or delete a message, THE SYSTEM SHALL refuse. |
| R10.5 | WHEN a message is hidden while the chat is open on a screen, THE SYSTEM SHALL remove it, without a refresh, for each of the two people who can still use the chat. |
| R10.6 | IF a message is already hidden, THE SYSTEM SHALL change nothing and write no second audit entry. |
| R10.7 | THE SYSTEM SHALL treat "delete" as "hide": the only other way to remove content is erasure (C13). |
| R10.8 | IF anyone, admins included, tries to change or delete an `audit_log` row through the app or the API, THE SYSTEM SHALL refuse. |
| R10.9 | IF a teacher or student tries to read `audit_log`, THE SYSTEM SHALL return nothing. |
| R10.10 | THE SYSTEM SHALL write an audit entry with actor, action, record and DB time for every event listed in `design.md` section 9. |
| R10.11 | **P1.** WHEN an admin erases a message or a submitted file and confirms, THE SYSTEM SHALL remove the content from its table, from storage and from every `audit_log` copy, and SHALL record who erased it, when and why, without the content (D5, C14). |
| R10.12 | **P1.** IF a teacher or student tries to erase anything, THE SYSTEM SHALL refuse. |
| R10.13 | WHEN a contact record changes, THE SYSTEM SHALL log which fields changed and by whom, but not the phone, email or address itself. |
| R10.14 | IF an admin event sent by the app holds anything beyond the fixed list of ids and report filters in `design.md` section 9, THE SYSTEM SHALL refuse it and write nothing (C34). |

## R11. Contact-sharing flag (P1)

- As an admin, I want messages that seem to contain contact details put in a review queue.
- As a sender, I want to be told that my message was flagged, in plain words.

| Id | Acceptance criterion |
|---|---|
| R11.1 | WHEN any message is stored, by any client, THE SYSTEM SHALL check its text in the database and flag it if it matches R11.3 to R11.6. |
| R11.2 | WHEN a message is flagged, THE SYSTEM SHALL still deliver it as normal. |
| R11.3 | THE SYSTEM SHALL flag 10 or more digits in a row, ignoring spaces, dots, dashes, brackets and a leading `+`, in Latin or Devanagari digits. |
| R11.4 | THE SYSTEM SHALL flag email addresses, including forms such as "riya at example dot com". |
| R11.5 | THE SYSTEM SHALL flag links: `http://`, `https://`, `www.`, `wa.me`, `t.me`, and bare names that end in a common domain ending. |
| R11.6 | THE SYSTEM SHALL flag 6 or more number words in a row, in English or in Hindi (Devanagari or Latin letters). |
| R11.7 | THE SYSTEM SHALL NOT flag ordinary school text such as "18/20", "14-12-2026" or "questions 1 to 15 on page 204". |
| R11.8 | WHEN an admin opens the queue, THE SYSTEM SHALL show unreviewed flagged messages with the reason, and SHALL let them clear the flag or hide the message, recording who did it and when. |
| R11.9 | WHEN a message is flagged, THE SYSTEM SHALL tell the sender in a calm note and SHALL NOT tell the other person. |
| R11.10 | IF a message has an attachment, THE SYSTEM SHALL mark it in the admin's chat view as "attachment not checked", because the flag can't read text inside files. |

## R12. WhatsApp alert (P0)

- As a guardian, I want a WhatsApp message when homework is set, only if I agreed.
- As an admin, I want to see whether each alert was sent, delivered, read or failed.

| Id | Acceptance criterion |
|---|---|
| R12.1 | WHEN homework is published, THE SYSTEM SHALL write one `queued` alert per eligible recipient in the same step as the publish. |
| R12.2 | THE SYSTEM SHALL treat a WhatsApp recipient as eligible only when the WhatsApp channel is on, the guardian's phone is valid, opt-in is yes, and consent is recorded and not withdrawn (D6). |
| R12.3 | IF a recipient isn't eligible, THE SYSTEM SHALL create no alert, still notify the student in the app, and show the admin why. |
| R12.4 | WHEN an alert is sent, THE SYSTEM SHALL use the approved template with the student's first name, the subject, the title, the deadline in India time and a link to the homework page. The page SHALL require login. The message SHALL never contain a file link. |
| R12.5 | THE SYSTEM SHALL record each alert as `queued`, `sent`, `delivered`, `read` or `failed`, with a time for each change. |
| R12.6 | IF a send fails for a passing reason, THE SYSTEM SHALL try again, with one attempt per queue delivery, and SHALL mark it `failed` after five attempts. |
| R12.7 | IF Meta says the failure is permanent, THE SYSTEM SHALL mark the alert `failed` at once and store Meta's error code. |
| R12.8 | IF the queue delivers the same job twice, THE SYSTEM SHALL NOT send again an alert that was already sent or is being sent. |
| R12.9 | IF an alert stays `queued` because the queue lost it, THE SYSTEM SHALL find and requeue it within 15 minutes. |
| R12.10 | IF consent was withdrawn, the student is no longer active, or the deadline has passed by the time of sending, THE SYSTEM SHALL NOT send, and SHALL mark the alert `failed` with that reason. |
| R12.11 | IF a webhook call has no valid Meta signature over its raw body, THE SYSTEM SHALL refuse it and change nothing. |
| R12.12 | IF a status arrives late or out of order, THE SYSTEM SHALL never move an alert backwards. |
| R12.13 | IF one event in a webhook batch is unknown or broken, THE SYSTEM SHALL still process the others. |
| R12.14 | THE SYSTEM SHALL keep phone numbers out of `whatsapp_log`, application logs, queue messages and error messages. |
| R12.15 | IF a teacher or student asks for alert records, THE SYSTEM SHALL return none. |
| R12.16 | WHILE WhatsApp isn't approved or is switched off, THE SYSTEM SHALL send no WhatsApp message, and WHEN the channel is set to email, THE SYSTEM SHALL send the same facts and link to the student's login address, if it can receive mail and guardian consent is recorded (C15). |
| R12.17 | IF the app isn't running in production, THE SYSTEM SHALL use a fake Meta API and fake email sender, unless a person has approved a real test. |
| R12.18 | THE SYSTEM SHALL allow at most one alert per homework, student and template. |

## R13. In-app notifications (P0)

- As a teacher or student, I want to know when something needs me.

| Event | Who is told |
|---|---|
| New homework | Each recipient |
| Submission received | The responsible teacher |
| Evaluated | The student |
| Resubmission requested | The student |
| New chat message | The other person in the pair |
| Deadline reminder (from `PLAN.md` task 2.6, not in the PDF's list) | The student |

| Id | Acceptance criterion |
|---|---|
| R13.1 | WHEN one of the first five events above happens, THE SYSTEM SHALL create a notification for the person in the table, in the same step as the event. |
| R13.2 | WHEN a deadline is 24 hours away or less and the student hasn't submitted, THE SYSTEM SHALL create one reminder for that version, unless the homework or the return was itself made less than 24 hours before the deadline (C16). |
| R13.3 | IF an event or job runs twice, THE SYSTEM SHALL create the notification once. |
| R13.4 | WHILE a user has an unread chat notification for a conversation, THE SYSTEM SHALL NOT add another for the same conversation. |
| R13.5 | WHEN a user opens notifications, THE SYSTEM SHALL show the newest first with an unread count, and SHALL let them mark one or all as read. |
| R13.6 | IF a user asks for another user's notifications, THE SYSTEM SHALL return none. |
| R13.7 | THE SYSTEM SHALL store only record ids in a notification, never chat text, marks, names or contact details. |
| R13.8 | WHEN a notification points to something the user can no longer see, THE SYSTEM SHALL show neutral text with no names. |
| R13.9 | IF the responsible teacher no longer teaches the student when work is submitted, THE SYSTEM SHALL notify no teacher, and the work SHALL appear in the admin's "needs a teacher" list. |
| R13.10 | IF a student submits before the reminder job runs, THE SYSTEM SHALL create no reminder. |
| R13.11 | WHEN a notification is created while the user has the app open, THE SYSTEM SHALL update the unread count without a refresh. |
| R13.12 | IF a user tries to create a notification for anyone, or change anything on their own beyond marking it read, THE SYSTEM SHALL refuse. |
| R13.13 | IF a user can't act (suspended, deactivated or still on a temporary password), THE SYSTEM SHALL send nothing to their live channel, also when their device was already connected (C30). |

## R14. Reports and export (P1)

- As an admin, I want five reports and a CSV of each, so that I can run the school and answer parents.

| Id | Acceptance criterion |
|---|---|
| R14.1 | WHEN an admin opens **Homework status**, THE SYSTEM SHALL show, per homework: recipients, submitted, not submitted, overdue, evaluated, returned, and alerts by status. |
| R14.2 | WHEN an admin opens **Late submissions**, THE SYSTEM SHALL list every late version with student, homework, deadline, submitted time and how late it was, including versions evaluated since. |
| R14.3 | WHEN an admin opens **Performance**, THE SYSTEM SHALL show the number of results and the average percentage per class and subject, and per student within it, using the latest evaluated version of each homework. |
| R14.4 | WHEN an admin opens **Teacher evaluation**, THE SYSTEM SHALL show, per teacher: homework published, submissions evaluated, returned and waiting, the oldest one waiting, and the median time from submission to result (C17). |
| R14.5 | WHEN an admin opens **Activity**, THE SYSTEM SHALL show, per user: last sign-in and the number of homeworks published, submissions made and messages sent in the period. |
| R14.6 | WHEN an admin filters by date range, class, subject or teacher, THE SYSTEM SHALL use India dates and include both end dates. |
| R14.7 | WHEN an admin exports a report, THE SYSTEM SHALL produce a CSV with the same filters, rows and totals as the screen. |
| R14.8 | IF a text cell starts with `=`, `+`, `-`, `@`, a tab or a carriage return, THE SYSTEM SHALL neutralise it so that a spreadsheet doesn't run it. |
| R14.9 | THE SYSTEM SHALL write CSV files so that Indian-language names open correctly in Excel. |
| R14.10 | IF a teacher or student asks for a report or export, THE SYSTEM SHALL refuse. |
| R14.11 | THE SYSTEM SHALL put no phone, email or address in any report or export. |
| R14.12 | WHEN a report is exported, THE SYSTEM SHALL write an audit entry with the report name and filters. |
| R14.13 | THE SYSTEM SHALL build reports from live data when they are opened (C18). |

## R15. Configuration (P1)

- As an admin, I want to change limits and message settings without a developer.

| Id | Acceptance criterion |
|---|---|
| R15.1 | WHEN an admin opens settings, THE SYSTEM SHALL show and save the school name, file size limit, files per submission, allowed types, alert channel, and WhatsApp template name and language. |
| R15.2 | WHEN an admin changes a file limit, THE SYSTEM SHALL enforce it on the server from the next upload. |
| R15.3 | THE SYSTEM SHALL let an admin choose any of PDF, JPG and PNG for answers and chat, and at least one. IF another type is requested, THE SYSTEM SHALL refuse. Homework files SHALL always be PDF. |
| R15.4 | IF a value is outside its range (file size 1–20 MB, 1–20 files per version), THE SYSTEM SHALL refuse it and keep the old value. |
| R15.5 | WHEN an admin changes the template name or language, THE SYSTEM SHALL warn that Meta must approve the wording first. The wording itself SHALL NOT be editable in the app (C19). |
| R15.6 | WHEN an admin changes the alert channel (WhatsApp, email or off), THE SYSTEM SHALL use it for homework published from then on. |
| R15.7 | IF a teacher or student tries to change settings, THE SYSTEM SHALL refuse. They SHALL be able to read only the upload limits. |
| R15.8 | WHEN settings change, THE SYSTEM SHALL write an audit entry with old and new values. |
| R15.9 | WHEN a limit is lowered, THE SYSTEM SHALL leave files that are already stored unchanged and openable. |

## R16. PWA delivery (P0; APK P1)

- As any user, I want the app on my home screen without an app store.
- As a family that shares a phone, we want nothing left behind after signing out.

| Id | Acceptance criterion |
|---|---|
| R16.1 | THE SYSTEM SHALL be installable on Android, on iPhone (Add to Home Screen) and on desktop, and SHALL open without browser controls once installed. |
| R16.2 | WHEN a user signs in for the first time on a device where the app isn't installed, THE SYSTEM SHALL offer to install it, with written steps on iPhone, and SHALL NOT ask again on that device after "Not now". |
| R16.3 | THE SYSTEM SHALL cache only the app shell in the service worker, never a signed-in page, an API response or a signed link. |
| R16.4 | WHEN a user signs out, THE SYSTEM SHALL leave no page, API response or file of theirs in the service worker's cache. |
| R16.5 | WHILE the device is offline, THE SYSTEM SHALL show an offline page rather than old data. |
| R16.6 | WHEN a new version is deployed, THE SYSTEM SHALL use it by the next full load, without a reinstall. |
| R16.7 | THE SYSTEM SHALL work on a 375 px wide screen without sideways scrolling. |
| R16.8 | **P1, not in the pilot (D10).** WHEN the optional APK is installed, THE SYSTEM SHALL open the same app without a browser bar. |

---

## R17. Rules that apply everywhere (P0)

Not a PDF module. These come from the product rules in `CLAUDE.md` and from `PLAN.md` sections 3 to 6.

| Id | Acceptance criterion |
|---|---|
| R17.1 | IF a teacher reads or writes data about a student who isn't assigned to them, by any route, THE SYSTEM SHALL return no rows or refuse. The database SHALL enforce this. |
| R17.2 | THE SYSTEM SHALL have row-level security on every table, SHALL check that the user is active first in every policy, and SHALL test every cell of `docs/rls-matrix.md` on every pull request. |
| R17.3 | THE SYSTEM SHALL store every time as `timestamptz` and show it in India time. |
| R17.4 | IF a record is missing or not allowed, THE SYSTEM SHALL give the same answer. No error or log SHALL contain a phone, email, address, signed link or technical detail. |
| R17.5 | THE SYSTEM SHALL use the Supabase secret key only on the server and only in the modules listed in `design.md` section 5.3, and a lint rule SHALL fail the build if it is imported elsewhere. |
| R17.6 | THE SYSTEM SHALL keep every bucket private. IF a signed-in user tries to list, download, upload or make a link directly through Storage, THE SYSTEM SHALL refuse (C1). |
| R17.7 | THE SYSTEM SHALL meet WCAG 2.2 AA on the 12 screens listed in `PLAN.md`. |
| R17.8 | WHEN the student dashboard loads on a mid-range Android phone on 4G, THE SYSTEM SHALL reach its largest contentful paint in under 2.5 seconds. |
| R17.9 | IF a user asks for more than 60 upload links in 10 minutes, THE SYSTEM SHALL refuse the extra ones. |
| R17.10 | THE SYSTEM SHALL send security headers that block framing, limit script sources and stop content-type guessing. |
| R17.11 | THE SYSTEM SHALL have daily backups, and a restore SHALL have been tested before launch. |
| R17.12 | THE SYSTEM SHALL come with an admin guide that covers every admin task in this document. |
| R17.13 | THE SYSTEM SHALL meet these criteria with 500 students and 30 teachers (D8). |
| R17.14 | IF guardian consent isn't recorded, THE SYSTEM SHALL send that guardian no alert, in the pilot or later. |
| R17.15 | WHEN the production smoke test ends, THE SYSTEM SHALL hold no test accounts or test data before real users are invited. |
| R17.16 | WHEN a file is uploaded, THE SYSTEM SHALL set its cache time to 0, and IF the server's check finds a cache time over 60 seconds or can't read it, THE SYSTEM SHALL refuse the file and never link it (C31). |
| R17.17 | IF the stored object changes between the server's check and the moment it is linked, THE SYSTEM SHALL refuse to link it (C35). |
| R17.18 | WHEN an uploaded object is more than 24 hours old and no record links to it, THE SYSTEM SHALL delete it. THE SYSTEM SHALL never delete a linked file, an upload in progress or a file that was just linked this way, and SHALL never delete a file because of a path sent by the browser (C37). |
| R17.19 | WHEN a database function refuses a request, THE SYSTEM SHALL raise SQLSTATE `P0001` with a short code as the whole message and no detail or hint. |

## R18. The six-step loop, end to end (P0)

The PDF's loop: upload → publish and WhatsApp → student uploads → timestamped submit → evaluate → result or resubmission.

**Setting:** Ms. Asha (teacher) teaches Maths to section 8A. Riya (student) is in 8A. Riya's guardian has opted in and consented. Kabir (student) is in another section. All names are invented.

| Id | Step | Acceptance criterion |
|---|---|---|
| R18.1 | 1. Upload | WHEN Ms. Asha saves "Fractions practice" with a PDF, a maximum of 20 marks and a deadline, THE SYSTEM SHALL keep it as a draft that Riya can't see. |
| R18.2 | 2. Publish and alert | WHEN she publishes to 8A, THE SYSTEM SHALL give it to Riya and not to Kabir, show it under New for Riya, notify her in the app and queue one alert to her guardian. |
| R18.3 | 3. Student uploads | WHEN Riya opens the PDF and adds two photos, THE SYSTEM SHALL check both and list them in her draft. |
| R18.4 | 4. Submit | WHEN Riya submits, THE SYSTEM SHALL show the DB time, lock version 1 and notify Ms. Asha once. |
| R18.5 | 5. Evaluate | WHEN Ms. Asha returns the work with comments and a new deadline, THE SYSTEM SHALL open version 2 for Riya and keep version 1 as it was. |
| R18.6 | 6. Result or resubmission | WHEN Riya submits version 2 and Ms. Asha publishes 17 out of 20, THE SYSTEM SHALL show Riya the result under Evaluated, and SHALL show an admin both versions with their statuses `resubmit` and `evaluated`. |
| R18.7 | Whole loop | THE SYSTEM SHALL pass steps 1 to 6 in an automated browser test at phone and desktop sizes, with Kabir unable to open anything from them at any step. |

---

## Out of scope

From `CLAUDE.md`: PDF annotation, calls, voice notes, exams, plagiarism checks, attendance, timetable, fees, parent accounts, multi-school, app-store listing, data migration. The PDF also names live classes (with calls) and question banks (with exams).

Also not built, as a result of choices in this spec:

- Editing, extending or withdrawing published homework (C9).
- Giving marks to a student who handed nothing in.
- Adding a student to homework after it is published (C8).
- Unhiding a hidden message (C13).
- Web push, read receipts, typing signs and group chat.
- WhatsApp or email alerts for anything except new homework.
- Moving all students up a class at year end in one step.
- Erasing everything about one student (C42, open until the client has legal advice).
- Telling other admins when an admin account is created (C21).
- Finding location data in photos inside a PDF (C32).
- AI checking of chat messages (the PDF calls it optional).
