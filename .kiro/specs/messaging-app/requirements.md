# Requirements: group messaging app

Status: draft for Gate A, 15 Dec 2026. Read with `design.md` (how) and `tasks.md` (when and who).

Order of authority: `docs/decisions.md` (M1–M18, F1–F6), then `PLAN.md`, then this spec. Where those leave a question open, this spec picks the simplest behaviour that keeps the eight product rules. Each pick is listed in `design.md`, section 18 "Choices made here", as MC1, MC2 and so on, and is cited here in brackets. `docs/rls-matrix.md` is the authority for who may select, insert, update and delete each table, bucket and function.

The superseded homework spec is `.kiro/specs/homework-app/`. Parts of it are reused (sign-in safety, suspension, files, audit, service worker); `design.md` section 19 lists which of its choices C1–C48 carry over.

## How to read this

- Ids are stable. `R5.12` is criterion 12 of module 5. Never renumber; add new ids at the end of a module.
- Criteria use EARS form: WHEN (event), WHILE (state), IF (unwanted case), then THE SYSTEM SHALL. A few are plain checkable statements.
- **P0** = needed for launch. **P1** = may follow in the first week after launch (`PLAN.md` phase C, "If late": flag queue and export). A criterion has its module's priority unless it says otherwise.
- "Refuse" means the server or database rejects the request, even when it is sent straight to the API. Hiding a button is never enough.
- Example people are invented. Phone numbers use the reserved fiction range +44 7700 900000–900999. Email addresses use `example.com`.

| Term | Meaning |
|---|---|
| Admin | A person with role `admin`: the two leads and four coordinators (M3) |
| Lead | An admin with `is_lead` set. Only a lead can add or change an admin (M3) |
| Member | A teacher, student or parent with a current membership of a group: added and not removed since |
| Active | The account's status is `active` and the session is live |
| Can read a group | Active, and either an admin or a member of that group while it isn't archived |
| Login ID | The person's mobile number in international form, with an optional letter for a shared phone (M2), for example `+447700900123b` (MC2) |
| Label | What members see next to a name: Teacher, Student, Parent of Riya, or Admin (M3) |
| DB time | The database clock |
| Device time zone | The time zone set on the phone or computer that shows the screen (M13) |

## Modules

| # | Module | Who | Priority | Criteria |
|---|---|---|---|---|
| 1 | Sign-in and session | All | P0 | R1.1–R1.20 |
| 2 | People and accounts | Admin | P0 | R2.1–R2.22 |
| 3 | Groups and membership | Admin | P0 | R3.1–R3.20 |
| 4 | My groups and unread counts | Members | P0 | R4.1–R4.9 |
| 5 | Group chat | Members, admins | P0 | R5.1–R5.22 |
| 6 | Photos and PDFs | Members, admins | P0 | R6.1–R6.16 |
| 7 | Names and contact privacy | All | P0 | R7.1–R7.8 |
| 8 | Moderation | Admin | P0 (R8.5, R8.6, R8.8 are P1) | R8.1–R8.11 |
| 9 | Contact flag | System | P1 | R9.1–R9.12 |
| 10 | Export | Admin | P1 | R10.1–R10.9 |
| 11 | Push notifications and badges | All | P0 (R11.16 is P1) | R11.1–R11.21 |
| 12 | Install as an app | All | P0 | R12.1–R12.8 |
| 13 | Audit, retention and erasure | Admin, system | P0 (R13.5, R13.6 are P1) | R13.1–R13.9 |
| 14 | Rules that apply everywhere | All | P0 | R14.1–R14.19 |
| 15 | The messaging loop, end to end | All | P0 | R15.1–R15.7 |

---

## R1. Sign-in and session (P0)

- As a parent, I want to sign in with my mobile number and a password I was given, once, and stay signed in, so that I never have to remember an email.
- As a coordinator, I want to reset a forgotten password in seconds, with no email or SMS.
- As the institute, I want each person to have their own password, so that messages prove who sent them (M1).

| Id | Acceptance criterion |
|---|---|
| R1.1 | WHEN an active person picks a country, enters their mobile number and their own password, THE SYSTEM SHALL sign them in and open My groups (teacher, student, parent) or the admin area (admin). |
| R1.2 | THE SYSTEM SHALL show a country picker with the UAE, US, UK and India first and every other country after them, and SHALL accept a number typed with spaces, dashes, brackets, a leading 0 or a leading `+`. `07700 900123` with UK picked and `+44 7700 900123` SHALL give the same login ID, `+447700900123` (MC2). |
| R1.3 | WHEN a login ID has a letter for a shared phone (M2), THE SYSTEM SHALL accept the letter typed after the number, in either case, with or without a space: `+44 7700 900123 b` and `+447700900123B` SHALL both sign in as `+447700900123b`. |
| R1.4 | IF the number has no account or the password is wrong, THE SYSTEM SHALL refuse with one message that is the same in both cases. |
| R1.5 | IF a suspended or deactivated person signs in with the right password, THE SYSTEM SHALL give no access to any page or data and SHALL tell them to contact the institute. |
| R1.6 | THE SYSTEM SHALL have no sign-up, invitation, one-time code, magic link or reset-by-email route. IF someone calls the Auth sign-up endpoint directly, THE SYSTEM SHALL refuse. |
| R1.7 | IF a signed-in Auth user has no `profiles` row, THE SYSTEM SHALL treat them as not active and return no data. |
| R1.8 | WHILE a person has signed in on a device, THE SYSTEM SHALL keep them signed in on it, with no time limit, until they sign out, an admin resets their password or changes their login ID, or their account is suspended or deactivated. |
| R1.9 | WHEN a person signs out, THE SYSTEM SHALL end that session, remove that device's push subscription (R11.14), clear the icon badge, leave nothing of theirs in the service worker's cache, and refuse the old token in direct API calls. |
| R1.10 | WHEN a signed-in person changes their own password, THE SYSTEM SHALL ask for the current one, require at least 8 characters (12 for admins), refuse a new password equal to the current one, end every other session of theirs, and keep them signed in on this device (MC4, MC6). |
| R1.11 | IF anyone tries to change a password without going through the app's server, for example by calling Auth directly with a stolen session, THE SYSTEM SHALL refuse (K5). |
| R1.12 | WHEN anyone, admins included, first signs in with the password they were given, THE SYSTEM SHALL let them in without forcing a change (MC5). IF a password shorter than 12 characters is set for an admin, by anyone, THE SYSTEM SHALL refuse it on the server (M1). |
| R1.13 | IF a person opens a page for another role, such as a parent opening `/admin/people`, THE SYSTEM SHALL show the no-permission page and return none of that page's data. |
| R1.14 | IF a signed-in person tries to change their own login (the Auth email or phone), role, status, names or `is_lead` through the API, THE SYSTEM SHALL refuse and leave them unchanged. |
| R1.15 | IF sign-ins fail repeatedly from one source, including direct calls to Auth, THE SYSTEM SHALL block further tries from that source for a time. IF one login ID fails 10 times in 15 minutes through the sign-in page, THE SYSTEM SHALL refuse that login ID on the page for 15 minutes with a message to wait or ask the coordinator (MC9). |
| R1.16 | WHEN a person opens their profile, THE SYSTEM SHALL show their own full name, display name, label and login number, and SHALL let them change only their password and turn notifications on or off for this device (C20). |
| R1.17 | THE SYSTEM SHALL show "Forgot your password? Ask your coordinator." on the sign-in page, with no reset link. |
| R1.18 | IF sign-in fails because the device is offline or the server can't be reached, THE SYSTEM SHALL say to check the connection, and SHALL NOT say the password is wrong. |
| R1.19 | THE SYSTEM SHALL send no SMS and no email for any part of sign-in, and SHALL have no SMS or email provider configured. Every login SHALL be an internal email address made from the login ID at the domain in `LOGIN_EMAIL_DOMAIN`, which has no mail records, with Auth's phone provider off, as recorded in `docs/decisions.md`, "How M1 is built" (MC1, MC3). |
| R1.20 | WHEN the sign-in page is shown at 375 px, THE SYSTEM SHALL show the country picker, number, password, a show-password toggle and the sign-in button without sideways scrolling, with the number field opening the phone keypad. |

