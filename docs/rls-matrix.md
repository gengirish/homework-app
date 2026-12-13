# Permission matrix

Task 0.3. Draft for Gate 0, written 13 Dec 2026. Every permission in the app, for the person who writes the policies and for the separate agent who writes the tests. Neither needs the other's work.

`docs/decisions.md`, `PLAN.md` and the PDF build plan are the sources, in that order. Names and behaviour follow `.kiro/specs/homework-app/design.md`, including its choices C1 to C28. This document decides who can do what. Where I think `design.md` leaves a gap, the matrix still follows it, and section 10 describes the gap.

| Section | What it holds |
|---|---|
| 1 | How to read a cell, and what a refusal looks like |
| 2 | The seven roles |
| 3 | The conditions used in the cells |
| 4 | Tables and storage buckets |
| 5 | Database functions |
| 6 | Realtime channels |
| 7 | Cases that depend on time |
| 8 | Leak checks |
| 9 | Settings the matrix depends on |
| 10 | Where this disagrees with design.md |
| 11 | Open points |
| 12 | Supabase facts, checked and unchecked |

## 1. How to read this

**Cells** hold one of four values.

| Value | Meaning |
|---|---|
| no | Always refused |
| yes | Allowed for every row |
| yes: condition | Allowed only for rows that meet the condition. Where it says "columns ... only", writing any other column is refused |
| function only: name | Refused directly. Possible only through that function, under its conditions in section 5. `[server]` after a name means that only the server can run it, for that person, after the function has checked their rights |

**IDs.** In section 4, ids ending in 01 to 04 are select, insert, update and delete, so `M-submissions-03` is updating a submission. Ids from 05 up are rules about columns and behaviour. Add the role code for one cell, for example `M-submissions-03/OT`. Ids are stable: after Gate 0, never renumber, only add.

| Code | AD | AT | OT | OS | XS | SU | AN |
|---|---|---|---|---|---|---|---|
| Role | Admin | Assigned teacher | Other teacher | Owner student | Other student | Suspended or deactivated | Signed out |

**Conditions** are written for the row being tested. Column names without a prefix belong to that row.

**What a refusal looks like.** Under each table, "Granted" lists the operations that `authenticated` has a grant for. That decides which refusal to expect.

| ID | Situation | Expected result |
|---|---|---|
| M-refusal-01 | Signed out, any table in `public` or `private` | Error `42501`. `anon` has no grants |
| M-refusal-02 | Signed in, operation **not** granted on the table | Error `42501` |
| M-refusal-03 | Signed in, operation granted, row not allowed: select, update or delete | No error and zero rows. After an update or delete, the test must also check as a superuser that the row is unchanged |
| M-refusal-04 | Signed in, insert granted, row not allowed | Error `42501` |
| M-refusal-05 | Signed in, update granted, but the changed row would break the condition | Error `42501` |
| M-refusal-06 | Signed in, reading or writing a column that isn't granted | Error `42501` |
| M-refusal-07 | Function the caller has no EXECUTE grant for | Error `42501` |
| M-refusal-08 | Function the caller may execute, but the role, the assignment, the status or the target is wrong | Error `P0001` with the message `not_found`, and no detail or hint. The answer is identical whether the target is missing or only forbidden |
| M-refusal-09 | Function the caller is allowed to use, but the record is in the wrong state | Error `P0001` whose message is a code from section 5, such as `already_submitted`. It holds no id, name or contact detail |
| M-refusal-10 | Tables managed by Supabase (`storage.objects`, `realtime.messages`) | They keep Supabase's own grants, so refused selects and updates give zero rows and refused inserts give `42501`, also when signed out |

Through the API, `42501` arrives as HTTP 403 when signed in and 401 when signed out. `P0001` arrives as 400, and `23503` and `23505` as 409. `design.md` names the codes but not the SQLSTATE, so `P0001` is set here.

## 2. Roles

Role and status are read from `profiles` on every request. They are never read from the token or from `user_metadata`.

| Role | Exact definition |
|---|---|
| Admin | `is_admin()`: role `admin` and status `active`. The role applies to the whole school |
| Assigned teacher | An active teacher who, **for this row**, meets the condition in "Here" above the table. For work on a homework (recipients, submissions, files, evaluations) that means `is_responsible(homework, student)`: they handle this student's work **and** teach this student the homework's subject now. For profiles, class membership and chat it means `is_pair(teacher, student)`: any subject |
| Other teacher | Any other active teacher. Test at least these four: one who teaches the student nothing; one who teaches the student a different subject only; one who teaches the same subject but isn't responsible for this homework; the old teacher after a transfer |
| Owner student | An active student whom the row is about: their own row, or a homework they were given |
| Other student | Any other active student, including a classmate in the same section |
| Suspended or deactivated | Anyone whose `is_active()` is false, whatever their role, with a token that hasn't expired. Test a suspended admin, a suspended teacher who still has assignments, and a suspended student with their own work, then the same three deactivated. It also covers a token whose user has no profile. This column is about what **they** can do. Section 7 covers what others can still see of them |
| Signed out | A request with only the publishable key (role `anon`) |

**Where "assigned" depends on the subject:** a teacher who teaches Riya maths and science, and loses maths, loses her maths work at once. They keep her profile, her class membership rows and the chat, because they still teach her science.

**The server with the secret key** (`service_role`) bypasses these policies, so it isn't a column. `design.md` section 5.3 lists the four places that may use it: accounts, WhatsApp, scheduled jobs and files. It can't change `audit_log`.

**Fixtures the tests need** beyond the seed in task 1.2: a second subject, so one teacher can teach a student something else; two teachers of the same subject; a direct assignment that overrides a class assignment; a student with two versions; a homework moved to a new teacher; a hidden message and a flagged one; and a suspended and a deactivated user of each role.

## 3. Conditions

**Helper functions**, from `design.md` section 4. They are in the `private` schema, run with their owner's rights and an empty `search_path`, and return only true or false.

| Function | True when |
|---|---|
| `is_active()` | The caller's `profiles.status` is `active`, read from the table each time |
| `is_admin()` | The caller is active and an admin |
| `teaches_as(teacher, student, subject)` | The teacher is active and the student isn't deactivated, and: if the student has any current **direct** assignment for this subject, one of those is this teacher's; otherwise this teacher has a current assignment for this subject on the student's current class, for the whole class or for the student's section |
| `teaches(student, subject)` | The caller is a teacher, and `teaches_as(uid(), student, subject)` |
| `is_pair(teacher, student)` | `teaches_as(teacher, student, subject)` for at least one subject |
| `is_responsible(homework, student)` | `homework_recipients.teacher_id` is the caller for this homework and student, and `teaches(student, homework.subject_id)` |

**Shorthand.** These keep the cells short. They aren't names in `design.md`, and the policies may express them in any way that gives the same answer. `uid()` is `auth.uid()`.

| Shorthand | True when |
|---|---|
| `is_teacher()`, `is_student()` | `is_active()`, and the caller has that role |
| `teaches_subject(subject)` | `is_teacher()`, and the caller has a current assignment for this subject |
| `covers_me(assignment)` | `is_student()`, and this is a current assignment that makes `teaches_as(its teacher, uid(), its subject)` true |
| `sees_class(class)` | `is_teacher()`, and the caller has a current assignment to the class, to one of its sections, or directly to a student who is in it now |
| `sees_section(section)` | `is_teacher()`, and the caller has a current assignment to the section, to its whole class, or directly to a student who is in it now |
| `may_target(subject, class, section, group, student)` | `is_teacher()` and, for the one that is set: **class or section:** `teaches(s, subject)` for at least one student `s` who is in it now. **Group:** the caller owns it and its subject is this subject. **Student:** `teaches(student, subject)` |
| `is_recipient(homework)` | `is_student()`, the homework is published, and a `homework_recipients` row exists for it and `uid()` |
| `sees_homework(homework)` | `is_teacher()`, and the caller is its author or `is_responsible(homework, s)` for at least one student `s` |
| `in_chat(conversation)` | `is_active()`, the caller is the conversation's teacher or student, and `is_pair(teacher_id, student_id)` |

**Every policy** checks `is_active()` first, also where a condition below shows only `uid()`. Every table in `public` has row-level security on, and a table that isn't in this document gives no access to anyone.

## 4. Tables and storage buckets

Values used: role `admin`, `teacher`, `student`; user status `active`, `suspended`, `deactivated`; homework status `draft`, `published`; submission status `draft`, `submitted`, `evaluated`, `resubmit`; alert status `queued`, `sent`, `delivered`, `read`, `failed`; flag outcome `cleared`, `hidden`.

`PLAN.md` section 3 adds `groups`, `group_members` and `homework_recipients` to the PDF's model. `design.md` adds `message_flags` and `private.rate_events`.

### profiles

Columns: `id`, `role`, `full_name`, `first_name`, `status`, `must_change_password`, `email_deliverable`, `created_at`, `updated_at`.

Here, the row is one person's profile. For a student's row, "assigned teacher" is in a pair with that student (any subject) and "owner student" is that student. The "owner student" cell also covers the student reading the profile of a teacher who teaches them.

| ID | Operation | Admin | Assigned teacher | Other teacher | Owner student | Other student | Suspended or deactivated | Signed out |
|---|---|---|---|---|---|---|---|---|
| M-profiles-01 | select | yes | yes: `id = uid() or is_pair(uid(), id)` | yes: `id = uid()` | yes: `id = uid() or is_pair(id, uid())` | yes: `id = uid()` | no | no |
| M-profiles-02 | insert | function only: create_user_records [server] | no | no | no | no | no | no |
| M-profiles-03 | update | yes: any row, columns `full_name, first_name` only (`status` is function only: set_user_status) | no | no | no | no | no | no |
| M-profiles-04 | delete | no | no | no | no | no | no | no |

Granted to `authenticated`: select, update.

- **M-profiles-05** `authenticated` has SELECT on `id, role, full_name, first_name, status` only. Selecting `must_change_password` or `email_deliverable`, or `select *`, fails with `42501` for everyone. Admins read those two with `admin_user_flags`, and each user reads their own password flag with `my_account`.
- **M-profiles-06** `authenticated` has UPDATE on `full_name, first_name` only. Updating `role`, `status`, `id` or a flag directly fails with `42501` for everyone, admins included.
- **M-profiles-07** `role` never changes after the row is created.
- **M-profiles-08** The table has no phone, email, address or guardian column. A test checks the exact column list, so adding one fails the suite.
- **M-profiles-09** Teachers and students can't read the profiles of classmates, other teachers or admins. Names are never copied from anything the user can edit, such as `user_metadata`.
- **M-profiles-10** `must_change_password` becomes false only through `clear_must_change_password [server]`, which the server runs after it has changed the password.

### student_contacts

Columns: `student_id`, `email`, `phone`, `address`, `guardian_name`, `guardian_phone`, `whatsapp_opt_in`, `guardian_consent_at`, `consent_method`, `consent_language`, `consent_recorded_by`, `consent_withdrawn_at`, `created_at`, `updated_at`.

Here, the row belongs to one student. WhatsApp alerts use `guardian_phone` (D6).

| ID | Operation | Admin | Assigned teacher | Other teacher | Owner student | Other student | Suspended or deactivated | Signed out |
|---|---|---|---|---|---|---|---|---|
| M-student_contacts-01 | select | yes | no | no | no | no | no | no |
| M-student_contacts-02 | insert | function only: create_user_records [server] | no | no | no | no | no | no |
| M-student_contacts-03 | update | yes: columns `phone, address, guardian_name, guardian_phone` only (consent columns are function only: set_guardian_consent) | no | no | no | no | no | no |
| M-student_contacts-04 | delete | no | no | no | no | no | no | no |

Granted to `authenticated`: select, update.

