# Permission matrix: group messaging app

Task A.4, written 15 Dec 2026 for Gate A. It replaces the homework app's matrix, which is in git history (`docs/rls-matrix.md` at `0d2fe7c`). Every permission in the app, for the lead who writes the policies (task B.2) and for the builder who writes the pgTAP tests from this file without reading the policies (task B.5).

Sources, in order of authority: `docs/decisions.md` (M1–M18, F1–F6), the product rules in `CLAUDE.md` and `PLAN.md` section 1, then `PLAN.md` sections 3 and 4. Table and function names follow `PLAN.md` section 4. Where this file needs a name that section 4 doesn't give (account, status, push and file functions), it reuses the homework app's name if one existed and marks the rest **proposed** in section 10, so the specs in `.kiro/specs/messaging-app/` can match them.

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
| not used | For the **server only** column: the secret key bypasses row-level security, so it is technically possible, but no server code does it. The ESLint rule that limits `lib/supabase/admin.ts` to four modules, and review, enforce that |
| no (trigger) | Refused by a trigger or by a missing grant that also binds the secret key. A test must prove it **with** the secret key |

**IDs.** In sections 4 to 6, ids ending in 01 to 04 are select, insert, update and delete (or the first four actions of a bucket or channel). Higher numbers are rules about columns and behaviour. Add the actor code for one cell, for example `G-messages-01/RM`. Ids are stable: never renumber, only add. The prefix `G-` keeps them apart from the homework app's `M-` ids, which phase B deletes with their tests.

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
| G-refusal-09 | Function the caller may use, but the record is in the wrong state | Error `P0001` whose message is a code from section 7, such as `group_archived`. It holds no id, name, phone or email |
| G-refusal-10 | Tables managed by Supabase (`storage.objects`, `realtime.messages`) | They keep Supabase's own grants: refused selects and updates give zero rows, refused inserts give `42501`, also when signed out |
| G-refusal-11 | A direct write that a trigger refuses | Error `P0001` with a code such as `immutable`, `rate_limited` or `login_change_refused` |
| G-refusal-12 | A value that breaks a check constraint | Error `23514` |

Through the API, `42501` arrives as HTTP 403 when signed in and 401 when signed out; `P0001` and `23514` as 400; `23505` as 409.

## 2. Actors

Role, status and `is_lead` are read from `profiles` on every request, never from the token or from `user_metadata`. **M14:** teachers, students and parents have the same rights in a group. They have separate columns only so that the tests cover each role.

"This group" is the group the row, file, channel or function argument belongs to. In the test seed (B.3) it is **Year 10 IGCSE Physics**.

| Code | Actor | Exact definition | Seed example (invented) |
|---|---|---|---|
| AD | Admin (coordinator) | `is_admin()` and not `is_lead()`. Admin rights apply to every group, whether or not they have a member row | Kavya Menon, coordinator |
| LD | Lead | `is_lead()`: an active admin with `is_lead` true. Everything a coordinator can do, plus acting on admin accounts (M3) | Farah Siddiqui, lead |
| TG | Teacher in the group | Active teacher with a current member row (`removed_at` null) in this group, and the group isn't archived | Mr Daniel Okafor |
| SG | Student in the group | The same, role student | Riya Kapoor |
| PG | Parent in the group | The same, role parent | Sunita Kapoor, linked to Riya |
| OG | Member of another group | Active teacher, student or parent with current rows only in other groups, sharing **no** group with this group's members. Test one of each role | Aarav Shah, student in Year 9 Chemistry only |
| RM | Removed member | Active non-admin whose row in this group has `removed_at` set, and who has no current row in it. They may still be in other groups | Leo Fernandes, student removed from Physics |
| AR | Member of an archived group | Active non-admin with a current member row in a group whose `archived_at` is set | Members of Year 11 Biology 2026 (archived) |
| SU | Suspended or deactivated | Anyone whose `is_active()` is false, whatever their role and memberships, with a token that hasn't expired: status `suspended` or `deactivated`, a token whose session has ended, or no profile. Test a suspended coordinator, a suspended lead, a suspended teacher in the group and a deactivated parent in the group. All get the same answers | Mr Omar Haddad (suspended teacher), Grace Liu (deactivated parent) |
| AN | Signed out | A request with only the publishable key (role `anon`) | – |
| SV | Server only | Server code using `SUPABASE_SECRET_KEY` (`service_role`), which bypasses row-level security. Only four modules may import it (`PLAN.md` section 4): accounts and status, the push sender, scheduled jobs, the server file module | – |

**Admins and membership.** An admin is never limited by the TG–AR columns: their rights come from `is_admin()`. An admin may also be added to a group as a member, to get push notifications for it (MO-03).