## R2. People and accounts (P0)

- As a coordinator, I want to add a teacher, student or parent with a name, phone number and optional email, and give them a password, so that they can start the same day.
- As a lead, I want to be the only one who can add or change an admin (M3).
- As a parent, I want my phone number seen by no one but the institute.

| Id | Acceptance criterion |
|---|---|
| R2.1 | WHEN an admin creates a person with a role (teacher, student or parent), full name, display name, mobile number and country, and optionally an email, THE SYSTEM SHALL create the login, the profile and the contact record in one step, and SHALL show the password once. |
| R2.2 | WHEN an admin creates a person or resets a password, THE SYSTEM SHALL suggest an easy password of a short word, a dash and four digits, such as `mango-4821`, which the admin may replace. IF the password is shorter than 8 characters (12 for an admin), THE SYSTEM SHALL refuse (MC4). |
| R2.3 | IF the login ID already belongs to an account, THE SYSTEM SHALL refuse with `phone_taken`, without repeating the number, create nothing, and suggest adding a letter for a shared phone (M2, MC51). |
| R2.4 | WHEN an admin ticks "shares a phone" and picks a letter from `a` to `z`, THE SYSTEM SHALL make the login ID the number followed by that letter, and SHALL accept the shared number as the person's phone. |
| R2.5 | IF any step of creating an account fails, THE SYSTEM SHALL leave no account that can reach data, and SHALL tell the admin that it failed. |
| R2.6 | WHEN an admin resets a person's password, THE SYSTEM SHALL set the new password, show it once, end every session of that person and delete their push subscriptions, so that a lost phone stops working and stops showing message previews at once (MC7). |
| R2.7 | WHEN an admin edits a full name, display name, phone or email, THE SYSTEM SHALL save it and write an audit entry with the admin's id and the names of the fields changed. The entry SHALL NOT hold a phone number or an email. |
| R2.8 | WHEN an admin changes a person's login ID, THE SYSTEM SHALL change the login at once, end every session of that person, and refuse the old login ID from then on (MC8). |
| R2.9 | WHEN an admin suspends a person, THE SYSTEM SHALL refuse that person's very next request of any kind (page, API, database call, file link, live channel) even with a valid session token, SHALL send them no more push notifications, and SHALL keep their group memberships. |
| R2.10 | WHEN an admin deactivates a person, THE SYSTEM SHALL do the same as for suspension, and SHALL also leave them out of group member lists. Their messages SHALL stay, under their name (MC12). |
| R2.11 | WHEN an admin makes a suspended or deactivated person active again, THE SYSTEM SHALL give back access to the same groups, and SHALL end their old sessions so that they sign in again. |
| R2.12 | IF an admin tries to suspend or deactivate their own account, or the last lead who can still act, THE SYSTEM SHALL refuse. |
| R2.13 | IF a coordinator tries to create an admin, make an admin a lead, or edit, suspend, deactivate, reactivate, reset the password of, or change the login ID or phone of any admin, THE SYSTEM SHALL refuse. A coordinator may still change their own names and their own password. A lead SHALL be able to do all of these to any admin except themselves (M3, MC10). |
| R2.14 | WHEN an admin links a parent to a student, THE SYSTEM SHALL store the link. A parent MAY have several students and a student several parents. IF the first person isn't a parent, the second isn't a student, or the link exists, THE SYSTEM SHALL refuse or change nothing. |
| R2.15 | WHEN an admin unlinks a parent from a student, THE SYSTEM SHALL remove the link and write an audit entry, and SHALL leave both people's group memberships as they are. |
| R2.16 | IF a teacher, student or parent tries to create, edit, suspend, deactivate, link or reset the password of any account, THE SYSTEM SHALL refuse. |
| R2.17 | THE SYSTEM SHALL fix a person's role when the account is made. IF anyone tries to change it, THE SYSTEM SHALL refuse (MC11). |
| R2.18 | WHEN an admin opens People, THE SYSTEM SHALL list people 50 at a time, newest first, with search by name or number and filters by role and status, and SHALL show each person's role, status and number of groups. |
| R2.19 | WHEN an admin opens a person, THE SYSTEM SHALL show their names, role, status, login ID, phone, email, groups, and linked parents or children. Only admins SHALL ever see this page. |
| R2.20 | WHEN an account is created, its status changes, its password is reset, its login ID or contact details change, or a parent is linked or unlinked, THE SYSTEM SHALL write an audit entry that says who did it, to whom and when, with no password and no contact value. |
| R2.21 | WHEN People has no one yet, or a search finds no one, THE SYSTEM SHALL show the empty-state text for that case, with "Add a person". |
| R2.22 | WHEN the People list and the person page are shown at 375 px, THE SYSTEM SHALL show every field and action without sideways scrolling. |