- **M-student_contacts-05** The consent columns and `whatsapp_opt_in` change only through `set_guardian_consent`, which takes the time from the database.
- **M-student_contacts-06** `email` changes only through a trigger that copies the login email from `auth.users`.
- **M-student_contacts-07** The owner student can't read their own row: the PDF says "admin only".
- **M-student_contacts-08** Changes are audited by field name only. The values never reach `audit_log`.
- **M-student_contacts-09** There is no unique constraint on a phone or email column, because a violation message would repeat the value.

### classes

Columns: `id`, `name`, `academic_year`, `archived_at`, `created_at`, `updated_at`.

Here, "assigned teacher" has a current assignment to the class, to one of its sections, or directly to a student in it. "Owner student" is in the class now.

| ID | Operation | Admin | Assigned teacher | Other teacher | Owner student | Other student | Suspended or deactivated | Signed out |
|---|---|---|---|---|---|---|---|---|
| M-classes-01 | select | yes | yes: `sees_class(id)` | no | yes: `exists class_members m where m.class_id = id and m.student_id = uid() and m.ended_at is null` | no | no | no |
| M-classes-02 | insert | yes | no | no | no | no | no | no |
| M-classes-03 | update | yes | no | no | no | no | no | no |
| M-classes-04 | delete | no | no | no | no | no | no | no |

Granted to `authenticated`: select, insert, update.

- **M-classes-05** Admins can change `name`, `academic_year` and `archived_at`. Nobody else can change any column.
- **M-classes-06** Archiving replaces deleting. A trigger refuses to archive a class that has current members or assignments (`P0001`, `in_use`; the code is set here, because `design.md` gives none).

### sections

Columns: `id`, `class_id`, `name`, `archived_at`, `created_at`, `updated_at`.

Here, "assigned teacher" has a current assignment to the section, to its whole class, or directly to a student in it. "Owner student" is in the section now.

| ID | Operation | Admin | Assigned teacher | Other teacher | Owner student | Other student | Suspended or deactivated | Signed out |
|---|---|---|---|---|---|---|---|---|
| M-sections-01 | select | yes | yes: `sees_section(id)` | no | yes: `exists class_members m where m.section_id = id and m.student_id = uid() and m.ended_at is null` | no | no | no |
| M-sections-02 | insert | yes | no | no | no | no | no | no |
| M-sections-03 | update | yes: columns `name, archived_at` only | no | no | no | no | no | no |
| M-sections-04 | delete | no | no | no | no | no | no | no |

Granted to `authenticated`: select, insert, update.

- **M-sections-05** Admins can change `name` and `archived_at`. `class_id` is fixed once set.
- **M-sections-06** Archiving works as in M-classes-06.

### subjects

Columns: `id`, `name`, `archived_at`, `created_at`, `updated_at`.

Here, "assigned teacher" holds a current assignment in the subject. "Owner student" is taught it now.

| ID | Operation | Admin | Assigned teacher | Other teacher | Owner student | Other student | Suspended or deactivated | Signed out |
|---|---|---|---|---|---|---|---|---|
| M-subjects-01 | select | yes | yes: `teaches_subject(id)`, or `exists homework h where h.subject_id = id and sees_homework(h.id)` | no | yes: `exists profiles t where teaches_as(t.id, uid(), id)`, or `exists homework h where h.subject_id = id and is_recipient(h.id)` | no | no | no |
| M-subjects-02 | insert | yes | no | no | no | no | no | no |
| M-subjects-03 | update | yes: columns `name, archived_at` only | no | no | no | no | no | no |
| M-subjects-04 | delete | no | no | no | no | no | no | no |

Granted to `authenticated`: select, insert, update.

- **M-subjects-05** Admins can change `name` and `archived_at`. Nobody else can change any column.
- **M-subjects-06** Archiving works as in M-classes-06.

### class_members

Columns: `id`, `student_id`, `class_id`, `section_id`, `roll_number`, `started_at`, `ended_at`, `created_by`, `created_at`.

Here, the row is one stay of one student in a section. A student has at most one current row.

| ID | Operation | Admin | Assigned teacher | Other teacher | Owner student | Other student | Suspended or deactivated | Signed out |
|---|---|---|---|---|---|---|---|---|
| M-class_members-01 | select | yes | yes: `is_pair(uid(), student_id)` | no | yes: `student_id = uid()` | no | no | no |
| M-class_members-02 | insert | function only: move_student | no | no | no | no | no | no |
| M-class_members-03 | update | function only: move_student | no | no | no | no | no | no |
| M-class_members-04 | delete | no | no | no | no | no | no | no |

Granted to `authenticated`: select.

- **M-class_members-05** Nobody can write any column directly. `move_student` ends one stay and starts the next.
- **M-class_members-06** A student sees only their own row, never a classmate's.
- **M-class_members-07** Every condition that uses `class_members` counts only rows with `ended_at` null.

### teacher_assignments

Columns: `id`, `teacher_id`, `subject_id`, `class_id`, `section_id`, `student_id`, `started_at`, `ended_at`, `created_by`, `created_at`.

Here, the row is one assignment, to a whole class (`class_id`), one section (`class_id` and `section_id`) or one student (`student_id`). This table and `class_members` decide every teacher rule.

| ID | Operation | Admin | Assigned teacher | Other teacher | Owner student | Other student | Suspended or deactivated | Signed out |
|---|---|---|---|---|---|---|---|---|
| M-teacher_assignments-01 | select | yes | yes: `teacher_id = uid()` | no | yes: `covers_me(id)` | no | no | no |
| M-teacher_assignments-02 | insert | yes: `teacher_id` has role `teacher` and `student_id`, if set, has role `student`; not columns `started_at, ended_at, created_by` | no | no | no | no | no | no |
| M-teacher_assignments-03 | update | yes: `ended_at is null` before the change; column `ended_at` only | no | no | no | no | no | no |
| M-teacher_assignments-04 | delete | no | no | no | no | no | no | no |

Granted to `authenticated`: select, insert, update.

- **M-teacher_assignments-05** Exactly one of `class_id` and `student_id` is set, and `section_id` only with `class_id`. Breaking this gives `23514`.
- **M-teacher_assignments-06** Only `ended_at` can change, and only once. A trigger replaces whatever value is sent with the database time.
- **M-teacher_assignments-07** A student sees only assignments that cover them now, never a row that names another student.
- **M-teacher_assignments-08** Every condition that uses `teacher_assignments` counts only rows with `ended_at` null. A teacher can still read their own ended rows (see D-10).

### groups

Columns: `id`, `teacher_id`, `subject_id`, `name`, `archived_at`, `created_at`, `updated_at`.

Here, "assigned teacher" means the teacher who owns the group (D2). Students never see groups, not even ones they are in, because a name may describe them.

| ID | Operation | Admin | Assigned teacher | Other teacher | Owner student | Other student | Suspended or deactivated | Signed out |
|---|---|---|---|---|---|---|---|---|
| M-groups-01 | select | yes | yes: `teacher_id = uid()` | no | no | no | no | no |
| M-groups-02 | insert | no | yes: `is_teacher() and teacher_id = uid() and teaches_subject(subject_id)`; columns `teacher_id, subject_id, name` only | no | no | no | no | no |
| M-groups-03 | update | no | yes: `teacher_id = uid()`; columns `name, archived_at` only | no | no | no | no | no |
| M-groups-04 | delete | no | yes: `teacher_id = uid()`, and no `homework_targets` row refers to it; otherwise error `23503` | no | no | no | no | no |

Granted to `authenticated`: select, insert, update, delete.

- **M-groups-05** `teacher_id` and `subject_id` are fixed once set.
- **M-groups-06** Admins can read groups but not change them (D2).

### group_members

Columns: `group_id`, `student_id`, `created_at`.

Here, "assigned teacher" owns the group and teaches the student the group's subject now. Below, `g` is the group.

| ID | Operation | Admin | Assigned teacher | Other teacher | Owner student | Other student | Suspended or deactivated | Signed out |
|---|---|---|---|---|---|---|---|---|
| M-group_members-01 | select | yes | yes: `g.teacher_id = uid() and teaches(student_id, g.subject_id)` | no | no | no | no | no |
| M-group_members-02 | insert | no | yes: `g.teacher_id = uid() and teaches(student_id, g.subject_id)` | no | no | no | no | no |
| M-group_members-03 | update | no | no | no | no | no | no | no |
| M-group_members-04 | delete | no | yes: `g.teacher_id = uid() and teaches(student_id, g.subject_id)` | no | no | no | no | no |

Granted to `authenticated`: select, insert, delete.

- **M-group_members-05** No column is ever updated.
- **M-group_members-06** When a student leaves the teacher, the row may stay in the table, but the teacher can't see it and `publish_homework` ignores it.

### homework

Columns: `id`, `teacher_id`, `subject_id`, `title`, `instructions`, `pdf_path`, `pdf_size`, `deadline`, `max_marks`, `status`, `published_at`, `created_at`, `updated_at`.

Here, "assigned teacher" is the author (`teacher_id`), or a teacher who is now responsible for at least one recipient. "Other teacher" includes one who teaches the same students and subject but is neither. "Owner student" is a recipient. The row holds the author's own words, so the author can still read it after their students leave.

| ID | Operation | Admin | Assigned teacher | Other teacher | Owner student | Other student | Suspended or deactivated | Signed out |
|---|---|---|---|---|---|---|---|---|
| M-homework-01 | select | yes | yes: `sees_homework(id)` | no | yes: `is_recipient(id)` | no | no | no |
| M-homework-02 | insert | no | yes: `is_teacher() and teacher_id = uid() and status = 'draft' and teaches_subject(subject_id)`; columns `teacher_id, subject_id, title, instructions, deadline, max_marks` only | no | no | no | no | no |
| M-homework-03 | update | no | yes: before and after the change `teacher_id = uid() and status = 'draft'`, and after it `teaches_subject(subject_id)`; columns `subject_id, title, instructions, deadline, max_marks` only | no | no | no | no | no |
| M-homework-04 | delete | no | yes: `teacher_id = uid() and status = 'draft'` | no | no | no | no | no |

Granted to `authenticated`: select, insert, update, delete.

- **M-homework-05** `pdf_path` and `pdf_size` change only through `attach_homework_pdf [server]`. `status` and `published_at` change only through `publish_homework`. `teacher_id` never changes.
- **M-homework-06** Once published, no column can be changed and the row can't be deleted, by anyone, admins included.
- **M-homework-07** A responsible teacher who isn't the author can read the row but never change it.
- **M-homework-08** Moving homework to a new teacher changes `homework_recipients.teacher_id`, not this table.

### homework_targets

Columns: `id`, `homework_id`, `class_id`, `section_id`, `group_id`, `student_id`, `created_at`.

Here, "assigned teacher" is the homework's author. Below, `h` is the homework.

| ID | Operation | Admin | Assigned teacher | Other teacher | Owner student | Other student | Suspended or deactivated | Signed out |
|---|---|---|---|---|---|---|---|---|
| M-homework_targets-01 | select | yes | yes: `h.teacher_id = uid() and (student_id is null or teaches(student_id, h.subject_id))` | no | no | no | no | no |
| M-homework_targets-02 | insert | no | yes: `h.teacher_id = uid() and h.status = 'draft'` and `may_target(h.subject_id, class_id, section_id, group_id, student_id)` | no | no | no | no | no |
| M-homework_targets-03 | update | no | no | no | no | no | no | no |
| M-homework_targets-04 | delete | no | yes: row is visible under M-homework_targets-01 and `h.status = 'draft'` | no | no | no | no | no |

Granted to `authenticated`: select, insert, delete.

- **M-homework_targets-05** Exactly one of `class_id`, `group_id` and `student_id` is set, and `section_id` only with `class_id`. No column is updated: to change a target, delete it and insert another.
- **M-homework_targets-06** A target that names an unassigned student and one that names a made-up id fail the same way: `42501`.
- **M-homework_targets-07** Students never read this table. `homework_recipients` tells them what is theirs.

### homework_recipients