**Fixtures the tests need** beyond B.3: a second coordinator (to show that a coordinator can't act on another admin); a person removed from one group who is still in another; a person removed and added back to the same group (M5); a student whose linked parent is in a different group from the student; a hidden message, an erased message and a flagged message in this group; a message sent by an admin who has no member row; a push subscription for each of TG, SG, PG and SU; outbox rows queued before a removal and before a suspension; storage objects with no message, 23 and 25 hours old.

## 3. Conditions

**Helpers** in the `private` schema (`PLAN.md` section 4). They run with their owner's rights and an empty `search_path`, and return only true or false.

| Function | True when |
|---|---|
| `has_live_session()` | The token's `session_id` still exists in `auth.sessions`, belongs to `uid()`, hasn't passed `not_after`, and the session was started with a password. Kept from phase 1 |
| `is_active()` | The caller's `profiles.status` is `active` and `has_live_session()`, read from the tables on every call |
| `is_admin()` | `is_active()` and the caller's role is `admin` |
| `is_lead()` | `is_admin()` and the caller's `is_lead` is true |
| `in_group(g)` | `is_active()`, the caller has a `group_members` row for `g` with `removed_at` null, and `g.archived_at` is null |

**Shorthand.** These keep cells short. The policies may express them any way that gives the same answer. `uid()` is `auth.uid()`.

| Shorthand | True when |
|---|---|
| `shares_group(p)` | There is a group `g` with `in_group(g)` and a current row (`removed_at` null) for person `p` in `g` |
| `sent_in_my_group(p)` | There is a message `m` with `in_group(m.group_id)` and `m.sender_id = p`, hidden or not. It lets members see the names of removed members on their earlier messages (M6) and of admins who post without a member row (M15) |
| `visible_message(m)` | `in_group(m.group_id)`, `m.hidden_at` is null and `m.erased_at` is null |
| `admin_target_ok(p)` | The caller is a lead, **or** `p` is not an admin. So a coordinator can't change any admin account's status, password, login phone, names or email (M3: only a lead adds or removes an admin, MO-15), their own included. The only exceptions are written in their cells: a coordinator's own names (G-profiles-03) and their own password change (G-fn-31) |

**Every policy** checks `is_active()` first, also where a cell shows only `uid()`. Every table in `public` has row-level security on, and a table not in this document gives no access to anyone.

Values used: role `admin`, `teacher`, `student`, `parent`; status `active`, `suspended`, `deactivated`; attachment kind `photo`, `pdf`; flag outcome `cleared`, `hidden`; outbox status `queued`, `sending`, `sent`, `skipped`, `failed`.

## 4. Tables

### profiles

Columns: `id`, `role`, `full_name`, `display_name`, `status`, `is_lead`, `created_at`, `updated_at`.

Here, the row is one person's profile; for TG–AR, a profile of a member of this group.

| ID | Action | AD | LD | TG | SG | PG | OG | RM | AR | SU | AN | SV |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| G-profiles-01 | select | yes | yes | yes: `id = uid()`, or `shares_group(id)`, or `sent_in_my_group(id)` | yes: `id = uid()`, or `shares_group(id)`, or `sent_in_my_group(id)` | yes: `id = uid()`, or `shares_group(id)`, or `sent_in_my_group(id)` | yes: own row only; nobody in this group | yes: own row, and people in groups they are still in; nobody through this group | yes: own row, and people in other groups they are in; nobody through the archived group | no | no | not used |
| G-profiles-02 | insert | function only: create_user_records [server], role `teacher`, `student` or `parent`, `is_lead` false | function only: create_user_records [server], any role; `is_lead` only with role `admin` | no | no | no | no | no | no | no | no | yes: only inside create_user_records, after Auth has made the login |
| G-profiles-03 | update | yes: `admin_target_ok(id)` or `id = uid()`; columns `full_name, display_name` only | yes: any row; columns `full_name, display_name` only | no | no | no | no | no | no | no | no | not used |
| G-profiles-04 | delete | no | no | no | no | no | no | no | no | no | no | no (trigger) |

Granted to `authenticated`: select on `id, role, full_name, display_name`; update on `full_name, display_name`.

- **G-profiles-05** Selecting `status` or `is_lead`, or `select *`, fails with `42501` for everyone, admins included. Each person reads their own status with `my_account`; admins read everyone's with `admin_people`. So a member can never tell that someone in the group is suspended.
- **G-profiles-06** `status` changes only through `set_user_status`, `is_lead` only through `set_lead` or at creation. `role` never changes after creation. `is_lead` true with a role other than `admin` gives `23514`.
- **G-profiles-07** The table has no phone, email or login column. A test checks the exact column list, so adding one fails the suite.
- **G-profiles-08** A removed member's name still shows on their earlier messages to current members (M6), through `sent_in_my_group`. The removed member themselves can no longer read anyone's profile through this group.
- **G-profiles-09** Names are never copied from anything the user can edit, such as `user_metadata`. A person can't change their own name.
- **G-profiles-10** Deleting a profile is refused by a trigger for every role, the secret key included. People are deactivated, never deleted (M11).

### person_contacts

Columns: `person_id`, `phone` (E.164), `login_suffix` (null or one letter, M2), `email` (optional), `created_at`, `updated_at`.

Here, the row holds one person's contact details. The login ID is `phone` followed by `login_suffix`. Product rule 2: only admins ever see this table.

| ID | Action | AD | LD | TG | SG | PG | OG | RM | AR | SU | AN | SV |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| G-person_contacts-01 | select | yes: every row, admins' included | yes: every row | no | no | no | no | no | no | no | no | not used |
| G-person_contacts-02 | insert | function only: create_user_records [server] | function only: create_user_records [server] | no | no | no | no | no | no | no | no | yes: only inside create_user_records |
| G-person_contacts-03 | update | yes: `admin_target_ok(person_id)`; column `email` only (`phone` and `login_suffix` are function only: approve_login_change [server]) | yes: any row; column `email` only | no | no | no | no | no | no | no | no | yes: `phone` and `login_suffix` only, by the trigger on `auth.users` after an approved login change |
| G-person_contacts-04 | delete | no | no | no | no | no | no | no | no | no | no | no (trigger) |

Granted to `authenticated`: select; update on `email`. Admins are `authenticated` too, so row-level security, not the grant, keeps everyone else out.

- **G-person_contacts-05** A person can't read their own row. They know their own number; the app never shows it back.
- **G-person_contacts-06** There is no unique index on `phone` or `email`, because a violation message quotes the value, and a parent and child may share a phone number (M2). The login ID is unique in Auth. `create_user_records` reports a taken login as `phone_taken`, with no number.
- **G-person_contacts-07** Changes are written to `audit_log` by field name only. The values never reach it.
- **G-person_contacts-08** No planner statistics are kept on `phone`, `login_suffix` or `email`, and estimated counts are refused, as in phase 1 (`20261214100600_estimates.sql`). Otherwise a member could read a number from row-count guesses.
- **G-person_contacts-09** No email is ever sent (M12). `email` is a record for admins only.
- **G-person_contacts-10** Embedding this table in a query on `profiles`, `group_members` or `messages` returns nothing for non-admins, and filtering on an embedded column gives the same answer whatever the pattern (MA-12).

### parent_links

Columns: `parent_id`, `student_id`, `created_by`, `created_at`.

Here, one row says that a parent is linked to a student. It feeds `add_members(…, with_parents)` and the label "Parent of Riya" in `group_people`.

| ID | Action | AD | LD | TG | SG | PG | OG | RM | AR | SU | AN | SV |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| G-parent_links-01 | select | yes | yes | no | no | no | no | no | no | no | no | not used |
| G-parent_links-02 | insert | yes: `parent_id` has role `parent`, `student_id` has role `student`, neither is deactivated; columns `parent_id, student_id` only | yes: the same | no | no | no | no | no | no | no | no | not used |
| G-parent_links-03 | update | no | no | no | no | no | no | no | no | no | no | not used |
| G-parent_links-04 | delete | yes | yes | no | no | no | no | no | no | no | no | not used |

Granted to `authenticated`: select, insert (`parent_id, student_id`), delete.

- **G-parent_links-05** A wrong role gives `P0001` `invalid_value`. `created_by` and `created_at` come from `uid()` and the database clock.
- **G-parent_links-06** A parent can't read their own links. Otherwise they could learn which groups their child is in that they aren't.
- **G-parent_links-07** Linking and unlinking are audited. Unlinking changes labels at once but removes nobody from a group.

### classes and subjects

The two tables have the same rules. Columns: `id`, `name`, `archived_at`, `created_at`, `updated_at`.

Here, the rows are labels such as "Year 10" and "IGCSE Physics" (`PLAN.md`: readable by signed-in users). They hold no personal data.

| ID | Action | AD | LD | TG | SG | PG | OG | RM | AR | SU | AN | SV |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| G-labels-01 | select | yes | yes | yes | yes | yes | yes | yes | yes | no | no | not used |
| G-labels-02 | insert | yes: column `name` only | yes: column `name` only | no | no | no | no | no | no | no | no | not used |
| G-labels-03 | update | yes: columns `name, archived_at` only | yes: columns `name, archived_at` only | no | no | no | no | no | no | no | no | not used |
| G-labels-04 | delete | no | no | no | no | no | no | no | no | no | no | not used |

Granted to `authenticated`: select, insert (`name`), update (`name, archived_at`).

- **G-labels-05** Archiving replaces deleting. `create_group` refuses an archived class or subject (F5) with `label_archived`. Archiving a label doesn't archive its groups.
- **G-labels-06** Every test runs for both `classes` and `subjects`: `G-labels-01/SG` means two tests.

### groups

Columns: `id`, `name`, `subject_id`, `class_id`, `archived_at`, `archived_by`, `created_by`, `created_at`, `updated_at`.

Here, the row is this group.

| ID | Action | AD | LD | TG | SG | PG | OG | RM | AR | SU | AN | SV |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| G-groups-01 | select | yes: every group, archived included | yes: every group | yes: `in_group(id)` | yes: `in_group(id)` | yes: `in_group(id)` | no | no | no | no | no | not used |
| G-groups-02 | insert | function only: create_group | function only: create_group | no | no | no | no | no | no | no | no | not used |
| G-groups-03 | update | yes: `archived_at is null`; columns `name, subject_id, class_id` only (`archived_at` is function only: archive_group, restore_group) | yes: the same | no | no | no | no | no | no | no | no | not used |
| G-groups-04 | delete | no | no | no | no | no | no | no | no | no | no | no (trigger) |

Granted to `authenticated`: select; update on `name, subject_id, class_id`.

- **G-groups-05** Groups are never deleted (M7). A trigger refuses a delete for every role, the secret key included.
- **G-groups-06** An archived group disappears for its members at once: no row, no messages, no files, no live channel, and `my_groups` leaves it out (M7, MO-01). Admins can still read and export it. Nobody can post in it or be added to it (F5).
- **G-groups-07** Renaming is audited. A new subject or class must not be archived (`label_archived`).

### group_members

Columns: `group_id`, `person_id`, `added_at`, `added_by`, `removed_at`, `removed_by`, `last_read_at`.

Here, one row is one stay of one person in this group. Re-adding someone creates a new row; at most one row per group and person has `removed_at` null.

| ID | Action | AD | LD | TG | SG | PG | OG | RM | AR | SU | AN | SV |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| G-group_members-01 | select | yes: every row, removed ones included | yes: every row | yes: own current row only: `person_id = uid() and removed_at is null and in_group(group_id)` | yes: own current row only, as TG | yes: own current row only, as TG | no | no, not even their own old row | no | no | no | not used |
| G-group_members-02 | insert | function only: add_members | function only: add_members | no | no | no | no | no | no | no | no | not used |
| G-group_members-03 | update | function only: remove_member (`removed_at, removed_by`) | function only: remove_member | function only: mark_read (own `last_read_at`) | function only: mark_read | function only: mark_read | no | no | no | no | no | not used |
| G-group_members-04 | delete | no | no | no | no | no | no | no | no | no | no | no (trigger) |

Granted to `authenticated`: select.

- **G-group_members-05** Members see who else is in the group only through `group_people`, which gives names and labels. They can't read other members' rows, so `last_read_at` never works as a read receipt (out of the first release) and `added_at` of others isn't shown. This narrows `PLAN.md`'s "members of that group (current rows)"; see MO-04.
- **G-group_members-06** `added_at`, `removed_at` and `last_read_at` come from the database clock. `last_read_at` never moves backwards.
- **G-group_members-07** Rows are never deleted: membership history is evidence. A trigger refuses a delete, the secret key included.
- **G-group_members-08** Someone added later, or added back after removal, sees the group's whole history from its first message (M5). Someone removed loses all of it at once, their own messages included (M6).

### messages

Columns: `id`, `group_id`, `sender_id`, `client_id`, `body`, `attachment_path`, `attachment_kind`, `attachment_mime`, `attachment_size`, `created_at`, `hidden_at`, `hidden_by`, `hidden_reason`, `erased_at`, `erased_by`.

Here, the row is a message in this group.

| ID | Action | AD | LD | TG | SG | PG | OG | RM | AR | SU | AN | SV |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| G-messages-01 | select | yes: every message in every group, hidden and archived included (an erased one has no body or attachment) | yes: the same | yes: `visible_message(id)`, the whole history (M5) | yes: `visible_message(id)` | yes: `visible_message(id)` | no | no, their own earlier messages included (M6) | no | no | no | not used: `claim_push_batch` reads what the sender needs |
| G-messages-02 | insert | function only: send_message, send_attachment [server]; group not archived (M15) | function only: send_message, send_attachment [server]; group not archived | function only: send_message, send_attachment [server]; `in_group(group_id)` | function only: send_message, send_attachment [server]; `in_group(group_id)` | function only: send_message, send_attachment [server]; `in_group(group_id)` | no | no | no | no | no | yes: only inside send_attachment, for the person, after the file check |
| G-messages-03 | update | function only: hide_message | function only: hide_message, erase_content | no | no | no | no | no | no | no | no | no (trigger) |
| G-messages-04 | delete | no | no | no | no | no | no | no | no | no | no | no (trigger) |

Granted to `authenticated`: select. Nothing else: every write goes through a function.

- **G-messages-05** `sender_id` is `uid()` (or the person named in `send_attachment`, checked again) and `created_at` is the database clock. No function takes a time or a sender from the caller (rule 5).
- **G-messages-06** A trigger refuses any update of `group_id`, `sender_id`, `client_id`, `body`, `attachment_*` or `created_at`, for every role, the secret key included (`immutable`). Only `hide_message` (the `hidden_*` columns) and `erase_content` (empties `body` and `attachment_*`, sets `erased_*`) change a row. Nobody edits a message, admins included (M9).
- **G-messages-07** A hidden or erased message returns no row to members. `removed_messages` gives them its id, sender and time, so the chat can show "Removed by admin".
- **G-messages-08** `body` is 0 to 2,000 characters (M8) and a message has a body, an attachment or both; otherwise `23514`. `attachment_kind` is `photo` (JPG or PNG) or `pdf`.
- **G-messages-09** `(sender_id, client_id)` is unique. Sending the same `client_id` again returns the first message's id and stores nothing, so a retry never doubles a message and no one can collide with another person's key.
- **G-messages-10** A trigger refuses more than 20 messages a minute from one sender (`rate_limited`), whichever way the message arrives.
- **G-messages-11** A trigger checks every new message for phone numbers (any common format, spelled-out digits included), emails, links and phrases such as "WhatsApp me", and writes `message_flags`. It never blocks the message (M10).
- **G-messages-12** A trigger writes one `push_outbox` row for each current member except the sender, in the same transaction (`PLAN.md` section 4), and sends `message_created` with the id on the group's channel.
- **G-messages-13** No table of this app is in the `supabase_realtime` publication.

### message_flags

Columns: `message_id`, `reasons`, `created_at`, `reviewed_at`, `reviewed_by`, `outcome`.

Here, the flag on a message in this group.

| ID | Action | AD | LD | TG | SG | PG | OG | RM | AR | SU | AN | SV |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| G-message_flags-01 | select | yes | yes | no | no | no | no | no | no | no | no | not used |
| G-message_flags-02 | insert | no | no | no | no | no | no | no | no | no | no | no: only the trigger on `messages` writes rows |
| G-message_flags-03 | update | function only: review_flag, hide_message | function only: review_flag, hide_message | no | no | no | no | no | no | no | no | not used |
| G-message_flags-04 | delete | no | no | no | no | no | no | no | no | no | no | no (trigger) |

Granted to `authenticated`: select.

- **G-message_flags-05** Nobody but admins can tell that a message was flagged, the sender included. (The homework app's `my_flagged_messages` is dropped.)
- **G-message_flags-06** `reasons` holds codes only (`phone`, `email`, `link`, `phrase`), never the matched text.

### push_subscriptions

Columns: `id`, `user_id`, `endpoint`, `p256dh`, `auth`, `created_at`, `last_success_at`.

Here, the row is one browser's push subscription. "Own" means `user_id = uid()`. Nobody, admins included, reaches anyone else's.

| ID | Action | AD | LD | TG | SG | PG | OG | RM | AR | SU | AN | SV |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| G-push_subscriptions-01 | select | yes: own rows only | yes: own rows only | yes: own rows only | yes: own rows only | yes: own rows only | yes: own rows only | yes: own rows only | yes: own rows only | no | no | yes: push sender, for the recipients `claim_push_batch` returns |
| G-push_subscriptions-02 | insert | function only: save_push_subscription | function only: save_push_subscription | function only: save_push_subscription | function only: save_push_subscription | function only: save_push_subscription | function only: save_push_subscription | function only: save_push_subscription | function only: save_push_subscription | no | no | not used |
| G-push_subscriptions-03 | update | no | no | no | no | no | no | no | no | no | no | yes: push sender, column `last_success_at` only |
| G-push_subscriptions-04 | delete | function only: delete_push_subscription (own) | function only: delete_push_subscription (own) | function only: delete_push_subscription (own) | function only: delete_push_subscription (own) | function only: delete_push_subscription (own) | function only: delete_push_subscription (own) | function only: delete_push_subscription (own) | function only: delete_push_subscription (own) | no | no | yes: push sender, after HTTP 404 or 410 |

Granted to `authenticated`: select on `id, endpoint, created_at, last_success_at`.

- **G-push_subscriptions-05** `p256dh` and `auth` are the browser's encryption keys. Only the push sender reads them; the owner doesn't need them back, so they aren't granted.
- **G-push_subscriptions-06** One endpoint belongs to one person. `save_push_subscription` moves an endpoint from whoever had it to the caller, so on a shared phone the person signed in last gets the notifications (MO-10). It never says that the endpoint belonged to someone else.
- **G-push_subscriptions-07** The endpoint's host must be on a list of known push services (Google, Mozilla, Apple, Microsoft); otherwise `invalid_value`. This stops the push sender from being aimed at another server (MA-41).
- **G-push_subscriptions-08** Sign-out calls `delete_push_subscription` before ending the session. A suspended person's rows stay, but they receive nothing, because the sender checks the recipient again at send time (G-push_outbox-06).

### push_outbox

Columns: `id`, `message_id`, `recipient_id`, `status`, `attempts`, `claimed_until`, `http_status`, `created_at`, `sent_at`.

Here, one row per message and recipient. Only the push sender touches it.

| ID | Action | AD | LD | TG | SG | PG | OG | RM | AR | SU | AN | SV |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| G-push_outbox-01 | select | no | no | no | no | no | no | no | no | no | no | function only: claim_push_batch |
| G-push_outbox-02 | insert | no | no | no | no | no | no | no | no | no | no | no: only the trigger on `messages` writes rows, in the message's transaction |
| G-push_outbox-03 | update | no | no | no | no | no | no | no | no | no | no | function only: claim_push_batch, record_push_result |
| G-push_outbox-04 | delete | no | no | no | no | no | no | no | no | no | no | yes: the one-minute schedule deletes `sent`, `skipped` and `failed` rows older than 30 days (MO-11) |

Granted to `authenticated`: nothing.

- **G-push_outbox-05** No text, name, endpoint or phone number is stored. The payload is built at claim time.
- **G-push_outbox-06** `claim_push_batch` checks each row again when it claims it: the recipient is active, still a current member, the group isn't archived, and the message isn't hidden or erased. If any fails, the row becomes `skipped` and nothing is sent (rule 8).
- **G-push_outbox-07** A claim lasts 60 seconds (`claimed_until`). The schedule claims rows that are `queued`, or `sending` past their claim, so a stuck row is retried. After 5 attempts it becomes `failed`.

### audit_log

Columns: `id`, `actor_id`, `action`, `entity`, `entity_id`, `before`, `after`, `reason`, `at`, `erased_at`.

Here, only admins can read it, and nobody can change it.

| ID | Action | AD | LD | TG | SG | PG | OG | RM | AR | SU | AN | SV |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| G-audit_log-01 | select | yes | yes | no | no | no | no | no | no | no | no | not used |
| G-audit_log-02 | insert | no | no | no | no | no | no | no | no | no | no | no: only triggers and functions write, as their owner |
| G-audit_log-03 | update | no | no | no | no | no | no | no | no | no | no | no (trigger) |
| G-audit_log-04 | delete | no | no | no | no | no | no | no | no | no | no | no (trigger) |

Granted to `authenticated`: select.

- **G-audit_log-05** `at` comes from the database clock and `actor_id` from `uid()`, or from the admin named in a server-only function. A null `actor_id` means a job.
- **G-audit_log-06** No role has UPDATE, DELETE or TRUNCATE, `service_role` included (`42501`), and a trigger refuses them too. The one exception is the redaction inside `erase_content`, which empties the copied content and sets `erased_at`.
- **G-audit_log-07** When a message is hidden, `before` holds its original text, attachment path, sender and time (rule 6).
- **G-audit_log-08** Contact and login changes are logged by field name, without values. Password resets name the admin and the person, never a password.
- **G-audit_log-09** Logged: account creation, name, email, login and status changes, `set_lead`, password resets, parent links, group creation, rename, archive and restore, member additions and removals, hiding, flag reviews, exports and erasures.

### settings

Columns: `id`, `max_message_chars`, `max_file_mb`, `allowed_mime`, `updated_by`, `created_at`, `updated_at`.

Here, there is exactly one row. Members need the limits and get them from a function.

| ID | Action | AD | LD | TG | SG | PG | OG | RM | AR | SU | AN | SV |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| G-settings-01 | select | yes | yes | function only: get_upload_limits | function only: get_upload_limits | function only: get_upload_limits | function only: get_upload_limits | function only: get_upload_limits | function only: get_upload_limits | no | no | yes: server file module reads the size and type limits for the file check |
| G-settings-02 | insert | no | no | no | no | no | no | no | no | no | no | no: the row comes from a migration |
| G-settings-03 | update | yes: every column except `id, created_at, updated_at, updated_by` | yes: the same | no | no | no | no | no | no | no | no | not used |
| G-settings-04 | delete | no | no | no | no | no | no | no | no | no | no | no (trigger) |

Granted to `authenticated`: select, update on `max_message_chars, max_file_mb, allowed_mime`.

- **G-settings-05** A value out of range gives `23514`: `max_message_chars` 1 to 2,000, `max_file_mb` 1 to 10, `allowed_mime` only from `application/pdf`, `image/jpeg`, `image/png` (M8). A trigger sets `updated_at` and `updated_by`.
- **G-settings-06** No secret, token or key is ever stored here.

### private.rate_events

Columns: `user_id`, `kind` (`message`, `upload`, `file_check`), `at`. An internal counter for the message, upload and file-check limits.

| ID | Action | AD | LD | TG | SG | PG | OG | RM | AR | SU | AN | SV |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| G-rate_events-01 | select | no | no | no | no | no | no | no | no | no | no | not used |
| G-rate_events-02 | insert | no | no | no | no | no | no | no | no | no | no | not used: only triggers and functions write |
| G-rate_events-03 | update | no | no | no | no | no | no | no | no | no | no | not used |
| G-rate_events-04 | delete | no | no | no | no | no | no | no | no | no | no | not used: the schedule removes rows older than 24 hours through a function |

Granted to `authenticated`: nothing. The API doesn't expose `private`.

### private.approved_password_changes

Columns: `user_id`, `approved_by`, `expires_at`. The server's note that one password change is allowed. Kept from phase 1 (K5).

| ID | Action | AD | LD | TG | SG | PG | OG | RM | AR | SU | AN | SV |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| G-approved_password_changes-01 | select | no | no | no | no | no | no | no | no | no | no | not used: the trigger on `auth.users` reads it |
| G-approved_password_changes-02 | insert | no | no | no | no | no | no | no | no | no | no | function only: approve_password_change |
| G-approved_password_changes-03 | update | no | no | no | no | no | no | no | no | no | no | not used |
| G-approved_password_changes-04 | delete | no | no | no | no | no | no | no | no | no | no | not used: the trigger uses the approval up; the schedule deletes expired rows |

Granted to `authenticated`: nothing.

- **G-approved_password_changes-05** An approval works once, for one person, for one minute.

### private.approved_login_changes

Columns: `user_id`, `new_login`, `approved_by`, `expires_at`. Replaces phase 1's `approved_email_changes`. `new_login` is a phone number, so the row lives 5 minutes at most.

| ID | Action | AD | LD | TG | SG | PG | OG | RM | AR | SU | AN | SV |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| G-approved_login_changes-01 | select | no | no | no | no | no | no | no | no | no | no | not used: the trigger on `auth.users` reads it |
| G-approved_login_changes-02 | insert | no | no | no | no | no | no | no | no | no | no | function only: approve_login_change |
| G-approved_login_changes-03 | update | no | no | no | no | no | no | no | no | no | no | not used |
| G-approved_login_changes-04 | delete | no | no | no | no | no | no | no | no | no | no | not used: the trigger uses it up; the schedule deletes expired rows |

Granted to `authenticated`: nothing.

- **G-approved_login_changes-05** An approval works once, for one person and exactly one new login ID, for 5 minutes.

### auth.users (and every other table in the `auth` schema)

Managed by Supabase. Holds the login ID: either as a made-up email built from the phone number (`PLAN.md` section 4, M1) or as `phone`, depending on task B.1. Either way it **is** the phone number, so product rule 2 applies to it.

| ID | Action | AD | LD | TG | SG | PG | OG | RM | AR | SU | AN | SV |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| G-auth-01 | select | no | no | no | no | no | no | no | no | no | no | yes: accounts module, through the Auth admin API, to find a login when resetting it |
| G-auth-02 | insert | no | no | no | no | no | no | no | no | no | no | yes: accounts module creates the login, then calls create_user_records |
| G-auth-03 | update | no | no | no | no | no | no | no | no | no | no | yes: password only with an approval in `approved_password_changes`; login only with one in `approved_login_changes`; otherwise the trigger refuses |
| G-auth-04 | delete | no | no | no | no | no | no | no | no | no | no | no: people are deactivated, never deleted; the foreign key from `profiles` refuses it |

Granted to `authenticated`: nothing.

- **G-auth-05** A trigger on `auth.users` refuses a new password without an unexpired approval (`password_change_refused`), and a new login email, `email_change`, `phone` or `phone_change` without an approval for exactly that value (`login_change_refused`). Creating a login isn't affected. When an approved login change goes through, it copies the phone and suffix to `person_contacts`, uses up the approval and writes an audit entry without the number.
- **G-auth-06** A person sees their own login ID only in their own session. No public view, embed or function returns it.
- **G-auth-07** Users can edit their own `user_metadata`, so no policy, function or trigger relies on it.
- **G-auth-08** Sign-up is off (rule 3, G-config-01). Only the accounts module creates logins, after checking that the caller is an active admin (a lead for an admin account).

### realtime.messages

Managed by Supabase. The policies here decide who can join a private channel (section 6).

| ID | Action | AD | LD | TG | SG | PG | OG | RM | AR | SU | AN | SV |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| G-realtime_messages-01 | select | yes: `extension = 'broadcast'` and topic `group:<id>` for any group | yes: the same | yes: `extension = 'broadcast'` and topic `group:<id>` with `in_group(<id>)` | yes: as TG | yes: as TG | no | no | no | no | no | not used |
| G-realtime_messages-02 | insert | no | no | no | no | no | no | no | no | no | no | not used: a security-definer trigger calls `realtime.send` |
| G-realtime_messages-03 | update | no | no | no | no | no | no | no | no | no | no | not used |
| G-realtime_messages-04 | delete | no | no | no | no | no | no | no | no | no | no | not used |

Granted: Supabase's own grants. Expect G-refusal-10.

- **G-realtime_messages-05** There is no INSERT policy, so no browser can send on a private channel, and none for `presence`.

## 5. Storage bucket: message-attachments

Private bucket. Path inside it: `{group_id}/{uuid}.{ext}`, with `ext` one of `jpg`, `png`, `pdf`. Size limit 10 MB (M8). The file library is kept from phase 1 (`PLAN.md` section 3) with the folder keyed by group.

Here, "the file" is the attachment of a message in this group. **read** is any direct Storage call with a user token (download, list, info, or making a signed link yourself). **upload** is putting a new file in, which a person can do only with an upload link from the server. **sign URL** is the server giving a person a 60-second download link.

| ID | Action | AD | LD | TG | SG | PG | OG | RM | AR | SU | AN | SV |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| G-files-01 | read | no | no | no | no | no | no | no | no | no | no | yes: server file module only, for the file check and to sign links |
| G-files-02 | upload | yes: with a link the server issued for this group; group not archived | yes: the same | yes: with a link the server issued; `in_group(group)` | yes: as TG | yes: as TG | no | no | no | no | no | yes: issues the link only for the path `prepare_upload` just returned to that person, with overwriting off |
| G-files-03 | sign URL | yes: attachment of any message in any group, hidden and archived included; not erased | yes: the same | yes: the message is visible under G-messages-01 | yes: as TG | yes: as TG | no | no | no | no | no | yes: signs only after selecting the message as the person (their own client, so row-level security applies); 60 seconds |
| G-files-04 | write without a link (upload, replace, move, copy) | no | no | no | no | no | no | no | no | no | no | yes: the server moves a new upload to its final name before the check; it never overwrites a linked file |
| G-files-05 | delete object | no | no | no | no | no | no | no | no | no | no | yes: only objects listed by `unlinked_files` (unlinked, over 24 hours old) and the object of a message `erase_content` has emptied |

Granted: Supabase's own grants on `storage.objects`, with **no** policy for `authenticated` or `anon`. Direct calls give zero rows or `42501` (G-refusal-10). When no link is allowed, the server answers `not_found`.

- **G-files-06** `storage.buckets`: select, insert, update and delete are "no" for every person. The bucket is private.
- **G-files-07** **File check** (kept from phase 1, C48): after an upload the server moves the object to a name with a version 8 uuid, then refuses it at the first problem: over the size limit (`file_too_large`); a cache time other than `no-cache`, `no-store` or `max-age` of 60 or less (`cache_time`); first bytes that aren't JPG, PNG or PDF, or don't match the stored type, or a packed file (`file_type`); a JPG or PNG with a location in EXIF or XMP, or extra data after the image (`photo_location`). Each check is counted first (`count_file_check`). HEIC is converted in the browser; a HEIC upload gets `file_type`.
- **G-files-08** If the check passes, the server calls `send_attachment` with the object's id. That function checks the person's rights, the group's state, the path's folder, the object's id (`file_changed`) and its age (over 12 hours: `file_missing`) again.
- **G-files-09** The original file name is never stored or shown, because names often hold personal details. Paths hold only ids and an extension.
- **G-files-10** A link can't be cancelled once issued. A link issued just before a removal, suspension, archive or hiding works for at most 60 seconds, plus up to 60 seconds of cache (MA-25).
- **G-files-11** Files are kept permanently (M11). Only `erase_content` removes one.

## 6. Realtime channel: group:{id}

One private topic per group (`PLAN.md` section 4). All traffic comes from database triggers. Events: `message_created` and `message_hidden`, each with the message id only. The channel is only a hint (F6): screens read again on join, on return to the front and every 60 seconds.

| ID | Action | AD | LD | TG | SG | PG | OG | RM | AR | SU | AN | SV |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| G-rt-01 | join `group:{id}`, private | yes: any group | yes: any group | yes: `in_group(id)` | yes: `in_group(id)` | yes: `in_group(id)` | no | no | no | no | no | not used: the server never subscribes |
| G-rt-02 | receive on `group:{id}` | yes: while joined | yes: while joined | yes: while joined; see G-rt-11 for the time after access ends | yes: as TG | yes: as TG | no | no new join; an open socket from before the removal may get bare ids until its token is refreshed (G-rt-11) | no new join; as RM for an open socket | no new join; as RM for an open socket | no | not used |
| G-rt-03 | send on `group:{id}`, by socket or REST | no | no | no | no | no | no | no | no | no | no | no: only the database trigger sends, through `realtime.send` |
| G-rt-04 | presence on any channel: track or read | no | no | no | no | no | no | no | no | no | no | not used |
| G-rt-05 | join `group:{id}` as a public channel | no | no | no | no | no | no | no | no | no | no | not used |
| G-rt-06 | any other topic (`user:…`, a wildcard, `realtime:*`), private or public | no | no | no | no | no | no | no | no | no | no | not used |
| G-rt-07 | Postgres Changes on any table | no | no | no | no | no | no | no | no | no | no | not used |

| ID | Rule | Expected result |
|---|---|---|
| G-rt-08 | Payload of every broadcast | The event name and one message id. No body, sender, name, group name or attachment path |
| G-rt-09 | A broadcast fails | The message is still stored; the next read shows it |
| G-rt-10 | After `hide_message` | `message_hidden` with the id goes on the group's topic. The app drops what it showed and shows "Removed by admin" |
| G-rt-11 | Access lost while connected (removed, group archived, suspended, deactivated, session ended) | Supabase keeps a channel's permission until the client sends a new token or the token expires. Until then the socket may still get `message_created` or `message_hidden` with a bare id, but every read through the API gives nothing. The access-token lifetime limits this to 10 minutes (G-config-08, MO-02) |
| G-rt-12 | Publication `supabase_realtime` | Contains no table of this app, so Postgres Changes gives nothing; delete events there would skip row-level security |

## 7. Database functions

`EXECUTE` is revoked from `public` and `anon`, granted to `authenticated` for the functions people call, and only to `service_role` for the server-only ones. Each has an empty `search_path`. The ones people call check `is_active()` first, except `my_account`. Anyone refused gets `not_found` (G-refusal-08). Signed-out callers, and people calling a server-only function, get `42501`.

The server-only (SV) cell for a function people call is always "not used": with the secret key `uid()` is null, so the function answers `not_found`. The server calls these functions with the person's own client.

### Functions people call

| ID | Function | AD | LD | TG | SG | PG | OG | RM | AR | SU | AN | SV |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| G-fn-01 | `my_account()` | yes | yes | yes | yes | yes | yes | yes | yes | yes: own role, names and status only | no | not used |
| G-fn-02 | `admin_people()` | yes | yes | no | no | no | no | no | no | no | no | not used |
| G-fn-03 | `set_user_status(person, status, reason)` | yes: `admin_target_ok(person)`, not themselves | yes: not themselves, and not the last active lead | no | no | no | no | no | no | no | no | not used |
| G-fn-04 | `set_lead(person, is_lead)` | no | yes: the person is an admin, and not the last active lead being set to false | no | no | no | no | no | no | no | no | not used |
| G-fn-05 | `my_groups()` | yes: groups where they have a current member row | yes: the same | yes: groups where `in_group`, this one included | yes: as TG | yes: as TG | yes: their own groups; never this one | yes: groups they are still in; never this one | yes: their other groups; never the archived one | no | no | not used |
| G-fn-06 | `group_people(group)` | yes: any group | yes: any group | yes: `in_group(group)` | yes: `in_group(group)` | yes: `in_group(group)` | no | no | no | no | no | not used |
| G-fn-07 | `send_message(group, client_id, body)` | yes: group not archived (M15) | yes: group not archived | yes: `in_group(group)` | yes: `in_group(group)` | yes: `in_group(group)` | no | no | no | no | no | not used |
| G-fn-08 | `prepare_upload(group, mime, size)` | yes: group not archived | yes: group not archived | yes: `in_group(group)` | yes: `in_group(group)` | yes: `in_group(group)` | no | no | no | no | no | not used |
| G-fn-09 | `count_file_check()` | yes | yes | yes | yes | yes | yes | yes | yes | no | no | not used |
| G-fn-10 | `removed_messages(group)` | yes: any group | yes: any group | yes: `in_group(group)` | yes: `in_group(group)` | yes: `in_group(group)` | no | no | no | no | no | not used |
| G-fn-11 | `mark_read(group)` | yes: own current member row, if any; without one, nothing changes | yes: the same | yes: `in_group(group)` | yes: `in_group(group)` | yes: `in_group(group)` | no | no | no | no | no | not used |
| G-fn-12 | `create_group(name, subject, class)` | yes | yes | no | no | no | no | no | no | no | no | not used |
| G-fn-13 | `add_members(group, people[], with_parents)` | yes: group not archived | yes: group not archived | no | no | no | no | no | no | no | no | not used |
| G-fn-14 | `remove_member(group, person, with_parents, reason)` | yes: archived groups included | yes: archived groups included | no | no | no | no | no | no | no | no | not used |
| G-fn-15 | `archive_group(group, reason)` | yes | yes | no | no | no | no | no | no | no | no | not used |
| G-fn-16 | `restore_group(group)` | yes | yes | no | no | no | no | no | no | no | no | not used |
| G-fn-17 | `hide_message(message, reason)` | yes: any group, archived included | yes: the same | no | no | no | no | no | no | no | no | not used |
| G-fn-18 | `review_flag(message)` | yes | yes | no | no | no | no | no | no | no | no | not used |
| G-fn-19 | `export_group(group, from, to)` | yes: any group, archived included | yes: the same | no | no | no | no | no | no | no | no | not used |
| G-fn-20 | `erase_content(message, reason)` | no | yes (MO-06) | no | no | no | no | no | no | no | no | not used |
| G-fn-21 | `get_upload_limits()` | yes | yes | yes | yes | yes | yes | yes | yes | no | no | not used |
| G-fn-22 | `save_push_subscription(endpoint, p256dh, auth)` | yes: for themselves | yes: for themselves | yes: for themselves | yes: for themselves | yes: for themselves | yes: for themselves | yes: for themselves | yes: for themselves | no | no | not used |
| G-fn-23 | `delete_push_subscription(endpoint)` | yes: own endpoint | yes: own endpoint | yes: own endpoint | yes: own endpoint | yes: own endpoint | yes: own endpoint | yes: own endpoint | yes: own endpoint | no | no | not used |

What each one does, what it returns, and the state errors an allowed caller can get:

| Function | What it does and returns | State errors |
|---|---|---|
| G-fn-01 `my_account` | The caller's own id, role, names, status and `is_lead`. Works while suspended, so the app can explain why nothing loads. Nothing about anyone else | none |
| G-fn-02 `admin_people` | For every person: id, role, names, status, `is_lead`, created time. Phones and emails come from `person_contacts`, which admins read directly | none |
| G-fn-03 `set_user_status` | Sets `active`, `suspended` or `deactivated` with the reason, ends every session of the person in the same transaction, and writes an audit entry. Effect from the next statement (rule 8). Doesn't ban in Auth (F3) | `not_allowed` for yourself or the last active lead |
| G-fn-04 `set_lead` | Sets or clears `is_lead` on an admin, with an audit entry | `not_allowed` for the last active lead; `invalid_value` if the person isn't an admin |
| G-fn-05 `my_groups` | One row per group where the caller has a current row and the group isn't archived: id, name, subject and class labels, last message time, sender name and first line ("Photo" or "PDF" for a file; "Removed by admin" for a hidden one), unread count (messages after `last_read_at`, not the caller's own, not hidden). Never a phone, email or other person's id | none |
| G-fn-06 `group_people` | For each current member: person id, `display_name` and a label: "Admin", "Teacher", "Student", or "Parent of" followed by the display names of their linked children **who are current members of this group**, or "Parent" if none. Never a phone, email, login, status, full list of a parent's children, or removed member | none |
| G-fn-07 `send_message` | Stores a text message with the database time and `uid()` as sender. Returns the message id. Same `client_id` again: returns the first id and stores nothing | `group_archived` (admins only; members get `not_found`), `empty_message`, `too_long`, `rate_limited` |
| G-fn-08 `prepare_upload` | Checks type, size and rate (60 in 10 minutes, 150 in 24 hours). Returns the bucket and a new path in the group's folder, which the caller can't choose | `group_archived` (admins), `file_type`, `file_too_large`, `rate_limited`, `upload_limit` |
| G-fn-09 `count_file_check` | Counts one file check for the caller, before the server reads an upload. At most 60 in 10 minutes | `rate_limited` |
| G-fn-10 `removed_messages` | For hidden and erased messages in the group: id, sender id and time. Never the text, attachment, reason or admin | none |
| G-fn-11 `mark_read` | Sets the caller's `last_read_at` in this group to the database time | none |
| G-fn-12 `create_group` | Creates the group with a name, subject and class, with an audit entry. Returns the id. No members yet | `name_required`, `label_archived` |
| G-fn-13 `add_members` | In one transaction adds each person who has no current row; with `with_parents`, also each listed student's linked parents who aren't deactivated. Already current: skipped. Returns the number added. An admin may be added as a member (MO-03) | `group_archived`, `person_inactive` (a deactivated person; nothing is added). An unknown person id gives `not_found` and adds nobody |
| G-fn-14 `remove_member` | Sets `removed_at` and `removed_by` on the person's current row, with the reason in the audit entry; with `with_parents`, also on the rows of that student's linked parents in this group (MO-05). Their messages stay, under their name (M6). Their queued pushes are skipped at claim time | `not_member` |
| G-fn-15 `archive_group` | Sets `archived_at` and `archived_by`, with an audit entry. Members lose the group at once (M7, MO-01) | `already_archived` |
| G-fn-16 `restore_group` | Clears `archived_at`, with an audit entry. Current members get the group back with its history | `not_archived` |
| G-fn-17 `hide_message` | In one transaction: copies the original text, attachment path, sender and time to `audit_log`, sets `hidden_at`, `hidden_by`, `hidden_reason`, marks any flag `hidden`, and broadcasts `message_hidden`. Already hidden: changes nothing. No unhide (MO-07) | `reason_required` |
| G-fn-18 `review_flag` | Marks the flag `cleared`, with the reviewer and the database time | `already_reviewed` |
| G-fn-19 `export_group` | Rows for the server to build the PDF and CSV: message id, database time (`timestamptz`), sender display name and label, text, attachment kind, and whether it was hidden (with the original text, for admins) or erased. Writes an audit entry. Never a phone, email, login, file path or link | `range_invalid` |
| G-fn-20 `erase_content` | For a legal request (M11): empties the message's body and attachment **and** every copy in `audit_log`, records who, when and why. The server deletes the stored object | `reason_required`, `already_erased` |
| G-fn-21 `get_upload_limits` | Message length, file size and allowed types. No other setting | none |
| G-fn-22 `save_push_subscription` | Stores the subscription for `uid()`, first removing any row with the same endpoint, whoever owned it. Returns nothing about a previous owner | `invalid_value` (endpoint not `https` or not a known push service) |
| G-fn-23 `delete_push_subscription` | Deletes the caller's row with this endpoint. Another person's endpoint: nothing happens, with the same answer | none |

### Server-only functions

Nobody can call these with a user token (`42501`). The ones that act for a person take that person's id and check their rights again in the database.

| ID | Function | AD | LD | TG | SG | PG | OG | RM | AR | SU | AN | SV |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| G-fn-30 | `create_user_records(actor, person, role, full_name, display_name, is_lead, phone, login_suffix, email)` | no | no | no | no | no | no | no | no | no | no | yes: accounts module, after creating the Auth login |
| G-fn-31 | `approve_password_change(actor, person)` | no | no | no | no | no | no | no | no | no | no | yes: accounts module, before an admin's reset or a person's own change |
| G-fn-32 | `approve_login_change(actor, person, new_phone, new_suffix)` | no | no | no | no | no | no | no | no | no | no | yes: accounts module, before changing a login phone |
| G-fn-33 | `send_attachment(person, group, client_id, body, path, object_id, mime, size)` | no | no | no | no | no | no | no | no | no | no | yes: server file module, after the file check |
| G-fn-34 | `claim_push_batch(limit)` | no | no | no | no | no | no | no | no | no | no | yes: push sender, from `after()` and the one-minute schedule |
| G-fn-35 | `record_push_result(outbox_id, outcome, http_status)` | no | no | no | no | no | no | no | no | no | no | yes: push sender |
| G-fn-36 | `unlinked_files(limit)` | no | no | no | no | no | no | no | no | no | no | yes: scheduled sweep |

| Function | What it does | State errors |
|---|---|---|
| G-fn-30 `create_user_records` | For an `actor` who is an active admin (checked again): creates the profile and the contacts, with an audit entry naming the role and the actor. Role `admin` or `is_lead` true needs an actor who is a lead. Without a profile, a login has no access to anything | `not_found` if the actor isn't allowed; `phone_taken` without the number |
| G-fn-31 `approve_password_change` | For an actor who is the person themselves, or an active admin with `admin_target_ok(person)`: ends every session of the person (for a reset by an admin) and allows one password change for one minute. The server then sets the password through Auth. Admins' passwords must be at least 12 characters (M1); the server refuses a shorter one before calling this | `not_found` |
| G-fn-32 `approve_login_change` | For an active admin with `admin_target_ok(person)`: allows one change to exactly this login ID for 5 minutes. The trigger on `auth.users` then updates `person_contacts` | `not_found`, `phone_taken` |
| G-fn-33 `send_attachment` | For the person, under the same conditions as `send_message`: stores a message with a checked file. The path must be in the group's folder with a version 8 uuid name | `not_found`, `group_archived`, `file_changed`, `file_missing`, `too_long`, `rate_limited` |
| G-fn-34 `claim_push_batch` | Locks up to `limit` rows that are `queued` or whose claim has expired, checks each again (G-push_outbox-06), marks the failures `skipped`, and returns for the rest: outbox id, the recipient's subscriptions (endpoint and keys), group id, group name, sender display name, and the first line of text (at most 100 characters) or "Photo" or "PDF". A flagged message gets "New message" instead of its text (MO-09). Never a phone, email, login, file path or link | none |
| G-fn-35 `record_push_result` | Records `sent` or a failure with the HTTP status; deletes the subscription after 404 or 410; `failed` after 5 attempts | none |
| G-fn-36 `unlinked_files` | Lists bucket and path of objects over 24 hours old that no message links to, or whose message was erased | none |

### Rules for all functions

| ID | Rule | Expected result |
|---|---|---|
| G-fn-40 | A new function in `public` | Nobody can execute it until it is granted. A test lists every function in `public` that `anon` or `authenticated` can execute and compares it with this section |
| G-fn-41 | Helpers and trigger functions | They are in `private`. `authenticated` can execute the helpers so policies work, but the API doesn't expose the schema |
| G-fn-42 | The same call twice at once (two tabs) | One succeeds; the other gets its state error, or the same result where the table says it changes nothing |
| G-fn-43 | Any error part-way through | The whole transaction is undone: no message, outbox row, flag, member row or audit entry remains |
| G-fn-44 | A caller passes someone else's user id | No function people call takes the caller's identity as an argument. It always comes from `uid()` |
| G-fn-45 | A function people call raises an error | The message is a code. No `detail` or `hint`, and never a phone, email, login, name or another person's id |

## 8. Attack list

The pgTAP and API tests (B.5, C.5) and the reviewers (B.9, C.6) must try each of these. **Level:** DB (pgTAP), API (against a running local Supabase), or both. "Removed member" means someone removed while still holding a valid token.

| ID | Attack | Expected result | Level |
|---|---|---|---|
| MA-01 | As OG, select `groups`, `messages` and `group_members` of this group by changing ids in the URL | Zero rows each time | DB and API |
| MA-02 | As OG, call `group_people`, `removed_messages`, `send_message`, `prepare_upload` and `mark_read` with this group's id, then with a random id | `not_found` both times, identical status, code and text | DB |
| MA-03 | As RM, with the token from before the removal: select the group, its messages (their own included), `group_people`, `my_groups`; ask for a file link | Zero rows, `not_found`, the group absent from `my_groups`, no link | DB and API |
| MA-04 | As RM, with the live channel joined before the removal still open | At most bare ids until the token is refreshed (G-rt-11); every fetch gives zero rows; a new join is refused | API |
| MA-05 | Remove a member, then add them back | They see the whole history again, including messages sent while they were away (M5) | DB |
| MA-06 | As AR, select the archived group and its messages; call `send_message`, `prepare_upload`, `group_people`; join its channel | Zero rows; `not_found`; channel refused | DB and API |
| MA-07 | As an admin, `send_message` and `prepare_upload` in an archived group; `add_members` to it | `group_archived` each time; nothing stored | DB |
| MA-08 | As an admin, restore the archived group | Its current members see it and its history again; removed members still don't | DB |
| MA-09 | As TG, SG and PG, select `person_contacts` directly, with `select=*`, and embedded in `profiles`, `group_members` and `messages` | Zero rows, or an empty embed. Never a phone or email | DB and API |
| MA-10 | As TG, select `profiles` with `select=*`, then `status`, then `is_lead` | `42501` each time | DB |
| MA-11 | As each member role, read every column `group_people`, `my_groups`, `removed_messages` and `export_group` return | No phone, email, login, status or `is_lead`; `export_group` refused | DB |
| MA-12 | As a member, filter or sort a permitted table by an embedded contact column, such as `person_contacts.phone=like.%2B97150*`, with and without `!inner` | The same result whatever the pattern | API |
| MA-13 | As a member, ask the API for a planned or estimated count on `profiles`, `messages` and `person_contacts` | Refused with status 400 | API |
| MA-14 | As SG, select `parent_links` to find their parents, and as PG to find their children's other groups | Zero rows | DB |
| MA-15 | As PG whose linked child is in another group only, call `group_people` for this group | Their label is "Parent", not "Parent of" with that child's name | DB |
| MA-16 | As a member, try to start a conversation with one person: `create_group`, `add_members`, insert into `groups` or `group_members`, insert a message with a made-up `group_id` | `not_found`, `42501`, or `not_found`. No direct messages (rule 4) | DB |
| MA-17 | As a member, insert into `messages` directly with `created_at` set to last week | `42501` (no insert grant). `send_message` has no time parameter (rule 5) | DB and API |
| MA-18 | As the sender, update or delete their own message through the API, and with `hidden_at` set | `42501` each time; the row is unchanged | DB and API |
| MA-19 | With the secret key, update a message's `body` or delete a message | Refused by the trigger (`immutable`) and by the delete trigger | DB |
| MA-20 | As a member, call `hide_message`, `review_flag`, `erase_content` and `export_group` | `not_found` each time | DB |
| MA-21 | As a coordinator, call `erase_content` | `not_found` (lead only, MO-06) | DB |
| MA-22 | Hide a message, then as each member: select it by id, in a list, and with a text filter on `body`; call `removed_messages`; ask for a link to its attachment | Zero rows; id, sender and time only; no link | DB and API |
| MA-23 | Hide a message, then as an admin read the message and `audit_log` | Both show the original text and attachment path | DB |
| MA-24 | Hide the same message twice | No change and no second audit entry | DB |
| MA-25 | Use a download link issued just before a removal, suspension, archive or hiding | Works for at most 60 seconds after it was issued, plus up to 60 seconds of cache; no new link is given. To be tested on the hosted project | API |
| MA-26 | As each actor, call Storage directly with their token: list the bucket, download a known path, create a signed link with a one-year expiry, upload, remove | Refused every time | API |
| MA-27 | As OG, call `prepare_upload` for this group; as a member, send a path in another group's folder to the server as "uploaded" | `not_found` both times | DB and API |
| MA-28 | Use an upload link again for the same path, plain and resumable, after the file was linked | Storage may accept it, but the linked file was moved away and doesn't change; the new object can't be linked (`not_found`) | DB and API |
| MA-29 | Upload an `.exe` renamed `.pdf`, an 11 MB PDF, a HEIC photo, a JPG with GPS in EXIF and in XMP, a PNG with data after the image, and a file with a cache time of 3,600 | `file_type`, `file_too_large`, `file_type`, `photo_location` (twice), `photo_location`, `cache_time`; nothing linked | API |
| MA-30 | Read every stored path, signed URL, push payload and export for an original file name | Ids and an extension only | DB and API |
| MA-31 | As SU (suspended coordinator, suspended lead, suspended teacher, deactivated parent) with a valid token: select every table, call every function, ask for links, join channels | Zero rows or `42501`; `not_found` from every function except `my_account`; no links; channels refused | DB and API |
| MA-32 | As SU, call `my_account` | Their own role, names and status only | DB |
| MA-33 | Suspend a member while their app is open | The next request gets nothing; the open socket gets at most bare ids (G-rt-11); pushes queued for them are `skipped` | DB and API |
| MA-34 | Use a token whose session was ended (sign-out elsewhere, password reset by an admin, `set_user_status`), and a token with no `session_id` | The same refusals as MA-31 | DB and API |
| MA-35 | Reactivate a suspended person, then use their old token | Still refused (the sessions were ended); after signing in again, everything works with the same groups | API |
| MA-36 | As a coordinator, call `set_user_status`, `set_lead`, the password reset and the login change on a lead and on another coordinator; update a lead's name or email; create an admin | `not_found` or zero rows each time; nothing changes | DB and API |
| MA-37 | As a lead, suspend or demote the last active lead, including themselves | `not_allowed` | DB |
| MA-38 | As a member, set `role: admin` or `is_lead: true` in their own `user_metadata` and call the API with a fresh token | No change in access | API |
| MA-39 | As each member role, insert a push subscription with someone else's `user_id`, or call `save_push_subscription` hoping to pass a user | `42501` for the insert; the function has no user parameter and saves only for the caller | DB |
| MA-40 | As a member, select `push_subscriptions` of others, `p256dh` or `auth` of their own, and `push_outbox` | Zero rows; `42501`; `42501` | DB |
| MA-41 | Save a subscription whose endpoint is `http://…`, an internal address, or a host that isn't a push service | `invalid_value`; nothing stored; the push sender never calls that host | DB and API |
| MA-42 | Remove a member between the message and the push; archive the group between them; hide the message between them | The outbox row is `skipped`; nothing reaches the device | DB and API |
| MA-43 | Read every push payload sent in a full test run, including a message whose text contains a phone number | Group name, sender display name, first line or "Photo"/"PDF", group id and message id. The message with a number shows "New message". No file link, phone, email or login | API |
| MA-44 | Two people sign in one after the other on the same phone and browser without signing out | Only the second person's notifications arrive on that device | API |
| MA-45 | Send 21 messages in a minute; send a 2,001-character message; send an empty one | `rate_limited` for the 21st; `too_long`; `empty_message` | DB |
| MA-46 | Send twice with the same `client_id`, at once from two tabs | One message; both calls return its id | DB |
| MA-47 | As a member, guess a message id from another group and select it; reuse that id as `client_id` | Zero rows; the reuse stores an ordinary new message, with no error about the other one | DB |
| MA-48 | Cause every error a member can get, and every `23514`, and read the full API response | Codes only; no `detail` or `hint` with a phone, email, login, name or another person's id | DB and API |
| MA-49 | As each role, call every function in section 7 and every server-only one; as `anon`, call them all | Section 7's cells; server-only ones and everything for `anon` give `42501` | DB |
| MA-50 | List every view and every security-definer function in `public` | No view is planned (any view needs `security_invoker = true`). Every security-definer function has an empty `search_path` and checks the caller | DB |
| MA-51 | Select `audit_log` as each member role, filtered on their own actions; as an admin, change an email and reset a password, then read the entries | Zero rows; field names only, no email, phone or password | DB |
| MA-52 | Update or delete `audit_log` as an admin and with the secret key | `42501` both times | DB |
| MA-53 | As a member, select `message_flags`, and embed it in `messages` | Zero rows; an empty embed. The sender can't tell their message was flagged | DB and API |
| MA-54 | As an admin, export a group as PDF and CSV; as a teacher, call the export route | The files have database times and no phone, email or login column; the teacher is refused | API |
| MA-55 | Call sign-up directly with the publishable key; try one-time-code and magic-link sign-in | Refused; no account is created (rule 3) | API |
| MA-56 | Sign in with an unknown phone number, then a known one with a wrong password | The same message and status (K1, to be checked again in B.1) | API |
| MA-57 | As a signed-in person, change their own password, email or phone by calling Supabase Auth directly | `password_change_refused` or `login_change_refused`; nothing changes | API |
| MA-58 | Create an admin with an 11-character password; reset a coordinator's password to 11 characters | Refused by the server; nothing changes | API |
| MA-59 | Join `group:{id}` as a public channel, `group:*`, `realtime:*`, a `user:` topic; track presence; send a broadcast by socket and by REST; subscribe to Postgres Changes on `messages`, `group_members` and `person_contacts` | Refused, or no events | API |
| MA-60 | Record every Realtime event during a full test run, including a flagged and a hidden message | The event name and one message id only | API |
| MA-61 | Ask GraphQL at `/graphql/v1` for `person_contacts` and the schema, as a member | Off, or the same refusals as the REST API | API |
| MA-62 | After sign-out on a shared phone, look in the service worker's cache and use the back button | No signed-in page, API answer or signed URL from the last person | API |
| MA-63 | As OG, read `profiles` of this group's members, and of someone they share a different group with | Zero rows; then the name and role of the person they share a group with | DB |
| MA-64 | As a current member, read the name of a removed member on their earlier messages, and of an admin who posted without a member row | Name and role visible (M6, M15) | DB |
| MA-65 | As a member, read `group_members` rows of others, including `last_read_at` | Zero rows; only their own row | DB |
| MA-66 | As an admin, `add_members` with a deactivated person, then a random id | `person_inactive`, then `not_found`; nobody added either time | DB |
| MA-67 | Delete a group, a member row, a profile and a contact row, as an admin and with the secret key | Refused every time | DB |

**What the database can't stop:** a phone number typed into a message (flagged, not blocked, M10), or shown inside a photo or PDF, including a PDF's own metadata. Admins can review groups, and the teachers' agreements cover it.

## 9. Settings the matrix depends on

If one of these is wrong, rules above fail even though every policy is right.

| ID | Setting | Needed value |
|---|---|---|
| G-config-01 | Sign-ups (Supabase Auth) | Off. A direct sign-up call gives an error and creates nothing |
| G-config-02 | Anonymous, social, magic-link and one-time-code sign-in | Off. Phone sign-in only if B.1 chooses it, and then with no SMS provider |
| G-config-03 | Default privileges in `public` | Revoked for `anon` and `authenticated` on tables, sequences and functions, and `EXECUTE` revoked from `public`. Every object belongs to the migration role |
| G-config-04 | Exposed API schemas | `public` only. Never `private`, `auth`, `storage` or `realtime` |
| G-config-05 | Realtime "Allow public access" | Off, so only private channels work. Checked on the hosted project |
| G-config-06 | Realtime publication | No app table in it |
| G-config-07 | Bucket `message-attachments` | Private, 10 MB, `image/jpeg`, `image/png`, `application/pdf` |
| G-config-08 | Access-token lifetime | 10 minutes (MO-02). `has_live_session()` already refuses a token whose session has ended; this limits how long an open socket keeps a stale permission |
| G-config-09 | Row-level security | On for every table in `public`. A test fails if a new table lacks it |
| G-config-10 | Secret key | Only in server code, only in the four modules of `PLAN.md` section 4; the ESLint rule enforces it |
| G-config-11 | Planner statistics and estimated counts | Statistics 0 on private columns; estimated counts refused (phase 1, kept) |
| G-config-12 | GraphQL | Off |
| G-config-13 | VAPID private key | Only in server environment variables; never in the client bundle or the database |

## 10. Open points

Each has a proposed default. The matrix above already uses the default, so B.2 can build without waiting. **Confirm** marks the ones to raise with the client at Gate A.

| ID | Question | Proposed default | Who decides, and weight |
|---|---|---|---|
| MO-01 | **Confirm.** M7 says an archived group is "read-only and disappears from members' lists; admins can still read and export it". Can members still read its history, for example from an old link? | No. Members lose all access to an archived group, as if removed, until it is restored. "Read-only" applies to admins: nobody posts in it | Client with M7; low cost to change (one condition in `in_group`) |
| MO-02 | Realtime keeps a channel's permission until the token is refreshed. With one channel per group, a removed or suspended member's open socket can still get bare message ids for a while | Accept: payload holds only an id and the event, reads give nothing, and the token lifetime is 10 minutes. The alternative, one topic per person with a send per member, costs a broadcast per member per message | Lead in B.2; medium |
| MO-03 | Must an admin be a member to post (M15)? | No. An admin can post in any non-archived group without a member row; members see their name through `sent_in_my_group`. An admin may also be added as a member to get pushes for that group | Lead; low |
| MO-04 | `PLAN.md` says members can read the current rows of `group_members` | Members read only their own row; others come from `group_people`. Otherwise `last_read_at` works as read receipts, which are out of the first release | Lead; low |
| MO-05 | Removing a student: should their linked parents leave too? | `remove_member(…, with_parents)`; the screen offers it, unticked by default, as adding does (M4) | Client; low |
| MO-06 | **Confirm.** Who may erase content for a legal request (M11)? | Leads only, with a reason and an audit entry. Built only if legal advice requires it before launch | Client with legal advice (M11); medium |
| MO-07 | Can an admin un-hide a message hidden by mistake? | No, in the first release. The admin can post the right version (M9); the original stays in `audit_log` | Client; low |
| MO-08 | M1 has a coordinator set each password. Must the person change it on first sign-in? | No forced change (the login proposal says it works straight away). People may change it themselves through the server (G-fn-31). The phase 1 flag `must_change_password` is dropped | Client with M1; low |
| MO-09 | A message whose text contains a phone number shows that number on lock screens through the push preview (M12) | A flagged message's push says "New message" instead of its text. The message itself is still shown in the app (M10) | Client; low |
| MO-10 | Shared phones (M2): who gets the notifications on a browser that two people use? | The endpoint moves to whoever saved it last; sign-out deletes it | Lead; low |
| MO-11 | How long to keep `push_outbox` rows? | 30 days for `sent`, `skipped` and `failed`. They hold ids and statuses only | Lead; low |
| MO-12 | Can members see that someone is suspended? | No. `status` isn't granted to members; a suspended member still shows in `group_people` | Lead; low |
| MO-13 | "Parent of Riya" could name a child in a group the viewer isn't in | The label names only linked children who are current members of the same group; otherwise "Parent" | Lead; low |
| MO-14 | Can a suspended or deactivated person be added to a group? | Suspended yes (they see it when made active again); deactivated no (`person_inactive`) | Lead; low |
| MO-15 | M3 says only a lead adds or removes an admin. Who resets an admin's password, changes their login or status, edits their name or email? | Only a lead (`admin_target_ok`). Otherwise a coordinator could take over a lead's account | Client with M3; medium |
| MO-16 | Can `is_lead` change after creation? | Yes, by a lead through `set_lead`, never leaving no active lead | Client; low |
| MO-17 | Should an admin be able to make a group of two (one teacher and one parent), which works like a direct message? | Allowed: admins create every group, it is audited and admins can read it. A minimum of three members is a one-line change if the client wants it | Client with rule 4; low |
| MO-18 | Can an admin open the attachment of a hidden message? | Yes, until it is erased. Members can't | Lead; low |
| MO-19 | K1: with a phone number as the login ID, Auth's different answers would show that a family is a client | Recheck in B.1; our own screens give one answer in every case (MA-56) | Lead in B.1; medium |
| MO-20 | Remove members from an archived group? | Allowed, so a restore doesn't bring back someone who left. Adding is refused (F5) | Lead; low |

### Names this file proposes

`PLAN.md` section 4 doesn't name these. They reuse phase 1 names where one existed; the specs in `.kiro/specs/messaging-app/` should use the same names, or the lead picks one set before B.2:

`my_account`, `admin_people` (was `admin_user_flags`), `set_user_status`, `set_lead` (new), `prepare_upload`, `count_file_check`, `removed_messages`, `review_flag`, `erase_content`, `get_upload_limits`, `save_push_subscription` and `delete_push_subscription` (new), and the server-only `create_user_records`, `approve_password_change`, `approve_login_change` (was `approve_email_change`), `send_attachment`, `claim_push_batch` and `record_push_result` (new), `unlinked_files`. Tables `private.rate_events`, `private.approved_password_changes` and `private.approved_login_changes`; topic `group:{id}`; bucket `message-attachments`.

## 11. Product rules traced to cells

| Rule | Enforced by |
|---|---|
| 1. Read or write messages only in groups you currently belong to; admins read every group; RLS enforces it | `in_group` (section 3); G-groups-01, G-group_members-01, G-messages-01 and -02, G-files-02 and -03, G-realtime_messages-01, G-rt-01, G-fn-05 to -08, -10, -11, G-fn-33; MA-01 to MA-08 |
| 2. Nobody but an admin sees a phone number or email, anywhere | G-person_contacts-01 to -10, G-profiles-05 and -07, G-auth-01 and -06, G-approved_login_changes-01 to -05, G-push_outbox-05, G-fn-06, -19, -34 (what they return), G-fn-45, G-rt-08, G-audit_log-08, G-config-11; MA-09 to MA-15, MA-30, MA-43, MA-48, MA-51, MA-54, MA-60, MA-61 |
| 3. Only admins create accounts and groups and add or remove members; no sign-up or invitation | G-profiles-02, G-person_contacts-02, G-auth-02 and -08, G-groups-02, G-group_members-02 and -03, G-fn-12 to -16, G-fn-30, G-config-01 and -02; MA-16, MA-36, MA-55 |
| 4. No direct messages | No table or function holds a message without a group (G-messages-02, G-fn-07, G-fn-33 all take a group); only admins create groups (G-fn-12, -13); G-rt-06 (no per-person topic); MA-16; MO-17 |
| 5. Message time from the database clock | G-messages-05, G-messages-02 (no insert grant), G-group_members-06, G-audit_log-05, G-fn-07 and -33 (no time parameter); MA-17 |
| 6. Only admins hide; nobody edits or deletes; kept permanently; hidden original in `audit_log` | G-messages-03, -04, -06, -07; G-fn-17, G-audit_log-02 to -04, -07; G-files-05 and -11; G-fn-20 (legal erasure, MO-06); MA-18 to MA-24, MA-52 |
| 7. Files never public; check membership, then a short-lived signed URL | G-files-01 to -10, G-config-07, G-fn-08, G-fn-33; MA-25 to MA-30 |
| 8. Suspended, deactivated or removed: access ends at once, even with a valid token | `is_active()` and `has_live_session()` in every policy (section 3); the SU and RM columns of every table, the bucket, the channel and every function; G-fn-03 (ends sessions), G-push_outbox-06, G-rt-11 (residual, MO-02), G-files-10 (60-second links); MA-03, MA-04, MA-25, MA-31 to MA-35, MA-42 |

## 12. Supabase facts

Carried over from the phase 1 matrix, where they were checked on 13 Dec 2026 in the Supabase documentation and source. Not checked again for this rewrite.

| Fact | Used in |
|---|---|
| Storage checks policies when a signed upload link is created, not when it is used. The link lasts 2 hours | G-files-02, MA-28 |
| A signed download link needs only SELECT on `storage.objects`, and its expiry has no maximum, so a user with a read policy could make a link that lasts for years. That is why no person has a policy there | G-files-01, MA-26 |
| A link works until it expires; one link can't be revoked | G-files-10, MA-25 |
| The CDN can serve a cached signed link after the link has expired; cache time is set separately | G-files-07 |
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

**Not confirmed.** Test on a running project before relying on them.

| Question | Why it matters |
|---|---|
| Does Supabase phone-and-password sign-in work with no SMS provider (B.1)? | Decides whether the login ID sits in `auth.users.email` or `phone`; G-auth-05 must cover whichever is used |
| Can the trigger on `auth.users` refuse `phone` and `phone_change` as it does `email`? | G-auth-05, MA-57 |
| Does a refreshed token make Realtime drop a channel the person may no longer join? | G-rt-11, MO-02 |
| Do the four push services always use the hosts on the allowlist? | G-push_subscriptions-07, MA-41 |
| Does a signed link respect a cache time of 60 seconds at the CDN? | MA-25 |
| Is GraphQL off by default on a new project? | G-config-12, MA-61 |
