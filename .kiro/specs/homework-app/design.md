# Design: homework app

> **Superseded on 15 Dec 2026.** The client changed the product to a group messaging app (see `PLAN.md` and `docs/decisions.md`). Do not build from this file. It is kept for reference until phase A rewrites it.

Status: draft for Gate 0, 13 Dec 2026. Requirement ids (R1.1 …) are in `requirements.md`. Choices (C1 …) are in section 12. D-01 to D-13 and O-01 to O-09 are the attacks and open points in `docs/rls-matrix.md`, sections 10 and 11.

This document describes access rules in prose only. `docs/rls-matrix.md` is the authority for who can select, insert, update and delete. The lead writes the SQL and the policies.

Contents: 1 Overview · 2 Enums · 3 Tables · 4 Who teaches whom · 5 Files · 6 Submission lifecycle · 7 Database functions · 8 Realtime, notifications, reminders, alerts · 9 Audit and erasure · 10 The six-step loop · 11 How each product rule is enforced · 12 Choices made here

---

## 1. Overview

| Part | Does | Never does |
|---|---|---|
| Browser (Next.js PWA) | Screens, image compression, direct upload with a signed link | Decide access, or supply a time that counts |
| Next.js server actions | Check input with Zod, call the database as the signed-in user, check file bytes, sign links | Allow something the database hasn't allowed |
| Postgres (Supabase) | Policies, state changes, time, audit, notifications | Trust a role, status or time from the client |
| Storage | Three private buckets | Serve anything without a signed link |
| Queue and schedules (Vercel) | Deliver alerts, run the sweep and the reminders | Hold personal data; jobs carry record ids only |

Three patterns are used throughout:

1. **Plain reads and draft edits** go through the user's own Supabase client, so RLS applies.
2. **State changes** are Postgres functions that check role, assignment and state, and then do everything or nothing.
3. **Server-only functions** can be run only with the secret key. They are used where the database can't check something itself (file bytes, Meta's answer), and they check access again for the user they act for.

---

## 2. Enums

| Enum | Values |
|---|---|
| `user_role` | `admin`, `teacher`, `student` |
| `user_status` | `active`, `suspended`, `deactivated` |
| `homework_status` | `draft`, `published` |
| `submission_status` | `draft`, `submitted`, `evaluated`, `resubmit` |
| `notification_type` | `new_homework`, `submission_received`, `evaluated`, `resubmission_requested`, `new_message`, `deadline_reminder` |
| `alert_channel` | `whatsapp`, `email`, `off` |
| `alert_status` | `queued`, `sent`, `delivered`, `read`, `failed` |
| `flag_outcome` | `cleared`, `hidden` |

`late` and `overdue` are not statuses. Late is the column `submissions.is_late`. Overdue is worked out at read time.

---

## 3. Tables

Rules for every table in `public`:

- `id` is `uuid`, primary key, default `gen_random_uuid()`, unless stated.
- `created_at timestamptz not null default now()` is on every table and isn't repeated below. Tables marked **U** also have `updated_at timestamptz not null default now()`, kept by a trigger.
- RLS is on, with no access for signed-out users.
- Foreign keys are `on delete restrict` unless stated: people and history are never deleted, only ended, archived or deactivated. Every foreign key column has an index; special ones are listed.
- "Null" says whether the column may be null.

### 3.1 People

**`profiles`** (U)

| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| `id` | uuid | no | – | PK; FK `auth.users(id)` restrict |
| `role` | user_role | no | – | Never changes (trigger) |
| `full_name` | text | no | – | Check 1–100 characters |
| `first_name` | text | no | – | Check 1–50. Used in greetings and alerts |
| `status` | user_status | no | `active` | Changed only by `set_user_status` |
| `must_change_password` | boolean | no | `false` | While true, the person can't act (section 4). Set and cleared only by server functions. Column not granted to signed-in users |
| `email_deliverable` | boolean | no | `true` | Column not granted to signed-in users |

Index: (`role`, `status`). Access: own row, the other person in a current pair, admin. It must never hold a phone, email or address. RLS can't hide columns, so signed-in users are granted only `id`, `role`, `full_name`, `first_name` and `status`. `my_account()` gives owners their own password flag; admin screens get both flags from an admin-only function.

**`student_contacts`** (U): admin only

| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| `student_id` | uuid | no | – | PK; FK `profiles`; must be a student (trigger) |
| `email` | text | no | – | Copy of the login email, kept in step by a trigger on `auth.users` (section 7.4) |
| `phone` | text | yes | – | Student's own; check E.164 format |
| `address` | text | yes | – | |
| `guardian_name` | text | yes | – | |
| `guardian_phone` | text | yes | – | Check E.164 format |
| `whatsapp_opt_in` | boolean | no | `false` | |
| `guardian_consent_at` | timestamptz | yes | – | Set by `set_guardian_consent` from DB time |
| `consent_method` | text | yes | – | Check in (`signed_form`, `in_person`, `message`) |
| `consent_language` | text | yes | – | Check in (`en`, `hi`). Alerts use it |
| `consent_recorded_by` | uuid | yes | – | FK `profiles` |
| `consent_withdrawn_at` | timestamptz | yes | – | |

Check: `whatsapp_opt_in` is false, or `guardian_phone` and `guardian_consent_at` are set and `consent_withdrawn_at` is null.

### 3.2 Classes and allocation

**`classes`** (U)

| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| `name` | text | no | – | Check 1–50 |
| `academic_year` | text | no | – | Check format `YYYY-YY` |
| `archived_at` | timestamptz | yes | – | |

Unique (`name`, `academic_year`).

**`sections`** (U)

| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| `class_id` | uuid | no | – | FK `classes` |
| `name` | text | no | – | Check 1–20 |
| `archived_at` | timestamptz | yes | – | |

Unique (`class_id`, `name`). Unique (`class_id`, `id`), so that other tables can point at both.

**`subjects`** (U)

| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| `name` | text | no | – | Check 1–50; unique on `lower(name)` |
| `archived_at` | timestamptz | yes | – | |

Access for these three: admin writes; teachers and students read what applies to them, as set in the matrix. Nobody can delete one, only archive it. A trigger refuses to archive one that still has current members or assignments (`in_use`).

**`class_members`**: one row per stay in a section

| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| `student_id` | uuid | no | – | FK `profiles` |
| `class_id` | uuid | no | – | With `section_id`: FK `sections(class_id, id)` |
| `section_id` | uuid | no | – | Every placed student has a section (C22) |
| `roll_number` | smallint | yes | – | Check > 0 (C28) |
| `started_at` | timestamptz | no | `now()` | |
| `ended_at` | timestamptz | yes | – | Null = current |
| `created_by` | uuid | no | – | FK `profiles` |

Unique (`student_id`) where `ended_at is null`. Unique (`section_id`, `roll_number`) where `ended_at is null`. Written only by `move_student`. Read by admin, the student it belongs to, and teachers who teach that student.

**`teacher_assignments`**: drives every teacher rule

| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| `teacher_id` | uuid | no | – | FK `profiles`; must be a teacher (trigger) |
| `subject_id` | uuid | no | – | FK `subjects` |
| `class_id` | uuid | yes | – | FK `classes` |
| `section_id` | uuid | yes | – | With `class_id`: FK `sections(class_id, id)`. Null with a class = whole class |
| `student_id` | uuid | yes | – | FK `profiles`; must be a student (trigger) |
| `started_at` | timestamptz | no | `now()` | |
| `ended_at` | timestamptz | yes | – | Null = current |
| `created_by` | uuid | no | – | FK `profiles` |

Checks: exactly one of `class_id` and `student_id` is set; `section_id` only with `class_id`. Unique nulls not distinct (`teacher_id`, `subject_id`, `class_id`, `section_id`, `student_id`) where `ended_at is null`. Indexes, all where `ended_at is null`: (`teacher_id`, `subject_id`), (`class_id`, `section_id`, `subject_id`), (`student_id`, `subject_id`). After insert, only `ended_at` can change, and only once. Admin writes; a teacher reads their own **current** rows (C36); a student reads current rows that cover them.

`section_id` isn't in the PDF's model. Without it, two sections of one class couldn't have different teachers.

### 3.3 Groups

**`groups`** (U)

| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| `teacher_id` | uuid | no | `auth.uid()` | FK `profiles` |
| `subject_id` | uuid | no | – | FK `subjects` |
| `name` | text | no | – | Check 1–50 |
| `archived_at` | timestamptz | yes | – | |

Unique (`teacher_id`, `subject_id`, `name`).

**`group_members`**

| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| `group_id` | uuid | no | – | FK `groups` **on delete cascade** |
| `student_id` | uuid | no | – | FK `profiles` |