Columns: `homework_id`, `student_id`, `teacher_id`, `due_at`, `created_at`.

Here, one row per student who was given the homework. "Assigned teacher" is the responsible teacher, who must still teach the student that subject. `teacher_id` is needed because D4 lets an admin move one student's homework, while `homework.teacher_id` covers the whole class.

| ID | Operation | Admin | Assigned teacher | Other teacher | Owner student | Other student | Suspended or deactivated | Signed out |
|---|---|---|---|---|---|---|---|---|
| M-homework_recipients-01 | select | yes | yes: `is_responsible(homework_id, student_id)` | no | yes: `student_id = uid()` | no | no | no |
| M-homework_recipients-02 | insert | no | function only: publish_homework | no | no | no | no | no |
| M-homework_recipients-03 | update | function only: reassign_homework, transfer_student, move_student, replace_teacher | function only: return_submission | no | no | no | no | no |
| M-homework_recipients-04 | delete | no | no | no | no | no | no | no |

Granted to `authenticated`: select.

- **M-homework_recipients-05** `teacher_id` changes only through the four admin functions. `due_at` changes only through `return_submission`.
- **M-homework_recipients-06** The author sees no row for a student whose homework has moved to another teacher.

### submissions

Columns: `id`, `homework_id`, `student_id`, `version`, `status`, `due_at`, `submitted_at`, `is_late`, `created_at`.

Here, "assigned teacher" is the responsible teacher, who must still teach the student that subject.

| ID | Operation | Admin | Assigned teacher | Other teacher | Owner student | Other student | Suspended or deactivated | Signed out |
|---|---|---|---|---|---|---|---|---|
| M-submissions-01 | select | yes | yes: `status <> 'draft' and is_responsible(homework_id, student_id)` | no | yes: `student_id = uid()` | no | no | no |
| M-submissions-02 | insert | no | function only: return_submission | no | function only: start_submission | no | no | no |
| M-submissions-03 | update | no | function only: publish_evaluation, return_submission | no | function only: submit_submission | no | no | no |
| M-submissions-04 | delete | no | no | no | no | no | no | no |

Granted to `authenticated`: select.

- **M-submissions-05** Nobody can write any column directly, admins included.
- **M-submissions-06** `submitted_at` is set from the database clock. No function accepts a submission time from the caller.
- **M-submissions-07** `is_late` is `submitted_at > due_at`, set once at submit. Work submitted exactly at `due_at` is on time.
- **M-submissions-08** After submit only `status` changes, to `evaluated` or `resubmit`. `version`, `due_at`, `submitted_at` and `is_late` never change again.

### submission_files

Columns: `id`, `submission_id`, `position`, `path`, `mime`, `size`, `erased_at`, `created_at`.

Here, same roles as the parent submission, written `s` below.

| ID | Operation | Admin | Assigned teacher | Other teacher | Owner student | Other student | Suspended or deactivated | Signed out |
|---|---|---|---|---|---|---|---|---|
| M-submission_files-01 | select | yes | yes: `s.status <> 'draft' and is_responsible(s.homework_id, s.student_id)` | no | yes: `s.student_id = uid()` | no | no | no |
| M-submission_files-02 | insert | no | no | no | function only: attach_submission_file [server] | no | no | no |
| M-submission_files-03 | update | function only: erase_content | no | no | yes: `s.student_id = uid() and s.status = 'draft'`; column `position` only | no | no | no |
| M-submission_files-04 | delete | no | no | no | yes: `s.student_id = uid() and s.status = 'draft'` | no | no | no |

Granted to `authenticated`: select, update, delete.

- **M-submission_files-05** A row exists only after the server has checked the file's first bytes. `mime` and `size` come from that check. The browser can't supply them.
- **M-submission_files-06** The original file name isn't stored anywhere, because names often hold personal details.
- **M-submission_files-07** Once the submission is no longer a draft, nothing can be added, reordered, removed or changed, except by erasure.
- **M-submission_files-08** The teacher can't see the files in a draft.

### evaluations

Columns: `id`, `submission_id`, `teacher_id`, `marks`, `grade`, `feedback`, `revised_deadline`, `published_at`, `created_at`, `updated_at`.

Here, "assigned teacher" is the responsible teacher, who must still teach the student that subject. Below, `s` is the submission.

| ID | Operation | Admin | Assigned teacher | Other teacher | Owner student | Other student | Suspended or deactivated | Signed out |
|---|---|---|---|---|---|---|---|---|
| M-evaluations-01 | select | yes | yes: `s.status <> 'draft' and is_responsible(s.homework_id, s.student_id)` | no | yes: `s.student_id = uid() and published_at is not null` | no | no | no |
| M-evaluations-02 | insert | no | function only: save_evaluation, publish_evaluation, return_submission | no | no | no | no | no |
| M-evaluations-03 | update | no | function only: save_evaluation, publish_evaluation, return_submission | no | no | no | no | no |
| M-evaluations-04 | delete | no | no | no | no | no | no | no |

Granted to `authenticated`: select.

- **M-evaluations-05** Nobody can write any column directly. The functions set `teacher_id` to the caller and `published_at` from the database clock.
- **M-evaluations-06** `marks` must be between 0 and the homework's `max_marks`, and `grade` at most 10 characters (D3).
- **M-evaluations-07** After publishing, only `publish_evaluation` can change `marks`, `grade` and `feedback`. It keeps `published_at`, writes the old values to `audit_log` and sends no second notification (C11). After a return, nothing can be changed.

### conversations

Columns: `id`, `teacher_id`, `student_id`, `last_message_at`, `created_at`.

Here, "assigned teacher" and "owner student" are the two people in the conversation, while they are a pair.

| ID | Operation | Admin | Assigned teacher | Other teacher | Owner student | Other student | Suspended or deactivated | Signed out |
|---|---|---|---|---|---|---|---|---|
| M-conversations-01 | select | yes | yes: `in_chat(id)` | no | yes: `in_chat(id)` | no | no | no |
| M-conversations-02 | insert | no | function only: open_conversation | no | function only: open_conversation | no | no | no |
| M-conversations-03 | update | no | no | no | no | no | no | no |
| M-conversations-04 | delete | no | no | no | no | no | no | no |

Granted to `authenticated`: select.

- **M-conversations-05** `last_message_at` is set only by a trigger. Nobody can change any column directly.
- **M-conversations-06** A teacher and a student have exactly one conversation, ever. It disappears for both when they stop being a pair, and comes back with its history if they are paired again (C12, see D-02).
- **M-conversations-07** Admins can read every conversation, whether or not the two people are still a pair.

### messages

Columns: `id`, `conversation_id`, `sender_id`, `body`, `attachment_path`, `attachment_mime`, `attachment_size`, `hidden_at`, `hidden_by`, `hidden_reason`, `erased_at`, `created_at`.

Here, "assigned teacher" and "owner student" are the two people in the conversation.

| ID | Operation | Admin | Assigned teacher | Other teacher | Owner student | Other student | Suspended or deactivated | Signed out |
|---|---|---|---|---|---|---|---|---|
| M-messages-01 | select | yes | yes: `in_chat(conversation_id) and hidden_at is null and erased_at is null` | no | yes: `in_chat(conversation_id) and hidden_at is null and erased_at is null` | no | no | no |
| M-messages-02 | insert | no | yes: `sender_id = uid() and in_chat(conversation_id)`; columns `id, conversation_id, body` only | no | yes: `sender_id = uid() and in_chat(conversation_id)`; columns `id, conversation_id, body` only | no | no | no |
| M-messages-03 | update | function only: hide_message, erase_content | no | no | no | no | no | no |
| M-messages-04 | delete | no | no | no | no | no | no | no |

Granted to `authenticated`: select, insert.

- **M-messages-05** `sender_id` and `created_at` are filled in by the database (`uid()` and the database clock). A message with an attachment is stored only through `send_attachment [server]`, under the same condition.
- **M-messages-06** A hidden or erased message returns no row to either person. `removed_messages` gives them its id, time and sender, and no text.
- **M-messages-07** A trigger checks every new message for contact details and writes `message_flags`, whichever way the message arrives. It doesn't block the message.
- **M-messages-08** A trigger refuses more than 20 messages a minute from one sender (`P0001`, `rate_limited`).
- **M-messages-09** Senders can't edit or delete their messages. "Delete" in product rule 6 means hide. No row is physically deleted; `erase_content` empties it.

### message_flags

Columns: `message_id`, `reasons`, `reviewed_at`, `reviewed_by`, `outcome`, `created_at`.

Here, "assigned teacher" and "owner student" are the two people in the message's conversation. This table replaces the PDF's `messages.flagged` column, because row policies can't hide one column from the other person.

| ID | Operation | Admin | Assigned teacher | Other teacher | Owner student | Other student | Suspended or deactivated | Signed out |
|---|---|---|---|---|---|---|---|---|
| M-message_flags-01 | select | yes | function only: my_flagged_messages | no | function only: my_flagged_messages | no | no | no |
| M-message_flags-02 | insert | no | no | no | no | no | no | no |
| M-message_flags-03 | update | function only: review_flag, hide_message | no | no | no | no | no | no |
| M-message_flags-04 | delete | no | no | no | no | no | no | no |

Granted to `authenticated`: select.

- **M-message_flags-05** Only a trigger on `messages` creates rows.
- **M-message_flags-06** `my_flagged_messages` gives the sender the ids of their **own** flagged messages. The receiver can't find out that a message was flagged.

### notifications

Columns: `id`, `user_id`, `type`, `payload`, `dedupe_key`, `read_at`, `created_at`.

Here, each row belongs to one user. Each cell says which rows a person in that role can reach. Nobody, admins included, reaches anyone else's.

| ID | Operation | Admin | Assigned teacher | Other teacher | Owner student | Other student | Suspended or deactivated | Signed out |
|---|---|---|---|---|---|---|---|---|
| M-notifications-01 | select | yes: `user_id = uid()` | yes: `user_id = uid()` | yes: `user_id = uid()` | yes: `user_id = uid()` | yes: `user_id = uid()` | no | no |
| M-notifications-02 | insert | no | no | no | no | no | no | no |
| M-notifications-03 | update | yes: `user_id = uid()`; column `read_at` only | yes: `user_id = uid()`; column `read_at` only | yes: `user_id = uid()`; column `read_at` only | yes: `user_id = uid()`; column `read_at` only | yes: `user_id = uid()`; column `read_at` only | no | no |
| M-notifications-04 | delete | no | no | no | no | no | no | no |

Granted to `authenticated`: select, update.

- **M-notifications-05** A trigger overwrites `read_at` with the database time, whatever value is sent.
- **M-notifications-06** `payload` holds only the keys `homework_id, submission_id, conversation_id`, with ids. No name, title, mark or chat text. Old rows stay after a transfer, but every id in them then leads to zero rows.
- **M-notifications-07** Only triggers and jobs create rows. The same event never creates two rows for one person.

### whatsapp_log

Columns: `id`, `homework_id`, `student_id`, `channel`, `template`, `status`, `attempts`, `claimed_until`, `meta_message_id`, `error_code`, `sent_at`, `delivered_at`, `read_at`, `failed_at`, `created_at`.

Here, only admins have any access.

| ID | Operation | Admin | Assigned teacher | Other teacher | Owner student | Other student | Suspended or deactivated | Signed out |
|---|---|---|---|---|---|---|---|---|
| M-whatsapp_log-01 | select | yes | no | no | no | no | no | no |
| M-whatsapp_log-02 | insert | no | no | no | no | no | no | no |
| M-whatsapp_log-03 | update | no | no | no | no | no | no | no |
| M-whatsapp_log-04 | delete | no | no | no | no | no | no | no |

Granted to `authenticated`: select.

- **M-whatsapp_log-05** `publish_homework` creates the rows. The WhatsApp worker, webhook and sweep change them through server-only functions. Nobody can write them with a user token.
- **M-whatsapp_log-06** No column holds a phone number or email. `error_code` holds a code, never Meta's message text.
- **M-whatsapp_log-07** Unique on (`homework_id`, `student_id`, `template`).