## R3. Groups and membership (P0)

- As a coordinator, I want to create a group for a subject and class, and add the teacher, students and their parents in one go.
- As a coordinator, I want to remove someone, and archive a group at the end of term and restore it later.
- As a replacement teacher, I want to read the group's history (M5).

| Id | Acceptance criterion |
|---|---|
| R3.1 | WHEN an admin creates a group with a name, a subject and a class, THE SYSTEM SHALL save it with no members. IF the name is blank or longer than 60 characters, or another group that isn't archived has the same name ignoring case, THE SYSTEM SHALL refuse (MC18). |
| R3.2 | WHEN an admin creates, renames or archives a subject or a class, THE SYSTEM SHALL save it and stop offering an archived one for new groups. IF a group that isn't archived still uses it, THE SYSTEM SHALL refuse to archive it with `in_use`. Nobody SHALL be able to delete one (MC20). |
| R3.3 | WHEN an admin adds people to a group, THE SYSTEM SHALL accept any mix of teachers, students and parents in one step. Adding someone who is already a member SHALL change nothing. |
| R3.4 | WHEN an admin picks a student to add, THE SYSTEM SHALL offer that student's linked parents, ticked by default, and SHALL add those still ticked in the same step (M4, MC16). |
| R3.5 | IF an admin tries to add an admin, a deactivated person, or anyone to an archived group, THE SYSTEM SHALL refuse (F5, MC14). |
| R3.6 | THE SYSTEM SHALL let one person be a member of any number of groups. A student taking four subjects SHALL be in four separate groups even when the classmates are the same. |
| R3.7 | WHEN an admin removes a member, THE SYSTEM SHALL end the membership at once: the person's very next read, send, file link or live channel join in that group SHALL be refused even with a valid token, and no more push notifications from it SHALL reach them. Their earlier messages SHALL stay, under their name, for the other members (M6). |
| R3.8 | WHEN an admin removes a student, THE SYSTEM SHALL offer to remove that student's linked parents who have no other linked child still in the group, and SHALL remove those ticked in the same step (MC16). |
| R3.9 | WHEN someone is added to a group, including someone removed earlier, THE SYSTEM SHALL let them read its whole history, and SHALL start their unread count at zero (M5, MC15). |
| R3.10 | IF anyone tries to delete a membership, THE SYSTEM SHALL refuse. Removal SHALL keep the record of when the person was added and removed, and by whom. |
| R3.11 | WHEN an admin archives a group, THE SYSTEM SHALL at once make it read-only for everyone, take it off every member's list (at their next list refresh, within 60 seconds), refuse every member's reads, sends, file links and live channel joins, and keep it readable and exportable by admins (M7, MC17). |
| R3.12 | WHEN an admin restores an archived group, THE SYSTEM SHALL bring it back to its members' lists with its whole history. IF a group that isn't archived now has the same name, THE SYSTEM SHALL refuse with `name_taken`. |
| R3.13 | IF anyone, admins included, tries to delete a group, THE SYSTEM SHALL refuse. |
| R3.14 | IF a teacher, student or parent tries to create, rename, retag, add to, remove from, archive or restore a group, THE SYSTEM SHALL refuse. |
| R3.15 | WHEN an admin opens Groups, THE SYSTEM SHALL list groups with search by name and filters by subject, class and archived, and SHALL show each group's member counts by role and the time of its last message. |
| R3.16 | WHEN an admin opens a group's members, THE SYSTEM SHALL list them with name and label, and SHALL warn when the group has no teacher. |
| R3.17 | WHEN an admin renames a group or changes its subject or class, THE SYSTEM SHALL save it under the same rules as R3.1. |
| R3.18 | WHEN a group is created, renamed, retagged, archived or restored, or a member is added or removed, THE SYSTEM SHALL write an audit entry with the admin, the group, the person (for membership) and the DB time. |
| R3.19 | IF adding people would give a group more than 200 current members, THE SYSTEM SHALL refuse with `group_full` and add nobody (MC19). |
| R3.20 | WHEN there are no groups yet, a filter finds none, or a group has no members, THE SYSTEM SHALL show the empty-state text for that case with the next action. |

## R4. My groups and unread counts (P0)

- As a parent, I want to see my child's groups with the newest messages first and how many I haven't read.

| Id | Acceptance criterion |
|---|---|
| R4.1 | WHEN a teacher, student or parent opens the app, THE SYSTEM SHALL list every group they are a member of that isn't archived, newest activity first, with its name, subject and class, the last message (sender's display name and the first line of text, or "Photo", "PDF" or "Removed by admin"), its time, and the unread count. |
| R4.2 | THE SYSTEM SHALL count as unread the messages in that group from other people, not hidden, that are newer than the person's read point. It SHALL show counts up to 99, then "99+" (MC27). |
| R4.3 | THE SYSTEM SHALL get the whole list, with last messages and unread counts, in one database call (`my_groups`). |
| R4.4 | WHEN a message arrives in one of the person's groups while the list is open, THE SYSTEM SHALL update that row's preview, order and count without a page refresh, normally within 2 seconds and at most within 60 seconds (F6). |
| R4.5 | WHEN the person is removed from a group, or it is archived, while the list is open, THE SYSTEM SHALL drop it from the list by the next refresh (on return to the front, or within 60 seconds). Opening it from an old link SHALL show "This group isn't available". |
| R4.6 | WHEN the person is in no groups, THE SYSTEM SHALL say that the institute will add them to their groups. |
| R4.7 | WHILE the list loads, THE SYSTEM SHALL show placeholder rows; IF it fails, an error with "Try again"; and WHILE the device is offline, an offline notice instead of old data. |
| R4.8 | THE SYSTEM SHALL never show, count or hint at a group the person isn't a member of. |
| R4.9 | WHEN the unread total changes, THE SYSTEM SHALL set the icon badge to it where the device supports badges (R11.10). |