PK (`group_id`, `student_id`), no `id`. The owner teacher writes both tables. Admins can read them, and students can't (C39). A member counts only while the owner teaches that student the group's subject. The policy and `publish_homework` both check this live, so a transfer needs no clean-up (C6).

### 3.4 Homework

**`homework`** (U)

| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| `teacher_id` | uuid | no | `auth.uid()` | FK `profiles`. The author; never changes |
| `subject_id` | uuid | no | – | FK `subjects` |
| `title` | text | no | – | Check 1–120 |
| `instructions` | text | yes | – | Check at most 5,000 |
| `pdf_path` | text | yes | – | Unique. Set only by `attach_homework_pdf` |
| `pdf_size` | integer | yes | – | Bytes |
| `deadline` | timestamptz | yes | – | |
| `max_marks` | numeric(5,2) | yes | – | Check > 0 |
| `status` | homework_status | no | `draft` | Set only by `publish_homework` |
| `published_at` | timestamptz | yes | – | Set only by `publish_homework` |

Check: a draft has no `published_at`; a published row has `pdf_path`, `deadline`, `max_marks` and `published_at`. Index (`teacher_id`, `status`, `created_at desc`). A trigger refuses any update or delete once published.

Access: the author writes it while it is a draft. It is read by the author; by a teacher who is responsible for one of its recipients and still teaches them; by its recipients once published; and by admin.

**`homework_targets`**: what the teacher chose

| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| `homework_id` | uuid | no | – | FK `homework` **on delete cascade** (only drafts can be deleted) |
| `class_id` | uuid | yes | – | FK `classes` |
| `section_id` | uuid | yes | – | With `class_id`: FK `sections(class_id, id)` |
| `group_id` | uuid | yes | – | FK `groups` |
| `student_id` | uuid | yes | – | FK `profiles` |

Checks: exactly one of `class_id`, `group_id` and `student_id` is set; `section_id` only with `class_id`. Unique nulls not distinct on all five. The author writes while the homework is a draft. A class or section must be one where the author teaches the subject to someone, a group must be the author's and for the same subject, and a student must be taught that subject by the author.

**`homework_recipients`**: who received it, and who handles it

| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| `homework_id` | uuid | no | – | FK `homework` |
| `student_id` | uuid | no | – | FK `profiles` |
| `teacher_id` | uuid | no | – | FK `profiles`. The responsible teacher (C3) |
| `due_at` | timestamptz | no | – | This student's current deadline. A return moves it |

PK (`homework_id`, `student_id`), no `id`. Indexes: (`student_id`, `due_at`), (`teacher_id`, `homework_id`). Written only by functions. Read by the student it belongs to, by the responsible teacher while they teach that student the subject, and by admin.

### 3.5 Submissions and evaluations

**`submissions`**: one row per version

| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| `homework_id` | uuid | no | – | With `student_id`: FK `homework_recipients` |
| `student_id` | uuid | no | – | |
| `version` | smallint | no | – | Check ≥ 1 |
| `status` | submission_status | no | `draft` | |
| `due_at` | timestamptz | no | – | Deadline that applies to this version |
| `submitted_at` | timestamptz | yes | – | Only `submit_submission` sets it, from `now()` |
| `is_late` | boolean | no | `false` | `submitted_at > due_at`, set once |

Check: `submitted_at` is null exactly when `status = 'draft'`. Unique (`homework_id`, `student_id`, `version`). Unique (`homework_id`, `student_id`) where status in (`draft`, `submitted`), so there is at most one open version. Index (`status`, `submitted_at`). Written only by functions. A trigger lets a non-draft row change only its `status`, and only as in section 6.1. Read by its student, by the responsible teacher (never while it is a draft), and by admin.

**`submission_files`**

| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| `submission_id` | uuid | no | – | FK `submissions` |
| `position` | smallint | no | – | Order of pages |
| `path` | text | no | – | Unique |
| `mime` | text | no | – | Check in (`application/pdf`, `image/jpeg`, `image/png`). The type found from the bytes |
| `size` | integer | no | – | Bytes; check > 0 |
| `erased_at` | timestamptz | yes | – | Section 9 |

Unique (`submission_id`, `position`), deferrable so that pages can be reordered. Rows are added only by `attach_submission_file`, so a row means the bytes were checked. The student may reorder and delete rows while the version is a draft. A trigger refuses any change after that. Screens say "Page 1", "Page 2": the original file name isn't stored, because it may hold a name or phone number (C24). Read access follows the submission.

**`evaluations`** (U)

| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| `submission_id` | uuid | no | – | Unique; FK `submissions` |
| `teacher_id` | uuid | no | – | FK `profiles`. Who last saved it |
| `marks` | numeric(5,2) | yes | – | Check ≥ 0. The function checks it against `max_marks` |
| `grade` | text | yes | – | Check 1–10 characters |
| `feedback` | text | yes | – | Check at most 5,000 |
| `revised_deadline` | timestamptz | yes | – | Set only on a return |
| `published_at` | timestamptz | yes | – | Null = the student can't see it |
| `corrected_at` | timestamptz | yes | – | Time of the last change to a published result. The student sees "Corrected on" (C11) |

Checks: when `revised_deadline` is set, `marks` and `grade` are null and `feedback` isn't. When `published_at` is set, exactly one of `marks` and `revised_deadline` is set. `corrected_at` is set only when `published_at` and `marks` are. Written only by functions. The student reads it once `published_at` is set; the responsible teacher and admin always.

### 3.6 Chat

**`conversations`**

| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| `teacher_id` | uuid | no | – | FK `profiles`; role checked by trigger |
| `student_id` | uuid | no | – | FK `profiles`; role checked by trigger |
| `last_message_at` | timestamptz | yes | – | Kept by a trigger |
| `closed_at` | timestamptz | yes | – | Null = open. Set once, only by the closing trigger in section 4.2, and never cleared |

Unique (`teacher_id`, `student_id`) where `closed_at is null`: one open conversation per pair, and any number of closed ones. Index (`student_id`). Created only by `open_conversation`. The two people can read it only while it is open and they are a pair. Admin reads all of them, open and closed.

**`messages`**

| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| `id` | uuid | no | – | PK, made by the client, so a retry can't store the message twice |
| `conversation_id` | uuid | no | – | FK `conversations` |
| `sender_id` | uuid | no | `auth.uid()` | FK `profiles` |
| `body` | text | yes | – | Check 1–2,000 |
| `attachment_path` | text | yes | – | Unique |
| `attachment_mime` | text | yes | – | Same check as `submission_files.mime` |
| `attachment_size` | integer | yes | – | |
| `hidden_at` | timestamptz | yes | – | |
| `hidden_by` | uuid | yes | – | FK `profiles` |
| `hidden_reason` | text | yes | – | |
| `erased_at` | timestamptz | yes | – | Section 9 |

Check: `body` or `attachment_path` is set, unless erased. Indexes: (`conversation_id`, `created_at`), (`sender_id`, `created_at`). The pair may insert only `id`, `conversation_id` and `body` (column grants), as themselves. Nobody may update or delete directly. The pair reads and writes only through `in_chat` (section 4), and their read policy leaves out hidden rows.

**`message_flags`**: admin only

| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| `message_id` | uuid | no | – | PK; FK `messages` |
| `reasons` | text[] | no | – | Any of `phone`, `email`, `link`, `number_words` |
| `reviewed_at` | timestamptz | yes | – | Null = waiting |
| `reviewed_by` | uuid | yes | – | FK `profiles` |
| `outcome` | flag_outcome | yes | – | |

Index (`created_at`) where `reviewed_at is null`. This replaces the PDF's `messages.flagged` column, because RLS hides rows, not columns, and the other person must not see the flag (C23).

### 3.7 Notifications and alerts

**`notifications`**

| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| `user_id` | uuid | no | – | FK `profiles` |
| `type` | notification_type | no | – | |
| `payload` | jsonb | no | – | Ids only: `homework_id`, `submission_id`, `conversation_id` |
| `dedupe_key` | text | no | – | Section 8.2 |
| `read_at` | timestamptz | yes | – | The only column the owner can change |

Unique (`user_id`, `dedupe_key`). Index (`user_id`, `created_at desc`), and the same where `read_at is null`. Names are looked up at display time under the user's current access, so an old notification can't show a former student's name.

**`whatsapp_log`**: admin reads; only functions write. It never holds a phone number or email.

| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| `homework_id` | uuid | no | – | With `student_id`: FK `homework_recipients` |
| `student_id` | uuid | no | – | |
| `channel` | alert_channel | no | `whatsapp` | Check not `off`. `email` is the fallback (C15) |
| `template` | text | no | – | For example `new_homework_alert`, or `email_new_homework` |
| `status` | alert_status | no | `queued` | |
| `attempts` | smallint | no | `0` | Check 0–5 |
| `claimed_until` | timestamptz | yes | – | Short claim held while sending |
| `meta_message_id` | text | yes | – | Unique |
| `error_code` | text | yes | – | Meta's code, or ours (section 8.4) |
| `sent_at` | timestamptz | yes | – | Meta's time where it gives one; the same for the next three |
| `delivered_at` | timestamptz | yes | – | |
| `read_at` | timestamptz | yes | – | |
| `failed_at` | timestamptz | yes | – | |

Unique (`homework_id`, `student_id`, `template`). Index (`created_at`) where `status = 'queued'`.

### 3.8 System

**`audit_log`**

| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| `id` | bigint | no | identity, always | PK |
| `actor_id` | uuid | yes | – | FK `profiles`. Null = the system |
| `action` | text | no | – | For example `message.hidden` |
| `entity` | text | no | – | Table name |
| `entity_id` | text | yes | – | |
| `before` | jsonb | yes | – | |
| `after` | jsonb | yes | – | |
| `reason` | text | yes | – | |
| `at` | timestamptz | no | `now()` | Instead of `created_at` |
| `erased_at` | timestamptz | yes | – | Section 9 |

Indexes: (`entity`, `entity_id`, `at`), (`actor_id`, `at`), (`at`). Admin reads. Nobody can update or delete (section 9).

**`settings`** (U): one row

| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| `id` | boolean | no | `true` | PK; check that it is true, so there is only one row |
| `school_name` | text | no | `'School'` | |
| `max_file_mb` | smallint | no | `10` | Check 1–20 |
| `max_files_per_version` | smallint | no | `10` | Check 1–20 |
| `allowed_mime` | text[] | no | PDF, JPG, PNG | Check: not empty, and only those three |
| `alert_channel` | alert_channel | no | `off` | Turned on when Meta approves |
| `whatsapp_template` | text | no | `new_homework_alert` | |
| `whatsapp_template_language` | text | no | `en` | Used when the guardian's language isn't approved |
| `updated_by` | uuid | yes | – | FK `profiles` |

Admin reads and updates. Others get the limits from `get_upload_limits()`.

**`private.rate_events`**

| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| `user_id` | uuid | no | – | No FK; short-lived |
| `kind` | text | no | – | |
| `at` | timestamptz | no | `now()` | |

Index (`user_id`, `kind`, `at`). In the `private` schema, so the API can't reach it. The sweep removes rows older than a day.

**`private.approved_email_changes`**: the server's note that a login email change is allowed (section 7.4)

| Column | Type | Null | Default | Notes |
|---|---|---|---|---|
| `user_id` | uuid | no | – | PK; FK `profiles` |
| `new_email` | text | no | – | Lower case. A contact detail, so the row lives for minutes |
| `approved_by` | uuid | no | – | FK `profiles`; an admin |
| `expires_at` | timestamptz | no | `now() + 5 minutes` | |

Deleted when it is used. The sweep removes expired rows. No API role has access.

**Tables that aren't in the PDF:** `groups`, `group_members` and `homework_recipients` come from `PLAN.md` section 3. `message_flags`, `private.rate_events` and `private.approved_email_changes` are added here.

---

## 4. Who teaches whom

### 4.1 The rule

Every teacher rule rests on one question: does teacher T teach student S subject X **now**?

1. No, if T's status isn't `active` or S's status is `deactivated`.
2. If S has any current **direct** assignment for X: yes only if one of those is T's.
3. Otherwise: yes if T has a current assignment for X on S's current class, covering either the whole class or S's section.

Step 2 is what makes a single-student transfer work when the class is taught as a whole (C2). Ending the direct assignment gives the student back to the class teacher.

Step 1 looks at status only. A teacher who hasn't yet changed a temporary password can't do anything, but doesn't vanish from their students' screens (C29).

| Helper (schema `private`) | True when |
|---|---|
| `may_act(user)` | That person's `profiles.status` is `active` **and** `must_change_password` is false |
| `has_live_session()` | The `session_id` in the caller's token still exists in `auth.sessions` and belongs to the caller, and the token's `amr` claim shows a sign-in with a password. False when the token has no `session_id` (C44), or when the session came from an emailed link or code (K4 in `decisions.md`) |
| `is_active()` | `may_act` and `has_live_session()` are both true for the caller. Read from the tables on every query; from the token it takes only the user id, the session id and how the person signed in |
| `is_admin()` | `is_active()`, and the caller is an admin |
| `assigned_as(teacher, student, subject)` | Steps 2 and 3 only, whatever the two people's status |
| `teaches_as(teacher, student, subject)` | All three steps, for a named teacher |
| `teaches(student, subject)` | `is_active()`, and `teaches_as` is true for the caller |
| `is_pair(teacher, student)` | `teaches_as` is true for at least one subject |
| `is_allocated_pair(teacher, student)` | `assigned_as` is true for at least one subject. Used only to decide whether to close a conversation |
| `in_chat(conversation)` | `is_active()`, the caller is one of its two people, `closed_at` is null, and the two are `is_pair` |
| `is_responsible(homework, student)` | The caller is `homework_recipients.teacher_id` **and** teaches that student that homework's subject |

Class membership alone gives a teacher nothing. Being assigned doesn't open another teacher's homework either: reading a student's work needs `is_responsible`. Names need `is_pair`, and chat needs `in_chat`.

The helpers are stable, run with their owner's rights and a fixed empty `search_path`, and return only true or false.

### 4.2 When a conversation closes

A conversation closes for good when a change in **allocation** means the two people are no longer a pair (C12). A trigger does it, so it also covers an admin who ends or adds an assignment directly, without a function.

- **Fired by:** inserts and updates on `teacher_assignments` and `class_members`. Adding a row matters too, because a new direct assignment overrides the class teacher.
- **When:** a deferred constraint trigger, so it runs once the transaction's changes are all in. A section move that keeps the two paired closes nothing.
- **What:** for a changed student row, every open conversation of that student. For a class or section row, every open conversation of that teacher. Each one where `is_allocated_pair` is now false gets `closed_at = now()` and an audit entry.
- **Status plays no part.** Suspending or deactivating someone hides the chat through `is_pair` but doesn't close it. If an assignment ends while one of them is suspended, the conversation does close.
- **Locks:** the trigger and `open_conversation` first lock the student's `profiles` row (in id order if there are several) and check afterwards. So two changes at once can't each miss the other, and a chat can't be opened behind a transfer that is committing.

Because it is final, a mistaken transfer that is undone a minute later leaves the pair with an empty chat. To change how one teacher is assigned to the same students (say, from a section to the whole class), add the new assignment before ending the old one. The allocation screen should do it in that order.

---

## 5. Files

### 5.1 Buckets and paths

All three are private. Each has a fixed ceiling of 20 MB and its own allowed types. The admin's lower limit is checked in `prepare_upload` and again after upload.

| Bucket | Path | Types |
|---|---|---|
| `homework-pdfs` | `{homework_id}/{uuid}.pdf` | PDF |
| `submission-files` | `{homework_id}/{student_id}/{version}/{uuid}.{ext}` | PDF, JPG, PNG |
| `chat-attachments` | `{conversation_id}/{uuid}.{ext}` | PDF, JPG, PNG |

The database makes every path with a new uuid. Overwriting is never allowed.

### 5.2 Upload and open

**Signed-in users have no Storage policies at all** (C1). Their own client can't list, read, upload or sign. The reason: with a normal read policy, Supabase lets a user's own client make a signed link with any lifetime. A teacher could make one that lasts for years and outlives a transfer or a suspension, which breaks product rules 1, 7 and 8.

**Upload**

1. The browser converts HEIC if it can, then compresses and re-encodes photos. This also drops location data.
2. A server action calls `prepare_upload` as the user. The database checks rights, state, limits and rate, and returns a bucket and a new path.
3. The server signs an upload link for that path, with overwriting off. Supabase fixes its life at 2 hours.
4. The browser uploads straight to Storage with a cache time of 0, and then tells the server.
5. The server counts the check (`count_file_check`), **moves the file** to a name that no upload link can reach (C48), and runs the **file check** below on the moved file.
6. If it passes, the server calls `attach_homework_pdf`, `attach_submission_file` or `send_attachment` with the id of the object it checked. The function checks rights, state, path, age and object id again, and links the file.

**Moving the file (C48).** Overwriting is off for the upload link, but Storage applies that only to a plain upload. A resumable upload with the same link replaces the stored file and keeps the object's id, for as long as the link lives. A student could hand in their work and then change it. So:

- `prepare_upload` gives names with a version 4 uuid. The server moves the object to a version 8 name in the same folder, made from the first name, so asking twice gives the same place.
- The attach functions accept only version 8 names. No upload link is ever made for one.
- What a student sends to the old path afterwards stays there unlinked, and the sweep removes it.