### audit_log

Columns: `id`, `actor_id`, `action`, `entity`, `entity_id`, `before`, `after`, `reason`, `at`, `erased_at`.

Here, only admins can read it, and nobody can change it.

| ID | Operation | Admin | Assigned teacher | Other teacher | Owner student | Other student | Suspended or deactivated | Signed out |
|---|---|---|---|---|---|---|---|---|
| M-audit_log-01 | select | yes | no | no | no | no | no | no |
| M-audit_log-02 | insert | no | no | no | no | no | no | no |
| M-audit_log-03 | update | no | no | no | no | no | no | no |
| M-audit_log-04 | delete | no | no | no | no | no | no | no |

Granted to `authenticated`: select.

- **M-audit_log-05** Rows are written only by triggers and by the functions in section 5. `at` comes from the database clock and `actor_id` from `uid()`, or from the admin named in a server-only function. A null `actor_id` means a job.
- **M-audit_log-06** No role has UPDATE, DELETE or TRUNCATE, `service_role` included, and a trigger refuses them with `42501`. The only exception is the redaction inside `erase_content`.
- **M-audit_log-07** When a message is hidden, `before` holds the original text, attachment path, sender and time.
- **M-audit_log-08** Contact changes are logged by field name, without values.

### settings

Columns: `id`, `school_name`, `max_file_mb`, `max_files_per_version`, `allowed_mime`, `alert_channel`, `whatsapp_template`, `whatsapp_template_language`, `updated_by`, `created_at`, `updated_at`.

Here, only admins have access to the table. Teachers and students need the upload limits, and get them from a function.

| ID | Operation | Admin | Assigned teacher | Other teacher | Owner student | Other student | Suspended or deactivated | Signed out |
|---|---|---|---|---|---|---|---|---|
| M-settings-01 | select | yes | function only: get_upload_limits | function only: get_upload_limits | function only: get_upload_limits | function only: get_upload_limits | no | no |
| M-settings-02 | insert | no | no | no | no | no | no | no |
| M-settings-03 | update | yes: every column except `id, updated_at, updated_by` | no | no | no | no | no | no |
| M-settings-04 | delete | no | no | no | no | no | no | no |

Granted to `authenticated`: select, update.

- **M-settings-05** There is always exactly one row, created by a migration. A trigger sets `updated_at` and `updated_by`.
- **M-settings-06** A value outside its range gives `23514`: file size 1 to 20 MB, 1 to 20 files, types only from PDF, JPG and PNG. Homework files are always PDF.
- **M-settings-07** No secret, token or key is ever stored here.

### private.rate_events

Columns: `user_id`, `kind`, `at`.

Here, an internal counter for upload and message limits.

| ID | Operation | Admin | Assigned teacher | Other teacher | Owner student | Other student | Suspended or deactivated | Signed out |
|---|---|---|---|---|---|---|---|---|
| M-rate_events-01 | select | no | no | no | no | no | no | no |
| M-rate_events-02 | insert | no | no | no | no | no | no | no |
| M-rate_events-03 | update | no | no | no | no | no | no | no |
| M-rate_events-04 | delete | no | no | no | no | no | no | no |

Granted to `authenticated`: nothing.

- **M-rate_events-05** The API doesn't expose the `private` schema, and neither `anon` nor `authenticated` has any grant on this table. Only triggers and functions write it.

### auth.users (and every other table in the auth schema)

Columns: managed by Supabase; holds the login email.

Here, the login email is a contact detail, so product rule 2 applies.

| ID | Operation | Admin | Assigned teacher | Other teacher | Owner student | Other student | Suspended or deactivated | Signed out |
|---|---|---|---|---|---|---|---|---|
| M-auth-01 | select | no | no | no | no | no | no | no |
| M-auth-02 | insert | no | no | no | no | no | no | no |
| M-auth-03 | update | no | no | no | no | no | no | no |
| M-auth-04 | delete | no | no | no | no | no | no | no |

Granted to `authenticated`: nothing.

- **M-auth-05** Accounts, login emails, passwords and bans change only through Supabase Auth, called from the server with the secret key after checking that the caller is an active admin. Admins read a student's login email from `student_contacts`.
- **M-auth-06** A signed-in user can see their own login email in their own session. That isn't a table read.
- **M-auth-07** No public view, embed or function returns an email from this schema.
- **M-auth-08** Users can edit their own `user_metadata`, so no policy, function or trigger may rely on it.

### realtime.messages

Columns: managed by Supabase; private-channel policies live here.

Here, this table covers the policies that Realtime evaluates, and SQL run as the user. Section 6 covers channels.

| ID | Operation | Admin | Assigned teacher | Other teacher | Owner student | Other student | Suspended or deactivated | Signed out |
|---|---|---|---|---|---|---|---|---|
| M-realtime_messages-01 | select | yes: `extension = 'broadcast'`, and `realtime.topic()` is `user:<uid()>` or `conversation:<id>` for any existing conversation | yes: `extension = 'broadcast'`, and `realtime.topic()` is `user:<uid()>` or `conversation:<id>` with `in_chat(<id>)` | yes: `extension = 'broadcast'`, and `realtime.topic()` is `user:<uid()>` | yes: `extension = 'broadcast'`, and `realtime.topic()` is `user:<uid()>` or `conversation:<id>` with `in_chat(<id>)` | yes: `extension = 'broadcast'`, and `realtime.topic()` is `user:<uid()>` | no | no |
| M-realtime_messages-02 | insert | no | no | no | no | no | no | no |
| M-realtime_messages-03 | update | no | no | no | no | no | no | no |
| M-realtime_messages-04 | delete | no | no | no | no | no | no | no |

Granted: Supabase's own grants. Expect M-refusal-10 for refusals.

- **M-realtime_messages-05** There is no INSERT policy for `authenticated` or `anon`, so no browser can send on a private channel. A security-definer trigger sends the messages.
- **M-realtime_messages-06** The Data API doesn't expose this schema.

### Storage: rules for every bucket

The three buckets share one table, `storage.objects`. No user token can touch it (C1). The browser still uploads straight to Storage, but only with a signed link from the server. So each bucket has two more rows: who can get a **download link** and who can get an **upload link** from the server.

- **M-storage-01** `storage.objects` has no policy for `authenticated` or `anon`. Selecting gives zero rows, inserting gives `42501`, updating gives zero rows, for every role, admins included, in all three buckets.
- **M-storage-02** So these Storage calls all fail with a user token: list, download, info, create a signed link, create a signed upload link, upload, replace, move, copy and remove.
- **M-storage-03** **Download link:** the server first selects the file's row (`homework`, `submission_files` or `messages`) as the user. No row, no link. The link lasts 60 seconds.
- **M-storage-04** **Upload link:** the server signs only the path that `prepare_upload` has just returned for that user, with overwriting off. Supabase fixes its life at 2 hours.
- **M-storage-05** After an upload, the server checks the object's size and first bytes, then calls `attach_homework_pdf`, `attach_submission_file` or `send_attachment`. Those check the user's rights, the state and the path again. A file that isn't a PDF, JPG or PNG is deleted and never linked, whatever its name or stated type.
- **M-storage-06** The server takes the user's id from the verified session, never from the request body.
- **M-storage-07** `storage.buckets`: select, insert, update and delete are "no" for every role. All three buckets are private, with a size limit of 20 MB and their own allowed types.

### Bucket: homework-pdfs

Private bucket. Path inside the bucket: `{homework_id}/{uuid}.pdf`.

Here, "assigned teacher" is the author or a responsible teacher. "Owner student" is a recipient. `h` is the homework.

| ID | Operation | Admin | Assigned teacher | Other teacher | Owner student | Other student | Suspended or deactivated | Signed out |
|---|---|---|---|---|---|---|---|---|
| M-homework-pdfs-01 | select | no | no | no | no | no | no | no |
| M-homework-pdfs-02 | insert | no | no | no | no | no | no | no |
| M-homework-pdfs-03 | update | no | no | no | no | no | no | no |
| M-homework-pdfs-04 | delete | no | no | no | no | no | no | no |
| M-homework-pdfs-05 | download link | yes | yes: `sees_homework(h.id)` | no | yes: `is_recipient(h.id)` | no | no | no |
| M-homework-pdfs-06 | upload link | no | yes: `h.teacher_id = uid() and h.status = 'draft'` | no | no | no | no | no |

Granted: Supabase's own grants on `storage.objects`. Direct access is refused as in M-storage-01. With no link allowed, the server answers `not_found`.

- **M-homework-pdfs-07** The only file that can be opened is the homework's current `pdf_path`. A replaced PDF can't be opened.
- **M-homework-pdfs-08** A responsible teacher who isn't the author can open the PDF but can't upload.
- **M-homework-pdfs-09** PDF only, whatever the settings say.

### Bucket: submission-files

Private bucket. Path inside the bucket: `{homework_id}/{student_id}/{version}/{uuid}.{ext}`.

Here, "assigned teacher" is the responsible teacher, who must still teach the student that subject. `s` is the submission.

| ID | Operation | Admin | Assigned teacher | Other teacher | Owner student | Other student | Suspended or deactivated | Signed out |
|---|---|---|---|---|---|---|---|---|
| M-submission-files-01 | select | no | no | no | no | no | no | no |
| M-submission-files-02 | insert | no | no | no | no | no | no | no |
| M-submission-files-03 | update | no | no | no | no | no | no | no |
| M-submission-files-04 | delete | no | no | no | no | no | no | no |
| M-submission-files-05 | download link | yes | yes: `s.status <> 'draft' and is_responsible(s.homework_id, s.student_id)` | no | yes: `s.student_id = uid()` | no | no | no |
| M-submission-files-06 | upload link | no | no | no | yes: `s.student_id = uid() and s.status = 'draft'` | no | no | no |

Granted: Supabase's own grants on `storage.objects`. Direct access is refused as in M-storage-01. With no link allowed, the server answers `not_found`.

- **M-submission-files-07** Only a file with a `submission_files` row that isn't erased can be opened.
- **M-submission-files-08** A file that was uploaded but never linked can't be opened by anyone, admins included.

### Bucket: chat-attachments

Private bucket. Path inside the bucket: `{conversation_id}/{uuid}.{ext}`.

Here, "assigned teacher" and "owner student" are the two people in the conversation, while they are a pair.

| ID | Operation | Admin | Assigned teacher | Other teacher | Owner student | Other student | Suspended or deactivated | Signed out |
|---|---|---|---|---|---|---|---|---|
| M-chat-attachments-01 | select | no | no | no | no | no | no | no |
| M-chat-attachments-02 | insert | no | no | no | no | no | no | no |
| M-chat-attachments-03 | update | no | no | no | no | no | no | no |
| M-chat-attachments-04 | delete | no | no | no | no | no | no | no |
| M-chat-attachments-05 | download link | yes | yes: the message with this `attachment_path` is visible to the caller under M-messages-01 | no | yes: the message with this `attachment_path` is visible to the caller under M-messages-01 | no | no | no |
| M-chat-attachments-06 | upload link | no | yes: `in_chat(id)` for the conversation in the path | no | yes: `in_chat(id)` for the conversation in the path | no | no | no |

Granted: Supabase's own grants on `storage.objects`. Direct access is refused as in M-storage-01. With no link allowed, the server answers `not_found`.

- **M-chat-attachments-07** Admins can also open the attachment of a hidden message, but not of an erased one.

## 5. Database functions

`EXECUTE` is revoked from `public` and `anon`. It is granted to `authenticated` for the functions people call, and only to `service_role` for the server-only ones. Each function has an empty `search_path` and checks `is_active()` first, except `my_account`. Anyone refused gets `not_found`, as in M-refusal-08. Signed-out users, and anyone calling a server-only function, get `42501`.

### Functions people call

