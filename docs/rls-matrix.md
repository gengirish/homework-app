# Permission matrix: group messaging app

Task A.4, written 15 Dec 2026 for Gate A; aligned the same day with `.kiro/specs/messaging-app/design.md` (commit `3ccd72f`) and the lead's rulings. It replaces the homework app's matrix, which is in git history (`docs/rls-matrix.md` at `0d2fe7c`). Every permission in the app, for the lead who writes the policies (task B.2) and for the builder who writes the pgTAP tests from this file without reading the policies (task B.5).

**Authority.** This file decides **who can do what**. `design.md` section 20 decides **names**: every function, helper, table, bucket and status here uses its names (MC50). Behind both stand `docs/decisions.md` (M1–M18, F1–F6, "How M1 is built") and the product rules in `CLAUDE.md`.

## Changelog

**15 Dec 2026, second pass (alignment with `design.md` section 20 and the lead's rulings).**

| Change | Ids |
|---|---|
| **Retired** (object dropped): the `settings` table; limits are fixed values in `get_upload_limits` (MC45) | `G-settings-01` to `-06` |
| **Retired**: `removed_messages`, replaced by `group_messages` (MC22) | `G-fn-10` |
| **Renamed, ids kept**: bucket `message-attachments` → `chat-attachments`; `claim_push_batch` → `claim_push`; outbox statuses `queued`, `sending` → `pending` with `claimed_until`; outbox `http_status` → `last_error` (a code) | `G-files-*`, `G-fn-34`, `G-push_outbox-*` |
| **Added**: `group_messages`, `update_group`, `link_parent`, `unlink_parent`, `push_health`, and the server-only `drop_push_subscriptions`, `note_sign_in_failure`, `sign_in_blocked`, `sweep` | `G-fn-24` to `-28`, `G-fn-37` to `-39`, `G-fn-46` |
| **Changed: members read no `profiles` rows** (lead ruling 4). `shares_group` and `sent_in_my_group` are gone; names come only from `group_people` and `group_messages` | `G-profiles-01`, `-05`, `-08` |
| **Changed: no direct writes** to `groups` and `parent_links`; they go through `update_group`, `link_parent`, `unlink_parent` | `G-groups-02`, `-03`, `G-parent_links-02`, `-04` |
| **Changed: admins are never group members** (MC14). Admin cells that relied on an admin's member row are gone; `mark_read` is for members only | `G-group_members-*`, `G-fn-05`, `G-fn-11`, `G-messages-12` |
| **Changed**: no `attachment_kind` column (the kind comes from `attachment_mime`); `rate_events` kinds are `message`, `upload`, `file_check`, `sign_in_fail`; archiving an archived group or restoring an active one changes nothing and succeeds; restoring into a taken name gives `name_taken`; removal offers parents with no other child in the group, ticked (MC16) | `G-messages-08`, `G-rate_events-*`, `G-fn-14` to `-16` |
| **Changed: error codes** follow `design.md` section 7 (`invalid_value` for bad input, `not_allowed`, `group_full`, `wrong_state` for a `client_id` reused in another group) | section 7 |
| **Changed: B.1 is done** (login is an internal email on `LOGIN_EMAIL_DOMAIN`; phone provider off). `G-auth-*` cover the email field. The 60-second link cache was proven online | `G-auth-*`, section 12 |
| **Changed: trigger-refused deletes** match `design.md`: `no_delete` on `messages` and `group_members`, append-only `audit_log`. Elsewhere the secret-key cell is "not used" (MO-23) | `*-04` |
| **Decided**: MO-02 to MO-16, MO-18, MO-20 | section 10 |
| **Added open points**: MO-21 (push host allowlist), MO-22 (`my_groups` for admins), MO-23 (more delete triggers) | section 10 |
| **Attacks** updated for the objects above; MA-68 to MA-76 added | section 8 |

**15 Dec 2026, first version** (commit `12ac8a3`).

| Section | What it holds |
|---|---|
| 1 | How to read a cell, and what a refusal looks like |
| 2 | The eleven actors |
| 3 | The conditions used in the cells |
| 4 | Tables |
| 5 | Storage bucket |
| 6 | Realtime channel |
| 7 | Database functions |
| 8 | Attack list (MA-01 …) |
| 9 | Settings the matrix depends on |
| 10 | Open points (MO-01 …) |
| 11 | Product rules traced to cells |
| 12 | Supabase facts |

## 1. How to read this

**Cells** hold one of these values. No cell is blank.

| Value | Meaning |
|---|---|
| no | Always refused. Section 1's refusal table says how |
| yes | Allowed for every row |
| yes: condition | Allowed only for rows that meet the condition. "Columns … only" means that writing any other column is refused |
| function only: name | Refused directly. Possible only through that function, under its conditions in section 7. `[server]` means only the server can run it, with the secret key, after checking the person's rights; the function checks them again |
| not used | For the **server only** column: the secret key bypasses row-level security, so it is technically possible, but no server code does it. The ESLint rule that limits `lib/supabase/admin.ts` to four modules (`design.md` 1.2), and review, enforce that |
| no (trigger) | Refused by a trigger, or by a missing grant that also binds the secret key. A test must prove it **with** the secret key |

**IDs.** In sections 4 to 6, ids ending in 01 to 04 are select, insert, update and delete (or the first actions of a bucket or channel). Higher numbers are rules about columns and behaviour. Add the actor code for one cell, for example `G-messages-01/RM`. Ids are stable: never renumber, only add. Retired ids are listed in the changelog and must not be reused. The prefix `G-` keeps them apart from the homework app's `M-` ids.

**What a refusal looks like.** Under each table, "Granted to `authenticated`" lists the operations that have a grant. That decides which refusal to expect.

| ID | Situation | Expected result |
|---|---|---|
| G-refusal-01 | Signed out, any table in `public` or `private` | Error `42501`. `anon` has no grants |
| G-refusal-02 | Signed in, operation **not** granted on the table | Error `42501` |
| G-refusal-03 | Signed in, operation granted, row not allowed: select, update or delete | No error and zero rows. After an update or delete, the test also checks as a superuser that the row is unchanged |
| G-refusal-04 | Signed in, insert granted, row not allowed | Error `42501` |
| G-refusal-05 | Signed in, update granted, but the changed row would break the condition | Error `42501` |
| G-refusal-06 | Signed in, reading or writing a column that isn't granted, including `select *` | Error `42501` |
| G-refusal-07 | Function the caller has no EXECUTE grant for (server-only functions, and everything for `anon`) | Error `42501` |
| G-refusal-08 | Function the caller may execute, but their role, membership, status or the target is wrong | Error `P0001`, message `not_found`, no detail or hint. Identical whether the target is missing or only forbidden |
| G-refusal-09 | Function the caller may use, but the input or the record's state is wrong | Error `P0001` whose message is a code from section 7, such as `group_archived`. It holds no id, name, phone or email |
| G-refusal-10 | Tables managed by Supabase (`storage.objects`, `realtime.messages`) | They keep Supabase's own grants: refused selects and updates give zero rows, refused inserts give `42501`, also when signed out |
| G-refusal-11 | A direct write that a trigger refuses | Error `P0001` with a code such as `immutable`, `rate_limited` or `login_change_refused` |
| G-refusal-12 | A value that breaks a check constraint on a direct write | Error `23514`. Functions turn check failures into `invalid_value` |

Through the API, `42501` arrives as HTTP 403 when signed in and 401 when signed out; `P0001` and `23514` as 400; `23505` as 409.

## 2. Actors

Role, status and `is_lead` are read from `profiles` on every request, never from the token or from `user_metadata`. **M14:** teachers, students and parents have the same rights in a group. They have separate columns only so that the tests cover each role.

"This group" is the group the row, file, channel or function argument belongs to. In the test seed (B.3) it is **Year 10 IGCSE Physics**.

| Code | Actor | Exact definition | Seed example (invented) |
|---|---|---|---|
| AD | Admin (coordinator) | `is_admin()` and not `is_lead()`. Admin rights apply to every group. Admins are never group members (MC14) | Kavya Menon, coordinator |
| LD | Lead | `is_lead()`: an active admin with `is_lead` true. Everything a coordinator can do, plus acting on admin accounts (M3, MC10) | Farah Siddiqui, lead |
| TG | Teacher in the group | Active teacher with a current member row (`removed_at` null) in this group, and the group isn't archived | Mr Daniel Okafor |
| SG | Student in the group | The same, role student | Riya Kapoor |
| PG | Parent in the group | The same, role parent | Sunita Kapoor, linked to Riya |
| OG | Member of another group | Active teacher, student or parent with current rows only in other groups. Test one of each role | Aarav Shah, student in Year 9 Chemistry only |
| RM | Removed member | Active teacher, student or parent whose row in this group has `removed_at` set, and who has no current row in it. They may still be in other groups | Leo Fernandes, student removed from Physics |
| AR | Member of an archived group | Active teacher, student or parent with a current member row in a group whose `archived_at` is set | Members of Year 11 Biology 2026 (archived) |
| SU | Suspended or deactivated | Anyone whose `is_active()` is false, whatever their role and memberships, with a token that hasn't expired: status `suspended` or `deactivated`, a token whose session has ended, or no profile. Test a suspended coordinator, a suspended lead, a suspended teacher in the group and a deactivated parent in the group. All get the same answers | Mr Omar Haddad (suspended teacher), Grace Liu (deactivated parent) |
| AN | Signed out | A request with only the publishable key (role `anon`) | – |
| SV | Server only | Server code using `SUPABASE_SECRET_KEY` (`service_role`), which bypasses row-level security. Only four modules may import it (`design.md` 1.2): accounts, files, the push sender, scheduled jobs | – |

**Fixtures the tests need** beyond B.3: a second coordinator (to show that a coordinator can't act on another admin); a person removed from one group who is still in another; a person removed and added back to the same group (M5); a parent with two linked children in this group, and one whose only linked child is in a different group; a hidden message, an erased message and a flagged message in this group; a message sent by an admin; a second archived group whose name an active group now uses; a push subscription for each of TG, SG, PG and SU; outbox rows `pending` before a removal and before a suspension; storage objects with no message, 23 and 25 hours old.

## 3. Conditions

**Helpers** in the `private` schema (`design.md` sections 5 and 20.1). They run with their owner's rights and an empty `search_path`, and return only true or false.

| Helper | True when |
|---|---|
| `may_act(user)` | That person's status is `active`. Used by triggers and the push sender about other people |
| `has_live_session()` | The token's `session_id` still exists in `auth.sessions`, belongs to `uid()`, and the session was started with a password. Kept from phase 1 |
| `is_active()` | `may_act(uid())` and `has_live_session()`, read from the tables on every call |
| `is_admin()` | `is_active()` and the caller's role is `admin` |
| `is_lead()` | `is_admin()` and the caller's `is_lead` is true |
| `admin_target_ok(person, actor default uid())` | The actor is a lead, **or** `person` isn't an admin. So a coordinator can't change any admin account's names, email, phone, status or password, their own included (M3, MC10). The only exceptions are written in their cells: a coordinator's own names (G-profiles-03) and their own password change (G-fn-31) |
| `is_member(group, person)` | A `group_members` row for them with `removed_at` null, whatever the group's state |
| `in_group(group)` | `is_active()`, `is_member(group, uid())`, and the group isn't archived |
| `may_read_group(group)` | `is_admin()` or `in_group(group)` |
| `may_join(topic)` | `is_active()`, the topic is `group:{id}`, and `may_read_group(id)` |

**Shorthand used in cells:** `visible_message(m)` means `in_group(m.group_id)` with `m.hidden_at` and `m.erased_at` null. It is the members' policy on `messages`, not a function (`design.md` 20.5).

**Every policy** checks `is_active()` first, also where a cell shows only `uid()`. Every table in `public` has row-level security on, and a table not in this document gives no access to anyone.

Values used: role `admin`, `teacher`, `student`, `parent`; status `active`, `suspended`, `deactivated`; flag outcome `cleared`, `hidden`; `push_status` `pending`, `sent`, `failed`, `skipped`.

## 4. Tables

### profiles

Columns: `id`, `role`, `full_name`, `display_name`, `status`, `is_lead`, `created_at`, `updated_at`.

Here, the row is one person's profile.

| ID | Action | AD | LD | TG | SG | PG | OG | RM | AR | SU | AN | SV |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| G-profiles-01 | select | yes: every row; columns `id, role, full_name, display_name` (status and `is_lead` through `admin_people`) | yes: the same | no: own details through `my_account`; other people's names through `group_people` and `group_messages` | no, as TG | no, as TG | no, as TG | no, as TG | no, as TG | no | no | not used |
| G-profiles-02 | insert | function only: create_user_records [server], role `teacher`, `student` or `parent`, `is_lead` false | function only: create_user_records [server], any role; `is_lead` only with role `admin` | no | no | no | no | no | no | no | no | yes: only inside create_user_records, after Auth has made the login |
| G-profiles-03 | update | yes: `admin_target_ok(id)` or `id = uid()`; columns `full_name, display_name` only | yes: any row; columns `full_name, display_name` only | no | no | no | no | no | no | no | no | not used |
| G-profiles-04 | delete | no | no | no | no | no | no | no | no | no | no | not used: people are deactivated, never deleted (MO-23) |

Granted to `authenticated`: select on `id, role, full_name, display_name`; update on `full_name, display_name`. Only admins pass the select policy.

- **G-profiles-05** Selecting `status` or `is_lead`, or `select *`, fails with `42501` for everyone, admins included. Each person reads their own status with `my_account`; admins read everyone's with `admin_people`. Members read no `profiles` rows at all, their own included (lead ruling 4), so a member can never tell that someone is suspended (MC12).
- **G-profiles-06** `status` changes only through `set_user_status`, `is_lead` only through `set_lead` or at creation. `role` never changes (trigger `guard`, MC11). `is_lead` true with a role other than `admin` gives `23514`.
- **G-profiles-07** The table has no phone, email or login column. A test checks the exact column list, so adding one fails the suite.
- **G-profiles-08** A removed member's name and label still show on their earlier messages to current members (M6, R7.5), through `group_messages`, which also names admins who posted. Current members' names come from `group_people`. Members see `display_name` only; `full_name` is for admins (MC13).
- **G-profiles-09** Names are never copied from anything the user can edit, such as `user_metadata`. A person can't change their own name.
- **G-profiles-10** Foreign keys are `on delete restrict` and no code deletes a profile (M11).

### person_contacts

Columns: `person_id`, `phone` (E.164), `login_suffix` (null or one letter, M2), `email` (optional), `created_at`, `updated_at`.

Here, the row holds one person's contact details. The login ID is `phone` followed by `login_suffix` (MC2). Product rule 2: only admins ever see this table.

| ID | Action | AD | LD | TG | SG | PG | OG | RM | AR | SU | AN | SV |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| G-person_contacts-01 | select | yes: every row, admins' included | yes: every row | no | no | no | no | no | no | no | no | not used |
| G-person_contacts-02 | insert | function only: create_user_records [server] | function only: create_user_records [server] | no | no | no | no | no | no | no | no | yes: only inside create_user_records |
| G-person_contacts-03 | update | yes: `admin_target_ok(person_id)`; column `email` only (`phone` and `login_suffix` are function only: approve_login_change [server]) | yes: any row; column `email` only | no | no | no | no | no | no | no | no | yes: `phone` and `login_suffix` only, by the `guard_login` trigger after an approved login change |
| G-person_contacts-04 | delete | no | no | no | no | no | no | no | no | no | no | not used (MO-23) |

Granted to `authenticated`: select; update on `email`. Admins are `authenticated` too, so row-level security, not the grant, keeps everyone else out.

- **G-person_contacts-05** A person can't read their own row. `my_account` returns their own login ID only.
- **G-person_contacts-06** There is no unique index on `phone` or `email`, because a violation message quotes the value, and a parent and child may share a phone number (M2, MC51). The login ID is unique in Auth. `create_user_records` and `approve_login_change` report a taken one as `phone_taken`, with no number.
- **G-person_contacts-07** Changes are written to `audit_log` by field name only (`audit_contact`). The values never reach it.
- **G-person_contacts-08** No planner statistics are kept on `phone`, `login_suffix` or `email`, and estimated counts are refused, as in phase 1 (`20261214100600_estimates.sql`). Otherwise a member could read a number from row-count guesses.
- **G-person_contacts-09** No email is ever sent (M12, R1.19). `email` is a record for admins only.
- **G-person_contacts-10** Embedding this table in a query on `profiles`, `group_members` or `messages` returns nothing for non-admins, and filtering on an embedded column gives the same answer whatever the pattern (MA-12).

### parent_links

Columns: `parent_id`, `student_id`, `created_by`, `created_at`. Primary key (`parent_id`, `student_id`).

Here, one row says that a parent is linked to a student. It feeds the parents offered by `add_members` and `remove_member`, and the label "Parent of Riya" in `group_people` and `group_messages`.

| ID | Action | AD | LD | TG | SG | PG | OG | RM | AR | SU | AN | SV |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| G-parent_links-01 | select | yes | yes | no | no | no | no | no | no | no | no | not used |
| G-parent_links-02 | insert | function only: link_parent | function only: link_parent | no | no | no | no | no | no | no | no | not used |
| G-parent_links-03 | update | no | no | no | no | no | no | no | no | no | no | not used |
| G-parent_links-04 | delete | function only: unlink_parent | function only: unlink_parent | no | no | no | no | no | no | no | no | not used |

Granted to `authenticated`: select.

- **G-parent_links-05** `link_parent` refuses a wrong role with `not_allowed`. `created_by` and `created_at` come from `uid()` and the database clock.
- **G-parent_links-06** A parent can't read their own links. Otherwise they could learn which groups their child is in that they aren't.
- **G-parent_links-07** Linking and unlinking are audited (`parent.linked`, `parent.unlinked`). Unlinking changes labels at once but removes nobody from a group.

### classes and subjects

The two tables have the same rules. Columns: `id`, `name`, `archived_at`, `created_at`, `updated_at`; `classes` also has `academic_year`.

Here, the rows are labels such as "Year 10" and "IGCSE Physics". They hold no personal data.

| ID | Action | AD | LD | TG | SG | PG | OG | RM | AR | SU | AN | SV |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| G-labels-01 | select | yes | yes | yes | yes | yes | yes | yes | yes | no | no | not used |
| G-labels-02 | insert | yes: columns `name` (and `academic_year` for classes) only | yes: the same | no | no | no | no | no | no | no | no | not used |
| G-labels-03 | update | yes: columns `name`, `archived_at` (and `academic_year`) only | yes: the same | no | no | no | no | no | no | no | no | not used |
| G-labels-04 | delete | no | no | no | no | no | no | no | no | no | no | not used |

Granted to `authenticated`: select, insert and update on the columns above.

- **G-labels-05** Archiving replaces deleting. `guard_archive` refuses to archive a label that a group that isn't archived still uses (`in_use`). `create_group` and `update_group` refuse an archived label with `invalid_value` (F5).
- **G-labels-06** Every test runs for both `classes` and `subjects`: `G-labels-01/SG` means two tests.

### groups

Columns: `id`, `name`, `subject_id`, `class_id`, `created_by`, `archived_at`, `archived_by`, `last_message_at`, `created_at`, `updated_at`.

Here, the row is this group.

| ID | Action | AD | LD | TG | SG | PG | OG | RM | AR | SU | AN | SV |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| G-groups-01 | select | yes: every group, archived included | yes: every group | yes: `in_group(id)` | yes: `in_group(id)` | yes: `in_group(id)` | no | no | no | no | no | not used: `claim_push` reads the name |
| G-groups-02 | insert | function only: create_group | function only: create_group | no | no | no | no | no | no | no | no | not used |
| G-groups-03 | update | function only: update_group (archived groups included), archive_group, restore_group | function only: update_group, archive_group, restore_group | no | no | no | no | no | no | no | no | not used: `last_message_at` is set by the `message_created` trigger |
| G-groups-04 | delete | no | no | no | no | no | no | no | no | no | no | not used: no delete function or grant (R3.13, MO-23) |

Granted to `authenticated`: select.

- **G-groups-05** Groups are never deleted (M7). Nobody has a delete grant.
- **G-groups-06** An archived group disappears for its members at once: no row, no messages, no files, no live channel, and `my_groups` leaves it out (M7, MC17, MO-01). Admins can still read, export and remove members. Nobody can post in it or be added to it (F5).
- **G-groups-07** A name is 1–60 characters and unique, ignoring case, among groups that aren't archived (MC18). `create_group`, `update_group` and `restore_group` refuse a clash with `name_taken` (R3.12). Every change is audited.

### group_members

Columns: `id`, `group_id`, `person_id`, `added_at`, `added_by`, `removed_at`, `removed_by`, `last_read_at`.

Here, one row is one stay of one person in this group (MC15). Re-adding someone creates a new row; at most one row per group and person has `removed_at` null.

| ID | Action | AD | LD | TG | SG | PG | OG | RM | AR | SU | AN | SV |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| G-group_members-01 | select | yes: every row, removed ones included | yes: every row | yes: own current row only: `person_id = uid() and removed_at is null and in_group(group_id)` | yes: own current row only, as TG | yes: own current row only, as TG | no | no, not even their own old row | no | no | no | not used |
| G-group_members-02 | insert | function only: add_members | function only: add_members | no | no | no | no | no | no | no | no | not used |
| G-group_members-03 | update | function only: remove_member (`removed_at, removed_by`) | function only: remove_member | function only: mark_read (own `last_read_at`) | function only: mark_read | function only: mark_read | no | no | no | no | no | not used |
| G-group_members-04 | delete | no | no | no | no | no | no | no | no | no | no | no (trigger `no_delete`) |

Granted to `authenticated`: select.

- **G-group_members-05** Members see who else is in the group only through `group_people`, which gives names and labels. They can't read other members' rows, so `last_read_at` never works as a read receipt (MC25).
- **G-group_members-06** `added_at` and `removed_at` come from the database clock. `last_read_at` starts at the time of adding and only moves forward, to a message's database time (MC26). A trigger refuses any other update.
- **G-group_members-07** Rows are never deleted: membership history is evidence. `no_delete` refuses a delete, the secret key included.
- **G-group_members-08** Someone added later, or added back after removal, sees the group's whole history from its first message (M5). Someone removed loses all of it at once, their own messages included (M6).
- **G-group_members-09** `person_id` is never an admin (trigger, MC14). A group has at most 200 current members (MC19).

### messages

Columns: `id`, `group_id`, `sender_id`, `client_id`, `body`, `attachment_path`, `attachment_mime`, `attachment_size`, `created_at`, `hidden_at`, `hidden_by`, `hidden_reason`, `erased_at`, `erased_by`.

Here, the row is a message in this group.

| ID | Action | AD | LD | TG | SG | PG | OG | RM | AR | SU | AN | SV |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| G-messages-01 | select | yes: every message in every group, hidden and archived included (an erased one has no body or attachment) | yes: the same | yes: `visible_message(id)`, the whole history (M5) | yes: `visible_message(id)` | yes: `visible_message(id)` | no | no, their own earlier messages included (M6) | no | no | no | not used: `claim_push` reads what the sender needs |
| G-messages-02 | insert | function only: send_message, send_attachment [server]; group not archived (M15) | function only: send_message, send_attachment [server]; group not archived | function only: send_message, send_attachment [server]; `in_group(group_id)` | function only: send_message, send_attachment [server]; `in_group(group_id)` | function only: send_message, send_attachment [server]; `in_group(group_id)` | no | no | no | no | no | yes: only inside send_attachment, for the person, after the file check |
| G-messages-03 | update | function only: hide_message | function only: hide_message, erase_content | no | no | no | no | no | no | no | no | no (trigger `guard_message`) |
| G-messages-04 | delete | no | no | no | no | no | no | no | no | no | no | no (trigger `no_delete`) |

Granted to `authenticated`: select on every column except `attachment_path` (since 17 Dec 2026, migration `20261217100000`). Nothing else: every write goes through a function.

- **G-messages-05** `sender_id` is `uid()` (or the person named in `send_attachment`, checked again) and `created_at` is the database clock. No function takes a time or a sender from the caller (rule 5).
- **G-messages-06** `guard_message` refuses any update other than hiding and erasure (`immutable`), for every role, the secret key included. Only `hide_message` (the `hidden_*` columns) and `erase_content` (empties `body` and the attachment columns, sets `erased_*` and, if not set, `hidden_*`) change a row. Nobody edits a message, admins included (M9).
- **G-messages-07** A hidden or erased message returns no row to members. `group_messages` returns it to them with `is_hidden` true and no body or attachment, so the chat shows "Removed by admin".
- **G-messages-08** `body` is 1–2,000 characters after trimming (M8); a message has a body, an attachment or both, unless erased. The three attachment columns are all set or all null. There is no `attachment_kind` column: photo or PDF is worked out from `attachment_mime` (`image/jpeg`, `image/png`, `application/pdf`).
- **G-messages-09** `(sender_id, client_id)` is unique (MC52). The same `client_id` again in the same group returns the first message and stores nothing; in another group it gives `wrong_state`. Nobody can collide with another person's key.
- **G-messages-10** The `message_created` trigger refuses more than 20 messages a minute from one sender (`rate_limited`), counted in `private.rate_events` with kind `message`, whichever way the message arrives.
- **G-messages-11** A trigger checks every new message with text for phone numbers, emails, links, number words and phrases (`design.md` section 11) and writes `message_flags`. It never blocks the message (M10).
- **G-messages-12** The trigger writes one `push_outbox` row for each current member except the sender whose status is `active`, if the group isn't archived, in the same transaction, sets `groups.last_message_at`, and broadcasts `message_created` with the id. Admins aren't members, so they get no push (MC14).
- **G-messages-13** No table of this app is in the `supabase_realtime` publication.
- **G-messages-14** No person reads `attachment_path`, admins included: selecting it is refused (`42501`). The files module selects the message by id as the person, then gets the path from the server-only `attachment_path_for` (G-fn-50, G-files-03); the secret key still has no select on `messages`. Added 17 Dec 2026 after the C.2 to C.4 reviews.

### message_flags

Columns: `message_id`, `reasons`, `created_at`, `reviewed_at`, `reviewed_by`, `outcome`.

Here, the flag on a message in this group.

| ID | Action | AD | LD | TG | SG | PG | OG | RM | AR | SU | AN | SV |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| G-message_flags-01 | select | yes | yes | no | no | no | no | no | no | no | no | not used |
| G-message_flags-02 | insert | no | no | no | no | no | no | no | no | no | no | no: only the trigger on `messages` writes rows |
| G-message_flags-03 | update | function only: review_flag, hide_message | function only: review_flag, hide_message | no | no | no | no | no | no | no | no | not used |
| G-message_flags-04 | delete | no | no | no | no | no | no | no | no | no | no | not used (MO-23) |

Granted to `authenticated`: select.

- **G-message_flags-05** Nobody but admins can tell that a message was flagged, the sender included, by any table, function, live event or push (lead ruling 1, R5.22, R9.9). `group_messages` has no flag column.
- **G-message_flags-06** `reasons` holds codes only (`phone`, `email`, `link`, `number_words`, `phrase`), never the matched text.

### push_subscriptions

Columns: `id`, `user_id`, `endpoint`, `p256dh`, `auth`, `platform`, `last_success_at`, `created_at`.

Here, the row is one browser's push subscription. "Own" means `user_id = uid()`. Nobody, admins included, reads anyone else's; admins see counts only through `push_health`.

| ID | Action | AD | LD | TG | SG | PG | OG | RM | AR | SU | AN | SV |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| G-push_subscriptions-01 | select | yes: own rows only | yes: own rows only | yes: own rows only | yes: own rows only | yes: own rows only | yes: own rows only | yes: own rows only | yes: own rows only | no | no | function only: claim_push, which returns the recipient's subscriptions; test_push_target, which returns the one subscription of the person the server names with the endpoint the browser gave (G-fn-51) |
| G-push_subscriptions-02 | insert | function only: save_push_subscription | function only: save_push_subscription | function only: save_push_subscription | function only: save_push_subscription | function only: save_push_subscription | function only: save_push_subscription | function only: save_push_subscription | function only: save_push_subscription | no | no | not used |
| G-push_subscriptions-03 | update | no | no | no | no | no | no | no | no | no | no | function only: record_push_result and record_test_push (`last_success_at` only; record_test_push only on the named person's own rows, G-fn-52) |
| G-push_subscriptions-04 | delete | function only: delete_push_subscription (own) | function only: delete_push_subscription (own) | function only: delete_push_subscription (own) | function only: delete_push_subscription (own) | function only: delete_push_subscription (own) | function only: delete_push_subscription (own) | function only: delete_push_subscription (own) | function only: delete_push_subscription (own) | no | no | function only: record_push_result and record_test_push (after HTTP 404 or 410; record_test_push only the named person's own rows), drop_push_subscriptions (on a password reset, MC7) |

Granted to `authenticated`: select on `id, endpoint, platform, created_at, last_success_at`.

- **G-push_subscriptions-05** `p256dh` and `auth` are the browser's encryption keys. Only the push sender reads them; the owner doesn't need them back, so they aren't granted.
- **G-push_subscriptions-06** One endpoint belongs to one person. `save_push_subscription` moves an endpoint from whoever had it to the caller, so on a shared phone the person who signed in last and allowed notifications gets them (MC34). It never says that the endpoint belonged to someone else.
- **G-push_subscriptions-07** `endpoint` starts with `https://` (check). This matrix also asks that its host be on a list of known push services, so the push sender can't be aimed at another server (MO-21, MA-41).
- **G-push_subscriptions-08** Sign-out calls `delete_push_subscription` before ending the session. A suspended person's rows stay, but they receive nothing: the queue skips them and `claim_push` checks again (G-push_outbox-06).

### push_outbox

Columns: `id` (bigint), `message_id`, `recipient_id`, `status`, `attempts`, `claimed_until`, `last_error`, `created_at`, `sent_at`. Unique (`message_id`, `recipient_id`).

Here, one row per message and recipient. Only the push sender touches it.

| ID | Action | AD | LD | TG | SG | PG | OG | RM | AR | SU | AN | SV |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| G-push_outbox-01 | select | no | no | no | no | no | no | no | no | no | no | function only: claim_push |
| G-push_outbox-02 | insert | no | no | no | no | no | no | no | no | no | no | no: only the `message_created` trigger writes rows, in the message's transaction |
| G-push_outbox-03 | update | no | no | no | no | no | no | no | no | no | no | function only: claim_push, record_push_result |
| G-push_outbox-04 | delete | no | no | no | no | no | no | no | no | no | no | function only: sweep (rows older than 30 days, MC39) |

Granted to `authenticated`: nothing. Admins see daily counts only through `push_health`.

- **G-push_outbox-05** No text, name, endpoint or phone number is stored. `last_error` is a code (`gone`, `rate_limited`, `server_error`, `timeout`, `bad_request`, `max_attempts`, `expired`, or a skip reason), never the push service's message. The title and body are built in SQL at claim time.
- **G-push_outbox-06** `claim_push` checks each row again when it claims it, and marks it `skipped` if the recipient can't act (`inactive`), was removed (`not_member`), the group is archived (`group_archived`), the message is hidden or erased (`hidden`), or they have no subscription (`no_device`). Nothing is sent for a skipped row (rule 8).
- **G-push_outbox-07** A claim sets `claimed_until` 2 minutes ahead; the status stays `pending`. A row older than 24 hours becomes `failed` with `expired`; the fifth failed attempt becomes `failed` with `max_attempts` (MC35, MC37).

### audit_log

Columns: `id`, `actor_id`, `action`, `entity`, `entity_id`, `before`, `after`, `reason`, `at`, `erased_at`.

Here, only admins can read it, and nobody can change it.

| ID | Action | AD | LD | TG | SG | PG | OG | RM | AR | SU | AN | SV |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| G-audit_log-01 | select | yes | yes | no | no | no | no | no | no | no | no | not used |
| G-audit_log-02 | insert | no | no | no | no | no | no | no | no | no | no | no: only triggers and functions write, as their owner |
| G-audit_log-03 | update | no | no | no | no | no | no | no | no | no | no | no (trigger `append_only`) |
| G-audit_log-04 | delete | no | no | no | no | no | no | no | no | no | no | no (trigger `append_only`) |

Granted to `authenticated`: select.

- **G-audit_log-05** `at` comes from the database clock and `actor_id` from `uid()`, or from the admin named in a server-only function. A null `actor_id` means a job.
- **G-audit_log-06** No role has UPDATE, DELETE or TRUNCATE, `service_role` included (`42501`), and `append_only` and `append_only_truncate` refuse them too. The one exception is the redaction inside `erase_content`, which empties the copied content and sets `erased_at`.
- **G-audit_log-07** When a message is hidden, `before` holds its original text, attachment path, sender and time (rule 6).
- **G-audit_log-08** Contact and login changes are logged by field name, without values. Password resets name the admin and the person, never a password. Links, tokens and push keys are never logged.
- **G-audit_log-09** Logged (`design.md` section 13): `user.created`, `user.name_changed`, `user.status_changed`, `user.lead_changed`, `user.password_reset`, `user.login_changed`, `contact.changed`, `parent.linked`, `parent.unlinked`, label changes, `group.created`, `group.updated`, `group.archived`, `group.restored`, `member.added`, `member.removed`, `group.exported`, `message.hidden`, `flag.cleared`, `content.erased`. No app-written entries (MC46).

### private.rate_events

Columns: `user_id` (null for `sign_in_fail`), a key, `kind`, `at`. Kinds: `message`, `upload`, `file_check`, `sign_in_fail` (lead ruling 5). For `sign_in_fail` the key is an HMAC of the login ID, never the number (MC9).

| ID | Action | AD | LD | TG | SG | PG | OG | RM | AR | SU | AN | SV |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| G-rate_events-01 | select | no | no | no | no | no | no | no | no | no | no | function only: sign_in_blocked (kind `sign_in_fail`); the other kinds are read by triggers and functions |
| G-rate_events-02 | insert | no | no | no | no | no | no | no | no | no | no | function only: note_sign_in_failure (kind `sign_in_fail`); `message`, `upload` and `file_check` are written by `message_created`, `prepare_upload` and `count_file_check` |
| G-rate_events-03 | update | no | no | no | no | no | no | no | no | no | no | not used |
| G-rate_events-04 | delete | no | no | no | no | no | no | no | no | no | no | function only: sweep (rows older than a day) |

Granted to `authenticated`: nothing. The API doesn't expose `private`.

### private.approved_password_changes

Columns: `user_id`, `approved_by`, `expires_at`. The server's note that one password change is allowed. Kept from phase 1 (K5).

| ID | Action | AD | LD | TG | SG | PG | OG | RM | AR | SU | AN | SV |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| G-approved_password_changes-01 | select | no | no | no | no | no | no | no | no | no | no | not used: the `guard_login` trigger reads it |
| G-approved_password_changes-02 | insert | no | no | no | no | no | no | no | no | no | no | function only: approve_password_change |
| G-approved_password_changes-03 | update | no | no | no | no | no | no | no | no | no | no | not used |
| G-approved_password_changes-04 | delete | no | no | no | no | no | no | no | no | no | no | not used: `guard_login` uses the approval up; `sweep` deletes expired rows |

Granted to `authenticated`: nothing.

- **G-approved_password_changes-05** An approval works once, for one person, for one minute.

### private.approved_login_changes

Columns: `user_id`, `new_login`, `approved_by`, `expires_at`. Replaces phase 1's `approved_email_changes`. `new_login` is a login ID, so a phone number: the row lives 5 minutes at most.

| ID | Action | AD | LD | TG | SG | PG | OG | RM | AR | SU | AN | SV |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| G-approved_login_changes-01 | select | no | no | no | no | no | no | no | no | no | no | not used: the `guard_login` trigger reads it |
| G-approved_login_changes-02 | insert | no | no | no | no | no | no | no | no | no | no | function only: approve_login_change |
| G-approved_login_changes-03 | update | no | no | no | no | no | no | no | no | no | no | not used |
| G-approved_login_changes-04 | delete | no | no | no | no | no | no | no | no | no | no | not used: `guard_login` uses it up; `sweep` deletes expired rows |

Granted to `authenticated`: nothing.

- **G-approved_login_changes-05** An approval works once, for one person and exactly one new login ID, for 5 minutes.

### auth.users (and every other table in the `auth` schema)

Managed by Supabase. Decided in B.1 (`docs/decisions.md`, "How M1 is built"; MC1, MC3): every login is an email-and-password user whose address is made from the login ID (digits and the M2 letter, without `+`) on the domain in `LOGIN_EMAIL_DOMAIN`, which receives no mail. The phone provider stays off. The address **is** the phone number in another form, so product rule 2 applies to it.

| ID | Action | AD | LD | TG | SG | PG | OG | RM | AR | SU | AN | SV |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| G-auth-01 | select | no | no | no | no | no | no | no | no | no | no | yes: accounts module, through the Auth admin API, to find a login when resetting it or changing its login ID |
| G-auth-02 | insert | no | no | no | no | no | no | no | no | no | no | yes: accounts module creates the login, already confirmed, then calls create_user_records |
| G-auth-03 | update | no | no | no | no | no | no | no | no | no | no | yes: password only with an approval in `approved_password_changes`; email only to the address built from the login ID in an approval in `approved_login_changes`; otherwise `guard_login` refuses |
| G-auth-04 | delete | no | no | no | no | no | no | no | no | no | no | yes: only the login just created, if create_user_records then fails (`design.md` 7.5); otherwise never, and the foreign key from `profiles` refuses it |

Granted to `authenticated`: nothing.

- **G-auth-05** `guard_login` refuses, for every caller, a new password without an unexpired approval (`password_change_refused`), and a new `email` or `email_change`, or any `phone` or `phone_change`, without an approval for exactly that value (`login_change_refused`). The person's own calls to Auth to change their email, phone or password are therefore always refused (C33, C46, K5). Creating a login isn't affected. When an approved login change goes through, it uses up the approval, copies the new phone and suffix to `person_contacts`, ends every session of that login, and writes `user.login_changed` without the number (MC8).
- **G-auth-06** A person sees their own login ID only in their own session and through `my_account`. No other view, embed or function returns it, and the server never shows or logs the internal address.
- **G-auth-07** Users can edit their own `user_metadata`, so no policy, function or trigger relies on it.
- **G-auth-08** Sign-up, email confirmations and the phone provider are off, and no SMTP sender is configured (rule 3, G-config-01, -02). Only the accounts module creates logins, after checking that the caller is an active admin (a lead for an admin account).

### realtime.messages

Managed by Supabase. The policy `messaging_receive` here decides who can join a private channel (section 6).

| ID | Action | AD | LD | TG | SG | PG | OG | RM | AR | SU | AN | SV |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| G-realtime_messages-01 | select | yes: `extension = 'broadcast'` and `may_join(topic)`: topic `group:<id>` for any group | yes: the same | yes: `extension = 'broadcast'` and `may_join(topic)`: topic `group:<id>` with `in_group(<id>)` | yes: as TG | yes: as TG | no | no | no | no | no | not used |
| G-realtime_messages-02 | insert | no | no | no | no | no | no | no | no | no | no | not used: `private.broadcast` in the triggers calls `realtime.send` |
| G-realtime_messages-03 | update | no | no | no | no | no | no | no | no | no | no | not used |
| G-realtime_messages-04 | delete | no | no | no | no | no | no | no | no | no | no | not used |

Granted: Supabase's own grants. Expect G-refusal-10.

- **G-realtime_messages-05** There is no INSERT policy, so no browser can send on a private channel, and none for `presence`.

## 5. Storage bucket: chat-attachments

Private bucket, size limit 10 MB, types PDF, JPG and PNG (M8). Path inside it: `{group_id}/{name}.{ext}`, where the database makes the name: a version 4 uuid for the upload, a version 8 uuid for the kept file (C48). The file library is kept from phase 2 with the folder keyed by group (`design.md` section 10).

Here, "the file" is the attachment of a message in this group. **read** is any direct Storage call with a user token (download, list, info, or making a signed link yourself). **upload** is putting a new file in, which a person can do only with an upload link from the server. **sign URL** is the server's `openFile(message_id)` giving a person a 60-second download link.

| ID | Action | AD | LD | TG | SG | PG | OG | RM | AR | SU | AN | SV |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| G-files-01 | read | no | no | no | no | no | no | no | no | no | no | yes: files module only, for the file check and to sign links |
| G-files-02 | upload | yes: with a link the server issued for this group; group not archived | yes: the same | yes: with a link the server issued; `in_group(group)` | yes: as TG | yes: as TG | no | no | no | no | no | yes: issues the link only for the path `prepare_upload` just returned to that person, with overwriting off |
| G-files-03 | sign URL | yes: attachment of any message in any group, hidden and archived included; not erased | yes: the same | yes: the message is visible under G-messages-01 | yes: as TG | yes: as TG | no | no | no | no | no | yes: signs only after selecting the message by id as the person (their own client, so row-level security applies), then gets its path from `attachment_path_for` (G-fn-50), which checks the same right again; 60 seconds |
| G-files-04 | write without a link (upload, replace, move, copy) | no | no | no | no | no | no | no | no | no | no | yes: the files module moves a new upload to its version 8 name before the check; it never overwrites a linked file |
| G-files-05 | delete object | no | no | no | no | no | no | no | no | no | no | yes: only objects listed by `unlinked_files` (unlinked for over 24 hours, which includes the file of an erased message) |

Granted: Supabase's own grants on `storage.objects`, with **no** policy for `authenticated` or `anon` (C1). Direct calls give zero rows or `42501` (G-refusal-10). When no link is allowed, the server answers `not_found`.

- **G-files-06** `storage.buckets`: select, insert, update and delete are "no" for every person. The bucket is private.
- **G-files-07** **File check** (kept, C48): after an upload the server calls `count_file_check`, moves the object to its version 8 name, then refuses it at the first problem: over the size limit (`file_too_large`); a cache time over 60 seconds (`cache_time`, C31); first bytes that aren't JPG, PNG or PDF, or don't match the stored type, or a packed file (`file_type`); a JPG or PNG with a location in EXIF or XMP, or extra data after the image (`photo_location`, C32, C45). HEIC is converted in the browser; a HEIC upload gets `file_type`.
- **G-files-08** If the check passes, the server calls `send_attachment` with the object's id. That function checks the person's rights, the group's state, the path's folder and version 8 name, the object's id (`file_changed`) and its age (`file_missing` over 12 hours) again (C35, C37).
- **G-files-09** The original file name is never stored or shown (C24). Paths hold only ids and an extension; exports use system names such as `photo-1a2b3c4d.jpg`.
- **G-files-10** A link can't be cancelled once issued. A link issued just before a removal, suspension, archive or hiding works for at most 60 seconds; Supabase's cache was proven online on 15 Dec 2026 not to keep it alive longer (MA-25).
- **G-files-11** Files are kept permanently (M11). Only `erase_content` unlinks one, and the sweep then deletes it.

## 6. Realtime channel: group:{id}

One private topic per group (`design.md` section 8, MC32). All traffic comes from database triggers through `private.broadcast`. Events: `message_created` and `message_hidden` (also sent on erasure), each with `{ message_id }` only. The channel is only a hint (F6): screens read again on join, on return to the front and every 60 seconds.

| ID | Action | AD | LD | TG | SG | PG | OG | RM | AR | SU | AN | SV |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| G-rt-01 | join `group:{id}`, private | yes: any group | yes: any group | yes: `in_group(id)` | yes: `in_group(id)` | yes: `in_group(id)` | no | no | no | no | no | not used: the server never subscribes |
| G-rt-02 | receive on `group:{id}` | yes: while joined | yes: while joined | yes: while joined; see G-rt-11 for the time after access ends | yes: as TG | yes: as TG | no | no new join; an open socket from before the removal may get bare ids until its token is refreshed (G-rt-11) | no new join; as RM for an open socket | no new join; as RM for an open socket | no | not used |
| G-rt-03 | send on `group:{id}`, by socket or REST | no | no | no | no | no | no | no | no | no | no | no: only the database triggers send, through `realtime.send` |
| G-rt-04 | presence on any channel: track or read | no | no | no | no | no | no | no | no | no | no | not used |
| G-rt-05 | join `group:{id}` as a public channel | no | no | no | no | no | no | no | no | no | no | not used |
| G-rt-06 | any other topic (`user:…`, a wildcard, `realtime:*`), private or public | no | no | no | no | no | no | no | no | no | no | not used |
| G-rt-07 | Postgres Changes on any table | no | no | no | no | no | no | no | no | no | no | not used |

| ID | Rule | Expected result |
|---|---|---|
| G-rt-08 | Payload of every broadcast | The event name and one message id. No body, sender, name, group name or attachment path |
| G-rt-09 | A broadcast fails | The message is still stored; the next read shows it |
| G-rt-10 | After `hide_message` or `erase_content` | `message_hidden` with the id goes on the group's topic. The app drops what it showed and shows "Removed by admin" |
| G-rt-11 | Access lost while connected (removed, group archived, suspended, deactivated, session ended) | Supabase keeps a channel's permission until the client sends a new token or the token expires. Until then the socket may still get bare ids, but every read through the API gives nothing. Access tokens last 10 minutes (G-config-08). The gap is accepted (lead ruling 7, MC32, MO-02) |
| G-rt-12 | Publication `supabase_realtime` | Contains no table of this app, so Postgres Changes gives nothing; delete events there would skip row-level security |
| G-rt-13 | Being added, removed or archived out | No event. My groups reads again on return to the front and every 60 seconds; an open chat whose next read gives `not_found` goes back to My groups |

## 7. Database functions

`EXECUTE` is revoked from `public` and `anon`, granted to `authenticated` for the functions people call, and only to `service_role` for the server-only ones. Each has an empty `search_path`. The ones people call check `is_active()` first, except `my_account`. Anyone refused gets `not_found` (G-refusal-08). Signed-out callers, and people calling a server-only function, get `42501`.

The server-only (SV) cell for a function people call is always "not used": with the secret key `uid()` is null, so the function answers `not_found`. The server calls these functions with the person's own client.

### Functions people call

| ID | Function | AD | LD | TG | SG | PG | OG | RM | AR | SU | AN | SV |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| G-fn-01 | `my_account()` | yes | yes | yes | yes | yes | yes | yes | yes | yes: own details only | no | not used |
| G-fn-02 | `admin_people()` | yes | yes | no | no | no | no | no | no | no | no | not used |
| G-fn-03 | `set_user_status(user_id, status, reason)` | yes: `admin_target_ok(user_id)`, not themselves | yes: not themselves, and not the last lead who can act | no | no | no | no | no | no | no | no | not used |
| G-fn-04 | `set_lead(user_id, is_lead)` | no | yes: the person is an admin; not themselves; not the last lead who can act | no | no | no | no | no | no | no | no | not used |
| G-fn-05 | `my_groups()` | yes: always empty, as admins are never members (MO-22) | yes: the same | yes: groups where `in_group`, this one included | yes: as TG | yes: as TG | yes: their own groups; never this one | yes: groups they are still in; never this one | yes: their other groups; never the archived one | no | no | not used |
| G-fn-06 | `group_people(group)` | yes: any group | yes: any group | yes: `in_group(group)` | yes: `in_group(group)` | yes: `in_group(group)` | no | no | no | no | no | not used |
| G-fn-07 | `send_message(group, client_id, body)` | yes: group not archived (M15) | yes: group not archived | yes: `in_group(group)` | yes: `in_group(group)` | yes: `in_group(group)` | no | no | no | no | no | not used |
| G-fn-08 | `prepare_upload(group, mime, size)` | yes: group not archived | yes: group not archived | yes: `in_group(group)` | yes: `in_group(group)` | yes: `in_group(group)` | no | no | no | no | no | not used |
| G-fn-09 | `count_file_check()` | yes | yes | yes | yes | yes | yes | yes | yes | no | no | not used |
| G-fn-11 | `mark_read(group, message)` | no: admins are never members | no | yes: `in_group(group)`, and the message is in that group | yes: as TG | yes: as TG | no | no | no | no | no | not used |
| G-fn-12 | `create_group(name, subject, class)` | yes | yes | no | no | no | no | no | no | no | no | not used |
| G-fn-13 | `add_members(group, person_ids, parent_ids)` | yes: group not archived | yes: group not archived | no | no | no | no | no | no | no | no | not used |
| G-fn-14 | `remove_member(group, person, parent_ids)` | yes: archived groups included | yes: archived groups included | no | no | no | no | no | no | no | no | not used |
| G-fn-15 | `archive_group(group, reason)` | yes | yes | no | no | no | no | no | no | no | no | not used |
| G-fn-16 | `restore_group(group)` | yes | yes | no | no | no | no | no | no | no | no | not used |
| G-fn-17 | `hide_message(message, reason)` | yes: any group, archived included | yes: the same | no | no | no | no | no | no | no | no | not used |
| G-fn-18 | `review_flag(message)` | yes | yes | no | no | no | no | no | no | no | no | not used |
| G-fn-19 | `export_group(group, from, to, format)` | yes: any group, archived included | yes: the same | no | no | no | no | no | no | no | no | not used |
| G-fn-20 | `erase_content(message, reason)` | no | yes (P1, only if the legal advice requires it) | no | no | no | no | no | no | no | no | not used |
| G-fn-21 | `get_upload_limits()` | yes | yes | yes | yes | yes | yes | yes | yes | no | no | not used |
| G-fn-22 | `save_push_subscription(endpoint, p256dh, auth, platform)` | yes: for themselves | yes: for themselves | yes: for themselves | yes: for themselves | yes: for themselves | yes: for themselves | yes: for themselves | yes: for themselves | no | no | not used |
| G-fn-23 | `delete_push_subscription(endpoint)` | yes: own endpoint | yes: own endpoint | yes: own endpoint | yes: own endpoint | yes: own endpoint | yes: own endpoint | yes: own endpoint | yes: own endpoint | no | no | not used |
| G-fn-24 | `group_messages(group, before, after, limit)` | yes: any group, archived included (`may_read_group`) | yes: the same | yes: `in_group(group)` | yes: `in_group(group)` | yes: `in_group(group)` | no | no | no | no | no | not used |
| G-fn-25 | `update_group(group, name, subject, class)` | yes: archived groups included | yes: the same | no | no | no | no | no | no | no | no | not used |
| G-fn-26 | `link_parent(parent, student)` | yes | yes | no | no | no | no | no | no | no | no | not used |
| G-fn-27 | `unlink_parent(parent, student)` | yes | yes | no | no | no | no | no | no | no | no | not used |
| G-fn-28 | `push_health(days, tz)` | yes | yes | no | no | no | no | no | no | no | no | not used |
| G-fn-47 | `admin_group_history(group, from, to, sender, type, before_at, before_id, limit)` | yes: any group, archived included | yes: the same | no | no | no | no | no | no | no | no | not used |
| G-fn-48 | `admin_group_events(group, before_at, before_key, limit)` | yes: any group, archived included | yes: the same | no | no | no | no | no | no | no | no | not used |
| G-fn-49 | `export_group_json(group, from, to, format)` | yes: any group, archived included | yes: the same | no | no | no | no | no | no | no | no | not used |

What each one does, what it returns, and the errors an allowed caller can get besides `not_found` (`design.md` section 7):

| Function | What it does and returns | Errors |
|---|---|---|
| G-fn-01 `my_account` | The caller's own id, role, full name, display name, status, `is_lead` and login ID. Works while suspended, so the app can explain why nothing loads. Nothing about anyone else | none |
| G-fn-02 `admin_people` | For every person: role, names, status, `is_lead`, phone, login suffix and email, for the People screens | none |
| G-fn-03 `set_user_status` | Changes another person's status with the reason, ends their sessions in the same transaction (reactivating ends their old sessions too), writes `user.status_changed`. Effect from the next statement (rule 8). Doesn't ban in Auth (F3) | `not_allowed` (self, or the last lead who can act) |
| G-fn-04 `set_lead` | Makes an admin a lead or not, with an audit entry | `not_allowed` (self, the last lead who can act, or not an admin) |
| G-fn-05 `my_groups` | One row per group where the caller is a current member and that isn't archived: id, name, subject and class names, last message id, last sender name, preview (first line cut at 80 characters, or `Photo`, `PDF`, `Removed by admin`), last message time, unread count (others' messages, not hidden or erased, after `last_read_at`, up to 100). Never a phone, email or status | none |
| G-fn-06 `group_people` | Current members who aren't deactivated: person id, `display_name`, label (`Admin` never appears, as admins aren't members; `Teacher`, `Student`, "Parent of" the linked children **who are current members of this group**, or `Parent`), role, `is_me`. Never a phone, email, login ID, status, read point or removed member | none |
| G-fn-07 `send_message` | Stores a text message with the database time and `uid()` as sender. Returns id and time. Same `client_id` in the same group: returns the first message and stores nothing | `group_archived` (admins only; members get `not_found`), `invalid_value`, `rate_limited`, `wrong_state` (`client_id` used in another group) |
| G-fn-08 `prepare_upload` | Checks type, size and rate (60 in 10 minutes, 150 a day). Returns the bucket and a new version 4 path in the group's folder, which the caller can't choose | `group_archived` (admins only), `file_type`, `file_too_large`, `rate_limited`, `upload_limit` |
| G-fn-09 `count_file_check` | Counts one file check for the caller, before the server reads an upload. At most 60 in 10 minutes | `rate_limited` |
| G-fn-11 `mark_read` | Moves the caller's `last_read_at` forward to that message's database time. Returns the caller's unread total across their groups, for the badge | none |
| G-fn-12 `create_group` | Creates the group with `created_by` the caller, writes `group.created`. Returns the id. No members yet | `invalid_value` (name, or an archived subject or class), `name_taken` |
| G-fn-13 `add_members` | In one transaction adds each person who isn't a current member, with `last_read_at` now; already current: `added = false`. `parent_ids` must be parents linked to a student in `person_ids` or already in the group; the screen offers them ticked (MC16). A parent in `person_ids` is added directly, linked or not: admins add parents as they add anyone (product summary; clarified after the C.6 review). Returns (`person_id`, `added`) | `group_archived`, `not_allowed` (an admin, a deactivated person, or a wrong parent; nothing is added), `group_full` (over 200) |
| G-fn-14 `remove_member` | Sets `removed_at` and `removed_by` for the person and for each id in `parent_ids`, each of which must be a current member, a parent linked to that student, with no other linked child still in the group. The screen offers those parents on a confirmation page, ticked (lead ruling 2, MC16). Their messages stay under their name (M6); their pending pushes are skipped | `not_allowed` (a wrong parent). A person who isn't a current member gives `not_found` |
| G-fn-15 `archive_group` | Sets `archived_at` and `archived_by`, writes `group.archived`. Members lose the group at once (M7, MC17). Already archived: no change, success | none |
| G-fn-16 `restore_group` | Clears `archived_at` and `archived_by`, writes `group.restored`. Current members get the group back with its history. Not archived: no change, success | `name_taken` (R3.12) |
| G-fn-17 `hide_message` | In one transaction: copies the original text, attachment path, sender and time to `audit_log`, sets `hidden_*`, marks an open flag `hidden`, and broadcasts `message_hidden`. Already hidden: no change, no second entry. No unhide (C13) | `reason_required` |
| G-fn-18 `review_flag` | Marks a waiting flag `cleared`, with the reviewer and the database time | `already_reviewed` |
| G-fn-19 `export_group` | Writes `group.exported` (group, range, format, row count) and returns one row per message: id, `created_at`, sender display name and label, type, body (the original for a hidden message), system file name, file size, status (`shown`, `hidden`, `erased`), hidden time, hiding admin's display name, reason. Never a phone, email, login ID, file path or link (R10.3) | `invalid_value` |
| G-fn-20 `erase_content` | For a legal request (M11, MC44): empties the body and attachment, sets `erased_*` and `hidden_*`, removes the content from matching `audit_log` rows, writes `content.erased`, broadcasts `message_hidden`. The sweep then deletes the unlinked file | `reason_required`, `already_erased` |
| G-fn-21 `get_upload_limits` | 10 MB, the three types and one file per message, as constants (MC45) | none |
| G-fn-22 `save_push_subscription` | Upserts the subscription for `uid()`, first moving the endpoint from anyone else who had it (MC34). Says nothing about a previous owner | `invalid_value` |
| G-fn-23 `delete_push_subscription` | Deletes the caller's row with this endpoint. Someone else's: no change, the same answer | none |
| G-fn-24 `group_messages` | Up to 50 messages (at most 100) before or after the given time, ordered by `created_at`, `id`: id, time, sender id, sender display name and label (for every sender, past members and admins included, MC23), `is_mine`, body, attachment mime and size, `is_hidden`. A hidden or erased message comes back with `is_hidden` true and no body or attachment, for admins too (they read originals from `messages` and `audit_log`). No attachment path and **no flag column** (lead ruling 1). Never a phone, email, login ID or status | none |
| G-fn-25 `update_group` | Saves a new name, subject or class, writes `group.updated` with old and new values. No change: nothing written | `invalid_value`, `name_taken` |
| G-fn-26 `link_parent` | Inserts the link; an existing link: no change. Writes `parent.linked` | `not_allowed` (wrong roles) |
| G-fn-27 `unlink_parent` | Deletes the link; memberships untouched. Writes `parent.unlinked` | none |
| G-fn-28 `push_health` | Per day in the time zone `tz`, over whole days (today and the `days - 1` before it in that zone; changed after the C.7 review) (an IANA name, default `UTC`; changed 17 Dec 2026 so a day is the admin's own day): pushes sent, failed, skipped and pending, and the failures and skips counted by their code (G-push_outbox-05, -06); the number of subscribed devices of active non-admin people; the latest `last_success_at` of those same devices (admins' devices don't count); and people with no subscription, by display name and role (MC41). No content, endpoint, phone or email | `invalid_value` (unknown zone) |
| G-fn-47 `admin_group_history` | Added for C.4 (16 Dec 2026). Up to 50 messages (at most 100), newest first, paged by (`created_at`, id); filters: time range (from inclusive, to exclusive), sender, type (`text`, `photo`, `pdf`, `hidden` with erased, `flagged`). Per message: id, time, sender id, display name and label (`label_for`), whether the sender is a current member, type, body (the original for a hidden message; none once erased), attachment type and size, the system file name, status (`shown`, `hidden`, `erased`), hidden time, hiding admin's display name, reason, flag reasons and outcome. No audit entry: reading isn't exporting. Never a phone, email, login ID, file path or link; files open through the files module (G-files-03) | `invalid_value` (unknown type, half a cursor, from not before to) |
| G-fn-48 `admin_group_events` | Added for C.4. "Changes to this group", newest first, paged by (time, key): members added and removed (with the admin's and the person's display names), the group archived (with the reason) and restored, from `audit_log`; messages hidden (admin, reason) and content erased (the lead, the reason given at erasure), from `messages`; an erasure is never listed as a hide. No audit entry; no contact detail | `invalid_value` (half a cursor) |
| G-fn-49 `export_group_json` | Added 17 Dec 2026. The rows of `export_group` as one JSON array, oldest first, so the Data API's row cap (`max_rows`) never cuts an export short. Refuses more than 20,000 messages in the range (`EXPORT_MAX_ROWS`) before building anything; otherwise `export_group` does the checks and writes the one `group.exported` entry | `not_found`, `invalid_value`, `too_many_rows` |

### Server-only functions

Nobody can call these with a user token (`42501`). The ones that act for a person take that person's id and check their rights again in the database (`check_admin_actor`, then `admin_target_ok(person, actor)`).

| ID | Function | AD | LD | TG | SG | PG | OG | RM | AR | SU | AN | SV |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| G-fn-30 | `create_user_records(actor, user_id, role, full_name, display_name, is_lead, phone, login_suffix, email)` | no | no | no | no | no | no | no | no | no | no | yes: accounts module, after creating the Auth login |
| G-fn-31 | `approve_password_change(actor, user_id)` | no | no | no | no | no | no | no | no | no | no | yes: accounts module, before an admin's reset or a person's own change |
| G-fn-32 | `approve_login_change(actor, user_id, new_phone, new_suffix)` | no | no | no | no | no | no | no | no | no | no | yes: accounts module, before changing a login ID |
| G-fn-33 | `send_attachment(user_id, group, client_id, body, path, object_id, mime, size)` | no | no | no | no | no | no | no | no | no | no | yes: files module, after the file check |
| G-fn-34 | `claim_push(message_id, limit)` | no | no | no | no | no | no | no | no | no | no | yes: push sender, from `after()` and the one-minute schedule |
| G-fn-35 | `record_push_result(outbox_id, outcome, error, dead_subscription_ids)` | no | no | no | no | no | no | no | no | no | no | yes: push sender |
| G-fn-36 | `unlinked_files(limit)` | no | no | no | no | no | no | no | no | no | no | yes: scheduled sweep |
| G-fn-37 | `drop_push_subscriptions(actor, user_id)` | no | no | no | no | no | no | no | no | no | no | yes: accounts module, on an admin's password reset (MC7) |
| G-fn-38 | `note_sign_in_failure(key)` | no | no | no | no | no | no | no | no | no | no | yes: accounts module, after a failed sign-in |
| G-fn-39 | `sign_in_blocked(key)` | no | no | no | no | no | no | no | no | no | no | yes: accounts module, before a sign-in |
| G-fn-46 | `sweep()` | no | no | no | no | no | no | no | no | no | no | yes: scheduled jobs |
| G-fn-50 | `attachment_path_for(user_id, message_id)` | no | no | no | no | no | no | no | no | no | no | yes: files module, when a person opens a file |
| G-fn-51 | `test_push_target(user_id, endpoint)` | no | no | no | no | no | no | no | no | no | no | yes: push sender, for "Send me a test notification" |
| G-fn-52 | `record_test_push(user_id, sent_ids, dead_ids)` | no | no | no | no | no | no | no | no | no | no | yes: push sender, after a test |

| Function | What it does | Errors |
|---|---|---|
| G-fn-30 `create_user_records` | For an `actor` who is an admin who can act: inserts the profile and contacts, writes `user.created`. Role `admin` or `is_lead` true needs an actor who is a lead. If it fails, the server deletes the new login (G-auth-04). Check failures become `invalid_value`, so no contact value reaches an error | `not_found`, `invalid_value`, `phone_taken` (no number), `not_allowed` |
| G-fn-31 `approve_password_change` | The actor is the person themselves, or an admin with `admin_target_ok(user_id)`. Ends every session of the person and allows one change within a minute. On an own change the server first checks the current password and signs this device in again (MC6). Admins' passwords must be 12 characters or more (M1), checked by the server before the call | `not_found` |
| G-fn-32 `approve_login_change` | The actor is an admin with `admin_target_ok(user_id)`. Writes a 5-minute approval; the server then changes the Auth email, and `guard_login` does the rest (G-auth-05) | `not_found`, `phone_taken` |
| G-fn-33 `send_attachment` | For the person, under the same conditions as `send_message`: stores a message with a checked file. The path must be in the group's folder with a version 8 name, and the object id must match. A retry with the same `client_id` in the same group: success, nothing stored | `not_found`, `group_archived`, `wrong_state`, `file_changed`, `file_missing`, `rate_limited` |
| G-fn-34 `claim_push` | Returns at most `limit` rows, looking up to 1,000 ahead so rows it skips or expires don't use up the limit (changed after the C.1 review). Locks `pending` rows whose claim is free (for one message, or a batch older than 30 seconds when `message_id` is null), checks each again and marks failures `skipped` (G-push_outbox-06), expires rows over 24 hours, then adds 1 to `attempts`, claims for 2 minutes and returns: outbox id, the recipient's subscriptions (id, endpoint, keys), title (group name), body (`display name: first line` cut at 100 characters, or `display name: Photo` / `PDF`; just `New message` for a flagged message, or a first line with nine or more digits in any script or form (C.6 review), with no name or text, MC36), group id and the recipient's unread total. Never a phone, email, login ID or file link | none |
| G-fn-35 `record_push_result` | `sent` (sets `sent_at` and the subscription's `last_success_at`), `retry` (keeps the row pending and holds it for one minute, so the next claim doesn't take it straight back; changed after the C.1 review). Only a 404 or 410 deletes a subscription; a push web-push refuses before sending is `failed` with `bad_request`, or `failed`; deletes dead subscriptions (404 or 410); the fifth failure becomes `failed` with `max_attempts`. Stores codes only | none |
| G-fn-36 `unlinked_files` | Objects in `chat-attachments` more than 24 hours old that no message links to, at most 100. A file of an erased message is no longer linked, so it is listed | none |
| G-fn-37 `drop_push_subscriptions` | For an admin with `admin_target_ok(user_id)`: deletes all of that person's subscriptions, so a lost phone stops showing previews | `not_found` |
| G-fn-38 `note_sign_in_failure` | Records a `sign_in_fail` row for an HMAC of the login ID | none |
| G-fn-39 `sign_in_blocked` | True after 10 failures in 15 minutes for that key (MC9). The page then gives the same answer as a wrong password | none |
| G-fn-46 `sweep` | Deletes `push_outbox` rows older than 30 days, `rate_events` older than a day, and expired approvals. Returns counts. Leftover files are deleted by the job with `unlinked_files` through the Storage API | none |
| G-fn-50 `attachment_path_for` | Added 17 Dec 2026 with G-messages-14. For the person: the message's storage path, or nothing. Checks again in the database that the person can act and may open it under G-files-03: an admin for any message, a current member of an unarchived group for a message that isn't hidden; never for an erased message or a text message | none (nothing returned) |
| G-fn-51 `test_push_target` | Added 17 Dec 2026 (C.7). For a person who can act and is not an admin (admins get no pushes, R11.17, MC14; changed after the C.7 review): their own subscription with this endpoint, keys included, so the sender can push to the device that asked; nothing when the person can't act or the endpoint isn't theirs (and then nothing is counted). At most 3 tests per person in 10 minutes. Writes no outbox row | `rate_limited` |
| G-fn-52 `record_test_push` | Added 17 Dec 2026 (C.7). Sets `last_success_at` on the person's own devices that took the test, and deletes their own devices the push service called gone (404 or 410). Ids of other people's devices change nothing | none |

### Rules for all functions

| ID | Rule | Expected result |
|---|---|---|
| G-fn-40 | A new function in `public` | Nobody can execute it until it is granted. A test lists every function in `public` that `anon` or `authenticated` can execute and compares it with this section |
| G-fn-41 | Helpers and trigger functions | They are in `private`. `authenticated` can execute the helpers so policies work, but the API doesn't expose the schema |
| G-fn-42 | The same call twice at once (two tabs, two admins) | One succeeds; the other gets its error, or the same result where the table says it changes nothing. Functions that change members or archive lock the group row first |
| G-fn-43 | Any error part-way through | The whole transaction is undone: no message, outbox row, flag, member row or audit entry remains |
| G-fn-44 | A caller passes someone else's user id | No function people call takes the caller's identity as an argument. It always comes from `uid()` |
| G-fn-45 | A function people call raises an error | The message is a code. No `detail` or `hint`, and never a phone, email, login ID, name or another person's id |

## 8. Attack list

The pgTAP and API tests (B.5, C.5) and the reviewers (B.9, C.6) must try each of these. **Level:** DB (pgTAP), API (against a running local Supabase), or both. "Removed member" means someone removed while still holding a valid token.

| ID | Attack | Expected result | Level |
|---|---|---|---|
| MA-01 | As OG, select `groups`, `messages` and `group_members` of this group by changing ids in the URL | Zero rows each time | DB and API |
| MA-02 | As OG, call `group_people`, `group_messages`, `send_message`, `prepare_upload` and `mark_read` with this group's id, then with a random id | `not_found` both times, identical status, code and text | DB |
| MA-03 | As RM, with the token from before the removal: select the group and its messages (their own included); call `group_people`, `group_messages`, `my_groups`; ask for a file link | Zero rows, `not_found`, the group absent from `my_groups`, no link | DB and API |
| MA-04 | As RM, with the live channel joined before the removal still open | At most bare ids until the token is refreshed (G-rt-11); every fetch gives zero rows or `not_found`; a new join is refused | API |
| MA-05 | Remove a member, then add them back | They see the whole history again, including messages sent while they were away (M5) | DB |
| MA-06 | As AR, select the archived group and its messages; call `group_messages`, `send_message`, `prepare_upload`, `group_people`; join its channel | Zero rows; `not_found`; channel refused | DB and API |
| MA-07 | As an admin, `send_message` and `prepare_upload` in an archived group; `add_members` to it | `group_archived` each time; nothing stored | DB |
| MA-08 | As an admin, restore the archived group | Its current members see it and its history again; removed members still don't | DB |
| MA-09 | As TG, SG and PG, select `person_contacts` directly, with `select=*`, and embedded in `profiles`, `group_members` and `messages` | Zero rows, or an empty embed. Never a phone or email | DB and API |
| MA-10 | As an admin, select `profiles` with `select=*`, then `status`, then `is_lead` | `42501` each time | DB |
| MA-11 | As each member role, read every column `group_people`, `group_messages`, `my_groups` and `my_account` return; call `export_group` and `push_health` | No phone, email, login ID (except their own, in `my_account`), status or `is_lead` of anyone else; `export_group` and `push_health` give `not_found` | DB |
| MA-12 | As a member, filter or sort a permitted table by an embedded contact column, such as `person_contacts.phone=like.%2B97150*`, with and without `!inner` | The same result whatever the pattern | API |
| MA-13 | As a member, ask the API for a planned or estimated count on `profiles`, `messages` and `person_contacts` | Refused with status 400 | API |
| MA-14 | As SG, select `parent_links` to find their parents, and as PG to find their children's other groups | Zero rows | DB |
| MA-15 | As PG whose only linked child is in another group, call `group_people` and `group_messages` for this group | Their label is `Parent`, not "Parent of" with that child's name | DB |
| MA-16 | As a member, try to start a conversation with one person: `create_group`, `add_members`, insert into `groups` or `group_members`, `send_message` with a made-up group id | `not_found`, `42501`, or `not_found`. No direct messages (rule 4) | DB |
| MA-17 | As a member, insert into `messages` directly with `created_at` set to last week | `42501` (no insert grant). `send_message` has no time parameter (rule 5) | DB and API |
| MA-18 | As the sender, update or delete their own message through the API, and with `hidden_at` set | `42501` each time; the row is unchanged | DB and API |
| MA-19 | With the secret key, update a message's `body` or delete a message | Refused by `guard_message` (`immutable`) and `no_delete` | DB |
| MA-20 | As a member, call `hide_message`, `review_flag`, `erase_content`, `export_group`, `update_group`, `link_parent` and `push_health` | `not_found` each time | DB |
| MA-21 | As a coordinator, call `erase_content` | `not_found` (lead only, MC44) | DB |
| MA-22 | Hide a message, then as each member: select it by id, in a list, and with a text filter on `body`; call `group_messages`; ask for a link to its attachment | Zero rows; `is_hidden` true with no body or attachment; no link | DB and API |
| MA-23 | Hide a message, then as an admin read the message and `audit_log` | Both show the original text and attachment path | DB |
| MA-24 | Hide the same message twice | No change and no second audit entry | DB |
| MA-25 | Use a download link issued just before a removal, suspension, archive or hiding | Works for at most 60 seconds after it was issued; no new link is given (proven online 15 Dec 2026 for the cache) | API |
| MA-26 | As each actor, call Storage directly with their token: list `chat-attachments`, download a known path, create a signed link with a one-year expiry, upload, remove | Refused every time | API |
| MA-27 | As OG, call `prepare_upload` for this group; as a member, send a path in another group's folder to the server as "uploaded" | `not_found` both times | DB and API |
| MA-28 | Use an upload link again for the same path, plain and resumable, after the file was linked | Storage may accept it, but the linked file was moved away and doesn't change; the new object can't be linked (`not_found`) | DB and API |
| MA-29 | Upload an `.exe` renamed `.pdf`, an 11 MB PDF, a HEIC photo, a JPG with GPS in EXIF and in XMP, a PNG with data after the image, and a file with a cache time of 3,600 | `file_type`, `file_too_large`, `file_type`, `photo_location` (twice), `photo_location`, `cache_time`; nothing linked | API |
| MA-30 | Read every stored path, signed URL, push payload and export for an original file name | Ids and an extension, or a system name such as `photo-1a2b3c4d.jpg`, only | DB and API |
| MA-31 | As SU (suspended coordinator, suspended lead, suspended teacher, deactivated parent) with a valid token: select every table, call every function, ask for links, join channels | Zero rows or `42501`; `not_found` from every function except `my_account`; no links; channels refused | DB and API |
| MA-32 | As SU, call `my_account` | Their own details only | DB |
| MA-33 | Suspend a member while their app is open | The next request gets nothing; the open socket gets at most bare ids (G-rt-11); their pending pushes are `skipped` with `inactive` | DB and API |
| MA-34 | Use a token whose session was ended (sign-out elsewhere, password reset, login change, `set_user_status`), and a token with no `session_id` | The same refusals as MA-31 | DB and API |
| MA-35 | Reactivate a suspended person, then use their old token | Still refused (the sessions were ended); after signing in again, everything works with the same groups | API |
| MA-36 | As a coordinator, call `set_user_status`, `set_lead`, the password reset, the login change and `drop_push_subscriptions` on a lead and on another coordinator; update a lead's name or email; create an admin | `not_found` or zero rows each time; nothing changes | DB and API |
| MA-37 | As a lead, suspend or demote themselves, or the last lead who can act | `not_allowed` | DB |
| MA-38 | As a member, set `role: admin` or `is_lead: true` in their own `user_metadata` and call the API with a fresh token | No change in access | API |
| MA-39 | As each member role, insert into `push_subscriptions` with someone else's `user_id`, or call `save_push_subscription` hoping to pass a user | `42501` for the insert; the function has no user parameter and saves only for the caller | DB |
| MA-40 | As a member, select other people's `push_subscriptions`, the `p256dh` or `auth` of their own, and `push_outbox` | Zero rows; `42501`; `42501` | DB |
| MA-41 | Save a subscription whose endpoint is `http://…`, an internal address, or an `https` host that isn't a push service | `invalid_value` for `http`; for the others, `invalid_value` if MO-21 is adopted. The push sender never calls a host outside the list | DB and API |
| MA-42 | Remove a member between the message and the push; archive the group between them; hide the message between them | The outbox row is `skipped` (`not_member`, `group_archived`, `hidden`); nothing reaches the device | DB and API |
| MA-43 | Read every push payload sent in a full test run, including a message whose text contains a phone number | Title the group name; body `display name: first line` or `display name: Photo`/`PDF`; the flagged message just `New message`, with no name. No file link, phone, email or login ID | API |
| MA-44 | Two people sign in one after the other on the same phone and browser, each allowing notifications, without signing out | Only the second person's notifications arrive on that device | API |
| MA-45 | Send 21 messages in a minute; send a 2,001-character message; send an empty one | `rate_limited` for the 21st; `invalid_value`; `invalid_value` | DB |
| MA-46 | Send twice with the same `client_id` in the same group, at once from two tabs | One message; both calls return its id | DB |
| MA-47 | Reuse one's own `client_id` in another group; as a member, use the id of a message in another group as `client_id` | `wrong_state`; then an ordinary new message, with no error about the other one | DB |
| MA-48 | Cause every error a member can get, and every `23514`, and read the full API response | Codes only; no `detail` or `hint` with a phone, email, login ID, name or another person's id | DB and API |
| MA-49 | As each role, call every function in section 7 and every server-only one; as `anon`, call them all | Section 7's cells; server-only ones and everything for `anon` give `42501` | DB |
| MA-50 | List every view and every security-definer function in `public` | No view is planned (any view needs `security_invoker = true`). Every security-definer function has an empty `search_path` and checks the caller | DB |
| MA-51 | Select `audit_log` as each member role, filtered on their own actions; as an admin, change an email, a login ID and a password, then read the entries | Zero rows; field names only, no email, phone or password | DB |
| MA-52 | Update or delete `audit_log` as an admin and with the secret key | `42501` both times | DB |
| MA-53 | As the sender of a flagged message, select `message_flags`, embed it in `messages`, and read every column of `group_messages` | Zero rows; an empty embed; no flag column. The sender can't tell (lead ruling 1) | DB and API |
| MA-54 | As an admin, export a group as PDF and CSV; as a teacher, call the export route | The files have database times and no phone, email or login column; the teacher is refused | API |
| MA-55 | Call sign-up directly with the publishable key; try one-time-code, magic-link and phone sign-in | Refused; no account is created (rule 3) | API |
| MA-56 | Sign in with an unknown phone number, then a known one with a wrong password | The same message and status (K1, to be checked again in B.2 against hosted Auth) | API |
| MA-57 | As a signed-in person, change their own password, Auth email or phone by calling Supabase Auth directly | `password_change_refused` or `login_change_refused`; nothing changes | API |
| MA-58 | Create an admin with an 11-character password; reset a coordinator's password to 11 characters | Refused by the server; nothing changes | API |
| MA-59 | Join `group:{id}` as a public channel, `group:*`, `realtime:*`, a `user:` topic; track presence; send a broadcast by socket and by REST; subscribe to Postgres Changes on `messages`, `group_members` and `person_contacts` | Refused, or no events | API |
| MA-60 | Record every Realtime event during a full test run, including a flagged, a hidden and an erased message | The event name and one message id only | API |
| MA-61 | Ask GraphQL at `/graphql/v1` for `person_contacts` and the schema, as a member | Off, or the same refusals as the REST API | API |
| MA-62 | After sign-out on a shared phone, look in the service worker's cache and use the back button | No signed-in page, API answer, message text or signed URL from the last person | API |
| MA-63 | As TG, SG, PG, OG, RM and AR, select `profiles`: their own row, a fellow member's, an admin's | Zero rows every time (lead ruling 4) | DB |
| MA-64 | As a current member, read the name of a removed member on their earlier messages, and of an admin who posted, through `group_messages` | Name and label shown (M6, M15); neither appears in `group_people` | DB |
| MA-65 | As a member, read `group_members` rows of others, including `last_read_at` | Zero rows; only their own current row | DB |
| MA-66 | As an admin, `add_members` with a deactivated person, an admin, a parent in `parent_ids` not linked to any student in the call or the group, then a random id | `not_allowed` three times, then `not_found`; nobody added any time. A parent named in `person_ids` is added like anyone else, linked or not (C.6 review, 17 Dec 2026: admins add parents directly; `parent_ids` only checks the parents the screen offers with a child) | DB |
| MA-67 | Delete a group, a member row, a profile, a contact row and a parent link directly, as an admin; then a member row and a message with the secret key | `42501` (no delete grant) for each as an admin; `no_delete` refuses with the secret key | DB |
| MA-68 | Archive a group, create a new group with the same name, then restore the first; rename another group to a taken name | `name_taken` both times; nothing changes | DB |
| MA-69 | Archive an archived group; restore an active one | Success, no change, no audit entry | DB |
| MA-70 | `remove_member` for a student with `parent_ids` holding a parent who still has another linked child in the group, and a parent not linked to the student | `not_allowed`; nobody removed | DB |
| MA-71 | As an admin, update `groups` directly, and insert or delete `parent_links` directly | `42501`; changes go only through `update_group`, `link_parent`, `unlink_parent` | DB |
| MA-72 | As an admin, `link_parent` with two students, or with a teacher as the parent | `not_allowed` | DB |
| MA-73 | Fail sign-in 10 times in 15 minutes for one login ID, then use the right password; read `private.rate_events` as a superuser | The 11th try is refused with the same message as a wrong password; rows hold an HMAC, never the number | API and DB |
| MA-74 | As an admin, call `push_health`; as a member, call it | Counts and people with no device by display name and role, no content, endpoint, phone or email; `not_found` for the member | DB |
| MA-75 | As a member, `mark_read` with a message from another group, and with an older message than their read point | `not_found`; then no change (the read point never moves back) | DB |
| MA-76 | As an admin, `mark_read` and `my_groups` | `not_found`; an empty list (MO-22) | DB |

**What the database can't stop:** a phone number typed into a message (flagged, not blocked, M10), or shown inside a photo or PDF, including a PDF's own metadata. Admins can review groups, and the teachers' agreements cover it.

## 9. Settings the matrix depends on

If one of these is wrong, rules above fail even though every policy is right.

| ID | Setting | Needed value |
|---|---|---|
| G-config-01 | Sign-ups (Supabase Auth) | Off. A direct sign-up call gives an error and creates nothing |
| G-config-02 | Other sign-in methods | Phone provider off (B.1); anonymous, social, magic-link and one-time-code sign-in off; email confirmations off; no SMTP sender |
| G-config-03 | Default privileges in `public` | Revoked for `anon` and `authenticated` on tables, sequences and functions, and `EXECUTE` revoked from `public`. Every object belongs to the migration role |
| G-config-04 | Exposed API schemas | `public` only. Never `private`, `auth`, `storage` or `realtime` |
| G-config-05 | Realtime "Allow public access" | Off, so only private channels work. Checked on the hosted project |
| G-config-06 | Realtime publication | No app table in it |
| G-config-07 | Bucket `chat-attachments` | Private, 10 MB, `image/jpeg`, `image/png`, `application/pdf` |
| G-config-08 | Access-token lifetime | 10 minutes (MC32). `has_live_session()` already refuses a token whose session has ended; this limits how long an open socket keeps a stale permission |
| G-config-09 | Row-level security | On for every table in `public`. A test fails if a new table lacks it |
| G-config-10 | Secret key | Only in server code, only in the four modules of `design.md` 1.2; the ESLint rule enforces it |
| G-config-11 | Planner statistics and estimated counts | Statistics 0 on private columns, rerun for the new tables; estimated counts refused |
| G-config-12 | GraphQL | Off |
| G-config-13 | `VAPID_PRIVATE_KEY`, `CRON_SECRET` | Only in server environment variables; never in the client bundle or the database. Job routes refuse any caller without the platform's signature or the secret (404) |
| G-config-14 | `LOGIN_EMAIL_DOMAIN` | A subdomain the client owns with no mail records (no MX; a null MX where possible), accepted by hosted Auth (checked in B.2) |
| G-config-15 | Auth minimum password length | 8; the server enforces 12 for admins |

## 10. Open points

Decided points keep their ids so references stay valid. **Confirm** marks the ones still to raise with the client at Gate A.

| ID | Question | Answer | State |
|---|---|---|---|
| MO-01 | M7: can members still read an archived group's history? | No. Members lose all access until it is restored; nobody posts in it (MC17) | **Closed 15 Dec 2026**: approved at Gate A as stated |
| MO-02 | Realtime keeps a channel's permission until the token refreshes, so a removed or suspended member's open socket may get bare ids | Accepted: one channel per group, ids only, 10-minute tokens | Decided by the lead (ruling 7, MC32) |
| MO-03 | Are admins group members? | No. They read and post in any group from the admin area, labelled Admin, with no push or unread counts. This overrules this matrix's first default | Decided by the lead (ruling 6, MC14) |
| MO-04 | Can members read other members' `group_members` rows? | No, only their own; names through `group_people` | Decided by the lead (ruling 6, MC25) |
| MO-05 | Removing a student: do their parents leave too? | Parents with no other linked child still in the group are offered on a confirmation page, ticked | Decided by the lead (ruling 2, MC16) |
| MO-06 | Who may erase content for a legal request (M11)? | Leads only, single messages, built only if the legal advice requires it | Decided by the lead (ruling 4, MC44); the legal advice itself is open |
| MO-07 | Can an admin un-hide a message? | No. Hiding is one action and can't be undone (C13); the admin posts the right version (M9) | Decided (C13 carried over) |
| MO-08 | Must people change the password they were given? | No one is forced; anyone may change their own. `must_change_password` is dropped | Decided by the lead (ruling 2, MC5) |
| MO-09 | A message with a phone number would show it on lock screens | A flagged message's push says only `New message`, with no name or text | Decided by the lead (ruling 9, MC36) |
| MO-10 | Who gets the notifications on a shared browser? | The endpoint moves to whoever saved it last; sign-out deletes it | Decided (MC34) |
| MO-11 | How long are `push_outbox` rows kept? | 30 days, deleted by `sweep` | Decided (MC39) |
| MO-12 | Can members see that someone is suspended? | No; members read no statuses. Deactivated people also leave `group_people` | Decided (MC12) |
| MO-13 | Could "Parent of Riya" name a child who isn't in the group? | No: only linked children who are current members of the same group; otherwise `Parent` | Decided (MC24) |
| MO-14 | Can a suspended or deactivated person be added to a group? | Suspended yes; deactivated no (`not_allowed`) | Decided (`design.md` 7.1, MC12) |
| MO-15 | Who acts on admin accounts (status, password, login ID, names, email, push subscriptions)? | Only a lead (`admin_target_ok`), with the two own-account exceptions for coordinators | Decided by the lead (ruling 8, MC10) |
| MO-16 | Can `is_lead` change after creation? | Yes, by a lead through `set_lead`, never for themselves and never leaving no lead who can act | Decided (MC10, `design.md` 7.5) |
| MO-17 | Should an admin be able to make a group of two (one teacher and one parent), which works like a direct message? | Allowed: admins create every group, it is audited and admins can read it. A minimum of three members is a one-line change if the client wants it | **Closed 15 Dec 2026**: approved at Gate A; groups of two are allowed |
| MO-18 | Can an admin open the attachment of a hidden message? | Yes, until it is erased; members can't | Decided (`design.md` 10.3) |
| MO-19 | K1: with a phone-based login ID, Auth's different answers would show that a family is a client | B.9 confirmed it locally: one-time code and magic link answer differently for a known login, and a wrong password is slower for one. The database refuses code and link sessions (API test). Hosted: magic links and email OTP turned off 15 Dec 2026 (a code request for a known login now gets `email_provider_disabled`); the timing gap is Auth's own | Open, owner decision at Gate B on the timing gap |
| MO-20 | Can members be removed from an archived group? | Yes, so a restore doesn't bring back someone who left; adding is refused (F5) | Decided (MC17) |
| MO-21 | Should `save_push_subscription` accept only endpoints on known push-service hosts (Google, Mozilla, Apple, Microsoft)? | Proposed: yes, `invalid_value` otherwise, so the push sender can't be aimed at another server. `design.md` checks only `https://` | Decided by the lead, 15 Dec 2026: as proposed (design.md 20.6) |
| MO-22 | What do `my_groups` and `mark_read` do for an admin, who is never a member? | Proposed: `my_groups` returns no rows; `mark_read` gives `not_found`. `design.md` names only members as callers | Decided by the lead, 15 Dec 2026: as proposed (design.md 20.6) |
| MO-23 | Should deletes on `groups`, `profiles`, `person_contacts`, `parent_links` (outside `unlink_parent`) and `message_flags` be refused by a trigger, the secret key included, as on `messages` and `group_members`? | Proposed: add `no_delete` to `groups`, `profiles`, `person_contacts` and `message_flags`. Today nobody has a grant, but the secret key could delete them | Decided by the lead, 15 Dec 2026: as proposed (design.md 20.6) |

## 11. Product rules traced to cells

| Rule | Enforced by |
|---|---|
| 1. Read or write messages only in groups you currently belong to; admins read every group; RLS enforces it | `in_group`, `may_read_group`, `may_join` (section 3); G-groups-01, G-group_members-01, G-messages-01 and -02, G-files-02 and -03, G-realtime_messages-01, G-rt-01, G-fn-05 to -08, -11, -24, -33; MA-01 to MA-08, MA-75 |
| 2. Nobody but an admin sees a phone number or email, anywhere | G-person_contacts-01 to -10, G-profiles-01, -05, -07, -08, G-auth-01, -05, -06, G-approved_login_changes-01 to -05, G-rate_events-02 (HMAC only), G-push_outbox-05, G-fn-02 (admins only), -06, -19, -24, -28, -34 (what they return), G-fn-45, G-rt-08, G-audit_log-08, G-files-09, G-config-11, -14; MA-09 to MA-15, MA-30, MA-43, MA-48, MA-51, MA-54, MA-60, MA-61, MA-63, MA-73, MA-74 |
| 3. Only admins create accounts and groups and add or remove members; no sign-up or invitation | G-profiles-02, G-person_contacts-02, G-auth-02 and -08, G-groups-02 and -03, G-group_members-02 and -03, G-parent_links-02 and -04, G-fn-12 to -16, -25 to -27, G-fn-30, G-config-01 and -02; MA-16, MA-36, MA-55, MA-71 |
| 4. No direct messages | Every message takes a group (G-messages-02, G-fn-07, G-fn-33); only admins create groups and add members (G-fn-12, -13); no per-person topic (G-rt-06); MA-16; MO-17 |
| 5. Message time from the database clock | G-messages-05, G-messages-02 (no insert grant), G-group_members-06, G-audit_log-05, G-fn-07 and -33 (no time parameter); MA-17 |
| 6. Only admins hide; nobody edits or deletes; kept permanently; hidden original in `audit_log` | G-messages-03, -04, -06, -07; G-fn-17, G-audit_log-02 to -04, -06, -07; G-files-05 and -11; G-fn-20 (legal erasure by a lead, MO-06); MA-18 to MA-24, MA-52 |
| 7. Files never public; check membership, then a short-lived signed URL | G-files-01 to -10, G-config-07, G-fn-08, G-fn-33; MA-25 to MA-30 |
| 8. Suspended, deactivated or removed: access ends at once, even with a valid token | `is_active()` and `has_live_session()` in every policy (section 3); the SU and RM columns of every table, the bucket, the channel and every function; G-fn-03 (ends sessions), G-auth-05 (login change ends sessions), G-push_outbox-06, G-rt-11 (accepted gap, MO-02), G-files-10 (60-second links); MA-03, MA-04, MA-25, MA-31 to MA-35, MA-42 |

## 12. Supabase facts

Carried over from the phase 1 matrix, where they were checked on 13 Dec 2026 in the Supabase documentation and source, plus what B.1 and the phase 2 online check proved on 15 Dec 2026.

| Fact | Used in |
|---|---|
| Storage checks policies when a signed upload link is created, not when it is used. The link lasts 2 hours | G-files-02, MA-28 |
| A signed download link needs only SELECT on `storage.objects`, and its expiry has no maximum, so a user with a read policy could make a link that lasts for years. That is why no person has a policy there | G-files-01, MA-26 |
| A link works until it expires; one link can't be revoked | G-files-10, MA-25 |
| Supabase's cache doesn't keep a signed link alive past its 60 seconds (proven online, 15 Dec 2026) | G-files-10, MA-25 |
| A plain upload with overwriting off can't replace a file, but a resumable one with the same link can | G-files-04, MA-28 |
| Private-channel access is decided by policies on `realtime.messages`: SELECT to receive, INSERT to send. `realtime.topic()` gives the topic | G-realtime_messages-01, G-rt-01 |
| Realtime keeps that decision until the client sends a new token or the token expires | G-rt-11, MO-02 |
| Public channels work until "Allow public access" is turned off | G-config-05 |
| `realtime.send` turns its own errors into warnings, so a trigger without rights fails silently | G-rt-09 |
| Postgres Changes doesn't apply row-level security to delete events | G-rt-12 |
| Existing projects grant everything on new `public` objects to `anon` and `authenticated`; EXECUTE also comes from `PUBLIC` | G-config-03, G-fn-40 |
| Users can edit their own `user_metadata` | G-auth-07, MA-38 |
| Access tokens stay valid until they expire, even after the session is revoked; a database check can compare the token's `session_id` with `auth.sessions` | `has_live_session()`, MA-34 |
| With a column missing from the grant, `select *` fails | G-profiles-05, MA-10 |
| The API's estimated count leaked phone numbers through planner statistics (found 14 Dec 2026, fixed in `20261214100600_estimates.sql`) | G-person_contacts-08, MA-13 |
| **Closed by B.1:** Supabase's phone-and-password sign-in refuses with `phone_provider_disabled` unless the phone provider is on, and turning it on opens the SMS-code endpoints. So logins are internal email addresses on `LOGIN_EMAIL_DOMAIN` and the phone provider stays off (`docs/decisions.md`, "How M1 is built") | G-auth-*, G-config-02, -14 |
| The phase 1 trigger on `auth.users` refuses email and password changes without an approval, for the person's own calls and the admin API (proven in phase 1's API tests; reused as `guard_login`) | G-auth-05, MA-57 |

**Not confirmed.** Test on a running project before relying on them.

| Question | Why it matters |
|---|---|
| Does hosted Auth accept the `LOGIN_EMAIL_DOMAIN` addresses, and what do its recover and one-time-code endpoints answer for a known and an unknown login ID? (B.2) | G-config-14, MO-19, MA-56 |
| Does `guard_login` also refuse `phone` and `phone_change` with the phone provider off? | G-auth-05, MA-57 |
| Does a refreshed token make Realtime drop a channel the person may no longer join? | G-rt-11, MO-02 |
| Do the four push services always use the hosts on the proposed allowlist? | G-push_subscriptions-07, MO-21, MA-41 |
| Is GraphQL off by default on a new project? | G-config-12, MA-61 |