## R5. Group chat (P0)

- As a teacher, I want to tell a class that tomorrow's lesson has moved, from my phone, and know everyone gets it.
- As a student, I want to ask a question in the group and see the answer appear without refreshing.

| Id | Acceptance criterion |
|---|---|
| R5.1 | WHEN someone who can read a group opens it, THE SYSTEM SHALL show the latest 50 messages, oldest at the top, each with the sender's display name, label and time, and the reader's own messages on the other side (MC29). |
| R5.2 | WHEN the reader asks for earlier messages, THE SYSTEM SHALL load the 50 before, back to the group's first message (M5). |
| R5.3 | WHEN a member or an admin sends text of 1 to 2,000 characters after trimming, THE SYSTEM SHALL store it with DB time and show it on the open screens of everyone who can read the group without a refresh. IF the text is blank or longer, THE SYSTEM SHALL refuse it, and the screen SHALL show a counter from 1,800 characters. |
| R5.4 | WHILE a message is being sent, THE SYSTEM SHALL show it as "Sending". WHEN stored, it SHALL show the DB time. IF it fails, it SHALL show "Not sent. Tap to try again", and trying again SHALL store it once (MC30). |
| R5.5 | THE SYSTEM SHALL take a message's time only from the database clock. No request SHALL be able to set it, and a wrong device clock SHALL change neither the time stored nor the order shown. |
| R5.6 | THE SYSTEM SHALL order messages by DB time and then by id, the same for every reader. |
| R5.7 | WHILE a group is open, THE SYSTEM SHALL show new and hidden messages without a refresh, and SHALL read the group again when the live channel is joined, when the app comes back to the front, and every 60 seconds (F6). |
| R5.8 | WHEN the device reconnects, THE SYSTEM SHALL fetch every message stored while it was offline. |
| R5.9 | IF someone who can't read the group (not a member, removed, archived group, suspended, signed out) tries to read it, send to it or join its live channel, THE SYSTEM SHALL refuse with the same answer as for a group that doesn't exist. |
| R5.10 | IF anyone, admins included, tries to edit or delete any message, their own included, THE SYSTEM SHALL refuse. Hiding (R8.1) and erasure (R13.5) are the only changes. |
| R5.11 | IF one person sends more than 20 messages in a minute, THE SYSTEM SHALL refuse the extra ones and say to wait a moment. |
| R5.12 | THE SYSTEM SHALL offer no way to message one person: no direct messages, no new conversation, and names that open nothing. Every message SHALL belong to exactly one group (rule 4). |
| R5.13 | WHEN a member opens a group, THE SYSTEM SHALL show that institute admins can read it. |
| R5.14 | WHEN an admin opens any group from the admin area, THE SYSTEM SHALL show its whole history, with hidden messages marked as hidden next to their original text, and SHALL let the admin post, labelled "Admin", unless the group is archived (M14, M15). |
| R5.15 | IF an admin sends to an archived group, THE SYSTEM SHALL refuse with `group_archived`. IF a member does, THE SYSTEM SHALL refuse with `not_found`, as for any group they can't read (MC17). |
| R5.16 | WHEN a member has seen the newest message on the screen, THE SYSTEM SHALL move their read point to that message, never backwards, and update the unread count and badge (MC26). |
| R5.17 | WHEN a message is hidden, THE SYSTEM SHALL show members "Removed by admin" in its place, with the sender's name and time, and no text or file. |
| R5.18 | WHEN a group has no messages, THE SYSTEM SHALL say so and invite the first message; WHILE it loads, show placeholders; and IF it fails, show an error with "Try again". |
| R5.19 | THE SYSTEM SHALL show message times and the day headings "Today", "Yesterday" and dates in the device time zone (M13, MC47). |
| R5.20 | THE SYSTEM SHALL show message text as plain text: links, phone numbers and emails SHALL NOT become tappable (MC28). |
| R5.21 | WHEN the group screen is shown at 375 px, THE SYSTEM SHALL wrap long words and messages without sideways scrolling, and SHALL keep the message box visible above the phone's keyboard. |
| R5.22 | WHEN a member's own message has been flagged (R9), THE SYSTEM SHALL NOT tell them or any other member; only admins see flags. Members are told instead, up front, that admins can read every group (R5.13, R7.1, MC53). |

## R6. Photos and PDFs (P0)

- As a teacher, I want to send a worksheet as a PDF or a photo of the board.
- As the institute, I want files never to be public.