| ID | Function | Admin | Assigned teacher | Other teacher | Owner student | Other student | Suspended or deactivated | Signed out |
|---|---|---|---|---|---|---|---|---|
| M-function-01 | `my_account()` | yes | yes | yes | yes | yes | yes | no |
| M-function-02 | `admin_user_flags()` | yes | no | no | no | no | no | no |
| M-function-03 | `set_user_status(user, status, reason)` | yes: the target is someone else, and not the last active admin | no | no | no | no | no | no |
| M-function-04 | `set_guardian_consent(student, given, method, language, opt_in)` | yes | no | no | no | no | no | no |
| M-function-05 | `move_student(student, to_section, roll_number, move_open)` | yes | no | no | no | no | no | no |
| M-function-06 | `replace_teacher(assignment, to_teacher, move_open)` | yes | no | no | no | no | no | no |
| M-function-07 | `transfer_student(student, subject, to_teacher, move_open)` | yes | no | no | no | no | no | no |
| M-function-08 | `reassign_homework(homework, students[], to_teacher)` | yes: `teaches_as(to_teacher, student, homework's subject)` for every student in the list | no | no | no | no | no | no |
| M-function-09 | `needs_teacher()` | yes | no | no | no | no | no | no |
| M-function-10 | `publish_homework(homework)` | no | yes: the caller is the author | no | no | no | no | no |
| M-function-11 | `start_submission(homework)` | no | no | no | yes: `is_recipient(homework)` | no | no | no |
| M-function-12 | `submit_submission(submission)` | no | no | no | yes: own submission | no | no | no |
| M-function-13 | `save_evaluation(submission, marks, grade, feedback)` | no | yes: `is_responsible(...)` for this submission | no | no | no | no | no |
| M-function-14 | `publish_evaluation(submission, marks, grade, feedback)` | no | yes: `is_responsible(...)` for this submission | no | no | no | no | no |
| M-function-15 | `return_submission(submission, feedback, revised_deadline)` | no | yes: `is_responsible(...)` for this submission | no | no | no | no | no |
| M-function-16 | `open_conversation(other_user)` | no | yes: `is_pair(uid(), other_user)` | no | yes: `is_pair(other_user, uid())` | no | no | no |
| M-function-17 | `removed_messages(conversation)` | no | yes: `in_chat(conversation)` | no | yes: `in_chat(conversation)` | no | no | no |
| M-function-18 | `my_flagged_messages(conversation)` | no | yes: `in_chat(conversation)` | no | yes: `in_chat(conversation)` | no | no | no |
| M-function-19 | `hide_message(message, reason)` | yes | no | no | no | no | no | no |
| M-function-20 | `review_flag(message)` | yes | no | no | no | no | no | no |
| M-function-21 | `erase_content(kind, id, reason)` | yes | no | no | no | no | no | no |
| M-function-22 | `prepare_upload(kind, parent_id, mime, size)` | no | yes: author of the draft homework, or `in_chat(conversation)` | no | yes: owner of the draft submission, or `in_chat(conversation)` | no | no | no |
| M-function-23 | `get_upload_limits()` | yes | yes | yes | yes | yes | no | no |
| M-function-24 | `log_admin_event(action, entity, id, details)` | yes | no | no | no | no | no | no |
| M-function-25 | `report_homework_status(from, to, class, subject, teacher)` | yes | no | no | no | no | no | no |
| M-function-26 | `report_late(from, to, class, subject, teacher)` | yes | no | no | no | no | no | no |
| M-function-27 | `report_performance(from, to, class, subject, teacher)` | yes | no | no | no | no | no | no |
| M-function-28 | `report_teacher_evaluation(from, to, class, subject, teacher)` | yes | no | no | no | no | no | no |
| M-function-29 | `report_activity(from, to, class, subject, teacher)` | yes | no | no | no | no | no | no |

What each one does, and the errors an allowed caller can get:

