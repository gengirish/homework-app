# Design: group messaging app

Status: draft for Gate A, 15 Dec 2026; aligned with `docs/rls-matrix.md` (commit `12ac8a3`) and the lead's rulings the same day. Requirement ids (R1.1 …) are in `requirements.md`. Choices made here (MC1 …) are in section 18, with those the lead decided marked so; old homework choices (C1 …) that still apply are in section 19.

This document describes access in prose only. **`docs/rls-matrix.md` is the authority for who can select, insert, update and delete** each table, bucket and function. **Names are the other way round:** section 20, "Names agreed with the matrix", is the one list of function, helper and object names, and the matrix follows it (lead ruling, MC50). The lead writes the SQL and the policies.

Contents: 1 Overview · 2 From the homework schema · 3 Enums · 4 Tables · 5 Access helpers · 6 Login · 7 Database functions · 8 Realtime · 9 Push and badges · 10 Files · 11 Contact flag · 12 Export · 13 Audit · 14 Service worker and install · 15 Times · 16 How each product rule is enforced · 17 Open questions for the client · 18 Choices made here · 19 Old choices that carry over · 20 Names agreed with the matrix

---

## 1. Overview

### 1.1 Parts

| Part | Does | Never does |
|---|---|---|
| Browser (Next.js installed web app) | Screens, photo compression and HEIC conversion, direct upload with a signed link, time formatting in the device time zone, push subscription | Decide access, or supply a time that counts |
| Next.js server actions and routes | Check input with Zod, call the database as the signed-in user, check file bytes, sign file links, send push, build exports | Allow something the database hasn't allowed |
| Postgres (Supabase) | Policies, state changes, time, audit, contact flag, push queue, live broadcasts | Trust a role, status or time from the client |
| Storage | One private bucket, `chat-attachments`, keyed by group | Serve anything without a signed link |
| Realtime | One private Broadcast channel per group, `group:{id}`, sent only by the database | Carry message text, names or contacts |
| Schedule | Push retries every minute; the hourly sweep | Hold personal data |

Three patterns, as before:

1. **Plain reads** go through the user's own Supabase client, so RLS applies.
2. **State changes** are Postgres functions that check the caller, role, membership and state, then do everything or nothing.
3. **Server-only functions** run only with the secret key. They exist where the database can't check something itself (file bytes, Auth, the push service), and those that act for a person check that person's rights again.

### 1.2 Where the secret key is used

`src/lib/supabase/admin.ts` bypasses RLS. Only these modules may import it, and the ESLint rule enforces the list (R14.5):

| Module | Use |
|---|---|
| Accounts (server part of `features/users` and `features/auth`) | Create a login, set or reset a password, change a login ID, end sessions, count sign-in failures |
| Files (server part of the file library, used by `features/chat`) | Sign upload and download links, move and check uploads, call `send_attachment`, delete objects listed by `unlinked_files` (leftover uploads and files of erased messages) |
| Push sender (`features/push` server part) | Claim queued pushes, record results, delete dead subscriptions |
| Scheduled jobs (`app/api/jobs`) | Push retries, the sweep |

---

## 2. From the homework schema

`PLAN.md` section 3 says what is kept, reworked and removed. Task B.2 does it in new migrations; the old migration files stay in git as history and are not edited.

### 2.1 Kept as they are

- Schema `private`; default privileges that grant nothing; `private.audit`, `private.touch_updated_at`, `private.refuse`, `private.broadcast`, `private.check_object`, `private.path_in_folder` (version 8 names, C48).
- `private.may_act`, `private.has_live_session`, `private.is_active`, `private.has_role`, `private.is_admin` (section 5).
- `audit_log` with its append-only triggers (`append_only`, `append_only_truncate`).
- `private.rate_events`, `private.approved_password_changes`.
- `private.check_request` and `pgrst.db_pre_request` (row estimates refused, R14.18); statistics 0 on private columns, rerun for the new tables.
- `classes`, `subjects` and their `touch`, `guard_archive` (reworked check) and `audit` triggers.
- `public.count_file_check`, `public.review_flag`.
- The trigger `guard_login` on `auth.users`, adjusted as in section 6.

### 2.2 Reworked