| Id | Acceptance criterion |
|---|---|
| R6.1 | WHEN someone who may send to a group attaches one photo (JPG, PNG, or an iPhone HEIC photo converted to JPG) or one PDF of up to 10 MB, with an optional caption of up to 2,000 characters, THE SYSTEM SHALL send it as one message (M8, MC21). |
| R6.2 | WHEN a photo is attached, THE SYSTEM SHALL compress and re-encode it on the device, so that the stored image carries no location data. WHEN it is an iPhone HEIC photo, THE SYSTEM SHALL convert it to JPG or explain how to get a JPG, and SHALL never store a HEIC file. |
| R6.3 | IF a file's first bytes don't match PDF, JPG or PNG, whatever its name or stated type, THE SYSTEM SHALL refuse it and never link it. |
| R6.4 | IF a file is larger than 10 MB, THE SYSTEM SHALL refuse it on the device before upload, and SHALL refuse it on the server if the device check is skipped. |
| R6.5 | IF a JPG or PNG still holds location data, or any data after the end of the image, when the server checks it, THE SYSTEM SHALL refuse it with `photo_location` and never link it (C32, C45). |
| R6.6 | WHEN someone taps a photo or PDF, THE SYSTEM SHALL check that they can read the message, and only then give a signed link that lasts at most 60 seconds. Each tap SHALL get a new link; the app SHALL never store or log one. |
| R6.7 | IF a file link is used after it expires, THE SYSTEM SHALL refuse it, also when a copy was cached on the way, and the app SHALL offer to open the file again with a fresh check (C31). |
| R6.8 | IF someone removed from a group, or a member of an archived group, asks for a file link from it, THE SYSTEM SHALL refuse. |
| R6.9 | THE SYSTEM SHALL keep every bucket private. IF a signed-in person tries to list, download, upload or make a link directly through Storage, THE SYSTEM SHALL refuse (C1). |
| R6.10 | THE SYSTEM SHALL store each file under its group with a name the database makes, and SHALL never store or show the original file name. The chat SHALL show "Photo" or "PDF" and the size (C24). |
| R6.11 | WHILE a file uploads, THE SYSTEM SHALL show progress and a cancel button. IF the upload fails, THE SYSTEM SHALL post nothing and let the person try again. |
| R6.12 | IF a person asks for more than 60 upload links in 10 minutes or 150 in a day, or more than 60 file checks in 10 minutes, THE SYSTEM SHALL refuse the extra ones and say why. |
| R6.13 | WHEN a photo message scrolls into view, THE SYSTEM SHALL load its preview with a 60-second link, and the service worker SHALL NOT cache it (MC31). |
| R6.14 | IF the stored file changes between the server's check and the moment it is linked, or a later upload targets a file already linked, THE SYSTEM SHALL refuse to link it and leave the linked file unchanged (C35, C48). |
| R6.15 | WHEN an uploaded file is more than 24 hours old and no message links to it, THE SYSTEM SHALL delete it. THE SYSTEM SHALL never delete a linked file because of the sweep, nor any file because of a path sent by the browser (C37). |
| R6.16 | THE SYSTEM SHALL keep every linked file for as long as its message, including files of hidden messages, which admins can still open (M11). |

## R7. Names and contact privacy (P0)

- As a parent, I want teachers and other parents to see my name only, never my number.
- As a teacher, I want to know who is in the group and who is a parent of whom.

| Id | Acceptance criterion |
|---|---|
| R7.1 | WHEN a member opens group info, THE SYSTEM SHALL list the current members with display name and label only, under Teachers, Students and Parents, and SHALL say that institute admins can read the group. |
| R7.2 | THE SYSTEM SHALL label a parent "Parent of" followed by the display names of their linked children who are current members of that group ("Parent of Riya", "Parent of Riya and Kabir"), and SHALL label a parent with no such child "Parent" (MC24). |
| R7.3 | IF a teacher, student or parent asks for anyone else's phone number, email or login ID through any table, view, function, live event, push notification, error message, file name or export, THE SYSTEM SHALL return none (rule 2). |
| R7.4 | THE SYSTEM SHALL show members no other person's status, read point, last-seen time or typing. Deactivated people SHALL be left out of the member list (MC12, MC25). |
| R7.5 | WHEN someone has left a group, THE SYSTEM SHALL still show their display name and label on the messages they sent, and SHALL leave them out of the member list (M6, MC23). |
| R7.6 | IF a member asks which other groups a person is in, or for a list of people outside their groups, THE SYSTEM SHALL return none. |
| R7.7 | THE SYSTEM SHALL let only admins set full names and display names (C20, MC13). |
| R7.8 | THE SYSTEM SHALL show admins contact details only in the admin People screens, never in a chat, group info or push notification. |

## R8. Moderation (P0; R8.5, R8.6 and R8.8 are P1)

- As a coordinator, I want to remove a wrong solution or a photo sent by mistake, with the original kept as proof (M9).

| Id | Acceptance criterion |
|---|---|
| R8.1 | WHEN an admin hides a message and gives a reason, THE SYSTEM SHALL at once stop every member from fetching its text or file by any route, replace it with "Removed by admin" on open screens without a refresh, and write the original text, file path, sender, time, reason and admin to `audit_log` in the same step. |
| R8.2 | IF a message is already hidden, THE SYSTEM SHALL change nothing and write no second audit entry. |
| R8.3 | IF a teacher, student or parent tries to hide a message, THE SYSTEM SHALL refuse. |
| R8.4 | THE SYSTEM SHALL offer no way to unhide a message or change its words, admins included. To correct one, an admin hides it and posts the right version (M9, C13). |
| R8.5 | **P1.** WHEN an admin opens the flag queue, THE SYSTEM SHALL list unreviewed flagged messages, newest first, with group, sender, reasons and text, and SHALL let the admin clear the flag or hide the message, recording who did it and when. |
| R8.6 | **P1.** WHEN an admin opens hidden messages, THE SYSTEM SHALL list every hidden message with its group, sender, time, original text or file, reason, the admin who hid it and when. |
| R8.7 | WHEN an admin opens a group's history, THE SYSTEM SHALL show every message from every member, past members included, with hidden ones marked and their originals, in archived groups too. |
| R8.8 | **P1.** WHILE flags are waiting, THE SYSTEM SHALL show their number in the admin navigation. |
| R8.9 | WHEN the flag queue or the hidden list is empty, THE SYSTEM SHALL say so. |
| R8.10 | WHEN a message is hidden before its push notifications are sent, THE SYSTEM SHALL send none for it (R11.8). |
| R8.11 | WHEN the last message of a group is hidden, THE SYSTEM SHALL show "Removed by admin" as the preview in My groups. |

## R9. Contact flag (P1)

- As the institute, I want messages that seem to share contact details put in front of an admin, without blocking them (M10).