| Function | What it does | State errors |
|---|---|---|
| M-function-01 `my_account` | Returns only the caller's own role, names, status and `must_change_password`. It lets the app explain a suspended account | none |
| M-function-02 `admin_user_flags` | Returns `must_change_password` and `email_deliverable` for each user | none |
| M-function-03 `set_user_status` | Changes the status. The server then blocks the login in Auth and ends the sessions | `not_allowed` for yourself, or for the last active admin |
| M-function-04 `set_guardian_consent` | Records or withdraws consent with the database time and the admin's id. Withdrawing turns opt-in off | `phone_required` |
| M-function-05 `move_student` | Ends the student's current stay and starts the next one. Teachers of the old section lose access in the same step. With `move_open`, open homework goes to the new teacher of each subject if there is exactly one | `same_section`, `section_archived`, `roll_number_taken` |
| M-function-06 `replace_teacher` | Ends one assignment and creates the same one for the new teacher, in one step | `already_assigned`, `teacher_inactive` |
| M-function-07 `transfer_student` | Ends the student's direct assignments for the subject and creates one for the new teacher, which also overrides any class teacher. With `move_open`, moves every homework in the subject whose latest version isn't `evaluated` | `already_assigned`, `teacher_inactive` |
| M-function-08 `reassign_homework` | Sets the responsible teacher, for finished work as well | `not_assigned` |
| M-function-09 `needs_teacher` | Lists recipients whose latest version isn't `evaluated` and whose responsible teacher isn't active or no longer teaches them the subject | none |
| M-function-10 `publish_homework` | In one transaction: creates one recipient for each **active** student who is in a target and whom the caller teaches the subject now; sets `published` and `published_at`; creates notifications and `queued` alerts. Returns only the number of recipients | `already_published`, `incomplete` (with field names), `deadline_past`, `target_not_assigned` (doesn't say which student), `no_recipients` |
| M-function-11 `start_submission` | Creates version 1 as a draft if there is no version. Otherwise changes nothing. Returns the latest version's id. Works after the deadline and when no teacher is assigned (C4, C5) | none |
| M-function-12 `submit_submission` | Checks that each linked file exists in storage with the recorded size. Sets `submitted`, `submitted_at` and `is_late`, and notifies the responsible teacher if they still teach the student | `already_submitted`, `no_files`, `too_many_files`, `file_missing` |
| M-function-13 `save_evaluation` | Saves an unpublished evaluation. The student sees no change | `wrong_state` unless the status is `submitted`, `marks_range`, `grade_length` |
| M-function-14 `publish_evaluation` | First time: publishes, sets `evaluated` and notifies the student. On `evaluated` work: corrects the result, keeps the old values in `audit_log` and sends no notification (C11) | `wrong_state` unless the status is `submitted` or `evaluated`, `marks_required`, `marks_range`, `grade_length` |
| M-function-15 `return_submission` | Clears saved marks and grade, publishes the feedback and new deadline, sets `resubmit`, moves `homework_recipients.due_at` and opens the next version as an empty draft | `wrong_state` unless the status is `submitted`, `feedback_required`, `deadline_past` |
| M-function-16 `open_conversation` | Returns the pair's one conversation, and creates it if there is none | none |
| M-function-17 `removed_messages` | Returns the id, sender and time of hidden and erased messages. Never the text, attachment, reason or admin | none |
| M-function-18 `my_flagged_messages` | Returns the ids of the caller's **own** flagged messages. Nothing about the other person's | none |
| M-function-19 `hide_message` | Writes the original text, attachment path, sender and time to `audit_log`, and hides the message, in one transaction. If it is already hidden, changes nothing | `reason_required` |
| M-function-20 `review_flag` | Marks the flag as cleared | `already_reviewed` |
| M-function-21 `erase_content` | For a message or a submitted file: removes the content from its row **and** from every `audit_log` copy, and records who, when and why. The server deletes the stored file first | `reason_required` |
| M-function-22 `prepare_upload` | Checks limits and rate (60 in 10 minutes). Returns the bucket and a new path, which the caller can't choose | `wrong_state`, `file_type`, `file_too_large`, `too_many_files`, `rate_limited` |
| M-function-23 `get_upload_limits` | Returns file size, file count and types. No other setting | none |
| M-function-24 `log_admin_event` | Writes an audit entry for: invite sent, temporary password set, login email changed, report exported | `bad_action` for any other action |
| M-function-25 `report_homework_status` | Per homework: recipients, submitted, overdue, evaluated, returned, alerts. No phone, email or address column. The CSV export uses the same function | none |
| M-function-26 `report_late` | Every late version, whatever its status now. No phone, email or address column. The CSV export uses the same function | none |
| M-function-27 `report_performance` | Results per student and subject. No phone, email or address column. The CSV export uses the same function | none |
| M-function-28 `report_teacher_evaluation` | Marking done and waiting, per teacher. No phone, email or address column. The CSV export uses the same function | none |
| M-function-29 `report_activity` | Last sign-in and counts, per user. No phone, email or address column. The CSV export uses the same function | none |

### Server-only functions

Nobody can call these with a user token. The ones that act for a person take that person's id and check their rights again in the database.

| ID | Function | Admin | Assigned teacher | Other teacher | Owner student | Other student | Suspended or deactivated | Signed out |
|---|---|---|---|---|---|---|---|---|
| M-function-30 | `create_user_records(actor, user, role, names, contacts)` | no | no | no | no | no | no | no |
| M-function-31 | `clear_must_change_password(user)` | no | no | no | no | no | no | no |
| M-function-32 | `attach_homework_pdf(user, homework, path, size)` | no | no | no | no | no | no | no |
| M-function-33 | `attach_submission_file(user, submission, path, mime, size)` | no | no | no | no | no | no | no |
| M-function-34 | `send_attachment(user, conversation, message, body, path, mime, size)` | no | no | no | no | no | no | no |
| M-function-35 | `claim_alert(alert)` | no | no | no | no | no | no | no |
| M-function-36 | `record_alert_result(alert, outcome)` | no | no | no | no | no | no | no |
| M-function-37 | `apply_alert_status(meta_id, status, at, error)` | no | no | no | no | no | no | no |
| M-function-38 | `stuck_alerts()` | no | no | no | no | no | no | no |
| M-function-39 | `create_deadline_reminders()` | no | no | no | no | no | no | no |

| Function | What it does | State errors |
|---|---|---|
| M-function-30 `create_user_records` | For an admin (`actor`, checked again): creates the profile and, for a student, the contacts. Without a profile, a login has no access to anything | `not_found` if the actor isn't an active admin |
| M-function-31 `clear_must_change_password` | Run after the server has changed that user's password | none |
| M-function-32 `attach_homework_pdf` | For the author of a draft: links the PDF. The path must be in this homework's folder | `not_found`, `wrong_state` |
| M-function-33 `attach_submission_file` | For the owner of a draft: adds a file row. The path must be in this submission's folder | `not_found`, `wrong_state`, `too_many_files` |
| M-function-34 `send_attachment` | For one of the pair: stores a message with a checked file, under the same conditions as M-messages-02 | `not_found`, `rate_limited` |
| M-function-35 `claim_alert` | Locks one queued alert, checks consent, student status, deadline and channel again, and returns the phone or email to the worker. The only function that returns a guardian's contact details | returns nothing if the alert can't be claimed |
| M-function-36 `record_alert_result` | Saves what Meta or the email sender answered | none |
| M-function-37 `apply_alert_status` | Saves a delivery status from the webhook. Never moves an alert backwards | none |
| M-function-38 `stuck_alerts` | Lists alerts to queue again | none |
| M-function-39 `create_deadline_reminders` | Creates reminders. Running it twice adds nothing | none |

| ID | Rule for all functions | Expected result |
|---|---|---|
| M-function-40 | A new function in `public` | Nobody can execute it until it is granted. A test lists every function in `public` that `anon` or `authenticated` can execute and compares it with this section |
| M-function-41 | Helper and trigger functions | They are in `private`. `authenticated` can execute the helpers so that policies work, but the API doesn't expose the schema |
| M-function-42 | The same call at the same time from two tabs | One succeeds. The other gets its state error, or the same result where the table says it changes nothing |
| M-function-43 | An evaluation and a transfer at the same time | Whichever commits second sees the first. If the transfer is first, the evaluation gets `not_found` |
| M-function-44 | Any error part-way through | The whole transaction is undone: no recipients, notifications, alerts or statuses remain |
| M-function-45 | A caller passes someone else's user id | No function people call takes the caller's identity as an argument. It always comes from `uid()` |

## 6. Realtime channels

Two private topics exist. All traffic on them comes from database triggers.

- `conversation:{id}`: the events `message_created` and `message_hidden`. The payload is the message id only.
- `user:{user_id}`: tells one person that they have a new notification. The payload is an id only.

| ID | Action | Admin | Assigned teacher | Other teacher | Owner student | Other student | Suspended or deactivated | Signed out |
|---|---|---|---|---|---|---|---|---|
| M-realtime-01 | join `conversation:{id}`, private | yes: the conversation exists | yes: `in_chat(id)` | no | yes: `in_chat(id)` | no | no | no |
| M-realtime-02 | receive on `conversation:{id}` | yes: the conversation exists | yes: `in_chat(id)` when the channel was joined or the token last refreshed | no | yes: `in_chat(id)` when the channel was joined or the token last refreshed | no | no | no |
| M-realtime-03 | send on `conversation:{id}`, by socket or REST | no | no | no | no | no | no | no |
| M-realtime-04 | join and receive on `user:{user_id}`, private | yes: the topic's id is `uid()` | yes: the topic's id is `uid()` | yes: the topic's id is `uid()` | yes: the topic's id is `uid()` | yes: the topic's id is `uid()` | no | no |
| M-realtime-05 | send on `user:{user_id}`, by socket or REST | no | no | no | no | no | no | no |
| M-realtime-06 | presence on any channel: track or read | no | no | no | no | no | no | no |
| M-realtime-07 | either topic joined as a public channel | no | no | no | no | no | no | no |
| M-realtime-08 | any other topic, private or public | no | no | no | no | no | no | no |
| M-realtime-09 | Postgres Changes on any table | no | no | no | no | no | no | no |

| ID | Rule | Expected result |
|---|---|---|
| M-realtime-10 | Payload of every broadcast | One id, and the event name. No body, sender, name or attachment path |
| M-realtime-11 | Permission while connected | Realtime decides when the channel is joined and again when the token is refreshed. Between those, someone who has lost access can still receive ids (see D-03). Fetching the message with that id gives zero rows |
| M-realtime-12 | After `hide_message` | One `message_hidden` event. The browser drops the text it was showing |
| M-realtime-13 | A broadcast fails | The message is still stored, and the app gets it on the next fetch |
| M-realtime-14 | Publication `supabase_realtime` | Contains no table of this app. Delete events on published tables skip row-level security |

## 7. Cases that depend on time

"At once" means the next statement after the change commits. No waiting for a token to expire. **Level** says where to test: DB (pgTAP), API (against a running local Supabase), or both.

### Transfer (D4)

T1 teaches Riya maths through her class, and nothing else. The admin runs `transfer_student` to give her maths to T2. T1 had published homework H1 to the class, had saved marks for Riya's submitted work, and had chatted with her.

| ID | Who | After the transfer | Expected result | Level |
|---|---|---|---|---|
| M-transfer-01 | T1 | Selects Riya's `profiles`, `class_members`, `homework_recipients`, `submissions`, `submission_files` or `evaluations` row | Zero rows | DB |
| M-transfer-02 | T1 | Selects H1 and the rest of the class's work | H1 and the other students' rows are still there. Counts leave Riya out | DB |
| M-transfer-03 | T1 | `save_evaluation`, `publish_evaluation` or `return_submission` on Riya's work | `not_found` | DB |
| M-transfer-04 | T1 | Asks for a link to Riya's files | Refused, because the row isn't visible | DB and API |
| M-transfer-05 | T1 | Selects the conversation or its messages, or inserts a message | Zero rows; `42501` for the insert | DB |
| M-transfer-06 | T1 | Joins the conversation's channel | Refused | API |
| M-transfer-07 | T1 | Was already connected to that channel | May receive message ids until the token is refreshed. Neither person can send, so only a later `message_hidden` could arrive | API |
| M-transfer-08 | T1 | Targets Riya in new homework, or adds her to a group | `42501` | DB |
| M-transfer-09 | T1 | Publishes a draft to the class, or to a group that still has her row | She isn't a recipient | DB |
| M-transfer-10 | T1 | Publishes a draft that targets her by name | `target_not_assigned`, and nothing is published | DB |
| M-transfer-11 | T1 | Selects old notifications about her | The rows are still there with ids only. Every id leads to zero rows | DB |
| M-transfer-12 | T1, if they also teach her science | Selects her profile and the chat | Still allowed. Her maths work isn't | DB |
| M-transfer-13 | T2 | Selects Riya's `profiles` and `class_members` rows | Allowed | DB |
| M-transfer-14 | T2, homework **not** moved | Selects H1, or Riya's recipient, submission, file or evaluation rows for it | Zero rows. Only the admin and Riya can see them, and `needs_teacher()` lists the work | DB |
| M-transfer-15 | T2, homework moved | The same | H1 and Riya's rows only, including T1's saved marks. No other student's | DB |
| M-transfer-16 | T2, homework moved | Evaluates, publishes or returns Riya's submitted work | Allowed | DB |
| M-transfer-17 | T2, homework moved | Edits H1 or its PDF | Zero rows changed; `prepare_upload` gives `not_found` | DB |
| M-transfer-18 | T2 | Selects the conversation between T1 and Riya | Zero rows | DB |
| M-transfer-19 | Riya | Selects the conversation with T1, or inserts a message in it | Zero rows; `42501` | DB |
| M-transfer-20 | Riya | `open_conversation(T2)` | A new conversation with no earlier messages | DB |
| M-transfer-21 | Riya | Selects H1 and her own work; starts, adds to or submits a draft | Still allowed, with the same deadline, moved or not (C4) | DB |
| M-transfer-22 | Riya | Selects T1's profile | Zero rows | DB |
| M-transfer-23 | Admin | Selects the old conversation and every version | Allowed | DB |
| M-transfer-24 | T1, if Riya is later given back | Selects the conversation | The same conversation, with its history (C12, see D-02) | DB |
| M-transfer-25 | T1, if Riya is later given back | Selects Riya's H1 work | Allowed again if it was never moved. If it was moved, not until an admin moves it back | DB |
| M-transfer-26 | Any teacher of the old section | Riya is moved to another section with `move_student` instead | The same results as for T1, unless they also have a current assignment that covers her in the new section | DB |

### Homework before and after publishing

| ID | Who | When and what | Expected result | Level |
|---|---|---|---|---|
| M-publish-01 | Targeted student | Before: selects the homework or its recipients, or asks for the PDF | Zero rows, and no link | DB |
| M-publish-02 | Author | Before: edits, changes targets, replaces the PDF, deletes | Allowed | DB |
| M-publish-03 | Another teacher of the same class and subject, responsible for no recipient | Before or after: selects the homework | Zero rows | DB |
| M-publish-04 | Recipient | After: selects the homework and opens the PDF | Allowed | DB and API |
| M-publish-05 | Student who isn't a recipient | After: the same | Zero rows, and no link | DB |
| M-publish-06 | Student who joined the class after publishing | After: the same | Zero rows, and no link (C8) | DB |
| M-publish-07 | Student who was suspended when it was published | Active again: the same | Zero rows. They aren't a recipient | DB |
| M-publish-08 | Author | After: updates, deletes, or changes targets | Zero rows changed; `42501` for adding a target (C9) | DB |
| M-publish-09 | Author | After: uploads with a link issued while it was a draft | The upload may succeed, but `attach_homework_pdf` refuses and `pdf_path` is unchanged | API |
| M-publish-10 | Author | Calls `publish_homework` twice | The second gives `already_published`. No extra recipients, notifications or alerts | DB |

### Submission

| ID | Who | When and what | Expected result | Level |
|---|---|---|---|---|
| M-submit-01 | Owner student | Draft: adds, reorders and removes files | Allowed | DB and API |
| M-submit-02 | Responsible teacher | Draft: selects the submission or its files | Zero rows | DB |
| M-submit-03 | Owner student | After submit: adds, reorders or removes a file | `wrong_state` from `prepare_upload` and `attach_submission_file`; zero rows changed or deleted | DB |
| M-submit-04 | Owner student | After submit: updates any column of `submissions` | `42501`, and nothing changes | DB |
| M-submit-05 | Owner student | Submits twice | The second gives `already_submitted`. One time is recorded | DB |
| M-submit-06 | Owner student | Submits with no files, or with a linked file whose object is missing | `no_files` or `file_missing`. Still a draft | DB |
| M-submit-07 | Owner student | Submits after `due_at` | Accepted, with `is_late` true. Still true after it is evaluated or returned | DB |
| M-submit-08 | Admin | After submit: updates or deletes the submission or a file | `42501` or zero rows. Only `erase_content` works, on files | DB |
| M-submit-09 | Owner student | After a return: changes version 1 | Refused as above. Version 1 keeps its files, time and lateness | DB |
| M-submit-10 | Owner student | After a return: adds files to version 2 | Allowed | DB and API |

### Evaluation before and after publishing

| ID | Who | When and what | Expected result | Level |
|---|---|---|---|---|
| M-result-01 | Owner student | Before: selects or counts `evaluations` | Zero rows, and a count of 0. Status still says `submitted` (C7) | DB |
| M-result-02 | Responsible teacher | Before: `save_evaluation`, more than once | Allowed | DB |
| M-result-03 | Owner student | After: selects the evaluation | One row | DB |
| M-result-04 | Other student | After: the same | Zero rows | DB |
| M-result-05 | Responsible teacher | After: corrects it with `publish_evaluation` | Allowed. `published_at` stays, the old values are in `audit_log`, no second notification (C11) | DB |
| M-result-06 | Responsible teacher | After: updates `evaluations` directly, or calls `save_evaluation` or `return_submission` | `42501` for the update; `wrong_state` from the functions | DB |
| M-result-07 | Responsible teacher | Evaluates a draft, or version 1 after returning it | `wrong_state` | DB |
| M-result-08 | Owner student | After a return: selects the evaluation of version 1 | Feedback and new deadline. Marks and grade are null | DB |

### Hidden message

| ID | Who | What | Expected result | Level |
|---|---|---|---|---|
| M-hidden-01 | Sender and the other person | Select the message by id, in a list, or with a text filter on `body` | Zero rows | DB |
| M-hidden-02 | Sender and the other person | `removed_messages` | Its id, sender and time only | DB |
| M-hidden-03 | Sender and the other person | Ask for a link to its attachment | Refused | DB and API |
| M-hidden-04 | Sender and the other person | Open a download link issued before it was hidden | Works until it expires, 60 seconds at most (see D-05) | API |
| M-hidden-05 | Sender and the other person | Have the chat open | They get `message_hidden` with the id and no text | API |
| M-hidden-06 | Admin | Selects the message; reads `audit_log` | Both show the original text | DB |
| M-hidden-07 | Admin | Hides it again | No change and no second audit entry | DB |
| M-hidden-08 | Admin, after `erase_content` | Selects the message; searches `audit_log` for the text | The body is null and the text is in no audit row. An entry says who erased it, when and why | DB |

### Suspended or deactivated: what they can do

The same for both statuses, with a token that is still valid.

| ID | Who | What | Expected result | Level |
|---|---|---|---|---|
| M-suspended-01 | Admin, teacher or student | Selects from every table in section 4, their own rows included | Zero rows, or `42501` where nothing is granted | DB |
| M-suspended-02 | The same | Inserts, updates or deletes anything they could before | `42501`, or zero rows changed | DB |
| M-suspended-03 | The same | Calls every function people can call, except `my_account` | `not_found` | DB |
| M-suspended-04 | The same | `my_account` | Their own role, names, status and password flag only | DB |
| M-suspended-05 | The same | Asks for an upload or download link | Refused | DB and API |
| M-suspended-06 | The same | Joins `conversation:{id}` or `user:{user_id}` | Refused | API |
| M-suspended-07 | The same | Was already connected to a channel | May receive ids until the token expires or is refreshed. Every fetch gives zero rows (see D-03) | API |
| M-suspended-08 | The same | Signs in again or refreshes the session | Refused by Supabase Auth, because the login is blocked | API |
| M-suspended-09 | Student | Holds a draft when suspended, and is made active again | The draft and its files are as before. The deadline hasn't moved | DB |
| M-suspended-10 | Anyone made active again | Everything above | Works as before, with the same assignments and conversations | DB |

### A suspended student: what others see

Suspended is temporary (C10). The assignment still counts.

| ID | Who | What | Expected result | Level |
|---|---|---|---|---|
| M-seen-suspended-01 | Their teacher (pair) | Selects the student's `profiles` and `class_members` rows | Allowed. `status` shows `suspended` | DB |
| M-seen-suspended-02 | Their responsible teacher | Selects submitted work, files and evaluations; opens files | Allowed | DB |
| M-seen-suspended-03 | Their responsible teacher | Saves, publishes, corrects or returns | Allowed | DB |
| M-seen-suspended-04 | Their teacher (pair) | Reads the chat and sends a message | Allowed (see D-03) | DB |
| M-seen-suspended-05 | Their teacher | Adds them to a group, or targets them | Allowed | DB |
| M-seen-suspended-06 | Their teacher | Publishes homework to them, by class, group or name | They get no recipient row. If nobody else is targeted: `no_recipients` | DB |
| M-seen-suspended-07 | The system | Sends an alert queued before the suspension | Not sent. `failed` with `student_inactive` | DB |
| M-seen-suspended-08 | The system | Runs the deadline reminder job | No reminder for them | DB |
| M-seen-suspended-09 | Another student | Selects anything about them | Zero rows, as always | DB |
| M-seen-suspended-10 | Admin | Selects everything about them | Allowed | DB |

### A deactivated student: what others see

Deactivated means the student has left (C10). `teaches_as` is false for every teacher at once.

| ID | Who | What | Expected result | Level |
|---|---|---|---|---|
| M-seen-deactivated-01 | Their former teacher | Selects the student's `profiles`, `class_members`, `group_members` or `homework_recipients` rows | Zero rows | DB |
| M-seen-deactivated-02 | Their former responsible teacher | Selects submitted work, files and evaluations, or asks for a file link | Zero rows, and no link | DB |
| M-seen-deactivated-03 | Their former responsible teacher | Saves, publishes, corrects or returns | `not_found` | DB |
| M-seen-deactivated-04 | Their former teacher | Selects the conversation or messages, or inserts a message | Zero rows; `42501` | DB |
| M-seen-deactivated-05 | Their former teacher | Adds them to a group, or targets them | `42501` | DB |
| M-seen-deactivated-06 | Their former teacher | Publishes a draft that targets them by name | `target_not_assigned` | DB |
| M-seen-deactivated-07 | The homework's author | Selects the homework and its counts | The homework is there. The counts leave the student out | DB |
| M-seen-deactivated-08 | The system | Sends a queued alert, or runs the reminder job | Not sent, `student_inactive`; no reminder | DB |
| M-seen-deactivated-09 | Admin | Selects everything about them | Allowed. Nothing was deleted | DB |
| M-seen-deactivated-10 | Everyone above | The student is made active again | All of it is back, with the same assignments and the same conversations | DB |

### A suspended or deactivated teacher: what students see

The two are the same here, because `teaches_as` needs an active teacher.

| ID | Who | What | Expected result | Level |
|---|---|---|---|---|
| M-seen-teacher-01 | Their student | Selects the teacher's profile | Zero rows | DB |
| M-seen-teacher-02 | Their student | Selects the conversation or messages, or inserts a message | Zero rows; `42501` (see D-04) | DB |
| M-seen-teacher-03 | Their student | Opens homework, drafts, submits, and reads published results | Allowed | DB |
| M-seen-teacher-04 | The system | The student submits | No teacher is notified. `needs_teacher()` lists the work | DB |
| M-seen-teacher-05 | A class teacher of the same subject | The inactive teacher has a direct assignment to the student | Still zero rows. The direct assignment keeps overriding until an admin ends it | DB |

### Signed links issued before access was lost

Storage checks permission when a link is created, not when it is used. A single link can't be cancelled. So the design limits what an old link can do.

| ID | Situation | Expected result | Level |
|---|---|---|---|
| M-links-01 | A download link, after transfer, hiding, suspension or deactivation | It may work for up to 60 seconds after it was issued. After that it fails, and no new one is given (see D-05) | API |
| M-links-02 | A download link, after erasure | It fails, because the object is deleted. A cached copy can take up to a minute to clear | API |
| M-links-03 | An upload link, used after the student has submitted | The upload may succeed for up to 2 hours. `attach_submission_file` gives `wrong_state`, and the file appears to nobody | API |
| M-links-04 | An upload link, used a second time for the same path | Refused, because the object exists and overwriting is off | API |
| M-links-05 | An upload link, used after the user was suspended or the pair ended | The upload may succeed, but the attach function refuses, so nobody sees the file | API |
| M-links-06 | A path in someone else's folder, sent to the server as "uploaded" | The attach function gives `not_found` | DB |

## 8. Leak checks

Places where a contact detail or another student's data could get out although every row policy is right.

| ID | Where | What to try | Expected result | Level |
|---|---|---|---|---|
| M-leak-01 | Joins and embeds | As a teacher, embed `student_contacts` in a query on `profiles`, `submissions` or `class_members` | No contact values. `student_contacts` comes back empty | API |
| M-leak-02 | Embedded profile rows | As a teacher with one directly assigned student, embed `profiles` through `class_members` for that student's class | Only that student | API |
| M-leak-03 | Filters on hidden columns | As a teacher, filter or sort a permitted table by an embedded contact column, such as `guardian_phone=like.98*` | The same result whatever the pattern. It can't be used to guess a number | API |
| M-leak-04 | Profile flags | As each role, select `must_change_password`, `email_deliverable` or `select *` on `profiles` | `42501` | DB |
| M-leak-05 | Views | List every view in `public` | None is planned. Any view must have `security_invoker = true`, or it runs with its owner's rights and skips the policies | DB |
| M-leak-06 | Security-definer functions | List all of them, then call each as every role with another student's ids | Each has an empty `search_path` and checks the caller. None that people can call returns a phone, email or address | DB |
| M-leak-07 | Functions open to everyone by default | List functions in `public` that `anon` can execute, and the server-only ones that `authenticated` can | None | DB |
| M-leak-08 | Foreign-key errors | As a teacher, insert a group member or target with a real but forbidden id, then with a made-up id | The same `42501` both times. Never `23503`, which would show that the id exists | DB |
| M-leak-09 | Unique errors | As a student or teacher, insert a row that clashes with one they can't see. For a message, reuse the id of a message in another chat | No error quotes someone else's values. A reused message id gives `23505` with that id only, which the sender already had | DB |
| M-leak-10 | Check and trigger errors | Cause each `23514` and `P0001`, and any error in a `before` trigger, which runs before the policy | Messages hold codes only. The API's `details` field holds no phone, email, address or other person's data | DB |
| M-leak-11 | Missing compared with forbidden | Ask for a random id, then a real id that isn't allowed, in every function and on every page | Identical status, code and text | DB and API |
| M-leak-12 | Counts | As each role, count every table, with and without filters | The count equals the number of visible rows. `0` for another student's work or an unpublished result | DB and API |
| M-leak-13 | Estimated counts | Ask the API for a planned or estimated count | At most a rough table size. Nothing about one person. The app doesn't use these | API |
| M-leak-14 | Text search | Search `messages.body` as the pair, for text in a hidden message or in another chat | Zero rows | DB |
| M-leak-15 | Flag shown to the other person | As the receiver, select `message_flags`, embed it in `messages`, or call `my_flagged_messages` | Zero rows, or only their own flagged messages | DB and API |
| M-leak-16 | Storage listing | As each role, list each bucket and the folder of a known homework | Nothing is listed | API |
| M-leak-17 | File names | Read every path the app stores or puts in a URL | Ids and an extension only. The original file name isn't stored or shown | DB and API |
| M-leak-18 | Links made by a user | As each role, ask Storage for a signed link with a one-year expiry on a file they can open in the app | Refused | API |
| M-leak-19 | Photo location | Upload a photo that still has GPS data, skipping the browser's re-encoding | With `design.md` as it is, the teacher receives the location (see D-06) | API |
| M-leak-20 | Realtime payloads | Record every event in a full chat, including a flagged and a hidden message | Only an id and the event name | API |
| M-leak-21 | Realtime topics | Join another pair's conversation, another person's `user:` topic, a wildcard, and `realtime:*` | Refused | API |
| M-leak-22 | Delete events | Subscribe to Postgres Changes on `messages`, `submissions` and `student_contacts` | No events. Deletes would otherwise skip the policies | API |
| M-leak-23 | Notifications | Read `payload` for every type | Ids only | DB |
| M-leak-24 | WhatsApp | Read `whatsapp_log`, queue jobs, server logs and the error for a bad number | No phone number or email anywhere | DB and API |
| M-leak-25 | Worker and job endpoints | Call them from outside, without the platform's signature | Refused, with no data | API |
| M-leak-26 | Login and password reset | Try an unknown email, then a known one | Same message and status | API |
| M-leak-27 | Guessing a login email | As a teacher, try to change their own login email to a guessed address such as `parent+riya@example.com` | Must not reveal whether it is taken (see D-07) | API |
| M-leak-28 | `auth.users` | As each role, select from it or embed it | `42501`, or no such relation | DB |
| M-leak-29 | `user_metadata` | As a student, set `role: admin` in it and call the API with a fresh token | No change in access | API |
| M-leak-30 | GraphQL | Ask for `student_contacts` and the schema at `/graphql/v1` as a teacher | Off, or the same refusals as the REST API | API |
| M-leak-31 | CSV export | Call the export as a teacher and as a student; read the file as an admin | Refused; and no phone, email or address column in any of the five reports | API |
| M-leak-32 | Audit log | As a teacher, select `audit_log` with a filter on their own actions. As an admin, change a contact and read the entry | Zero rows; field names only, no values (see D-08) | DB |
| M-leak-33 | Group names | As a student, look for the name of a group they are in | Not visible anywhere | DB |
| M-leak-34 | Pages and caches | After sign-out, look in the service worker's cache and use the back button | No page, API answer or file from the last user | API |

**What the database can't stop:** a contact detail typed into instructions, feedback, or text inside a file or picture. The flag covers chat text only. Admins can review the rest.

## 9. Settings the matrix depends on

If one of these is wrong, rules above fail even though every policy is right.

| ID | Setting | Needed value |
|---|---|---|
| M-config-01 | Sign-ups (Supabase Auth) | Off. Calling sign-up directly gives an error and creates nothing |
| M-config-02 | Anonymous, social and one-time-code sign-in | Off |
| M-config-03 | Default privileges in `public` | Revoked for `anon` and `authenticated` on tables, sequences and functions, and `EXECUTE` revoked from `public` for the role that runs migrations. Older projects grant everything by default |
| M-config-04 | Exposed API schemas | `public` only. Never `private`, `auth`, `storage` or `realtime` |
| M-config-05 | Realtime "Allow public access" | Off, so that only private channels work |
| M-config-06 | Realtime publication | No app table in it |
| M-config-07 | Buckets | All three private, with size and type limits |
| M-config-08 | Access token lifetime | As short as is practical. It limits how long a Realtime connection outlives lost access (D-03) |
| M-config-09 | Row-level security | On for every table in `public`. A test fails if a new table lacks it |
| M-config-10 | Secret key | Only in server code, only in the four modules in `design.md` section 5.3 |

## 10. Where this disagrees with design.md

The matrix above follows `design.md`. In each case below, I think a stricter rule is safer. The lead decides. If one is accepted, the listed rules change.

| ID | Gap | Concrete case | Stricter rule | Affects | Weight |
|---|---|---|---|---|---|
| D-01 | **A temporary password never has to be changed.** `must_change_password` is only a flag that the app reads. `is_active()` ignores it | An admin sets a temporary password and says it aloud in the office. Someone who overhears it signs in by calling Supabase directly. They never see the app's "choose a new password" page, and they can read the student's work and chat for months. D1 says the password must be changed | Make `is_active()` false while the flag is true. `my_account` still works, and the server still changes the password | `is_active`, M-profiles-10, M-suspended | High |
| D-02 | **The old chat comes back if the pair is assigned again (C12).** D4 says the history stays visible to admins only | A transfer ends T1's access to Riya's chat. Weeks later T1 is given her section for another subject, and the whole old chat opens again for T1, including messages from before the transfer. `docs/decisions.md` ranks above `design.md` | Close a conversation when the pair ends (`closed_at`), and start a new one if they are paired again. Or have the client confirm C12 | M-conversations-06, M-transfer-24 | Medium: it conflicts with D4 |
| D-03 | **Someone who has lost access keeps receiving Realtime events.** Supabase caches channel permission until the token is refreshed or expires, and R9.15 lets the other person keep sending to a suspended student | A student is suspended with the chat open. Their teacher keeps writing. The student's browser receives an id for each message, so they can see that and when the teacher writes, until the token expires (usually an hour). The same happens on `user:{user_id}`. No text leaks. An admin suspended while connected gets the same for any chat they had joined. Rule 8 says access ends at once | The trigger broadcasts only if both people in the conversation are active and still a pair, and to `user:{user_id}` only if that user is active. Nothing else changes. Also don't let admins join chat channels unless a screen needs it | M-realtime-01, 02, 04 and 11, M-suspended-07 | Medium |
| D-04 | **Suspending a teacher and R9.15 conflict.** Section 4 says a teacher must be active for `teaches_as`, so their students lose the chat. R9.15 says the other person can still read and send | Not an attack. The test writer would find two right answers | The matrix uses section 4, which is stricter. Change R9.15 to cover only a suspended student | M-seen-teacher-02 | Medium: pick one |
| D-05 | **A 60-second link can work for an hour.** Supabase's CDN can keep serving a cached file after its link has expired. The cache time is set by whoever uploads, and the JavaScript client's default is 3,600 seconds | T1 opens a student's photo and keeps the URL. The student is transferred. T1 opens the same URL 40 minutes later and the CDN still serves the photo. The same works for an attachment that has been hidden. Gate 2 checks that links stop working | The server's file check refuses an object whose cache time is over 60 seconds, and the upload sets it to 0. Test it on the hosted project, because the docs don't say what 0 does | M-storage-05, M-links-01, M-hidden-04 | High until tested |
| D-06 | **Photo location is removed only in the browser.** The server checks the first bytes, not the location data | The re-encoding step fails on an old phone, or someone uploads with the signed link directly. The original photo, taken at home, reaches the teacher with its GPS position. That is the student's address, and rule 2 says teachers never see a student's address by any route | The server's file check also refuses (or strips) location data in JPG and PNG files | M-storage-05, M-leak-19 | High |
| D-07 | **Users can change their own login email.** C20 says they can change only their password, but Supabase Auth has its own call for changing an email, outside these policies | A student calls it with their token and moves the login to an address the school doesn't know. The trigger copies it into `student_contacts`. Or a teacher tries guessed addresses, and an "already registered" answer confirms that a student's address exists | Find a way to block it in Auth, or add a trigger on `auth.users` that refuses an email change not made by the server. Not yet confirmed which works | M-auth, M-leak-27 | Medium: needs a test |
| D-08 | **`log_admin_event` takes free `details`.** `audit_log` must hold no contact values | The screen that changes a login email passes the old and new address as `details`. Both stay in the log, which nobody can clean except by erasing a message or a file | Accept only ids and report filters in `details`, checked by a list of allowed keys | M-function-24, M-audit_log-08 | Medium |
| D-09 | **An unchecked file can be attached in a race.** The server reads the bytes, then attaches the path. Nothing ties the path to the object that was read. My earlier draft had a register, `private.uploads`, for this | A student uploads a real JPG and sends two "uploaded" requests at once. Both read good bytes. The first attaches the file. The student removes it, so the server deletes the object, and then uses the same 2-hour link to upload a disguised file of the same size. If the second request is still running, it attaches the path without reading the new bytes. It needs luck with timing | No register needed. Pass the id of the storage object that was read to the attach function, which compares it with the current object in the same transaction | M-storage-05, M-function-32 to 34 | Low |
| D-10 | **Teachers keep reading their ended assignments.** Section 3.2 lets a teacher read "their own rows", which includes ended ones | After a transfer, T1 can still select the old direct assignment, with Riya's id and the dates. No name. Rule 1 allows data only about students assigned now | Add `ended_at is null` to the teacher's condition | M-teacher_assignments-01 | Low |
| D-11 | **Any admin can make another admin (C21).** | Someone gets into one admin's account and creates a second admin. Suspending the first doesn't remove them | Keep C21, but notify every admin when an admin account is created, or require a second admin to approve it | M-function-30 | Low |
| D-12 | **Marks can change silently after publishing (C11).** | A teacher lowers a published mark weeks later. The student isn't told, and sees a different number with the same date | Keep C11, but notify the student, or show "corrected on" with the date | M-evaluations-07, M-result-05 | Low |
| D-13 | **Files that were uploaded but never linked stay in storage.** | A student removes a photo from a draft by calling the API directly, so the server never deletes the object. A guardian later asks for it to be erased, and no table points to it | The sweep deletes objects that no row links to after 24 hours | M-storage-05 | Low |

## 11. Open points

Neither the sources nor `design.md` settles these. The more restrictive answer is used until someone decides, except in O-06 to O-08, which follow from rules already in `design.md`.

| ID | Question | Answer used here | Affects | Who decides, and when |
|---|---|---|---|---|
| O-01 | **Does the student lose the old chat too?** D4 says "admins only" | Yes, the student loses it as well as the teacher. Families may not expect that | M-transfer-19 | Client, with D4 |
| O-02 | **Do students see groups they are in?** `design.md` only says that the owner writes them | No. They see no groups, and no classmates | M-groups-01, M-group_members-01, M-class_members-01 | Lead, before 1.1 |
| O-03 | **Can admins change a teacher's groups or draft homework?** | No. They can read them | M-groups-03, M-homework-03 | Lead, before 1.1 |
| O-04 | **Which classes, sections and subjects can people read?** `design.md` leaves it to this matrix | Only those that apply to them, not the whole school's list | M-classes-01, M-sections-01, M-subjects-01 | Lead, before 1.1 |
| O-05 | **Can an admin delete an unused class, section or subject?** The PDF says "admin writes" | No. They can only archive it | M-classes-04, M-sections-04, M-subjects-04 | Lead, before 1.7 |
| O-06 | **Does the author still read homework written for one student who has left?** | Yes, the text they wrote, but no row about the student. If the instructions name the student, the author still sees the name | M-homework-01 | Client, with D4 |
| O-07 | **Does a pair see each other's status?** `design.md` grants the `status` column | Yes, because it is granted. A teacher can see that a student is suspended. A student never sees it for a teacher, because an inactive teacher's profile isn't visible to them | M-profiles-01 | Lead, before 1.1 |
| O-08 | **Does `needs_teacher()` list deactivated students?** By its definition it does, because nobody teaches them | Yes, as defined. It may fill the list with students who have left | M-function-09 | Lead, before 1.7 |
| O-09 | **How is a whole student erased?** D5 says an admin can erase, and `design.md` covers only messages and files | Not possible yet | M-function-21 | Client with legal advice, before phase 4 |

**Other documents that need a change to match:** `PLAN.md` section 4 says only three places may use the secret key, and C1 makes it four. The same section gives one Storage path for all files, and there are three. `PLAN.md` task 4.1 says "report views", and they are functions.

## 12. Supabase facts

Checked on 13 Dec 2026 in the Supabase documentation and in its public source code.

| Fact | Where | Used in |
|---|---|---|
| Storage checks policies when a signed upload link is created, not when it is used. The link lasts 2 hours | Upload FAQ; Storage permissions | M-storage-04, M-links |
| Creating a signed download link needs only SELECT on `storage.objects`. Its expiry has a minimum of 1 second and no maximum, so a user with a read policy could make a link that lasts for years. This supports C1 | Storage permissions; the `getSignedURL` route in the Storage source | M-storage-02, M-leak-18 |
| Links work until they expire. One link can't be revoked; only rotating the signing key cancels them, all at once | Storage access control; Upload FAQ; URL signing keys | M-links |
| The CDN can serve a cached signed link after the link has expired. The cache time is set separately from the expiry | Smart CDN | D-05 |
| Uploads without overwriting need INSERT. Overwriting also needs SELECT and UPDATE. Removing needs SELECT and DELETE | Storage permissions | M-storage-01, 02 |
| Direct SQL deletes on `storage.objects` are refused by a trigger with `42501`, so delete tests must go through the Storage API | Storage source, migration 0055 | M-storage-01 |
| Private-channel access is decided by policies on `realtime.messages`: SELECT to receive, INSERT to send. `realtime.topic()` gives the topic, and `extension` is `broadcast` or `presence` | Realtime authorization | M-realtime, M-realtime_messages |
| Realtime caches that decision until the client sends a new token or the token expires | Realtime authorization | D-03 |
| Public channels work until "Allow public access" is turned off | Realtime authorization | M-config-05 |
| `realtime.messages` is granted to `anon` and `authenticated` by default (select, insert, update), so only its policies protect it. Database broadcasts are stored there for about 72 hours | Realtime source, `messages.sql`; Broadcast guide | M-realtime-10 |
| `realtime.send` turns its own errors into warnings. If the trigger lacks rights, messages silently don't arrive | Realtime source, `send.sql` | M-realtime_messages-05 |
| Postgres Changes doesn't apply row-level security to DELETE events | Postgres Changes guide | M-realtime-14 |
| Existing projects grant everything on new `public` tables, and EXECUTE on new functions, to `anon` and `authenticated`. Supabase is changing this default. EXECUTE also comes from `PUBLIC`, which needs its own revoke | Securing your API | M-config-03 |
| API roles have no privileges on tables in `auth`, and the schema isn't exposed | Views guide; Managing user data | M-auth |
| Users can edit their own `user_metadata` | Managing user data | M-auth-08 |
| Access tokens stay valid until they expire, even after the session is revoked | Sign-out guide | M-suspended |
| With a column missing from the grant, `select *` fails, and so does any read of that column | Column-level security guide | M-profiles-05 |
| A missing grant and a failed `with check` raise `42501`. A row filtered out by `using` raises nothing. `42501` becomes 403, or 401 when signed out | Row-level security guide; API error codes | M-refusal |

**Not confirmed.** Test these on a running project before relying on them.

| Question | Why it matters |
|---|---|
| Does a signed link respect a cache time of 0 or 60 seconds at the CDN? | D-05 and Gate 2 |
| Can a signed-in user's own email change be blocked, and does Supabase reveal that the new address is taken? | D-07 |
| Does blocking a login stop the token refresh at once? | M-suspended-08. The database rules don't depend on it |
| Does the API's estimated count reveal more than a rough table size? | M-leak-13 |
| Is GraphQL on by default in new projects? | M-leak-30 |
| Exactly what error each Storage and Realtime call gives when refused | The tests should check that nothing is returned, not the wording |
| Does local Storage behave like the hosted one for the delete trigger and the cache? | M-storage-01, D-05 |