**File check.** The server reads the object's id **first**, then its details and content, and refuses the file at the first problem.

| Check | Refused with |
|---|---|
| Size is within the limit | `file_too_large` |
| Cache time is `no-cache`, `no-store`, or one `max-age` of 60 or less. Anything else, or nothing at all, is refused (C31) | `cache_time` |
| First bytes are PDF `25 50 44 46 2D`, JPG `FF D8 FF` or PNG `89 50 4E 47 0D 0A 1A 0A`; that type is allowed; and it matches the stored type exactly. The file isn't stored packed, such as with gzip | `file_type` |
| A JPG or PNG holds no location: no GPS block in its EXIF data, no GPS fields in its XMP data, and no extra data after the image ends, where some phones put a short video (C45). Data that can't be read is refused too, as `file_type` (C32) | `photo_location` |

The server stops reading as soon as it gets more than the recorded size, and refuses a PNG with more than 50 text chunks, so a small file can't use up its time or memory.

**Limits of the location check:** photos inside a PDF aren't checked, nor are place names written as ordinary text in a photo's XMP data, or a camera maker's private notes, and neither is anything you can see in the picture, such as a house number.

**Object id (C35).** Removing a file and storing another at the same path gives a new object id. Overwriting it doesn't, which is why the file is moved first. The attach function compares the id with the current row in `storage.objects` in its own transaction (`file_changed` if it differs). Reading the id before the content matters: the other way round, a swap in between would pass.

**A failed upload is left alone.** The server never deletes an object because of a path the browser sent. Otherwise a student could send the path of a locked file, make the check or the attach fail, and have the file deleted. If the path is already linked to the same draft, the attach function reports success and changes nothing. The sweep removes what is left over.

**Sweep (C37).** `unlinked_files()` lists objects more than 24 hours old that no row links to, and the job deletes them through the Storage API, at most 100 a run. A file marked erased doesn't count as linked. Two gaps in time keep it safe without any locks:

- An upload link lives 2 hours and an object's age counts from when it was stored, so an upload in progress is never 24 hours old.
- The attach functions refuse an object more than 12 hours old (`file_missing`), so a file can't be linked at the moment the sweep deletes it.

This doesn't conflict with D5 ("no automatic deletion"): an unlinked object was never part of a homework, an answer or a message.

**Open**

1. A server action selects the file's row as the user. RLS returns it or nothing: the database has decided.
2. If a row came back, the server signs a download link for 60 seconds.
3. The app makes a new link on each tap, and never stores or logs one.

A link already issued works until it expires, so a user suspended this second could finish opening one file. With a cache time of 0, that should end after 60 seconds. If someone uploads with their own cache time, it can be at most 60 seconds more. Supabase's docs don't say how its CDN treats a cache time of 0, so **this must be tested on the hosted project at Gate 2 and again at Gate 4** (D-05). Local tests can't show it.

**Remove:** the student deletes the row, which works only in a draft. The object stays until the sweep removes it, which is more than 24 hours after upload. Nobody can put a different file at a path that was once linked, because no upload link reaches it (C43, C48).

### 5.3 Where the secret key is used

| Module | Use |
|---|---|
| Accounts (server part of `features/users` and `features/auth`) | Create a login, set a temporary password, change a password or login email, end sessions |
| WhatsApp worker and webhook | Claim alerts, record results |
| Scheduled jobs | Reminders, sweep (alerts, leftover files, old private rows) |
| **Files** (server part of `features/files`) | Sign links, read first bytes, delete objects, call the `attach_…` functions |

These are the four uses that `PLAN.md` section 4 allows (C1). The file module takes a path only from a row the user was allowed to read or from `prepare_upload`. A path that comes back from the browser can only be checked and linked, and the attach function decides that. The ESLint rule and task 2.8 expect these four.

---

## 6. Submission lifecycle

### 6.1 States of one version

```mermaid
stateDiagram-v2
    [*] --> draft: student opens the homework (v1), or teacher returns the version before (v2+)
    draft --> submitted: submit_submission (files locked, time stamped)
    submitted --> evaluated: publish_evaluation
    submitted --> resubmit: return_submission (opens the next version as a draft)
    evaluated --> [*]
    resubmit --> [*]
```

No other move exists. `evaluated` and `resubmit` are final for that version. Saving marks without publishing doesn't change the status. Correcting a published result keeps it `evaluated`.

| State | Student sees | Responsible teacher sees |
|---|---|---|
| No version yet | "New" on the dashboard | "Not handed in" |
| `draft` | Own files, can edit | "Not handed in"; never the draft files |
| `submitted`, result not published | "Handed in", the time, own files. Nothing about marking | Files, the marking form, any saved marks |
| `evaluated` | Marks, grade, comments, and "Corrected on" with the date if they were corrected | The same, and can correct them |
| `resubmit` | Comments, new deadline, and the next version open | The returned version, and "waiting for the student" |

### 6.2 Deadlines and lateness

- `homework.deadline` is set by the teacher and never changes after publishing.
- `homework_recipients.due_at` is the student's current deadline. It starts equal, and moves only when work is returned.
- `submissions.due_at` is the deadline for that version, copied when the version is created.
- A version can be handed in at any time after its deadline. `is_late` is then true for good. `submitted_at = due_at` is on time (C5).
- `now()` inside the submit function is the only source of the time. No function takes a time of submission.

### 6.3 Dashboard sections

Take the latest version. The first rule that fits wins, so each homework is in exactly one section.

| Order | Section | Rule |
|---|---|---|
| 1 | Evaluated | Latest version is `evaluated` |
| 2 | Submitted | Latest version is `submitted` |
| 3 | Overdue | `homework_recipients.due_at < now()` |
| 4 | New | No version exists: the student hasn't opened it |
| 5 | Upcoming | Everything else, including returned work that isn't overdue |

"Today" and "tomorrow" compare dates in `Asia/Kolkata`. Overdue compares instants, so midnight has no effect on it.

### 6.4 When allocation changes part-way through

The author keeps the homework itself. This table is about one student's copy, in the subject that changed.

| Student's copy at the time | "Also move open homework" ticked | Not ticked |
|---|---|---|
| Not started, or draft | New teacher becomes responsible. Draft, files and deadline stay | Student can still finish and submit. Only admins see the work, listed as "needs a teacher" |
| `submitted` | New teacher sees it and evaluates it, with any saved but unpublished marks | Waits in "needs a teacher" |
| Returned, next version open | New teacher sees the earlier versions and gets the next one | As for a draft |
| `evaluated` | Not moved. Student and admins keep it; the old teacher loses it | The same |

The admin can move any of these later with `reassign_homework`, finished work included. The old teacher loses access in every row of this table, because `teaches` is false from the moment the change commits.

---

## 7. Database functions

Every function in `public` has a fixed empty `search_path`, can't be run by signed-out users, and checks `is_active()` first (except `my_account`). So suspended users, and users who still have a temporary password, get `not_found` from all the others.

**Errors:** SQLSTATE `P0001`, with the code as the whole message and no detail or hint. Triggers that refuse something do the same. "Not found" and "not allowed" give the same code, `not_found`, so ids can't be probed (C38). Refusals by a policy or a missing grant are Postgres's own `42501`, and broken check constraints `23514`.

**"Active" for other people** means their status. A student with a temporary password still receives homework, and a teacher with one can still be assigned.

**Locks:** functions that touch a student's work first lock the `homework_recipients` row, then the `submissions` row, and only then check `teaches`. A transfer locks the same recipient rows. So an evaluation and a transfer can't overlap: whichever commits second sees the result of the first.

### 7.1 Core functions

**`save_homework(p_subject_id, p_title, p_targets jsonb, p_homework_id, p_instructions, p_deadline, p_max_marks)` → id**

| | |
|---|---|
| Caller | Teacher. `p_homework_id` is null for a new draft |
| Checks | Caller teaches the subject now. An existing homework is the caller's and still a draft, with its row locked. Every target passes the same test as the insert policy |
| Effects | Saves the columns and replaces every target, including one that names a student who has since left the caller. All or nothing |
| Errors | `not_found`, `already_published`, `target_not_assigned` |

**`count_homework_audience(p_homework_id uuid)` → number of students**

For the page that asks for confirmation before publishing. Author only, drafts only. It counts the same list that `publish_homework` uses. Errors: `not_found`.

**`my_students()` → student and subject ids; `my_homework_counts()` → counts per homework**

Reads for the teacher's screens. The first says who the caller teaches, subject by subject, which a teacher can't work out alone: a direct assignment to a colleague wins over the class (C2), and colleagues' assignments are hidden. The second gives "18 of 32 handed in" for the list. It is counted in the database because the API returns at most 1,000 rows. Teachers only. Errors: `not_found`.