| Object | Change |
|---|---|
| `user_role` | Add `parent` (`alter type ... add value`, in its own migration: the new value can't be used in the transaction that adds it) |
| `profiles` | Rename `first_name` to `display_name` (check 1–40); add `is_lead`; drop `email_deliverable` and `must_change_password` (MC5) |
| `student_contacts` | Replaced by `person_contacts` for every person (phone, login suffix, optional email) |
| `groups` | Drop `teacher_id`; add `class_id`, `created_by`, `archived_by`, `last_message_at`; name unique among groups that aren't archived |
| `group_members` | One row per stay: `id`, `person_id` (was `student_id`), `added_at`, `added_by`, `removed_at`, `removed_by`, `last_read_at`; no cascade delete |
| `messages` | `conversation_id` becomes `group_id`; add `client_id` and `erased_by`; attachment limit 10 MB |
| `message_flags` | Reason `phrase` added |
| `private.approved_email_changes` | Replaced by `private.approved_login_changes` (`user_id`, `new_login`, `approved_by`, `expires_at`) |
| `private.may_act` | Status only: the first-password flag is gone (MC5) |
| `private.may_join` | Topic `group:{id}` only (MC32) |
| `private.message_created`, `private.message_hidden` | Per group; push queue; no notifications table |
| `private.contact_reasons` | 9 digits, Arabic-Indic digits, phrases (section 11) |
| `private.guard_archive` | Checks groups instead of class members and assignments |
| `private.audit_contact`, `private.check_contact_student` | Become `audit_contact` on `person_contacts`, field names only |
| `private.check_admin_actor` | Kept: server-only functions check `p_actor` with it, then with `admin_target_ok(person, p_actor)` for actions on another person |
| `private.guard_login` | Checks login changes against `approved_login_changes`; copies the new phone and suffix to `person_contacts` |
| `public.my_account`, `public.set_user_status`, `public.create_user_records`, `public.approve_password_change` | New columns and lead rules (section 7.5) |
| `public.admin_user_flags` | Replaced by `public.admin_people` |
| `public.approve_email_change` | Replaced by `public.approve_login_change` |
| `public.hide_message` | Messages in groups; broadcast to the group |
| `public.get_upload_limits`, `public.prepare_upload`, `public.send_attachment`, `public.unlinked_files` | One bucket keyed by group; constants instead of `settings` (MC45) |
| Realtime policy `homework_app_receive` | Renamed `messaging_receive`, same rule: receive only, through `private.may_join` |
| Access-token lifetime | 10 minutes instead of one hour (MC32, matrix G-config-08) |
| Bucket `chat-attachments` | Limit 10 MB; path `{group_id}/{name}`; emptied of homework test files |

### 2.3 Dropped

Task B.2 drops these by name. The hosted project holds test data in some of them: the lead asks the owner before dropping anything there (`PLAN.md` rule 9 and the phase B kickoff).

**Tables (their indexes, policies and triggers go with them):** `public.homework`, `public.homework_targets`, `public.homework_recipients`, `public.submissions`, `public.submission_files`, `public.evaluations`, `public.conversations`, `public.notifications`, `public.whatsapp_log`, `public.settings`, `public.sections`, `public.class_members`, `public.teacher_assignments`, `public.student_contacts`. The old `public.groups`, `public.group_members`, `public.messages` and `public.message_flags` are dropped and created again in their new shape, because their keys change and they hold only test data.

**Indexes created outside a table definition that go with those tables:** `homework_recipients_due_idx`, `class_members_one_current`, `class_members_roll_number`, `teacher_assignments_no_duplicate`, `conversations_one_open`, `submissions_one_open`, `notifications_unread_idx`, `whatsapp_log_queued_idx`.

**Enums:** `homework_status`, `submission_status`, `notification_type`, `alert_channel`, `alert_status`.

**Helpers in `private`:** `is_teacher`, `is_student`, `assigned_as`, `teaches_as`, `teaches`, `is_pair`, `is_allocated_pair`, `teaches_subject`, `sees_class`, `sees_section`, `covers_me`, `is_responsible`, `handles_homework`, `is_recipient`, `sees_subject`, `may_group`, `sees_target`, `authors_draft`, `may_target`, `owns_submission`, `marks_submission`, `in_chat_as`, `in_chat`, `lock_allocation`, `is_open_work`, `hand_over`, `check_new_teacher`, `alert_allowed`, `lock_for_marking`, `check_marks`, `homework_audience`, `notify`.

**Trigger functions in `private` (and their triggers):** `check_assignment`, `guard_assignment`, `audit_assignment`, `close_chats`, `guard_homework`, `guard_target`, `guard_submission`, `guard_submission_file`, `notification_created`, `stamp_read`, `notify_recipient`, `notify_submission`, `check_conversation`, `guard_conversation`, `stamp_settings`, `check_contact_student`.

**Functions in `public`:** `set_guardian_consent`, `log_admin_event` (MC46), `move_student`, `transfer_student`, `replace_teacher`, `reassign_homework`, `needs_teacher`, `publish_homework`, `start_submission`, `submit_submission`, `save_evaluation`, `publish_evaluation`, `return_submission`, `open_conversation`, `removed_messages`, `my_flagged_messages` (both folded into `group_messages`, MC22), `attach_homework_pdf`, `attach_submission_file`, `create_deadline_reminders`, `save_homework`, `count_homework_audience`, `my_students`, `my_homework_counts`, `require_password_change`, `clear_must_change_password` (MC5).

**Tables in `private`:** `approved_email_changes` (replaced by `approved_login_changes`).

**Storage buckets:** `homework-pdfs`, `submission-files` (emptied through the Storage API, then deleted).

**Outside the schema** (named here so nothing is missed; not this task's files): the `deadline-reminders` schedule and `app/api/jobs/reminders`, the homework screens under `app/teacher`, `app/student`, `app/admin/classes`, the features `homework`, `submissions`, `dashboard`, `reminders`, `allocation`, the invite and reset pages under `app/(auth)`, `docs/copy/whatsapp-templates.md` and `emails.md`, and the homework pgTAP files.

---

## 3. Enums

| Enum | Values |
|---|---|
| `user_role` | `admin`, `teacher`, `student`, `parent` |
| `user_status` | `active`, `suspended`, `deactivated` |
| `flag_outcome` | `cleared`, `hidden` |
| `push_status` | `pending`, `sent`, `failed`, `skipped` |

---

## 4. Tables

Rules for every table in `public`, as before:

- `id` is `uuid`, primary key, default `gen_random_uuid()`, unless stated.
- `created_at timestamptz not null default now()` is on every table and isn't repeated. Tables marked **U** also have `updated_at`, kept by `touch_updated_at`.
- RLS is on, with no access for signed-out users. Foreign keys are `on delete restrict`: people, groups and history are never deleted, only removed, archived or deactivated. Every foreign key column has an index.
- Text that can carry contact data has statistics 0 (R14.18).

### 4.1 People

**`profiles`** (U)

| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| `id` | uuid | no | – | PK; FK `auth.users(id)` |
| `role` | user_role | no | – | Never changes (trigger `guard`, MC11) |
| `full_name` | text | no | – | Check 1–100. Shown to admins |
| `display_name` | text | no | – | Check 1–40. Shown to members next to the label (MC13) |
| `status` | user_status | no | `active` | Changed only by `set_user_status` |
| `is_lead` | boolean | no | `false` | Check: true only when `role = 'admin'`. Changed only by `set_lead` (MC10) |

Index (`role`, `status`). It must never hold a phone, email or login ID. Signed-in people read their own row (through `my_account`) and admins all rows (through `admin_people` for status and `is_lead`). Members never read other people's profile rows: names and labels come from `group_people`, and names of past members and admins on old messages from `group_messages` (MC23, MC25, lead ruling 6). Column grants let admins update `full_name` and `display_name`, a coordinator only for people who aren't admins and for themselves (`admin_target_ok`, MC10); other columns change only through functions.

**`person_contacts`** (U): admins only

| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| `person_id` | uuid | no | – | PK; FK `profiles` |
| `phone` | text | no | – | Check E.164 `^\+[1-9][0-9]{7,14}$`. The person's own number, or the shared family number. Not unique (MC51) |
| `login_suffix` | text | yes | – | Check `^[a-z]$`. The letter for a shared phone (M2). The login ID is `phone` followed by `login_suffix` (MC2) |
| `email` | text | yes | – | Check lower case, one `@`, at most 254 characters. Never used to send anything |

`phone` and `login_suffix` are written by `create_user_records` and, after an approved login change, by the `guard_login` trigger; there is no column grant for them. Admins update `email` directly (a coordinator only for people who aren't admins); an audit trigger records the field names only (R2.7). There is no unique index on `phone` or `email`, because a unique violation quotes the value; the login ID is unique in Auth, and `create_user_records` reports a taken one as `phone_taken`, with no number.

**`parent_links`**

| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| `parent_id` | uuid | no | – | FK `profiles`; must be a parent (trigger) |
| `student_id` | uuid | no | – | FK `profiles`; must be a student (trigger) |
| `created_by` | uuid | no | – | FK `profiles` |

PK (`parent_id`, `student_id`), no `id`. Index (`student_id`). Written only by `link_parent` and `unlink_parent`. Admins read it; `group_people` uses it for labels.

### 4.2 Labels

**`classes`** (U): `name` (1–50), `academic_year` (`YYYY-YY`), `archived_at`. Unique (`name`, `academic_year`). Kept as built (MC20).

**`subjects`** (U): `name` (1–50, unique on `lower(name)`), `archived_at`. Kept as built.

Admins write both; every active signed-in person may read them. `guard_archive` refuses to archive one that a group that isn't archived still uses (`in_use`). Nobody can delete one.

### 4.3 Groups

**`groups`** (U)

| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| `name` | text | no | – | Check 1–60 after trimming |
| `subject_id` | uuid | no | – | FK `subjects` |
| `class_id` | uuid | no | – | FK `classes` |
| `created_by` | uuid | no | – | FK `profiles` |
| `archived_at` | timestamptz | yes | – | Null = in use |
| `archived_by` | uuid | yes | – | FK `profiles` |
| `last_message_at` | timestamptz | yes | – | Kept by `message_created`, for ordering lists |

Unique index on `lower(btrim(name))` where `archived_at is null` (MC18). Indexes: `subject_id`, `class_id`, (`archived_at`, `last_message_at desc`). Written only by `create_group`, `update_group`, `archive_group`, `restore_group`. Admins read all; members read their groups while not archived (through `my_groups`, and directly under RLS).

**`group_members`**: one row per stay (MC15)

| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| `group_id` | uuid | no | – | FK `groups` |
| `person_id` | uuid | no | – | FK `profiles`; not an admin (trigger, MC14) |
| `added_at` | timestamptz | no | `now()` | |
| `added_by` | uuid | no | – | FK `profiles` |
| `removed_at` | timestamptz | yes | – | Null = current |
| `removed_by` | uuid | yes | – | FK `profiles` |
| `last_read_at` | timestamptz | no | `now()` | Read point (MC26). Moves forward only |

Unique (`group_id`, `person_id`) where `removed_at is null`. Indexes: (`person_id`) where `removed_at is null`; (`group_id`) where `removed_at is null`; `added_by`, `removed_by`. A trigger refuses every update except setting `removed_at` and `removed_by` once, and moving `last_read_at` forward; `no_delete` refuses deletes. Written only by `add_members`, `remove_member` and `mark_read`. Admins read all rows; a member reads only their own rows, so nobody sees another person's read point (MC25).

### 4.4 Messages

**`messages`**

| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| `id` | uuid | no | `gen_random_uuid()` | PK, made by the database |
| `group_id` | uuid | no | – | FK `groups` |
| `sender_id` | uuid | no | – | FK `profiles` |
| `client_id` | uuid | no | – | Made by the sending device. Unique with `sender_id`, so a retry stores the message once and nobody can collide with another person's key (MC52) |
| `body` | text | yes | – | Check 1–2,000 after trimming |
| `attachment_path` | text | yes | – | Unique |
| `attachment_mime` | text | yes | – | Check in (`application/pdf`, `image/jpeg`, `image/png`). The kind shown (photo or PDF) comes from this; there is no separate kind column (MC55) |
| `attachment_size` | integer | yes | – | Check 1–10,485,760 |
| `hidden_at` | timestamptz | yes | – | |
| `hidden_by` | uuid | yes | – | FK `profiles` |
| `hidden_reason` | text | yes | – | Check 1–500 |
| `erased_at` | timestamptz | yes | – | Section 13 |
| `erased_by` | uuid | yes | – | FK `profiles`; a lead |
| `created_at` | timestamptz | no | `now()` | The message time. No grant lets anyone set it (rule 5) |

Checks: `body` or `attachment_path` is set, unless erased; the three attachment columns are all set or all null. Unique (`sender_id`, `client_id`). Indexes: (`group_id`, `created_at`, `id`), (`sender_id`, `created_at`), `hidden_by`. No direct insert, update or delete grant for anyone: inserts come from `send_message` and `send_attachment`, changes from `hide_message` and `erase_content`. The trigger `guard_message` refuses any other change (`immutable`), the secret key included, and `no_delete` stays. Admins read every row, hidden ones included. Members read rows of groups they can read, without hidden or erased rows; `group_messages` gives them placeholders for those.

**`message_flags`**: admins only

| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| `message_id` | uuid | no | – | PK; FK `messages` |
| `reasons` | text[] | no | – | Any of `phone`, `email`, `link`, `number_words`, `phrase` |
| `reviewed_at` | timestamptz | yes | – | Null = waiting |
| `reviewed_by` | uuid | yes | – | FK `profiles` |
| `outcome` | flag_outcome | yes | – | |

Index (`created_at`) where `reviewed_at is null`. In its own table because RLS hides rows, not columns (C23). Only admins read it; no member, the sender included, is ever told a message was flagged (MC53).

### 4.5 Push

**`push_subscriptions`**

| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| `user_id` | uuid | no | – | FK `profiles` |
| `endpoint` | text | no | – | Unique. Check starts with `https://`, at most 1,000 characters |
| `p256dh` | text | no | – | Check base64url, at most 200 |
| `auth` | text | no | – | Check base64url, at most 50 |
| `platform` | text | no | – | Check in (`android`, `ios`, `desktop`, `other`). For push health only; no full user agent |
| `last_success_at` | timestamptz | yes | – | |

Index (`user_id`). Written only by `save_push_subscription`, `delete_push_subscription`, the push sender and password reset. The owner may read their own rows; admins see counts only through `push_health` (MC41).

**`push_outbox`**: the push sender only

| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| `id` | bigint | no | identity, always | PK |
| `message_id` | uuid | no | – | FK `messages` |
| `recipient_id` | uuid | no | – | FK `profiles` |
| `status` | push_status | no | `pending` | |
| `attempts` | smallint | no | `0` | Check 0–5 |
| `claimed_until` | timestamptz | yes | – | Short claim while sending |
| `last_error` | text | yes | – | A code, never a message from the push service (section 9.3) |
| `created_at` | timestamptz | no | `now()` | Queue time; rows older than 24 hours expire (MC35) |
| `sent_at` | timestamptz | yes | – | |

Unique (`message_id`, `recipient_id`). Indexes: (`created_at`) where `status = 'pending'`; `recipient_id`. No grant for signed-in users. Rows older than 30 days are deleted by the sweep (MC39).

### 4.6 System

**`audit_log`**: kept as built (`id` identity, `actor_id`, `action`, `entity`, `entity_id`, `before`, `after`, `reason`, `at`, `erased_at`). Admins read; nobody updates or deletes (R13.2).

**`private.rate_events`**: kept. Kinds now: `upload`, `file_check`, `sign_in_fail` (MC9) and `message`, the chat limit of 20 a minute (MC54). The sweep deletes rows older than a day.

**`private.approved_password_changes`**: kept, with an `approved_by` column (section 6).

**`private.approved_login_changes`**: replaces `approved_email_changes`. `user_id` (PK), `new_login` (the new login ID; lives 5 minutes at most), `approved_by`, `expires_at`. Written only by `approve_login_change`, used up by `guard_login` (section 6).

**`settings`**: dropped, with no replacement table. File limits are fixed values (MC45, lead ruling 5).

---

## 5. Access helpers

Every policy and function starts with `is_active()`. Helpers are stable, run with their owner's rights, have an empty `search_path`, and return only true or false.

| Helper (schema `private`) | True when |
|---|---|
| `may_act(user)` | That person's status is `active`. Used by triggers and the push sender about other people |
| `has_live_session()` | The token's `session_id` still exists in `auth.sessions` for the caller, and the token shows a sign-in with a password (C44, K4). Kept as built |
| `is_active()` | `may_act(auth.uid())` and `has_live_session()` |
| `has_role(user, role)` | That person has that role. Kept as built |
| `is_admin()` | `is_active()` and the caller is an admin |
| `is_lead()` | `is_admin()` and the caller's `is_lead` is true |
| `admin_target_ok(person, actor default auth.uid())` | The actor is a lead, or `person` isn't an admin. Adopted from the matrix: a coordinator can't change any admin's names, email, phone, status or password (MC10, lead ruling 8). Two exceptions, as in the matrix: a coordinator may change their own names and their own password |
| `is_member(group, person)` | A `group_members` row for them with `removed_at is null`, whatever the group's state |
| `in_group(group)` | `is_active()`, `is_member(group, auth.uid())`, and the group isn't archived |
| `may_read_group(group)` | `is_admin()` or `in_group(group)` |
| `may_join(topic)` | `is_active()`, the topic is `group:{id}`, and `may_read_group(id)`. Every other topic is refused (MC32) |

The matrix's shorthands map to these (section 20): `visible_message(m)` is the messages policy for members, `in_group(m.group_id)` with `hidden_at` and `erased_at` null; `shares_group(p)` and `sent_in_my_group(p)` are not needed, because members never read other people's profile rows: `group_people` gives current members' names and `group_messages` gives senders' names, past members and admins included (lead ruling 6).

**In prose** (the matrix is the authority):

- **Admins** read every table except `push_outbox` and other people's `push_subscriptions`; they change data only through the functions in section 7 and the column grants named in section 4. Only a lead changes admin accounts (`admin_target_ok`).
- **A teacher, student or parent** reads their own profile (through `my_account`), the labels, the groups they can read, the messages in them (without hidden ones), and their own current membership and push rows. Everything about other people comes through `group_people` and `group_messages`, which return names and labels only. They write only through `send_message`, `mark_read`, `prepare_upload`, `save_push_subscription`, `delete_push_subscription` and the password change in section 6.
- **A removed member** is treated as a stranger to that group: `in_group` is false from the moment `removed_at` is set.
- **A member of an archived group** is treated as a stranger to it until it is restored (MC17).
- **A suspended or deactivated person and a signed-out caller** get nothing (R2.9).
- **Storage:** no policies for signed-in users at all (C1).

---

## 6. Login (M1)

### 6.1 What the person sees

Country picker (UAE, US, UK, India first, then all others) · mobile number · password · show-password toggle · "Sign in" · "Forgot your password? Ask your coordinator." There is no other way in (R1.1–R1.6, R1.17).

**Login ID (MC2).** The number in E.164 form, plus an optional lower-case letter for a second person on the same phone (M2): `+447700900123`, `+447700900123b`. The browser and the server both normalise what was typed with the same contract function, using `libphonenumber-js` (check its API in Context7 before use). A trailing letter, with or without a space, in either case, is kept as one lower-case letter. The login ID is contact data: it is stored only in `person_contacts` (`phone` and `login_suffix`) and in Auth.

**Passwords (MC4, MC5).**

- Teachers, students and parents: at least 8 characters. The admin screen suggests a short word, a dash and four digits (`mango-4821`), from a fixed list of about 2,000 plain English words.
- Admins: at least 12 characters (M1), checked by the server before it calls `approve_password_change`.
- Nobody is forced to change the password they were given (lead ruling 2, matrix MO-08). Anyone may change their own from the profile. An admin is told, on the page that shows their starting password, to change it after the first sign-in, because the lead who made it knows it.
- Supabase Auth's minimum length is set to 8.

**Sessions.** Supabase refresh tokens have no expiry by default; access tokens last **10 minutes** and refresh on their own (MC32, matrix G-config-08). A person stays signed in until they sign out, or until a password reset, login ID change, status change or reactivation ends their sessions (R1.8). `has_live_session()` makes each of those take effect at the next request.

**Password changes.** Only `setPassword()` in `src/features/auth/set-password.ts` sets a password. It calls `approve_password_change(actor, user)` first, which checks that the actor is the person themselves or an admin with `admin_target_ok(user)`, ends every session of that person and allows one change within a minute; the `guard_login` trigger refuses any other change (K5).
- **Own change (R1.10, MC6):** the server checks the current password by signing in with it, sets the new one, and signs the person in again on this device. Their other devices are signed out.
- **Reset by an admin (R2.6, MC7):** the same, and the server also deletes the person's push subscriptions, so a lost phone stops showing previews.

**Sign-in failures (R1.15, MC9).** Auth limits tries per source address (turn on "IP address forwarding" on the hosted project, as noted in `docs/progress.md`). Our sign-in action also counts failures per login ID in `private.rate_events`, storing an HMAC of the login ID, never the number. After 10 failures in 15 minutes the page refuses that login ID for 15 minutes. Direct calls to Auth skip this second limit; they still meet Auth's per-source limit.

### 6.2 How it works (decided in B.1)

Task B.1 is done: see `docs/decisions.md`, "How M1 is built". Supabase's own phone-and-password sign-in needs the phone provider on, which also opens the SMS-code endpoints, so **the phone provider stays off** and every login is an internal email address (MC1, lead ruling 1). No SMS and no email is ever sent (R1.19).

- **The address.** Auth holds an email-and-password user whose address is made from the login ID: the digits and the letter, without `+`, at the domain in `LOGIN_EMAIL_DOMAIN`. With the invented domain `login.example.com`, `+447700900123b` becomes `447700900123b@login.example.com`. The real domain is a subdomain the client owns with **no mail records** (no MX, and a null MX record where the DNS host allows it), so nothing sent there can arrive (MC3, lead ruling 1). Task B.2 checks that hosted Auth accepts that domain.
- **Creating an account.** The accounts module makes the Auth user with the admin API, already confirmed, then calls `create_user_records`. Email confirmations are off and no SMTP sender is configured.
- **Signing in.** The server action normalises the number, builds the address and calls `signInWithPassword({ email, password })`. The address is never shown or logged.
- **Changing a login ID** (R2.8, MC8). The server calls `approve_login_change(actor, user, new_phone, new_suffix)`, which checks the actor with `admin_target_ok` and writes `private.approved_login_changes` for 5 minutes. It then changes the Auth email to the address built from the new login ID. The `guard_login` trigger accepts the change only with a matching approval, uses it up, copies the new phone and suffix to `person_contacts`, ends every session of that login, and writes the audit entry with field names only. A taken login ID gives `phone_taken`.
- **Changes by the person themselves** to their Auth email, phone or password are refused by `guard_login` (`login_change_refused`, `password_change_refused`; C33, C46, K5).
- **Link and code sign-ins** give nothing, because `has_live_session()` counts only password sign-ins (K4).
- **Reused as built:** the phase 1 sign-in code, the trigger and its API tests, with `approve_email_change` renamed and reshaped as `approve_login_change`.

B.2 also repeats against hosted Auth: that it accepts the domain; what its recover and one-time-code endpoints answer for a known and an unknown login ID (K1–K3, matrix MO-19); and that a sign-in never re-hashes a password (the trigger would refuse it).

---

## 7. Database functions

Every function in `public` has a fixed empty `search_path`, can't be run by signed-out callers, and checks `is_active()` first (except `my_account`). Refusals are SQLSTATE `P0001` with the code as the whole message; "missing" and "not allowed" both give `not_found` (C38, R14.11). Policies and grants refuse with `42501`.

Functions that add or remove members, or archive a group, first lock the group's row (`for no key update`), so two admins can't race each other and a message can't be stored in a group that is being archived.

### 7.1 Groups

**`create_group(p_name text, p_subject_id uuid, p_class_id uuid)` → group id**

| | |
|---|---|
| Caller | Admin |
| Checks | Name 1–60 after trimming. Subject and class exist and aren't archived. No group that isn't archived has the same name, ignoring case |
| Effects | Inserts the group with `created_by` = caller. Audit `group.created` |
| Errors | `not_found`, `invalid_value`, `name_taken` |

**`update_group(p_group_id uuid, p_name text, p_subject_id uuid, p_class_id uuid)`**

| | |
|---|---|
| Caller | Admin |
| Checks | As `create_group`, ignoring the group itself. Allowed on archived groups |
| Effects | Saves what changed. Audit `group.updated` with old and new values. No change: nothing written |
| Errors | `not_found`, `invalid_value`, `name_taken` |

**`add_members(p_group_id uuid, p_person_ids uuid[], p_parent_ids uuid[] default '{}')` → table (`person_id`, `added`)**

| | |
|---|---|
| Caller | Admin |
| Checks | Group exists and isn't archived (F5). Every id is a teacher, student or parent who isn't deactivated; admins are never members (MC14, lead ruling 6). Every id in `p_parent_ids` is a parent linked to a student in `p_person_ids` or already in the group. The group will have at most 200 current members (MC19). At most 200 ids in all |
| Effects | Inserts a membership for each person who isn't a current member, with `last_read_at = now()` (MC15). Already a member: `added = false`, nothing written. Audit `member.added` per person. No broadcast: the new member sees the group at their next list refresh (section 8) |
| Errors | `not_found`, `group_archived`, `not_allowed` (admin, deactivated, or wrong parent), `group_full` |

The screen offers the linked parents of each picked student, ticked by default, by reading `parent_links` (admins only), and passes those still ticked as `p_parent_ids` (R3.4, MC16).

**`remove_member(p_group_id uuid, p_person_id uuid, p_parent_ids uuid[] default '{}')`**

| | |
|---|---|
| Caller | Admin |
| Checks | The person is a current member. Each id in `p_parent_ids` is a current member, a parent linked to that student, and has no other linked child still a member. Allowed on archived groups |
| Effects | Sets `removed_at = now()` and `removed_by` for the person and the parents. Audit `member.removed` per person. From that moment the database gives them nothing from the group and their channel join is refused; an open screen finds out at its next read (section 8). Their pending pushes are skipped at send time (section 9.3) |
| Errors | `not_found`, `not_allowed` |

**`archive_group(p_group_id uuid, p_reason text default null)`**

| | |
|---|---|
| Caller | Admin |
| Effects | Sets `archived_at = now()`, `archived_by`. Audit `group.archived`. Members' reads and sends fail with `not_found` from then on; an open screen finds out at its next read (section 8). Already archived: no change, no error, no audit entry (MC56) |
| Errors | `not_found` |

**`restore_group(p_group_id uuid)`**

| | |
|---|---|
| Caller | Admin |
| Checks | No group that isn't archived has the same name |
| Effects | Clears `archived_at` and `archived_by`. Audit `group.restored`. Members see it again with its whole history. Not archived: no change, no error, no audit entry (MC56) |
| Errors | `not_found`, `name_taken` |

There is no delete function and no delete grant (R3.13).

### 7.2 Messages

**`send_message(p_group_id uuid, p_client_id uuid, p_body text)` → table (`id`, `created_at`)**

| | |
|---|---|
| Caller | A member (`in_group`) or an admin |
| Checks | Group row locked; not archived. Body 1–2,000 after trimming. If a message with the same `client_id` from the same sender exists: same group means a retry, so it returns that row's id and time and stores nothing; another group gives `wrong_state` (MC52) |
| Effects | Inserts the message with a new id, `client_id`, `sender_id = auth.uid()` and `created_at = now()`. Triggers then: check the rate (20 a minute, counted in `rate_events` as `message`, MC54), run the contact check (section 11), set `groups.last_message_at`, queue pushes (section 9), broadcast `message_created` |
| Errors | `not_found` (members, archived group included), `group_archived` (admins only), `invalid_value`, `rate_limited`, `wrong_state` |

There is no time argument, and no other way to insert (rule 5, R5.5).

**`hide_message(p_message_id uuid, p_reason text)`**

| | |
|---|---|
| Caller | Admin |
| Checks | Message exists. Reason 1–500 after trimming. Works in archived groups too |
| Effects | Writes the original body, attachment path, sender and time to `audit_log` (`message.hidden`). Sets `hidden_at`, `hidden_by`, `hidden_reason`. Sets an open flag to `hidden`. A trigger broadcasts `message_hidden` to the group. Already hidden: no change, no second entry |
| Errors | `not_found`, `reason_required` |

**`review_flag(p_message_id uuid)`**: kept. Admin marks a waiting flag `cleared`. Errors `not_found`, `already_reviewed`.

**`erase_content(p_message_id uuid, p_reason text)`**: lead only, P1, built only if the legal advice requires it (MC44, lead ruling 4). Section 13.

### 7.3 Reads for members

**`my_groups()` → table (`group_id`, `name`, `subject_name`, `class_name`, `last_message_id`, `last_sender_name`, `last_preview`, `last_message_at`, `unread_count`)**

| | |
|---|---|
| Caller | Teacher, student or parent |
| Returns | One row per group the caller is a current member of that isn't archived, newest `last_message_at` first. `last_preview` is the first line of the last message cut at 80 characters, or `Photo`, `PDF`, `Removed by admin`. `unread_count` counts messages from others, not hidden or erased, with `created_at > last_read_at`, up to 100 (the screen shows "99+", MC27) |
| Errors | `not_found` (not active) |

**`group_messages(p_group_id uuid, p_before timestamptz default null, p_after timestamptz default null, p_limit int default 50)` → table (`id`, `created_at`, `sender_id`, `sender_name`, `sender_label`, `is_mine`, `body`, `attachment_mime`, `attachment_size`, `is_hidden`)**

| | |
|---|---|
| Caller | Anyone for whom `may_read_group` is true |
| Returns | Up to 50 messages (at most 100) before or after the given time, ordered by `created_at`, `id`. For members, a hidden or erased message comes back with `is_hidden = true` and `body`, `attachment_mime` and `attachment_size` null. `sender_name` and `sender_label` come for every sender, including people no longer in the group (MC23). For admins, use the admin history query instead, which includes hidden originals |
| Errors | `not_found` |

Replaces `removed_messages` and `my_flagged_messages` (MC22). The attachment path is not returned; the file is opened by message id (section 10.3).

**`group_people(p_group_id uuid)` → table (`person_id`, `display_name`, `label`, `role`, `is_me`)**

| | |
|---|---|
| Caller | Anyone for whom `may_read_group` is true |
| Returns | Current members who aren't deactivated, ordered teachers, students, parents, then by name. `label` follows section 7.4. Never a phone, email, login ID, status or read point |
| Errors | `not_found` |

**`mark_read(p_group_id uuid, p_message_id uuid)` → unread total**

| | |
|---|---|
| Caller | A member (`in_group`) |
| Checks | The message belongs to that group |
| Effects | Sets `last_read_at = greatest(last_read_at, message.created_at)` (MC26). Returns the caller's unread total across their groups, for the badge |
| Errors | `not_found` |

### 7.4 Labels

| Sender or member | Label |
|---|---|
| Admin | `Admin` |
| Teacher | `Teacher` |
| Student | `Student` |
| Parent with linked children who are current members of this group | `Parent of` + their display names, joined with commas and "and" ("Parent of Riya and Kabir") |
| Any other parent | `Parent` (MC24) |

Labels are worked out at read time, so they change when links or memberships change. A parent's label never names a child who isn't in that group.

### 7.5 Accounts

| Function | Caller | What it does | Errors besides `not_found` |
|---|---|---|---|
| `my_account()` | Anyone signed in, whatever their status | Returns the caller's own id, role, full name, display name, status, `is_lead` and login ID. Lets the app explain a paused account | – |
| `admin_people()` | Admin | Returns everyone with role, names, status, `is_lead`, phone, login suffix and email, for the People screens. Adopted from the matrix; replaces `admin_user_flags` | – |
| `set_user_status(p_user_id, p_status, p_reason)` | Admin, with `admin_target_ok` | As built. Changes another person's status and ends their sessions; reactivating ends their old sessions too. Refuses self and the last lead who can act. Locks admin rows first | `not_allowed` |
| `set_lead(p_user_id, p_is_lead boolean)` | Lead | Makes an admin a lead or not. Refuses self and the last lead who can act. Audit | `not_allowed` |
| `link_parent(p_parent_id, p_student_id)` | Admin | Inserts the link; existing link: no change. Audit `parent.linked` | `not_allowed` (wrong roles) |
| `unlink_parent(p_parent_id, p_student_id)` | Admin | Deletes the link; memberships untouched. Audit `parent.unlinked` | – |
| `create_user_records(p_actor, p_user_id, p_role, p_full_name, p_display_name, p_is_lead, p_phone, p_login_suffix, p_email)` | Server only (accounts) | Inserts the profile and contacts. The actor must be an admin who can act, and a lead for role `admin`. If it fails, the server deletes the new login; if that fails too, the login has no profile and no access. Check errors become `invalid_value`, so no contact value reaches an error (M-leak-10) | `invalid_value`, `phone_taken`, `not_allowed` |
| `approve_password_change(p_actor, p_user_id)` | Server only | The actor is the person themselves, or an admin with `admin_target_ok`. Ends every session, allows one change within a minute. The server checks an admin's 12 characters before calling it | – |
| `approve_login_change(p_actor, p_user_id, p_new_phone, p_new_suffix)` | Server only | Adopted from the matrix; replaces `approve_email_change`. The actor is an admin with `admin_target_ok`. Writes a 5-minute approval for `guard_login` (section 6.2) | `phone_taken` |
| `drop_push_subscriptions(p_actor, p_user_id)` | Server only | Deletes all of a person's push subscriptions on a password reset (MC7) | – |
| `note_sign_in_failure(p_key text)`, `sign_in_blocked(p_key text)` | Server only | Count and check failures per hashed login ID (MC9) | – |

Admins change `full_name`, `display_name` and `email` by direct update under RLS, with audit triggers. The policy uses `admin_target_ok`, so a coordinator's update to an admin's row is refused (lead only, R2.13, lead ruling 8). A phone or login suffix changes only through `approve_login_change` and the Auth change, never by direct update.

### 7.6 Files

| Function | Caller | What it does | Errors besides `not_found` |
|---|---|---|---|
| `get_upload_limits()` | Any active person | Returns 10 MB, the three types, and one file per message, as constants (MC45) | – |
| `prepare_upload(p_group_id, p_mime, p_size)` | Member or admin who may send to the group | Checks group not archived, type, size and rate (60 in 10 minutes, 150 a day). Returns bucket and a new version 4 path `{group_id}/{uuid}.{ext}` | `group_archived` (admins; members get `not_found`), `file_type`, `file_too_large`, `rate_limited`, `upload_limit` |
| `count_file_check()` | Any active person | As built: at most 60 checks in 10 minutes | `rate_limited` |
| `send_attachment(p_user_id, p_group_id, p_client_id, p_body, p_path, p_object_id, p_mime, p_size)` → table (`id`, `created_at`) | Server only (files) | Same checks as `send_message` for that person, plus a version 8 path in the group's folder and the object id (C35, C48). Retry with the same `client_id`, sender and group: success, nothing stored (MC52) | `group_archived`, `wrong_state`, `file_changed`, `file_missing`, `rate_limited` |
| `unlinked_files(p_limit)` | Server only (sweep) | Objects in `chat-attachments` more than 24 hours old that no message links to, at most 100 (C37). A file of an erased message is no longer linked, so it is listed too | – |

### 7.7 Push

| Function | Caller | What it does | Errors besides `not_found` |
|---|---|---|---|
| `save_push_subscription(p_endpoint, p_p256dh, p_auth, p_platform)` | Any active person | Upserts the subscription for the caller. If the endpoint belongs to someone else, moves it to the caller (MC34). Only ever for `auth.uid()` | `invalid_value` |
| `delete_push_subscription(p_endpoint)` | Any active person | Deletes the caller's row for that endpoint. Someone else's: no change | – |
| `claim_push(p_message_id uuid default null, p_limit int default 200)` | Server only (push sender) | Section 9.3 | – |
| `record_push_result(p_outbox_id bigint, p_outcome text, p_error text, p_dead_subscription_ids uuid[])` | Server only | Section 9.3 | – |
| `push_health(p_days int default 7)` | Admin | Per day: pushes sent, failed and skipped. And people with no subscription, by name and role (MC41) | – |

### 7.8 Export and sweep

| Function | Caller | What it does |
|---|---|---|
| `export_group(p_group_id, p_from timestamptz, p_to timestamptz, p_format text)` | Admin | Section 12. Writes the audit entry itself (MC46) |
| `sweep()` | Server only (schedule) | Deletes `push_outbox` rows older than 30 days, rate rows older than a day, expired approvals. Returns counts. Leftover files are deleted by the job through the Storage API with `unlinked_files` (MC49) |

---

## 8. Realtime

- **Topics:** one per group, `group:{id}`, private, Broadcast only (lead ruling 7, matrix G-rt-06). There are no per-person topics. No client may send or use presence; only the database broadcasts (`private.broadcast`, which calls `realtime.send` with `private = true`).
- **Who may join:** `may_join` (section 5). Admins may join any group topic, so their group view is live (MC32). Members join only groups they can read. Any other topic is refused.
- **Events:** two, both carrying ids only (C30).

| Event | Topic | Sent by | Payload |
|---|---|---|---|
| `message_created` | `group:{id}` | `message_created` trigger | `{ message_id }` |
| `message_hidden` | `group:{id}` | `message_hidden` trigger, also on erasure | `{ message_id }` |

- **Receive:** on `message_created`, the client calls `group_messages(group, after = newest it holds)`. On `message_hidden`, it drops that message's text and shows "Removed by admin".
- **Being added, removed or archived out has no event.** My groups reads again on return to the front and every 60 seconds, so a new group appears and a lost one goes. An open chat whose next read gives `not_found` shows the not-found message from the copy (task A.6) and goes back to My groups.
- **The channel is only a hint (F6):** screens read again on join, on return to the front, and every 60 seconds while open. If a broadcast fails, the message is still stored.
- **Access tokens last 10 minutes** (MC32, matrix G-config-08), and Supabase re-checks a channel's permission when the token refreshes.
- **The gap in rule 8, accepted (lead ruling 7, matrix MO-02):** for up to 10 minutes, a person just removed, suspended or archived out may still receive event ids on a channel they joined before. The ids carry no text, names or files, and every fetch with them is refused, because each read checks `is_active()` and membership at that moment. Per-person topics would close the gap at the cost of one broadcast per member per message; the lead chose not to.

---

## 9. Push and badges (M12)

### 9.1 Subscribing

1. After sign-in, the install screen (or the profile) offers "Allow notifications". Permission is asked only from that tap (R11.1). On an iPhone the button appears only when the app runs from the home screen on iOS 16.4 or later; otherwise the screen shows the install steps (R11.11).
2. The service worker subscribes with the VAPID public key (`NEXT_PUBLIC_VAPID_PUBLIC_KEY`), and the app calls `save_push_subscription`. One endpoint belongs to one person: on a shared phone, the person who last signed in and allowed notifications gets them (MC34).
3. On sign-out, or turning notifications off, the app unsubscribes in the browser and calls `delete_push_subscription` before ending the session (R11.14).

### 9.2 Queue

An `after insert` trigger on `messages` inserts one `push_outbox` row per current member of the group, except the sender, whose status is `active`, if the group isn't archived, in the same transaction (R11.3). Because it is a trigger, a message stored by any route is announced. Admins aren't members, so they get none (MC14).

### 9.3 Sender

- **Straight after sending:** the send action calls the push sender with the message id inside `after()`, so the reply to the sender isn't delayed.
- **`claim_push(message_id, limit)`** locks pending rows (`for update skip locked`): for that message, or, when called with null, any row whose claim is free and that is more than 30 seconds old. For each row it checks again (R11.8) and marks the row `skipped` with a code if the recipient can't act (`inactive`), was removed (`not_member`), the group is archived (`group_archived`), the message is hidden or erased (`hidden`), or the person has no subscription (`no_device`). Rows older than 24 hours become `failed` with `expired` (MC35). For the others it adds 1 to `attempts`, claims them for 2 minutes, and returns: outbox id, the recipient's subscriptions (id, endpoint, keys), title, body, group id and the recipient's unread total.
- **Title and body are made in SQL,** so the rules live in one place: title = group name; body = `display name: first line`, cut at 100 characters, or `display name: Photo` / `PDF`; just `New message`, with no name or text, for a flagged message (MC36, lead ruling 9). Never a phone, email, login ID or file link (R11.4).
- **Send:** the module sends to every subscription of the recipient with the `web-push` library (check its API in Context7), VAPID keys from `VAPID_PRIVATE_KEY` and `VAPID_SUBJECT`, `TTL` 24 hours, urgency `high`, and the `Topic` header set to a short hash of the group id, so a phone that was offline gets only the newest per group (MC35). It sends in batches of 20 with a 10-second limit each.
- **`record_push_result(outbox_id, outcome, error, dead_ids)`:** `sent` if any subscription accepted it (sets `sent_at`, and `last_success_at` on that subscription); `retry` for 429, 5xx or a timeout, which releases the claim; `failed` for any other 4xx. Dead subscriptions (404 or 410) are deleted (R11.7). The fifth failed attempt becomes `failed` with `max_attempts` (R11.6, MC37).
- **Retry schedule:** every minute, the job calls `claim_push(null, 200)` until nothing is left or 50 seconds have passed (MC38).
- **Errors are reduced to codes** (`gone`, `rate_limited`, `server_error`, `timeout`, `bad_request`, `max_attempts`, `expired`) before they are stored or logged (R14.3).
- **A push may be sent twice** if the sender dies after the push service accepted it but before `record_push_result`. Better than never (C25 adapted, MC37).

**Schedule (MC38).** The Vercel plan must allow a one-minute schedule; on the free plan it may not. If not, Supabase `pg_cron` with `pg_net` calls `app/api/jobs/push` every minute, with a secret in a header that the route compares in constant time (new variable `CRON_SECRET`). A Vercel schedule calls a private function with no public address, as the reminder job did. Either way, any other caller gets 404 (R11.15).

### 9.4 What the phone shows

- The service worker's `push` handler shows the notification with `tag` = group id and `renotify` true, so the phone keeps one notification per group, replaced by the newest (R11.9). Icon and badge images come from the app's own icons. Data holds the group id only.
- It then calls `navigator.setAppBadge(unread total)` where that exists.
- `notificationclick` focuses an open app window and moves it to `/chat/{group_id}`, or opens a new one there (R12.8).
- The app also sets the badge when My groups loads and after `mark_read`, and clears it at zero and on sign-out (R4.9, R11.10).

**Where badges work:** installed iPhone app on iOS 16.4 or later with notifications allowed; installed desktop app in Chrome or Edge. Android Chrome has no icon number; the launcher shows a dot while a notification is unread. Not supported: Safari tabs, iPhones before iOS 16.4.

**iPhone limits (R11.11):** web push works only in an app added to the home screen, on iOS 16.4 or later, after the person taps to allow. The install screen detects Safari without home-screen mode and shows the steps with pictures (copy from task A.6).

**Hiding after delivery (MC40):** a notification already on a phone stays. Web push can't recall it without showing a new one, and iOS requires every push to show something.

---

## 10. Files

### 10.1 Bucket and path

One private bucket, `chat-attachments`, size limit 10 MB, types PDF, JPG and PNG. Path `{group_id}/{name}.{ext}`, where the database makes the name: a version 4 uuid for the upload, a version 8 uuid for the kept file (C48). Original file names are never stored or shown (C24). Signed-in users have no Storage policies at all (C1).

### 10.2 Upload

As built in phase 2 (`features/files`), with the group in place of the homework:

1. The browser converts HEIC to JPG if it can, then compresses and re-encodes photos to at most 1,600 px on the long side. This also drops location data (R6.2).
2. A server action calls `prepare_upload(group, mime, size)` as the person.
3. The server signs an upload link for that path, with overwriting off.
4. The browser uploads straight to Storage with a cache time of 0, showing progress and a cancel button (R6.11).
5. The server calls `count_file_check`, moves the object to its version 8 name (C48), and checks it: object id first, then size, cache time (60 seconds or less, C31), first bytes and type, and for photos no location data and nothing after the end of the image (C32, C45).
6. If it passes, the server calls `send_attachment` with the object id. The function checks everything again and stores the message (C35).

A failed upload posts nothing. The server never deletes an object because of a path the browser sent; the hourly sweep deletes objects that no message links to after 24 hours, which includes the files of erased messages (C37, R6.15).

### 10.3 Open

1. A server action `openFile(message_id)` selects the message as the person. RLS returns it only if they can read the group and it isn't hidden (admins: always).
2. If a row came back, the server signs a download link for 60 seconds.
3. The app makes a new link on each tap and for each photo preview as it scrolls into view, and never stores or logs one; the service worker never caches one (R6.6, R6.13, MC31).

A link already issued works until it expires; a person removed this second could finish opening one file. Proven online on 15 Dec 2026: Supabase's cache doesn't keep a link alive past 60 seconds.

---

## 11. Contact flag

A trigger on `messages` runs `private.contact_reasons(body)` for every insert with text and writes `message_flags` if any reason matches (R9.1). It never blocks (M10). It is the existing function, extended (MC42):

| Reason | Matches |
|---|---|
| `phone` | 9 or more digits in a row, ignoring spaces, dots, dashes, brackets and a leading `+`. Text is first normalised with NFKC (full-width digits), zero-width characters removed, and Devanagari (०–९), Arabic-Indic (٠–٩) and Eastern Arabic-Indic (۰–۹) digits turned into 0–9. Dates such as `14-12-2026` are taken out first. 9 rather than 10, so 9-digit UAE landline numbers (area code 0X and seven digits) are caught |
| `email` | `name@domain.tld`, and spelled-out forms such as `riya at example dot com` |
| `link` | `http://`, `https://`, `www.`, `wa.me`, `t.me`, and bare names ending in a common domain ending |
| `number_words` | 6 or more number words in a row, in English or Hindi (Devanagari or Latin letters), as built |
| `phrase` | Case-insensitive, whole words: `whatsapp me`, `whatsapp number`, `call me`, `text me`, `message me on`, `msg me`, `dm me`, `my number`, `my contact`, `add me on`, `find me on`, `telegram`, `signal me`, `instagram`, `insta id`, `snapchat`, `mera number`, `mujhe call`, `call karo` |

Must not flag: `18/20`, `14-12-2026`, `questions 1 to 15 on page 204`, `paper 0625/42`, `class at 4:30 pm`, `call the register`. pgTAP holds both lists as tables of examples (R9.8, R9.12).

What it can't do: join a number split over several messages, read text inside photos or PDFs (admin views mark files "File not checked", R9.10), or understand other languages' number words. It applies to admins' messages too; that is harmless.

---

## 12. Export

`export_group(group, from, to, format)` checks `is_admin()`, writes `audit_log` (`group.exported`: group, range, format, row count), and returns one row per message in order: id, `created_at`, sender display name and label (worked out as in section 7.4), type, body, system file name (`photo-` or `pdf-` plus the first 8 characters of the message id, plus the extension), file size, status (`shown`, `hidden`, `erased`), hidden time, hiding admin's display name, reason. For a hidden message the body is the original. No column holds a phone number, email or login ID (R10.3).

The server action streams the file (MC43):

- **CSV:** UTF-8 with a byte-order mark, every field quoted, a leading `'` added to any cell that starts with `=`, `+`, `-`, `@`, tab or carriage return (R10.4). Columns: `message_id`, `time_utc` (ISO 8601), `time_local`, `sender`, `label`, `type`, `text`, `file`, `file_size_bytes`, `status`, `hidden_at_local`, `hidden_by`, `hidden_reason`. File name `group-{slug}-{yyyy-mm-dd}.csv`.
- **PDF:** a header block with group name, subject, class, range, exported by, exported at, the time zone used and the message count; then each message with time, sender and label, text, or `[Photo: photo-1a2b3c4d.jpg, 1.2 MB]`; hidden messages shaded, with "Hidden by Neha Iyer on 3 Jan 2027, 10:15. Reason: wrong answer key" and the original. Page numbers in the footer. Fonts with Latin, Devanagari and Arabic glyphs are embedded so names print correctly (R10.9). The builder picks the PDF library in task C.4, after checking it in Context7.
- **Time zone:** the admin's device time zone, sent by the browser, checked against the zones the server's `Intl` knows, and named in the file (R10.2).
- Files are listed, not embedded; the admin opens them from the group history (R10.9).

---

## 13. Audit

**Events logged** by triggers or inside functions, so no client can skip them (R13.4):

| Area | Events |
|---|---|
| Accounts | `user.created` (role, by whom; admins included), `user.name_changed`, `user.status_changed`, `user.lead_changed`, `user.password_reset` (no password), `user.login_changed` (no value) |
| Contacts | `contact.changed` (field names only) |
| Families | `parent.linked`, `parent.unlinked` |
| Labels | Subject or class created, renamed, archived |
| Groups | `group.created`, `group.updated`, `group.archived`, `group.restored`, `member.added`, `member.removed`, `group.exported` |
| Messages | `message.hidden` (with the original), `flag.cleared`, `content.erased` |

Passwords, links, tokens and push keys are never logged. Reading isn't logged. There are no app-written entries (MC46).

**Append-only:** no role has update, delete or truncate on `audit_log`, and a trigger refuses them as well (R13.2). `erase_content` is the single exception.

**Erasure (P1, MC44, lead ruling 4).** Built only if the legal advice asked for in M11 requires it. One function, `erase_content(p_message_id, p_reason)`, which only a lead may run (`is_lead()`), with their own signed-in client. It refuses anyone else with `not_found`, a missing reason with `reason_required`, and a message already erased with `already_erased`. In one transaction it:

1. Clears `body` and the attachment columns, sets `erased_at` and `erased_by`, and sets `hidden_at`, `hidden_by` and a reason if not set, so members see "Removed by admin". The stored file is then linked to no message, so the next hourly sweep deletes it (section 10).
2. Removes the content from matching `audit_log` rows and sets their `erased_at`; the rows stay.
3. Writes one `content.erased` entry: who, when, which message and why, with no content.
4. Broadcasts `message_hidden`.

Backups still hold the content until they expire. Erasing everything about one person isn't built (C42).

---

## 14. Service worker and install

- **Manifest** (`app/manifest.ts`): the institute's name, icons (including maskable and Apple touch icons), `display: standalone`, start URL `/chat`. Kept from phase 1 with the new name.
- **Service worker** (`public/`): caches the app shell only, with our own rules. Never a signed-in page, an API response, message text, a file or a signed link (R12.3). On sign-out the app tells it to clear anything but the shell (R12.4). Offline navigation shows the offline page (R12.5). A new version takes over at the next full load (R12.6). New: the `push` and `notificationclick` handlers (section 9.4).
- **Install screen** (task C.3): shown after the first sign-in on a device where the app isn't running from the home screen. Android: the browser's install prompt where offered, otherwise pictured steps. iPhone: pictured steps for Share, Add to Home Screen, then open from the icon. Then the notifications step. "Not now" is remembered on that device in local storage, and the screen stays reachable from the profile (MC48).

---

## 15. Times (M13)

- Stored as `timestamptz`; the database clock sets every time that counts (rule 5).
- Shown in the device time zone (MC47): the browser formats times with `Intl.DateTimeFormat` and the device's zone. Server-rendered pages send ISO times in `<time datetime>` elements, and a small client component formats them on the device. Day headings ("Today", "Yesterday", "Mon 5 Jan") use the device's calendar date.
- No time zone is stored for a person. Exports use the admin's device zone and name it (section 12).
- The conventions skill and `CLAUDE.md` still say India time; task A.2 updates them.

---

## 16. How each product rule is enforced

| # | Rule | In the database | Also |
|---|---|---|---|
| 1 | Read or write only in current groups; admins read all | `in_group` and `may_read_group` in every policy and function; membership rows with `removed_at`; archived groups closed to members | Channel joins through `may_join`; file links only after a readable message row; pushes checked again at send time |
| 2 | Nobody but an admin sees a phone number or email | Contacts only in `person_contacts` (admins) and Auth. Members read names only through `group_people` and `group_messages`. Errors are codes. No statistics on private columns; row estimates refused | Push text made in SQL from names and the first line; flagged messages announced as "New message"; no original file names; exports have no contact columns; admins see contacts only on admin People screens |
| 3 | Only admins create accounts and groups, and add or remove members | A login without a profile has no access; profiles only from `create_user_records`; group and membership changes only through admin functions | Sign-up off in Auth; no sign-up, invitation or reset page |
| 4 | No direct messages | `messages.group_id` is required; no table or function makes a conversation between two people | Names open nothing; no "message this person" anywhere |
| 5 | Time from the database | `created_at = now()` in the insert; no time argument; no grant on the column | The screen shows the time that came back |
| 6 | Only admins hide; nobody edits or deletes; kept permanently | No update or delete grants on `messages`; `no_delete` and `guard_message` triggers; `hide_message` checks `is_admin` and writes the original to `audit_log` in the same step | `audit_log` append-only; erasure by a lead through `erase_content` is the single recorded exception (M11) |
| 7 | Files never public | Private bucket, no Storage policies for users; the message row must be readable first | 60-second links, never logged or cached; cache time 0 checked |
| 8 | Suspended, deactivated or removed loses access at once | `is_active()` reads the tables on every query; `in_group` reads `removed_at`; push re-checked at send | No second layer in Auth (F3). A file link already issued lives up to 60 seconds; a live channel may pass event ids for up to 10 minutes, until the access token refreshes (MC32, lead ruling 7) |

---

## 17. Open questions for the client

Each has a default in this spec, so building can go on.

1. **M2:** do they accept the letter for a child who shares a parent's phone? (Default: yes. The login itself is decided: see section 6.2.)
2. **M7:** should members still be able to *read* an archived group? (Default: no, it disappears entirely until restored, MC17.)
3. **Admin alerts:** do coordinators want push notifications for flagged messages or for particular groups? (Default: none in the first release, MC14.)
4. **People entry:** will coordinators type in about 940 people by hand in phase D, or do they need a spreadsheet import? (Default: by hand; import is not in the plan.)
5. **M10:** flag only, or block contact details from teachers? (Default: flag only.)
6. **M11:** legal advice on permanent retention, and who may ask for erasure. `erase_content` is built only if this advice requires it (MC44).
7. **M17:** real numbers at launch and by March.
8. **Arabic:** do any families write in Arabic, so that Arabic number words should be flagged too? (Default: Arabic digits flagged, words not.)

---

## 18. Choices made here

The plan and decisions left these open. Each can be overruled; the last column says what that would mean. **Bold** marks the ones most worth the owner's time.

| # | Question | Choice | Why | If you overrule it |
|---|---|---|---|---|
| **MC1** | Which login mechanism? | An internal email address made from the login ID; the phone provider stays off. Decided by the lead, 15 Dec 2026. (ruling 1; `docs/decisions.md`, "How M1 is built") | B.1 found the phone provider refused; turning it on would open the SMS-code endpoints. The email route has no place problem for M2's letter and reuses tested code | Turn the phone provider on and find another scheme for shared phones |
| MC2 | What exactly is a login ID? | E.164 number plus an optional letter a–z, stored as `phone` and `login_suffix` in `person_contacts` (MC51) | A child sharing a parent's phone needs a login of their own, and the real phone may then repeat | Make the phone itself unique and give children no login |
| MC3 | Which domain for the login addresses? | `LOGIN_EMAIL_DOMAIN`: a subdomain the client owns with no mail records, checked against hosted Auth in B.2. Not `login.invalid`. Decided by the lead, 15 Dec 2026. (ruling 1) | Hosted Auth may refuse odd domains; a domain with no mail records can't receive mail either | Use `login.invalid` if hosted Auth accepts it |
| **MC4** | How strong must passwords be? | 8 characters for teachers, students and parents, with a suggested `word-1234`; 12 for admins (M1) | The login proposal promises easy passwords; Auth's per-source limit and MC9 slow guessing | Require longer suggested passwords, such as two words and four digits |
| MC5 | Must people change the password they were given? | No one is forced, admins included; anyone may change their own. No `must_change_password`, `require_password_change` or `clear_must_change_password`. Decided by the lead, 15 Dec 2026. (ruling 2, matrix MO-08) | Families type it once (proposal); one rule for everyone; the admin's starting-password page tells them to change it | Force admins to change it at first sign-in |
| MC6 | What happens to other devices when someone changes their own password? | They are signed out; this device stays signed in | `approve_password_change` ends every session; a changed password usually means a worry | Keep other devices signed in |
| MC7 | What does an admin's password reset do to devices? | Ends every session and deletes the person's push subscriptions | A reset is often for a lost phone, which would otherwise keep showing previews | Keep push subscriptions |
| MC8 | What does changing a login ID do? | Ends every session; the person signs in with the new number | The `guard_login` trigger already does this on an email change | Keep sessions |
| MC9 | Is there a limit per login ID? | Yes: 10 failures in 15 minutes through our page, counted by an HMAC of the login ID | Auth limits only per source; easy passwords need a second limit. It can't cover direct Auth calls | Rely on Auth's limit alone, or add a CAPTCHA |
| MC10 | What can a coordinator do to admins? | Nothing. Only a lead may create, reset, edit, suspend, reactivate or change the phone of an admin, through `admin_target_ok`; the last lead who can act is protected. Decided by the lead, 15 Dec 2026. (ruling 8, matrix MO-15) | M3 says only a lead can add or remove an admin; resetting a password is the same power | Let coordinators reset other coordinators |
| MC11 | Can a role change? | No. Deactivate and create a new account | Role decides labels and history; a teacher turned parent would relabel old messages | Allow role changes with an audit entry |
| MC12 | Suspended versus deactivated? | Both lose access at once and get no push; memberships stay. Deactivated people are also left out of member lists. Members never see anyone's status | Both are reversible; deactivated means "left", so they shouldn't look present | Remove deactivated people from their groups |
| MC13 | Which name do members see? | `display_name` (set by admins, such as "Ms Asha Rao" or "Riya S."), with the label. Admins also see `full_name` | Teachers may not want their full name shown; two Riyas need telling apart | Show full names everywhere |
| **MC14** | Are admins group members? | No. They read and post in any group from the admin area, labelled Admin, and get no push and no unread counts. Decided by the lead, 15 Dec 2026. (ruling 6; overrules matrix MO-03) | M14 and M15; 500 groups would flood six phones with pushes | Let an admin join chosen groups as a member, with push |
| MC15 | How are memberships kept? | One row per stay. Re-adding makes a new row. The read point starts at the time of adding | History of who was in when; a new member shouldn't open to 500 unread | Reuse one row per person |
| MC16 | How do linked parents follow a student? | On add, linked parents are offered ticked. On remove, parents with no other child still in the group are offered, ticked. Decided by the lead, 15 Dec 2026. (overrules matrix MO-05) | M4; removing a student usually means the family is done with that group | Never touch parents automatically |
| **MC17** | Can members read an archived group? | No: it disappears and is closed to them until restored. Admins can read, export and remove members; nobody can be added (F5) | M7 says it disappears from members' lists; one rule is simpler | Let members read archived groups but not post |
| MC18 | What must a group have? | A name of 1–60 characters, unique among groups that aren't archived, a subject and a class. Admins may rename and retag. Restoring a group whose name is now taken is refused with `name_taken` (R3.12). Decided by the lead, 15 Dec 2026. for the restore check | M4 says groups are tagged by subject and class | Make class optional |
| MC19 | How big can a group be? | 200 current members | Bounds push fan-out and the member list; the biggest real group is a class with parents | Raise it |
| MC20 | What happens to classes and sections? | Classes keep `name` and `academic_year`; sections are dropped; subjects and classes are archived, never deleted, and not while an active group uses them | Groups need only labels; the year tells this year's "Year 10" from next year's | Drop the year |
| MC21 | How many files per message? | One, with an optional caption | Simplest to check, store, flag and export | Allow up to 10 photos per message |
| MC22 | How do members read messages? | Through `group_messages`, which returns placeholders for hidden messages, names and labels; nothing about flags (MC53) | One call; it replaces `removed_messages` and `my_flagged_messages` and solves names of past members | Read `messages` directly and add helper calls |
| MC23 | Whose names do members see? | `group_people` lists current members who aren't deactivated. Names of past members come only with their old messages. Members read no `profiles` rows at all. Decided by the lead, 15 Dec 2026. for no `profiles` rows (overrules the matrix's member column grants) | M6: their messages stay under their name, but they shouldn't look present | List past members too |
| MC24 | How is a parent labelled? | "Parent of" their linked children who are current members of that group; otherwise "Parent" | Never tells a group the name of a child who isn't in it | Name all linked children |
| MC25 | Can members see each other's membership rows? | No, only their own. Names come from `group_people`; former members' names on old messages come from `group_messages`. Decided by the lead, 15 Dec 2026. (ruling 6) | Read points would be read receipts, which aren't in the first release | Let members read the rows |
| MC26 | How does marking as read work? | `mark_read(group, message)` moves the read point to that message's database time, forward only | Using "now" would skip a message that arrives between showing and marking | Mark everything up to now |
| MC27 | What does unread count? | Others' messages, not hidden, after the read point, counted up to 100 and shown as "99+" | Own and hidden messages need no attention; a cap keeps the list query cheap | Count everything |
| MC28 | Are links in messages tappable? | No, plain text only | Tappable numbers and links make poaching and phishing one tap away | Make links tappable for admins only |
| MC29 | How many messages load at once? | 50, then 50 more on request | Fast first load on 4G | Load more |
| MC30 | What if someone sends while offline? | Nothing is queued; the message shows "Not sent. Tap to try again" | A queue in the service worker could send as the wrong person on a shared phone | Queue and send on reconnect |
| MC31 | How do photo previews load? | Each with its own 60-second link when it scrolls into view; never cached by the service worker | Rule 7 and shared phones | Keep previews in a cache that is cleared at sign-out |
| MC32 | How is the live channel protected? | One private topic per group, ids only; admins may join; no per-person topics. Access tokens last 10 minutes, and a stale channel may pass ids until then; the gap in rule 8 is accepted. Decided by the lead, 15 Dec 2026. (ruling 7, matrix MO-02) | `PLAN.md` asks for a channel per group; ids reveal no content | One topic per member, checked per event (C30), at many more broadcasts |
| MC33 | One push row per device or per person? | Per person; sent to all their devices; `sent` if any device accepted | Keeps the queue small and the health counts meaningful | One row per device |
| MC34 | Who gets pushes on a shared phone? | The last person on that browser to sign in and allow notifications; their subscription replaces the other's | M2 makes shared phones normal; two people's previews on one lock screen would leak | Keep one subscription per person per browser and show both |
| MC35 | How are notifications grouped and when do they expire? | One per group on the phone (`tag`), the newest kept while offline (`Topic`), TTL 24 hours; queue rows older than 24 hours expire | Like WhatsApp; a day-old alert is noise | Show every message separately |
| MC36 | What does a push say for a flagged message? | Only "New message": no sender name, no text. Decided by the lead, 15 Dec 2026. (ruling 9) | It might hold a phone number, and push is a route named in rule 2 | Show the text as for any message |
| MC37 | How often is a push retried? | Up to 5 attempts, every minute, within 24 hours. A rare double is accepted (C25) | Phones come back online; a missed message is worse than a double | Try once |
| MC38 | What runs the one-minute retry? | A Vercel schedule if the plan allows it; otherwise `pg_cron` with `pg_net` and a `CRON_SECRET` header (new environment variable) | `PLAN.md` section 7 notes the plan may not allow a minute | Retry only on the next message |
| MC39 | How long are push rows kept? | 30 days, then deleted by the sweep | They hold ids and counts only, so M11 doesn't apply; 30 days covers the pilot checks | Keep them forever |
| MC40 | Does hiding recall a delivered notification? | No | Web push can't silently withdraw one, and iOS requires each push to show something | Send a replacement "Removed by admin" notification |
| MC41 | How do coordinators see failed pushes? | A push health panel on the admin moderation page: counts per day and people with no device, no content. P1 | Phase D asks to check failed pushes daily | Lead checks the database by hand |
| MC42 | How wide is the contact flag? | 9 digits; Devanagari and Arabic digits; English and Hindi number words; a fixed phrase list (section 11) | Users are in the UAE, UK, US and India; UAE landlines have 9 digits | Keep 10 digits and no phrases |
| MC43 | What is in an export? | CSV and PDF; every message with times in the admin's zone (and UTC in CSV), names, labels, hidden originals, file names; no files embedded | It is evidence, so hidden originals belong in it; files can be opened from the history | Embed photos in the PDF, or add a ZIP of files |
| MC44 | Is erasure built? | Single messages only, by one function, `erase_content`, run by a lead only; P1, built in task C.4 only if the legal advice requires it. Decided by the lead, 15 Dec 2026. (ruling 4) | M11 says only admins erase, for a legal request, with a record; leads only keeps the power narrow | Let any admin erase |
| MC45 | Where do upload limits live? | Fixed values in `get_upload_limits()` and the contracts; the `settings` table is dropped. Decided by the lead, 15 Dec 2026. (ruling 5) | M8 calls it a setting, but there is no settings screen in the 9 | Keep a settings table and screen |
| MC46 | Is `log_admin_event` kept? | Dropped. Export writes its own entry; nothing else needs the app to write audit entries | One less way for the app to put text in the audit log (C34) | Keep it with an empty list |
| MC47 | How are times shown? | Formatted on the device with its own time zone; server-rendered times are reformatted by a client component | M13 | Store each person's zone in a cookie |
| MC48 | How often is the install screen shown? | Once per device after the first sign-in; "Not now" is remembered; reachable from the profile | As the homework app did | Show it at every sign-in until installed |
| MC49 | When does the sweep run? | Hourly, from the same schedule as push retries: leftover files, old push rows, old rate rows, expired approvals | The phase 2 review found leftover files must be deleted before real use | A separate daily schedule |
| MC50 | Whose names win where this spec and the matrix differ? | This spec's names; section 20 lists every final name and what each matrix-only name maps to. Decided by the lead, 15 Dec 2026. (ruling 3) | One name per thing for the builders and the pgTAP tests | Rename to the matrix's names |
| MC51 | How are login ID and phone stored? | `person_contacts.phone` (not unique) and `login_suffix` (one letter or null), adopted from the matrix. A taken login gives `phone_taken`, checked inside the function, not by a unique index | A unique-index error would print the value it collided with; two columns hold the M2 letter cleanly | One `login_id` column with a unique index |
| MC52 | How is a resent message recognised? | The browser makes a `client_id` per message; `(sender_id, client_id)` is unique and the server makes the message id. Adopted from the matrix | The browser never picks a primary key; a retry after a lost reply stores nothing twice | Let the browser choose the message id |
| MC53 | Is the sender told their message was flagged? | No. Only admins see flags; members are told up front that admins can read every group (R5.13, R7.1). `flagged_for_me` and the note are dropped. Decided by the lead, 15 Dec 2026. (matrix G-message_flags-05) | A note teaches people which words the check looks for | Show the sender a calm note |
| MC54 | How is the chat rate limit counted? | In `private.rate_events`, kind `message`, 20 a minute per person. Decided by the lead, 15 Dec 2026. | One table for every rate limit, swept daily | Count from `messages` directly |
| MC55 | How is an attachment's kind known? | From `attachment_mime`; no `attachment_kind` column. Decided by the lead, 15 Dec 2026. | One source of truth; nothing to keep in step | Add a kind column |
| MC56 | What do archiving an archived group and restoring an open one do? | Nothing, and succeed: no error, no audit entry. No `already_archived` or `not_archived` errors. Decided by the lead, 15 Dec 2026. | A double tap or a retry shouldn't show an error | Refuse with an error code |

---

## 19. Old choices that carry over

From `.kiro/specs/homework-app/design.md` section 12. `docs/decisions.md` names C1–C47; C48 was added in phase 2 and is included.

| # | Carries over? | How it applies now |
|---|---|---|
| C1 | Yes | No Storage policies for users; the server file module uses the secret key after the database approves |
| C2–C9 | No | Teaching allocation and homework |
| C10 | No | Replaced by MC12 |
| C11, C12 | No | Marks; pair chats (replaced by M6) |
| C13 | Yes | Hide is one action and can't be undone |
| C14 | Yes, adapted | Erasure is the single exception to rule 6, for a legal request (M11, MC44) |
| C15–C19 | No | Email fallback, reminders, reports, templates |
| C20 | Yes | People change only their password (and notifications on their device) |
| C21 | No | Replaced by M3 and MC10: only leads make admins |
| C22 | No | Sections dropped |
| C23 | Partly | Flags stay in their own table. The sender's note is dropped: no member is told (MC53) |
| C24 | Yes | No original file names |
| C25 | Yes, adapted | A push may be sent twice rather than never (MC37) |
| C26–C28 | No | Homework, student contacts, roll numbers |
| C29 | No | No forced password change for anyone (MC5) |
| C30 | Yes, adapted | Live events carry ids only; per-event checks become per-group topics (MC32) |
| C31 | Yes | Cache time 0 on upload; more than 60 seconds refused. Proven online 15 Dec 2026 |
| C32 | Yes | Photos with location data refused; photos inside PDFs not checked |
| C33 | Yes | A login change needs the server's approval |
| C34 | No | `log_admin_event` dropped (MC46) |
| C35 | Yes | Object id compared when linking; no deletion by a path from the browser |
| C36 | No | Assignments |
| C37 | Yes | Unlinked uploads deleted after 24 hours; link within 12 hours |
| C38 | Yes | `not_found` for missing and not allowed alike |
| C39–C41 | No | School structure, author's homework, "needs a teacher" |
| C42 | Yes, still open | Erasing everything about one person waits for legal advice |
| C43 | Yes | Removed files deleted only by the sweep |
| C44 | Yes | A token stops working when its session ends |
| C45 | Yes | Data after the end of a photo refused |
| C46 | Yes | No phone on an Auth login; the phone provider stays off (MC1) |
| C47 | Yes | An admin who resets a password could act as that person. Accepted and logged; the person notices their old password stops working |
| C48 | Yes | Uploads moved to a version 8 name before checking |

`docs/decisions.md` choices F1, F2, F3, F5 and F6 apply as written; F4 doesn't. Accepted risks K1–K3 must be tested again in task B.2 against hosted Auth with login IDs; K4 and K5 stay closed.

---

## 20. Names agreed with the matrix

Decided by the lead, 15 Dec 2026 (ruling 3, MC50): where this spec and `docs/rls-matrix.md` name the same thing differently, the name here wins, and the matrix is aligned to this list. This section is the one list of final names. Everything not listed here was dropped (section 2.3).

### 20.1 Helpers in `private`

| Name | Section | Note |
|---|---|---|
| `may_act(user)` | 5 | Status only (MC5) |
| `has_live_session()` | 5 | Kept as built |
| `is_active()` | 5 | |
| `has_role(user, role)` | 5 | Kept as built |
| `is_admin()` | 5 | |
| `is_lead()` | 5 | |
| `admin_target_ok(person, actor default auth.uid())` | 5 | Matrix name kept; the optional actor serves the server-only functions |
| `is_member(group, person)` | 5 | |
| `in_group(group)` | 5 | |
| `may_read_group(group)` | 5 | |
| `may_join(topic)` | 5, 8 | `group:{id}` only |
| `check_admin_actor(actor)` | 2.2 | Kept as built |
| `contact_reasons(body)` | 11 | |
| `broadcast(topic, event, payload)` | 8 | Kept as built |
| `audit`, `touch_updated_at`, `refuse`, `check_object`, `path_in_folder`, `check_request` | 2.1 | Kept as built |

### 20.2 Trigger functions in `private`

| Name | On | Does |
|---|---|---|
| `guard_login` | `auth.users` | Refuses login and password changes without an approval; copies an approved phone and suffix to `person_contacts` |
| `message_created` | `messages`, after insert | Rate check, contact flag, `last_message_at`, push queue, broadcast |
| `message_hidden` | `messages`, after update of `hidden_at` | Broadcast `message_hidden` |
| `guard_message` | `messages`, before update | Refuses any change but hiding and erasure |
| `no_delete` | `messages`, `group_members` | Refuses deletes |
| `guard` | `profiles` | Role never changes |
| `audit_contact` | `person_contacts` | Field names only |
| `guard_archive` | `subjects`, `classes` | No archiving while an active group uses it |
| `append_only`, `append_only_truncate` | `audit_log` | Kept as built |
| `audit`, `touch` | several tables | Kept as built |

### 20.3 Functions in `public`

| Called by | Names |
|---|---|
| Admins | `create_group`, `update_group`, `add_members`, `remove_member`, `archive_group`, `restore_group`, `hide_message`, `review_flag`, `set_user_status`, `link_parent`, `unlink_parent`, `admin_people`, `export_group`, `push_health` |
| Leads | `set_lead`, `erase_content` (P1, only if the legal advice requires it) |
| Members and admins | `send_message`, `group_messages`, `group_people`, `prepare_upload`, `get_upload_limits`, `count_file_check` |
| Members | `my_groups`, `mark_read` |
| Anyone signed in | `my_account`, `save_push_subscription`, `delete_push_subscription` |
| Server only (secret key) | `create_user_records`, `approve_password_change`, `approve_login_change`, `drop_push_subscriptions`, `note_sign_in_failure`, `sign_in_blocked`, `send_attachment`, `unlinked_files`, `claim_push`, `record_push_result`, `sweep` |

### 20.4 Objects

| Kind | Final names |
|---|---|
| Tables in `public` | `profiles`, `person_contacts`, `parent_links`, `subjects`, `classes`, `groups`, `group_members`, `messages`, `message_flags`, `push_subscriptions`, `push_outbox`, `audit_log` |
| Tables in `private` | `rate_events`, `approved_password_changes`, `approved_login_changes` |
| Enums | `user_role`, `user_status`, `flag_outcome`, `push_status` (`pending`, `sent`, `failed`, `skipped`) |
| Bucket | `chat-attachments` |
| Realtime | Topic `group:{id}`; events `message_created`, `message_hidden`; policy `messaging_receive` |
| Environment variables added | `LOGIN_EMAIL_DOMAIN`, `NEXT_PUBLIC_VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT`, `CRON_SECRET` |

### 20.5 Matrix names and what they become

| Name in the matrix | Final name or replacement |
|---|---|
| `admin_people` | Kept: added to this spec (section 7.5); replaces `admin_user_flags` |
| `approve_login_change` | Kept: added to this spec (sections 6.2, 7.5); replaces `approve_email_change` |
| `admin_target_ok` | Kept: added to this spec (section 5), with an optional actor |
| `erase_content` | Kept: the one erasure function, lead only, P1 (section 13); replaces `erase_message` |
| `claim_push_batch` | `claim_push` (one function; a null message id claims a batch) |
| `visible_message(m)` | No function: the members' policy on `messages` is `in_group(group_id)` with `hidden_at` and `erased_at` null |
| `shares_group(p)` | Not needed: members don't read `profiles`; current members' names come from `group_people` |
| `sent_in_my_group(p)` | Not needed: senders' names, past members' and admins' included, come from `group_messages` |
| `removed_messages` | `group_messages` (MC22) |
| `message-attachments` (bucket) | `chat-attachments` |
| `queued`, `sending` (outbox statuses) | `pending`; a claim is the `claimed_until` time, not a status |
| `http_status` (outbox column) | `last_error`, a code such as `gone` or `server_error` (section 9.3) |
| `settings` (table) | Dropped; fixed limits in `get_upload_limits` (MC45) |
| `must_change_password` and its two functions | Dropped (MC5) |
| Direct writes to `groups` and `parent_links` | `update_group`, `link_parent`, `unlink_parent`, so each change is checked and audited in one place |
| `user:{id}` topics | None (MC32) |
| Error `archived` (this spec, earlier) | `group_archived`, as in the matrix: admins get it; members get `not_found` |
| Error `login_taken` (this spec, earlier) | `phone_taken`, as in the matrix |

This spec's other error codes stand where the matrix uses another word for the same refusal; the matrix is aligned to them.

### 20.6 Settled by the lead

The lead settled every difference left after the first alignment. Decided by the lead, 15 Dec 2026.

1. **Flag notice:** the sender is not told their message was flagged; members are told up front that admins can read every group. C23's note, `flagged_for_me` and the sender part of R9.9 are dropped (MC53, as matrix G-message_flags-05).
2. **Parents on removal:** offered ticked, as this spec says (MC16; the matrix's MO-05 follows).
3. **Restore with a taken name:** refused with `name_taken` (R3.12, MC18).
4. **Members and `profiles`:** members read no `profiles` rows; `shares_group`, `sent_in_my_group` and the member column grants are not used (MC23, MC25).
5. **Smaller items:** `rate_events` kinds are `upload`, `file_check`, `sign_in_fail` and `message` (MC54); the attachment kind comes from `attachment_mime` (MC55); archiving an archived group and restoring an open one change nothing and succeed (MC56). B.1 is done (MC1).

6. **After the matrix alignment** (decided by the lead, 15 Dec 2026; matrix MO-21 to MO-23):
   - `save_push_subscription` accepts only `https` endpoints on known push-service hosts (Google, Mozilla, Apple, Microsoft); anything else is `invalid_value` (MO-21, MA-41). B.2 checks the current host names.
   - For an admin, `my_groups` returns no rows and `mark_read` gives `not_found` (MO-22, MA-76).
   - Deletes on `groups`, `profiles`, `person_contacts`, `message_flags` and `parent_links` (outside `unlink_parent`) are refused by the `no_delete` trigger, the secret key included, as on `messages` and `group_members` (MO-23).
   - Nobody reads back the encryption keys (`p256dh`, `auth`) of a push subscription, their own included; only the push sender uses them.
   - Admins may call `group_messages` and get the same "Removed by admin" placeholders as members; hidden originals come from the admin history (`messages` with admin rights, and `audit_log`).
   - `export_group` refuses a bad range or format with `invalid_value`.

Nothing is left to reconcile; the matrix is aligned to this section.