| Id | Acceptance criterion |
|---|---|
| R9.1 | WHEN any message with text is stored, by any route, THE SYSTEM SHALL check its text in the database and flag it if it matches any of R9.3 to R9.7. |
| R9.2 | WHEN a message is flagged, THE SYSTEM SHALL still deliver it as normal (M10). |
| R9.3 | THE SYSTEM SHALL flag 9 or more digits in a row, ignoring spaces, dots, dashes, brackets and a leading `+`, in Latin, Devanagari, Arabic-Indic or Eastern Arabic-Indic digits, full-width digits included, and ignoring zero-width characters (MC42). |
| R9.4 | THE SYSTEM SHALL flag email addresses, including forms such as "riya at example dot com". |
| R9.5 | THE SYSTEM SHALL flag links: `http://`, `https://`, `www.`, `wa.me`, `t.me`, and bare names that end in a common domain ending. |
| R9.6 | THE SYSTEM SHALL flag 6 or more number words in a row, in English or in Hindi (Devanagari or Latin letters). |
| R9.7 | THE SYSTEM SHALL flag phrases that invite contact outside the app, such as "WhatsApp me", "call me", "text me", "message me on", "my number", "DM me", "add me on" and "mera number", ignoring case (MC42). |
| R9.8 | THE SYSTEM SHALL NOT flag ordinary class text such as "18/20", "14-12-2026", "questions 1 to 15 on page 204", "paper 0625/42", "class at 4:30 pm" or "call the register". |
| R9.9 | WHEN a message is flagged, THE SYSTEM SHALL tell no one but admins: not the sender and not other members, by no screen, function, live event or push (R5.22, MC53). |
| R9.10 | WHEN a flagged or unflagged message has a file, THE SYSTEM SHALL mark it in the admin views as "File not checked", because the flag can't read text inside photos or PDFs. |
| R9.11 | WHEN a flagged message is announced by push, THE SYSTEM SHALL show only "New message", with no sender name and no text (MC36). |
| R9.12 | THE SYSTEM SHALL keep every pattern in one database function, tested with a table of examples that must and must not be flagged. |

## R10. Export (P1)

- As a lead, I want a group's full history as a file, as evidence under a teacher's non-solicitation agreement.

| Id | Acceptance criterion |
|---|---|
| R10.1 | WHEN an admin exports a group, for its whole life or a date range, as CSV or PDF, THE SYSTEM SHALL produce a file with, for each message: DB time, sender's display name and label, type (text, photo, PDF), text, file name made by the system, and, for a hidden message, the original, the reason, who hid it and when (MC43). |
| R10.2 | THE SYSTEM SHALL show export times from the database in the admin's device time zone, name that zone in the file, and in CSV also give each time in UTC (ISO 8601). |
| R10.3 | THE SYSTEM SHALL put no phone number, email or login ID from any account in an export. (Text a member typed into a message is exported as written, and is flagged by R9.) |
| R10.4 | THE SYSTEM SHALL write CSV as UTF-8 with a byte-order mark and quoted fields, and SHALL neutralise any cell that starts with `=`, `+`, `-`, `@`, a tab or a carriage return. |
| R10.5 | IF a teacher, student or parent asks for an export, THE SYSTEM SHALL refuse. |
| R10.6 | WHEN a group is exported, THE SYSTEM SHALL write an audit entry with the admin, group, range, format and number of messages. |
| R10.7 | THE SYSTEM SHALL export archived groups the same way. |
| R10.8 | WHEN a group has 5,000 messages, THE SYSTEM SHALL finish its CSV or PDF in under 30 seconds. |
| R10.9 | THE SYSTEM SHALL list files in the export by name and size without embedding them, and the PDF SHALL show Indian-language and Arabic names correctly. |

## R11. Push notifications and badges (P0; R11.16 is P1)

- As a parent, I want my phone to tell me when the teacher posts, like WhatsApp does.
- As a family sharing one phone, we want notifications to follow whoever is signed in.

| Id | Acceptance criterion |
|---|---|
| R11.1 | WHEN a person taps "Allow notifications" on the install screen or in their profile, THE SYSTEM SHALL ask the browser for permission. It SHALL never ask on page load. |
| R11.2 | WHEN permission is given, THE SYSTEM SHALL save the device's subscription for the signed-in person. IF that device's subscription belonged to someone else, THE SYSTEM SHALL move it to the person now signed in (MC34). |
| R11.3 | WHEN a message is stored, by any route, THE SYSTEM SHALL queue in the same transaction one push for every current member except the sender, if the member is active and the group isn't archived (M12). |
| R11.4 | THE SYSTEM SHALL show a notification with the group name as its title and "sender's display name: first line" as its text, cut at 100 characters, or "Photo" or "PDF" for a file. It SHALL never contain a phone number, email, login ID, file link or more than the first line. |
| R11.5 | WHEN a message is sent, THE SYSTEM SHALL deliver its notification to a locked Android phone with Chrome, and to an iPhone with the app on its home screen (iOS 16.4 or later), normally within 10 seconds. |
| R11.6 | IF a push can't be delivered for a passing reason, THE SYSTEM SHALL try again every minute, up to 5 attempts within 24 hours, and then mark it failed (MC37). |
| R11.7 | IF the push service answers that a subscription is gone (HTTP 404 or 410), THE SYSTEM SHALL delete that subscription and not try it again. |
| R11.8 | WHEN a push is about to be sent, THE SYSTEM SHALL check again that the recipient is active and still a member, the group isn't archived, and the message isn't hidden, and SHALL send nothing otherwise. |
| R11.9 | WHEN a person taps a notification, THE SYSTEM SHALL open that group, in the open app window if there is one. A phone SHALL show at most one notification per group, replaced by the newest (MC35). |
| R11.10 | WHEN the unread total changes, by a push or in the app, THE SYSTEM SHALL set the app icon badge to it where the device supports badges (installed iPhone app on iOS 16.4 or later with notifications allowed, installed desktop app), and SHALL clear it at zero. On Android the launcher's notification dot SHALL be the sign. |
| R11.11 | WHILE an iPhone shows the app in Safari rather than from the home screen, or runs iOS older than 16.4, THE SYSTEM SHALL explain that notifications need the app on the home screen and iOS 16.4 or later, show the steps, and SHALL NOT offer "Allow notifications". |
| R11.12 | IF notifications are refused or turned off, THE SYSTEM SHALL show how to turn them on for that phone, and SHALL still show unread counts whenever the app is open. |
| R11.13 | IF someone tries to save a subscription for another person, or read or delete another person's, THE SYSTEM SHALL refuse. |
| R11.14 | WHEN a person signs out or turns notifications off on a device, THE SYSTEM SHALL unsubscribe that device and delete its subscription. |
| R11.15 | IF anyone except the app's own server or schedule calls the push sender or the retry job, THE SYSTEM SHALL refuse. |
| R11.16 | **P1.** WHEN an admin opens push health, THE SYSTEM SHALL show per day the numbers of pushes sent, failed and skipped, and the list of people with no device subscribed, with no message content (MC41). |
| R11.17 | THE SYSTEM SHALL send admins no push notifications in the first release (MC14). |
| R11.18 | THE SYSTEM SHALL keep the push private key only on the server. |
| R11.19 | WHILE a person is suspended or deactivated, or after they are removed from a group, THE SYSTEM SHALL send them no push from it, also for messages queued before. |
| R11.20 | WHEN a message is hidden after its notification arrived, THE SYSTEM SHALL leave that notification as it is; the app SHALL show "Removed by admin" when opened (MC40). |
| R11.21 | THE SYSTEM SHALL offer no per-group muting in the first release. |