**`publish_homework(p_homework_id uuid)` → number of recipients**

| | |
|---|---|
| Caller | Teacher (author) |
| Checks | Caller is the author. Row locked and still a draft. Title, PDF, deadline, marks and at least one target present. `deadline > now()`. Caller teaches the subject to every single-student target. Groups are the caller's, and for this subject |
| Effects | Expands the targets to distinct active students whom the caller teaches this subject now. Inserts one `homework_recipients` row each, with `teacher_id` = caller and `due_at` = deadline. Sets `published` and `published_at = now()`. Triggers add notifications. Inserts `whatsapp_log` rows as `queued` for eligible students (section 8.4). Audit |
| After | The server action queues the new alert ids. If that fails, the sweep picks them up |
| Errors | `not_found`, `already_published`, `incomplete` (with field names), `deadline_past`, `target_not_assigned`, `no_recipients` |

**`start_submission(p_homework_id uuid)` → id of the latest version**

| | |
|---|---|
| Caller | Student. Called when they open the homework page |
| Checks | Caller is a recipient |
| Effects | Creates version 1 as a draft if no version exists. Otherwise changes nothing |
| Errors | `not_found` |

**`submit_submission(p_submission_id uuid)` → `submitted_at`, `is_late`**

| | |
|---|---|
| Caller | Student (owner) |
| Checks | Caller owns it. Rows locked. Status is `draft`. At least one file, and no more than the limit. Every linked path exists in `storage.objects` with the size on record |
| Effects | Sets `submitted`, `submitted_at = now()` and `is_late`. A trigger notifies the responsible teacher, if they still teach the student. Audit |
| Not checked | Whether a teacher is assigned now (C4), or whether the deadline has passed (C5) |
| Errors | `not_found`, `already_submitted`, `no_files`, `too_many_files`, `file_missing` |

**`save_evaluation(p_submission_id uuid, p_marks numeric, p_grade text, p_feedback text)`**

| | |
|---|---|
| Caller | Responsible teacher |
| Checks | `is_responsible`, after locking. Status is `submitted`. Marks in range, if given |
| Effects | Inserts or updates the unpublished `evaluations` row. No notification and no status change |
| Errors | `not_found`, `wrong_state`, `marks_range`, `grade_length` |

**`publish_evaluation(p_submission_id uuid, p_marks numeric, p_grade text, p_feedback text)`**

| | |
|---|---|
| Caller | Responsible teacher |
| Checks | `is_responsible`, after locking. Status is `submitted` or `evaluated`. Marks given, from 0 to `max_marks`. Grade at most 10 characters |
| Effects, first time | Saves the evaluation, sets `published_at = now()` and status `evaluated`, notifies the student. Audit |
| Effects, correction | Updates the values, keeps `published_at` and sets `corrected_at = now()`. Audit entry with old and new values. No notification. Same values: no change, and `corrected_at` stays |
| Errors | `not_found`, `wrong_state`, `marks_required`, `marks_range`, `grade_length` |

**`return_submission(p_submission_id uuid, p_feedback text, p_revised_deadline timestamptz)` → new version number**

| | |
|---|---|
| Caller | Responsible teacher |
| Checks | `is_responsible`, after locking. Status is `submitted`. Comments not blank. `p_revised_deadline > now()` |
| Effects | Saves the comments and deadline in `evaluations`, clears any saved marks and grade, sets `published_at`. Sets the version to `resubmit`. Moves `homework_recipients.due_at`. Inserts the next version as an empty draft with that `due_at`. Notifies the student. Audit |
| Errors | `not_found`, `wrong_state`, `feedback_required`, `deadline_past` |

**`hide_message(p_message_id uuid, p_reason text)`**

| | |
|---|---|
| Caller | Admin |
| Checks | Message exists. Reason not blank |
| Effects | Writes the original body, attachment path, sender and time to `audit_log`. Sets `hidden_at`, `hidden_by` and `hidden_reason`. Sets any open flag to `hidden`. A trigger sends `message_hidden` (section 8.1). Already hidden: no change |
| Errors | `not_found`, `reason_required` |

**`transfer_student(p_student_id uuid, p_subject_id uuid, p_to_teacher_id uuid, p_move_open boolean)` → counts moved and left without a teacher**

| | |
|---|---|
| Caller | Admin |
| Checks | Student not deactivated. New teacher is an active teacher and isn't already the student's only teacher for the subject |
| Effects | Locks the student's recipient rows for the subject. Ends current direct assignments for that student and subject. Inserts a direct assignment for the new teacher, which also overrides any class teacher (section 4). If `p_move_open`, sets `homework_recipients.teacher_id` to the new teacher wherever the latest version isn't `evaluated`. Audit. Profile access follows from `is_pair`. The old chat closes at the end of the transaction if the two share no other subject (section 4.2) |
| Errors | `not_found`, `already_assigned`, `teacher_inactive` |

### 7.2 Other functions people call

| Function | Caller | What it does | Errors besides `not_found` |
|---|---|---|---|
| `my_account()` | Anyone signed in, whatever their status or password flag | Returns only the caller's own role, names, status and `must_change_password`. It lets the app explain a suspended account or ask for a new password | – |
| `admin_user_flags()` | Admin | Returns `must_change_password` and `email_deliverable` per user | – |
| `set_user_status(user, status, reason)` | Admin | Changes another user's status. Audit. Turning an account back on ends its old sessions, so the person signs in again. The login is not banned in Auth, because Auth would then reveal it to anyone (F3 in `decisions.md`) | `not_allowed` (self, or the last admin for whom `may_act` is true). Locks the admin rows first, so two admins can't suspend each other at once |
| `set_guardian_consent(student, given, method, language, opt_in)` | Admin | Records or withdraws consent with DB time. Withdrawing turns opt-in off | `phone_required` |
| `move_student(student, to_section, roll_number, move_open)` | Admin | Ends the current class membership and starts the new one. A null section only ends it. Also used for first placement. With `move_open`, each open homework whose teacher no longer teaches the student goes to the teacher who now teaches that subject, if there is exactly one; otherwise it is left and counted. Direct assignments stay | `same_section`, `section_archived`, `roll_number_taken` |
| `replace_teacher(assignment, to_teacher, move_open)` | Admin | Ends an assignment and creates the same one for the new teacher. With `move_open`, open homework the old teacher can no longer handle goes to the new one | `already_assigned`, `teacher_inactive` |
| `reassign_homework(homework, students[], to_teacher)` | Admin | Sets the responsible teacher. The teacher must teach each student the subject now | `not_assigned` |
| `needs_teacher()` | Admin | Lists recipients who aren't deactivated, whose latest version isn't `evaluated`, and whose responsible teacher isn't active or no longer teaches them the subject (C41) | – |
| `open_conversation(other_user)` | Teacher, student | Returns the pair's open conversation, creating an empty one if there is none. Closed ones are never reopened | – |
| `removed_messages(conversation)` | Pair, `in_chat` | Returns the id, sender and time of hidden messages, never their text | – |
| `my_flagged_messages(conversation)` | Pair, `in_chat` | Returns the ids of the caller's **own** flagged messages, for the note to the sender | – |
| `review_flag(message)` | Admin | Marks a flag as cleared | `already_reviewed` |
| `prepare_upload(kind, parent_id, mime, size)` | Teacher, student | Checks that the caller may add this file to this draft homework, draft submission or conversation, within limits and rate. Returns bucket and path | `wrong_state`, `file_type`, `file_too_large`, `too_many_files`, `rate_limited`, `upload_limit` |
| `count_file_check()` | Any active user | Counts one file check. The server calls it as the user before it reads an uploaded file. At most 60 in 10 minutes | `rate_limited` |
| `get_upload_limits()` | Any active user | Returns size, count and types | – |
| `log_admin_event(action, target_user, details)` | Admin | Writes an audit entry for two actions the database can't see: `user.invite_sent` and `report.exported`. Section 9 lists what `details` may hold | `bad_action` (any other action, key or kind of value) |
| `report_homework_status`, `report_late`, `report_performance`, `report_teacher_evaluation`, `report_activity` (from, to, class, subject, teacher) | Admin | The five reports. The screen and the CSV call the same function | – |
| `erase_content(kind, id, reason)` | Admin | Section 9 | `reason_required` |

Direct table writes under RLS, with audit triggers: admin on classes, sections, subjects, names, contacts, new assignments, ending assignments, and settings; teacher on own draft homework, targets and groups; student on reordering and deleting own draft files; pair on inserting text messages; owner on `notifications.read_at`.

### 7.3 Server-only functions

Run only with the secret key. Those that act for a person take that person's id and check their rights in the database again.

| Function | Called by | Effect |
|---|---|---|
| `create_user_records(actor, user, role, names, contacts, email_deliverable, must_change_password)` | Accounts | Inserts the profile and, for a student, the contacts. Audit, with the role and the actor, also for a new admin (C21). If it fails, the server deletes the new login. If that fails too, the login has no profile and so no access |
| `require_password_change(actor, user, email_deliverable)` | Accounts | Sets `must_change_password`. Audit: temporary password set. The server calls it **before** it sets the temporary password in Auth, so there is no moment when that password gives access |
| `clear_must_change_password(user)` | Accounts | Run after the server has set a password that the user chose. If it fails, the user is asked again |
| `approve_email_change(actor, user, new_email)` | Accounts | Section 7.4 |
| `attach_homework_pdf(user, homework, path, object_id, size)` | Files | Links the PDF to a draft. A replaced PDF is left for the sweep (C43) |
| `attach_submission_file(user, submission, path, object_id, mime, size)` | Files | Adds a row to a draft, in the next position |
| `send_attachment(user, conversation, message, body, path, object_id, mime, size)` | Files | Inserts a message with a checked file, under the same conditions as a text message. The same message id sent again by the same sender to the same conversation reports success and stores nothing |
| `unlinked_files(limit)` | Sweep | Returns bucket and path of objects to delete (section 5.2) |
| `claim_alert(alert)`, `record_alert_result(alert, outcome, …)`, `apply_alert_status(meta_id, status, at, error)`, `stuck_alerts()` | WhatsApp worker, webhook, sweep | Section 8.4 |
| `create_deadline_reminders()` | Jobs | Section 8.3 |

The three file functions can raise `not_found`, `wrong_state`, `file_changed` and `file_missing`, plus `too_many_files` for answers and `rate_limited` for chat.

### 7.4 Login email and password changes

Supabase Auth lets a signed-in user ask to change their own email, outside our policies. The Auth server uses one database role for that call and for our server's admin call, so a trigger can't tell them apart by role. An approval row tells them apart instead (C33).

1. The server calls `approve_email_change` with the admin's id. It checks that the actor is an admin who can act, and writes `private.approved_email_changes`, valid for 5 minutes.
2. The server then changes the email through the Auth admin API, already confirmed.
3. A `before update` trigger on `auth.users` looks at `email` and `email_change` (the pending address). It also refuses any non-empty `phone` or `phone_change`, because nobody signs in by phone (C46). If either email field changes to a new, non-empty value, it needs an unexpired approval for that user and exactly that address. Otherwise it raises `email_change_refused` and the whole update fails. Clearing a pending change is always allowed.
4. When `email` itself changes, the trigger uses up the approval, copies the address to `student_contacts` (students), sets `email_deliverable` to true, and writes the audit entry with the approving admin and no address.

When the email does change, the same trigger ends every session of that login, so nobody stays signed in under the old address.

**Passwords work the same way.** Auth lets anyone with a live session set a new password without the old one (K5). So the trigger also refuses a password change that has no row in `private.approved_password_changes`, unless the login had no password yet. The server calls `approve_password_change(user)` first. Only `service_role` can run it. It ends every session of that user, and the approval lasts one minute and works once. `setPassword()` in `src/features/auth/set-password.ts` is the only code that sets a password.

The trigger acts only on updates, so creating accounts isn't affected.

**Proven in Phase 1** against the local Auth server (`tests/api/auth.test.ts`). What Auth still tells people about taken addresses is recorded under "Accepted risks" in `docs/decisions.md`. The same tests must pass on the hosted project.

**Counts.** PostgREST can return the query planner's row estimate, and the planner ignores RLS, so an estimate can reveal whether a private value exists. `private.check_request()` runs before every API request and refuses `planned` and `estimated` counts. Statistics are also turned off on the private columns.

---

## 8. Realtime, notifications, reminders, alerts

### 8.1 Chat

- **Topics:** `conversation:{id}` and `user:{user_id}`, both private. Only the two people for whom `in_chat` is true may join a conversation, and only that user may join their own `user:` topic. Admins don't join conversations; the moderation screen fetches. No client may send on either; only the database broadcasts.
- **Who gets events (C30):** the triggers check again for every event. They send to a conversation only if it is open, the two are a pair, and `may_act` is true for both. They send to `user:{user_id}` only if `may_act` is true for that user. This matters because Supabase caches a channel's permission until the token is refreshed, so a person who has just lost access may still be connected.
- **Send:** the client inserts the row with its own uuid. Triggers then check the rate (20 a minute), run the contact check, update `last_message_at`, add a notification, and broadcast `{ message_id }` as `message_created`.
- **Receive:** the client fetches that id through RLS. On connecting or reconnecting, it fetches everything after the last message it holds, so a lost event loses nothing.
- **Hide:** `message_hidden` with the message id goes to the `user:` topic of each of the two people who still has the chat and can act, not to the conversation. Otherwise a teacher whose student is suspended, a likely moment for hiding messages, would keep the text on screen. Clients drop the text and show "Message removed".
- **After a transfer or suspension:** an open tab receives nothing more. Every fetch returns nothing and every send is refused. The app then closes the channel.
- **If a broadcast fails,** the message is still stored.

**Contact check:** a trigger on `messages` tests the text against R11.3–R11.6 and writes `message_flags`. It runs for every insert, so no client can skip it. It can't join up a number split over several messages, or read text in files. Homework instructions and comments aren't checked.

### 8.2 Notifications

Triggers create them in the same transaction as the event. `on conflict (user_id, dedupe_key) do nothing` makes each one happen once.

| Type | Fired by | To | `dedupe_key` |
|---|---|---|---|
| `new_homework` | Insert into `homework_recipients` | Student | `homework:{homework_id}` |
| `submission_received` | Version becomes `submitted` | Responsible teacher, if they still teach the student | `submission:{submission_id}` |
| `evaluated` | Version becomes `evaluated` | Student | `evaluated:{submission_id}` |
| `resubmission_requested` | Version becomes `resubmit` | Student | `returned:{submission_id}` |
| `new_message` | Insert into `messages`, unless an unread one exists for the conversation | The other person | `message:{message_id}` |
| `deadline_reminder` | Job | Student | `reminder:{homework_id}:{version}` |

Each insert also sends `notification_created` with an id to the user's `user:` topic, if `may_act` is true for them, and the app refreshes its unread count. The count also refreshes when the app regains focus.

### 8.3 Deadline reminders

A schedule runs `create_deadline_reminders()` every hour. It picks recipients whose status is active, whose `due_at` is within the next 24 hours, and whose latest version isn't `submitted` or `evaluated`. (No version yet counts as version 1.) It skips a homework published, or a version returned, less than 24 hours before its deadline. Reminders are in the app only, not on WhatsApp (C16). Running the job twice adds nothing.

### 8.4 WhatsApp queue, webhook and sweep

```mermaid
stateDiagram-v2
    [*] --> queued: publish_homework
    queued --> queued: passing failure (attempts + 1)
    queued --> sent: Meta accepted it
    queued --> failed: permanent error, 5 attempts, or no longer allowed
    sent --> delivered: webhook
    sent --> read: webhook
    sent --> failed: webhook
    delivered --> read: webhook
    read --> [*]
    failed --> [*]
```

**Publish.** The row in `whatsapp_log` is written in the publish transaction, only if `settings.alert_channel` isn't `off` and the student qualifies. WhatsApp needs a valid guardian phone, opt-in, consent and no withdrawal. Email needs guardian consent, no withdrawal, and `email_deliverable`.

**Worker.** Each queue job holds one alert id.

1. `claim_alert` locks the row. It returns nothing if the alert isn't `queued` or another worker's claim is still running. It checks consent, student status, deadline and channel again; if one fails, it marks the alert `failed` with `consent_withdrawn`, `student_inactive`, `deadline_past` or `channel_off`. Otherwise it adds 1 to `attempts`, claims the row for 2 minutes, and returns what the message needs, including the phone or email.
2. The worker makes one call to Meta (or the email sender), with a 20-second limit.
3. `record_alert_result` saves `sent` with Meta's id, or `failed` for a permanent error. For a passing error it leaves the alert `queued`, releases the claim, and the job goes back to the queue with less than 10 minutes' delay. The fifth failure makes it `failed`.

If the worker dies after Meta accepts but before step 3, the alert is sent again. We accept a rare double message over a missed one (C25).

**Webhook.** It answers Meta's set-up check using the verify token. For events, it checks the signature on the raw body before parsing, and then handles each event by itself. `apply_alert_status` finds the row by `meta_message_id` and moves it only along the arrows above. An unknown id is counted and ignored. It replies 200 once the batch is processed.

**Sweep.** Every 5 minutes, `stuck_alerts()` returns alerts still `queued` whose claim (or creation) is more than 10 minutes old, and the job queues them again. One with 5 attempts becomes `failed` with `max_attempts`. The same job removes leftover files (section 5.2), expired email approvals and old rate rows.