## R12. Install as an app (P0)

- As a parent, I want an icon on my home screen, with no app store and no security warnings.
- As a family sharing a phone, we want nothing left behind after signing out.

| Id | Acceptance criterion |
|---|---|
| R12.1 | THE SYSTEM SHALL be installable on Android (Chrome), on iPhone (Safari, Add to Home Screen) and on desktop, and SHALL open from the icon without browser controls, with the institute's name and icon. |
| R12.2 | WHEN a person first signs in on a device where the app isn't installed, THE SYSTEM SHALL show the install screen with pictured steps for that platform, then the notifications step. After "Not now" it SHALL NOT show again on that device, and SHALL stay reachable from the profile (MC48). |
| R12.3 | THE SYSTEM SHALL cache only the app shell in the service worker, never a signed-in page, an API response, message text or a signed link. |
| R12.4 | WHEN a person signs out, THE SYSTEM SHALL leave no page, API response or file of theirs in the service worker's cache. |
| R12.5 | WHILE the device is offline, THE SYSTEM SHALL show an offline notice or page rather than old data. |
| R12.6 | WHEN a new version is deployed, THE SYSTEM SHALL use it by the next full load, without a reinstall. |
| R12.7 | THE SYSTEM SHALL need no APK and no app store, so that installing shows no "unknown sources" warning. |
| R12.8 | WHEN a push arrives, THE SYSTEM's service worker SHALL show the notification and set the badge; WHEN a notification is tapped, it SHALL open or focus the app on that group. |

## R13. Audit, retention and erasure (P0; R13.5 and R13.6 are P1)

- As a lead, I want every message, file and admin action kept as proof.
- As the institute, I want to remove content when the law requires it, with a record that it happened (M11).

| Id | Acceptance criterion |
|---|---|
| R13.1 | THE SYSTEM SHALL keep all messages and linked files permanently, with no automatic deletion (M11). |
| R13.2 | IF anyone, admins and the secret key included, tries to change or delete an `audit_log` row, THE SYSTEM SHALL refuse. Erasure (R13.5) is the one exception. |
| R13.3 | IF a teacher, student or parent tries to read `audit_log`, THE SYSTEM SHALL return nothing. |
| R13.4 | THE SYSTEM SHALL write an audit entry with actor, action, record and DB time for every event listed in `design.md` section 13. It SHALL never log a password, signed link or token, and for contact changes only the names of the fields. |
| R13.5 | **P1, built only if the legal advice in M11 requires it.** WHEN a lead erases a message, gives a reason and confirms, THE SYSTEM SHALL remove its text and file from the table and from every `audit_log` copy, delete the file from Storage at the next hourly sweep, show members "Removed by admin", and record who erased it, when and why, without the content (MC44). |
| R13.6 | **P1.** IF anyone who isn't a lead, coordinators included, tries to erase anything, THE SYSTEM SHALL refuse with `not_found` (MC44). |
| R13.7 | THE SYSTEM SHALL have daily backups, and a restore SHALL have been tested before launch. |
| R13.8 | THE SYSTEM SHALL delete push queue rows after 30 days and rate-limit rows after one day. They hold ids and counts only, never message content (MC39). |
| R13.9 | Before launch with real people, `docs/decisions.md` SHALL record the legal advice on permanent retention for users in the UK, UAE and India, minors included (M11). |

## R14. Rules that apply everywhere (P0)