**Privacy.** Phone numbers exist only in `student_contacts` and, briefly, in the worker's memory. Errors from Meta are reduced to a code before they are logged. The job and worker endpoints must refuse every caller except the platform. The link in the message is `{APP_URL}/homework/{homework_id}`; that route needs login and then sends each role to its own page.

**If Vercel's beta services cause trouble,** `pg_cron` can run the same functions. No table changes.

### 8.5 Reports

| Report | Rules that need stating |
|---|---|
| Homework status | Filters by `published_at`. Overdue follows section 6.3 |
| Late submissions | Every version with `is_late`, whatever its status now. Filters by `submitted_at` |
| Performance | `marks / max_marks × 100` of the latest evaluated version. Filters by `evaluations.published_at` |
| Teacher evaluation | Credits the teacher in `evaluations.teacher_id`. Waiting work counts for the responsible teacher |
| Activity | Last sign-in comes from Auth. The other counts use the date filter |

CSV: UTF-8 with a byte-order mark; text that starts with `=`, `+`, `-`, `@`, tab or carriage return gets a leading `'`; fields are quoted.

---

## 9. Audit and erasure

**Events logged** (by triggers or inside functions, so no client can skip them):

| Area | Events |
|---|---|
| Accounts | Created (with the role and who did it, admins included), name changed, status changed, login email changed (no address), invite sent, temporary password set |
| Contacts | Changed (field names only, no values), consent given, consent withdrawn |
| Allocation | Class, section or subject created, changed or archived; student placed or moved; assignment started or ended; transfer; homework reassigned |
| Homework and work | Published, submitted, evaluated, corrected (old and new values), returned |
| Chat | Message hidden (with the original), flag reviewed, conversation closed |
| System | Settings changed (old and new), report exported, content erased |

Passwords, links and tokens are never logged. Reading isn't logged.

**Events sent by the app (C34).** `log_admin_event` is the only way the app can add an entry itself. It sets the record type from the action and accepts only these keys. Anything else is refused with `bad_action` and nothing is written.

| Action | `target_user` | Keys allowed in `details` |
|---|---|---|
| `user.invite_sent` | Required, an existing profile | None |
| `report.exported` | Null | `report` (one of the five names), `from`, `to` (dates), `class_id`, `subject_id`, `teacher_id` (uuids) |

**Append-only:** no role, including the secret key's role, has update, delete or truncate on `audit_log`, and a trigger refuses them as well. `erase_content` is the single exception.

**Erasure (D5, P1).** `erase_content` takes a message or a submitted file. The server confirms that the caller is an admin, deletes the stored object, and then calls the function, so a failure half-way can simply be retried. The function:

1. Clears the text and attachment on the message and marks it hidden, or marks the file. Sets `erased_at`.
2. Removes the content from matching `audit_log` rows and sets their `erased_at`. The rows stay.
3. Adds one `content.erased` entry: who, when, which record and why.

Screens then show "Erased". Database backups still hold the content until they expire. Erasing everything about a person isn't built. It stays open for the client, with legal advice, before phase 4 (C42).

---

## 10. The six-step loop

```mermaid
sequenceDiagram
    autonumber
    actor T as Teacher
    actor S as Student
    participant A as App server
    participant D as Postgres
    participant F as Storage
    participant Q as Queue and worker
    participant M as Meta
    Note over T,D: 1 Upload
    T->>A: Save draft, add PDF
    A->>D: insert homework, prepare_upload
    A-->>T: upload link
    T->>F: upload PDF
    A->>F: run the file check
    A->>D: attach_homework_pdf
    Note over T,M: 2 Publish and alert
    T->>A: Publish
    A->>D: publish_homework
    D->>D: recipients, notifications, queued alerts
    A->>Q: alert ids
    Q->>D: claim_alert
    Q->>M: send template
    M-->>Q: accepted
    Q->>D: record_alert_result (sent)
    M-->>A: webhook (delivered, read)
    A->>D: apply_alert_status
    Note over S,F: 3 Student uploads
    S->>A: Open homework
    A->>D: start_submission, read row
    A-->>S: 60-second PDF link
    S->>F: upload photos, as in step 1
    A->>D: attach_submission_file
    Note over S,D: 4 Submit
    S->>A: Hand in
    A->>D: submit_submission
    D->>D: now(), is_late, lock, notify teacher
    D-->>S: submitted_at
    Note over T,D: 5 Evaluate
    T->>A: Open work
    A->>D: read files as the teacher
    A-->>T: 60-second links
    Note over T,S: 6 Result or resubmission
    alt Return
        T->>A: comments, new deadline
        A->>D: return_submission
        D-->>S: notification, version 2 open (back to 3)
    else Publish
        T->>A: marks, grade, comments
        A->>D: publish_evaluation
        D-->>S: notification, result visible
    end
```

---

## 11. How each product rule is enforced

| # | Rule | In the database | Also |
|---|---|---|---|
| 1 | Teachers: only students assigned now | `teaches`, `is_pair`, `in_chat` and `is_responsible` in every teacher policy and function, worked out live from `teacher_assignments` and `class_members`. Ended assignments and closed chats aren't readable | Checked again after locking, so a transfer can't be raced. No direct Storage access. Live events are checked one by one |
| 2 | Teachers never see contact details | Contacts are only in `student_contacts` (admin only) and Auth. Column grants on `profiles`. No phone or email in `whatsapp_log`, notification payloads or audit values; `log_admin_event` takes ids and filters only. Errors are codes without data | Location data dropped from photos in the browser and refused by the server; file names not stored; exports are admin only and hold no contacts. Not covered: location inside a PDF, and contact details typed into chat, which are flagged but not blocked |
| 3 | Only admins create accounts | A login with no `profiles` row has no access. Profiles are created only by `create_user_records`. A temporary password gives no access until it is changed. Users can't change their login email (section 7.4, to be proven) | Sign-up, anonymous and social login turned off in Supabase Auth; no sign-up page |
| 4 | A submitted version is locked | Triggers on `submissions` and `submission_files`. One open version per student and homework. The next version comes only from `return_submission` | No overwriting in Storage; late uploads can't be attached; the object id ties a link to the file that was checked; no file is deleted because of a path from the browser |
| 5 | Time from the database | `submitted_at = now()` in `submit_submission`. No time argument, and no write access to the column | The screen shows the time that came back |
| 6 | Only admins hide or delete messages | No update or delete rights on `messages`. `hide_message` checks `is_admin` and writes the original to `audit_log` in the same step | `audit_log` is append-only. Erasure is the single, recorded exception (C14) |
| 7 | Files never public | Private buckets, and no Storage policies for users. The file's row must be readable first | Links last 60 seconds and are never logged or cached by the app. Files have a cache time of 0, to be tested on the hosted project |
| 8 | Suspension works at once | `is_active()` comes first in every policy and function, and reads the table, not the token. Triggers send no live events to someone who can't act | No second layer in Auth (F3). A link already issued lives up to 60 seconds |

---

## 12. Choices made here

The plan left these open or contradicted itself. Each can be overruled; the last column says what that would mean. **Bold** marks the ones most worth the owner's time.

The lead accepted C1 to C28 as the working design on 13 Dec 2026, with changes to C1, C10, C11, C12 and C21, and added C29 to C42 after the attacks in `docs/rls-matrix.md`. The client hasn't seen them. This is the one list of choices.

| # | Question | Choice | Why | If you overrule it |
|---|---|---|---|---|
| **C1** | Can the app check files and issue truly short links with only the user's own access? | No. Users get no direct Storage access. A small server file module uses the secret key, after the database has approved the user. `PLAN.md` now lists it as the fourth allowed use | With normal read access, a user can make their own link with any lifetime, and can hand in a file that skipped the type check | Keep three uses and accept both gaps |
| **C2** | What if a student is taught Maths through their class, and only that student changes teacher? | A direct assignment for a subject replaces the class assignment for that student and subject. The cost: to give one student two Maths teachers at once, the admin must assign both directly | Otherwise the old teacher keeps access through the class, which breaks D4 | Students could change teacher only by moving section |
| **C3** | Whose is a homework after a transfer? | The author keeps the homework itself. Each student's copy has one responsible teacher. A transfer can move the open copies; finished ones stay with admins and the student. Another teacher of the same student can't see them | A class homework can't change hands because one student moved | Give the new teacher all past work. `reassign_homework` already allows it case by case |
| **C4** | What happens to a draft when the student is unassigned? | The student keeps it and can hand it in. If no teacher is responsible, admins see it under "needs a teacher" | The student shouldn't lose work | Freeze the work until an admin reassigns it |
| **C5** | Can late work be handed in? | Yes, with no cut-off. It is marked late for good | The PDF has a late status and a late report, so late work must exist | Add a cut-off date per homework |
| C6 | Group membership after a transfer? | The student drops out of the old teacher's groups at once, and returns if that teacher is assigned again. Each group is for one subject | Checked live, so nothing can be missed | Delete the membership for good |
| C7 | What does a student see between marking and publishing? | "Handed in", as before. Not even that marking has started | The plain reading of "reads once published" | Show "being marked" |
| C8 | A student joins the class after publishing? | They don't get earlier homework | The plan fixes the recipient list at publish | Add an "add student" action |
| **C9** | Can published homework be corrected, extended or withdrawn? | No. The teacher publishes a new one and explains in chat. The cost: a mistake stays on dashboards | Lateness and proof stay stable, and the author may no longer teach every recipient | Allow withdrawal, or later deadlines only |
| C10 | Suspended or deactivated? | A suspended student keeps their teachers, who still see the student and their work and can write in the chat; new homework skips the student. A deactivated student has left: teachers lose them at once. A suspended or deactivated **teacher** is out either way: students lose the chat until the teacher is active again (D-04). All of it can be undone with the same allocations and chats | The PDF names both but not the difference | Treat both the same |
| C11 | Can marks be corrected after publishing? | Yes, by the responsible teacher. Old values stay in the audit log. No new notification, but the student sees "Corrected on" with the date (D-12) | Typing mistakes will happen, and a silent change would look like a trick | Make results final, or notify again |
| **C12** | What happens to the chat when a pair ends, and if they are paired again? | It closes for good, for the student as well as the teacher (D-02, O-01). A new pairing starts an empty chat. Admins keep all of them. Suspension alone doesn't close it. The cost: a transfer made by mistake and undone doesn't bring the chat back | D4 says the history is for admins only. Families may not expect to lose it, so **confirm with the client along with D4** | Reopen the old chat when the pair returns |
| C13 | "Hide or delete" a message? | One action, hide. It can't be undone | Both look the same to the pair | Add an unhide action |
| **C14** | Rule 6 keeps every original in the audit log, but D5 says erasure leaves no content | Hiding keeps the original. Erasing is separate and admin only, and removes it from the audit log too. It is the only exception to rule 6 | `docs/decisions.md` outranks the plan. **Needs legal advice before phase 4** | No erasure in the first release |
| C15 | The plan's email fallback has no design | Same queue and log, sent to the student's login address. It also needs guardian consent | Reuses what exists | In-app only until WhatsApp is ready |
| C16 | When and where do reminders go? | Once, within 24 hours of the deadline, in the app only. This is a sixth notification type; the PDF lists five | The plan asks for a reminder job | Add the optional WhatsApp reminder template |
| C17 | What is the "teacher evaluation" report? | How much each teacher has marked, and how fast. It doesn't rate teachers | Closest to the data the app has | Ask the client what they meant |
| C18 | Nightly report snapshots (in the PDF)? | Dropped; reports are live | 500 students is small | Add a snapshot table later |
| C19 | Which "message templates" can an admin edit? | The template's name and language, not its words | Meta must approve the words | Keep a reference copy of the text in settings |
| C20 | What can users change on their own profile? | Only their password | A name field could carry a phone number to a teacher | Allow name changes with admin approval |
| C21 | Who makes admins? | The first is made at set-up. After that, any admin can create or suspend another, but never themselves or the last one who can act. The school should have two before launch. **Accepted risk (D-11):** someone who gets into one admin account can create another. It is in the audit log, but nobody is told in the first release | A school can't wait for a developer when its admin leaves | Notify every admin, or require a second one to approve |
| C22 | Must every class have sections? | Yes, at least one ("A") before students can be placed | One rule instead of two | Allow a class without sections |
| C23 | Who can see that a message was flagged? | Admins, and the sender as a short note. Never the other person, so the flag is in its own table | Matches `docs/copy/ui-copy.md` | Show it to admins only |
| C24 | Keep original file names? | No | They can hold names and phone numbers | Show them to the student only |
| C25 | An alert is interrupted at the moment of sending? | It may be sent twice | Better than never | Mark it failed instead |
| C26 | Must homework have a PDF and marks? | Yes: one PDF and a maximum mark to publish, and marks to publish a result | D3, and the PDF's "one PDF" | Allow homework without marks |
| C27 | Can students see their own contact record? | No, admin only | The PDF says admin only | Let students read their own |
| C28 | Tell apart two students with the same name? | Optional roll number, unique in a section | Not in the PDF or the plan, but the wireframes use it | Leave it out of both |
| C29 | Can someone use the app with a temporary password? (D-01) | No. The database gives nothing until it is changed, except the person's own account status. The teacher or student still counts as assigned and still gets homework | A temporary password is said aloud, and calling Supabase directly would skip the app's page | Rely on the app's page alone |
| C30 | Who gets live events? (D-03) | Only people who can act, checked for every event. Admins don't join chats; their screen fetches. `message_hidden` goes to each person's own channel | Supabase keeps an open channel alive after access ends | Accept ids leaking until the token expires |
| **C31** | Can a link outlive its 60 seconds through a cache? (D-05) | Files are uploaded with a cache time of 0, and the server refuses more than 60 seconds. **Not proven until tested on the hosted project, at Gates 2 and 4** | Supabase's CDN may serve a cached copy after the link has expired | Accept up to an hour |
| C32 | A photo that still holds its location? (D-06) | The server refuses it. Photos inside a PDF aren't checked | It would give a teacher the student's home address | Strip it on the server instead, which needs an image library |
| C33 | Can users change their own login email? (D-07) | No. A trigger refuses any change the server didn't approve first. It can't stop Auth from saying that an address is taken | The school would lose track of the account | Allow it and copy the new address |
| C34 | What may the app write in the audit log? (D-08) | Two actions, with ids and report filters only | Free text could store an email that nobody can remove | – |
| C35 | How do we know the linked file is the one checked? (D-09) | The object's id is compared while linking. And the server never deletes a file because of a path sent by the browser | Closes a swap between check and link. The second part stops a student from deleting a locked file | – |
| C36 | Can teachers see their ended assignments? (D-10) | No | Rule 1: only students assigned now | Show them without the student |
| C37 | What happens to uploads that were never linked? (D-13) | Deleted after 24 hours. A file must be linked within 12 hours of upload | Nobody could find them to erase them | Keep them |
| C38 | Is the server's answer the same for every refusal? | Functions give `not_found` for "missing" and "not allowed" alike, as `P0001`. Archiving something in use gives `in_use` | Ids can't be probed | – |
| C39 | Who can see and change the school's structure? (O-02 to O-05) | Students see no groups or classmates. Admins read groups and draft homework but don't change them. People read only the classes, sections and subjects that apply to them. Admins archive and never delete | The stricter reading of each | Open them one by one |
| C40 | What can people still see of each other? (O-06, O-07) | An author keeps the homework text they wrote after a student leaves; if it names the student, they still see the name. A teacher sees that a student is suspended | The text is the author's own. **Confirm O-06 with the client along with D4** | Hide the homework once nobody in it is theirs |
| C41 | Does "needs a teacher" list students who have left? (O-08) | No | It would fill up with old names | List them |
| **C42** | How is everything about one student erased? (O-09) | **Open.** Only single messages and files can be erased | D5 needs the client and legal advice, before phase 4 | – |
| C43 | When is a removed or replaced file deleted? (O-10) | Only by the sweep, more than 24 hours after upload. Erasure (section 9) is the one exception | Deleting at once would free the path while the 2-hour upload link still works, and an unchecked file could take its place | – |
| C44 | Does a token still work after its session has ended? (O-11) | No. Every query checks that the session exists. The change-password page also checks with `getUser()` and asks for the temporary password | Otherwise an old token starts working again once the real user has chosen a new password. Signing out also takes effect at once | Rely on short token lifetimes |
| C45 | Can a photo carry data after its end? (O-12) | No. It is refused with `photo_location` | Some phones put a video with its own location there | Accept the risk |
| C46 | Can a user put a phone number on their login? (O-13) | No. The trigger refuses it | It would sit outside `student_contacts` | – |
| C47 | Can an admin act as someone else by setting a temporary password? (O-14) | Yes. Accepted for the first release, like C21. The log shows who set it, and the person can no longer sign in with their old password | Admins need it for students whose address can't receive mail | Allow it only for those students |
| C48 | Can an upload link change a file that is already linked? | No. The server moves each upload to a new name before checking it, and the database links only such names | Found by the Phase 2 review: a resumable upload replaces the file even with overwriting off, and keeps the object's id, so a handed-in answer could be changed for up to 2 hours (rule 4). Comparing versions instead would not protect the file after it is linked | – |