| Id | Acceptance criterion |
|---|---|
| R14.1 | THE SYSTEM SHALL have row-level security on every table, SHALL check that the caller is active first in every policy and function, and SHALL test every cell of `docs/rls-matrix.md` on every pull request. |
| R14.2 | IF a person reads or writes messages, members or files of a group they don't currently belong to, by any route, THE SYSTEM SHALL return no rows or refuse. Admins SHALL be able to read every group. The database SHALL enforce this (rule 1). |
| R14.3 | IF a record is missing or not allowed, THE SYSTEM SHALL give the same answer. No error or log SHALL contain a phone number, email, login ID, signed link or technical detail. |
| R14.4 | THE SYSTEM SHALL store every time as `timestamptz` and show it in the device time zone (M13). |
| R14.5 | THE SYSTEM SHALL use the Supabase secret key only on the server and only in the modules listed in `design.md` section 1.2, and a lint rule SHALL fail the build if it is imported elsewhere. |
| R14.6 | THE SYSTEM SHALL work on a 375 px wide screen on every screen without sideways scrolling, with text inputs at least 16 px (so iPhones don't zoom) and main buttons at least 44 px tall. |
| R14.7 | THE SYSTEM SHALL meet WCAG 2.2 AA on the 9 screens in `PLAN.md` phase A. |
| R14.8 | WHEN My groups loads on a mid-range Android phone on 4G, THE SYSTEM SHALL reach its largest contentful paint in under 2.5 seconds. |
| R14.9 | THE SYSTEM SHALL send security headers that block framing, limit script sources and stop content-type guessing. |
| R14.10 | THE SYSTEM SHALL give every screen a loading state, an empty state, an error state with a way to try again, and a no-permission state, using the texts in `docs/copy/`. |
| R14.11 | WHEN a database function refuses a request, THE SYSTEM SHALL raise SQLSTATE `P0001` with a short code as the whole message and no detail or hint (C38). |
| R14.12 | THE SYSTEM SHALL meet these criteria with 400 students, 500 parents, 40 teachers and 500 groups (M17), shown by a load test before launch. |
| R14.13 | WHEN a person is suspended, deactivated or removed from a group, THE SYSTEM SHALL end the access concerned with their very next request, even with a valid session token (rule 8). A live channel joined before MAY still pass message ids, never text, names or files, until the access token refreshes, at most 10 minutes later; this gap is accepted by the lead (MC32). |
| R14.14 | WHEN the production smoke test ends, THE SYSTEM SHALL hold no test accounts or test data before real people are added. |
| R14.15 | THE SYSTEM SHALL come with a coordinator guide and a family guide, each of which fits on a phone screen with pictures. |
| R14.16 | THE SYSTEM SHALL run its database and server functions in the Mumbai region. |
| R14.17 | THE SYSTEM SHALL contain no code path that sends WhatsApp, SMS or email messages (M12). |
| R14.18 | IF an API request asks for a planned or estimated row count, THE SYSTEM SHALL refuse it, and SHALL keep no statistics on private columns. |
| R14.19 | THE SYSTEM SHALL use only invented people, `example.com` addresses and +44 7700 900xxx numbers in seeds, tests, wireframes and guides. |

## R15. The messaging loop, end to end (P0)

**Setting:** Neha Iyer (coordinator) runs the institute's groups. Ms Asha Rao teaches IGCSE Physics. Riya Shah is a Year 10 student; Meera Shah is her parent, linked to her. Kabir Patel is a Year 10 student who doesn't take Physics. All names are invented.

| Id | Step | Acceptance criterion |
|---|---|---|
| R15.1 | Make the group | WHEN Neha creates "IGCSE Physics · Year 10" and adds Asha and Riya, THE SYSTEM SHALL offer Meera as Riya's parent, and after Neha confirms, list all three in group info with their labels. |
| R15.2 | Post a PDF | WHEN Asha posts a PDF, THE SYSTEM SHALL show it live to Riya and Meera, let each open it with a 60-second link, and SHALL refuse Kabir the group, the message and the file. |
| R15.3 | Notify | WHEN Asha posts, THE SYSTEM SHALL queue one push each for Riya and Meera and none for Asha or Kabir. |
| R15.4 | Hide | WHEN Neha hides one of Asha's messages, THE SYSTEM SHALL show "Removed by admin" to Riya and Meera and keep the original in `audit_log`. |
| R15.5 | Remove | WHEN Neha removes Riya, THE SYSTEM SHALL refuse Riya's next read of the group, and SHALL keep Riya's earlier messages, under her name, for Asha and Meera. |
| R15.6 | Archive and restore | WHEN Neha archives the group, THE SYSTEM SHALL take it off Asha's and Meera's lists and keep it readable for Neha; WHEN she restores it, it SHALL come back with its whole history. |
| R15.7 | Whole loop | THE SYSTEM SHALL pass steps R15.1 to R15.6 in an automated browser test at phone and desktop sizes, on the preview. |

---

## Out of scope

From `PLAN.md` section 1: voice notes, calls, video, direct messages, broadcast to all groups, editing or deleting by members, fee reminders and automation, homework submission and marking, attendance, timetable, invoicing, store apps for Android and iOS, multi-school, data migration, PDF annotation.

Not in the first release unless the client asks: replies and quotes, reactions, read receipts, search, muting a group.

Also not built, as a result of choices in this spec:

- Push notifications and unread counts for admins (MC14).
- Unhiding a hidden message (C13).
- Erasing everything about one person (C42, open until the client has legal advice).
- Bulk import of people from a spreadsheet: coordinators add people one by one (see the open questions in the A.3 report).
- More than one file per message (MC21).
- Reading text inside photos or PDFs for the contact flag.

---

## Coverage

### What the client asked for (`PLAN.md` section 2)

| Need | Requirements |
|---|---|
| Stop teachers poaching parents | R7.1, R7.3, R7.8, R5.12, R5.20, R9.1–R9.12, R8.1, R13.1, R13.2, R10.1 |
| Group chat only | R5.9, R5.12, R7.1, R7.3, R7.6, R4.8 |
| Admins run everything | R2.1, R2.13, R2.16, R3.1, R3.3, R3.4, R3.7, R3.14 |
| One group per subject | R3.1, R3.6 |
| Content | R5.3, R6.1, R6.16, R13.1 |
| Moderation | R5.10, R8.1, R8.3, R8.4, R8.5, R8.6 |
| Phone first | R14.6, R14.8, R5.21, R1.20, R2.22, R12.1 |
| Simple login | R1.1, R1.2, R1.3, R1.8, R1.17, R1.19, R2.1, R2.2, R2.4, R2.6 |
| Feels like an app | R12.1, R12.2, R12.7, R11.1–R11.5, R11.10, R4.9 |
| Groups end | R3.11, R3.12, R3.13 |

### Product rules (`PLAN.md` section 1)

| Rule | Requirements |
|---|---|
| 1. Read or write only in current groups; admins read all; enforced by RLS | R14.1, R14.2, R5.9, R6.8, R3.7 |
| 2. Nobody but an admin sees a phone number or email, by any route | R7.3, R7.8, R10.3, R11.4, R14.3 |
| 3. Only admins create accounts and groups, and add or remove members | R1.6, R2.16, R3.14 |
| 4. No direct messages | R5.12 |
| 5. Message time from the database | R5.5 |
| 6. Only admins hide; nobody edits or deletes; kept permanently; original in `audit_log` | R5.10, R8.1, R8.3, R8.4, R13.1, R13.2 |
| 7. Files never public; membership first, then a short signed link | R6.6, R6.7, R6.9 |
| 8. Suspended, deactivated or removed loses access at once | R2.9, R2.10, R3.7, R14.13, R11.19 |

### Other needs in the brief for this spec

| Need | Requirements |
|---|---|
| Empty, loading, error and no-permission states | R14.10, R1.13, R2.21, R3.20, R4.6, R4.7, R5.18, R8.9 |
| Phone sizes (375 px) | R14.6, R1.20, R2.22, R5.21 |
| Device time zone (M13) | R14.4, R5.19, R10.2 |
| iPhone push limits (iOS 16.4+, home-screen app) | R11.5, R11.10, R11.11 |
