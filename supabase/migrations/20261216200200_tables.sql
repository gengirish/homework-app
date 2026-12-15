-- Tables for the group messaging app (design.md sections 3 and 4). Access is in docs/rls-matrix.md; nothing
-- here is reachable until 20261216200500_policies.sql grants it. Every foreign key is on delete restrict:
-- people, groups and history are never deleted.

create type public.push_status as enum ('pending', 'sent', 'failed', 'skipped');

-- People -----------------------------------------------------------------------------------------

alter table public.profiles rename column first_name to display_name;
alter table public.profiles drop constraint profiles_first_name_check;
alter table public.profiles
  drop column must_change_password,
  drop column email_deliverable,
  add column is_lead boolean not null default false,
  add constraint profiles_display_name_check check (char_length(btrim(display_name)) between 1 and 40),
  add constraint profiles_lead_is_admin check (not is_lead or role = 'admin');
comment on table public.profiles is
  'Never holds a phone, email or login ID. Members read no rows: names come from group_people and group_messages.';

create table public.person_contacts (
  person_id uuid primary key references public.profiles (id) on delete restrict,
  phone text not null check (phone ~ '^\+[1-9][0-9]{7,14}$'),
  login_suffix text check (login_suffix ~ '^[a-z]$'),
  email text check (
    email = lower(email) and char_length(email) <= 254 and email ~ '^[^@\s]+@[^@\s]+$'
  ),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
comment on table public.person_contacts is
  'Admins only. No unique index on phone or email: a violation message would repeat the value, and a family '
  'may share a phone (M2). The login ID is phone || login_suffix and is unique in Auth.';
create index person_contacts_login_idx on public.person_contacts (phone, login_suffix);

create table public.parent_links (
  parent_id uuid not null references public.profiles (id) on delete restrict,
  student_id uuid not null references public.profiles (id) on delete restrict,
  created_by uuid not null references public.profiles (id) on delete restrict,
  created_at timestamptz not null default now(),
  primary key (parent_id, student_id)
);
create index parent_links_student_idx on public.parent_links (student_id);
create index parent_links_created_by_idx on public.parent_links (created_by);

-- Groups -----------------------------------------------------------------------------------------

create table public.groups (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 1 and 60),
  subject_id uuid not null references public.subjects (id) on delete restrict,
  class_id uuid not null references public.classes (id) on delete restrict,
  created_by uuid not null references public.profiles (id) on delete restrict,
  archived_at timestamptz,
  archived_by uuid references public.profiles (id) on delete restrict,
  last_message_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint groups_archive_complete check ((archived_at is null) = (archived_by is null))
);
create unique index groups_name_open on public.groups (lower(btrim(name))) where archived_at is null;
create index groups_subject_idx on public.groups (subject_id);
create index groups_class_idx on public.groups (class_id);
create index groups_created_by_idx on public.groups (created_by);
create index groups_archived_by_idx on public.groups (archived_by);
create index groups_list_idx on public.groups (archived_at, last_message_at desc);

-- One row per stay (MC15). Re-adding someone makes a new row.
create table public.group_members (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups (id) on delete restrict,
  person_id uuid not null references public.profiles (id) on delete restrict,
  added_at timestamptz not null default now(),
  added_by uuid not null references public.profiles (id) on delete restrict,
  removed_at timestamptz,
  removed_by uuid references public.profiles (id) on delete restrict,
  last_read_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  constraint group_members_removal_complete check ((removed_at is null) = (removed_by is null))
);
create unique index group_members_one_current on public.group_members (group_id, person_id)
  where removed_at is null;
create index group_members_person_current_idx on public.group_members (person_id) where removed_at is null;
create index group_members_person_idx on public.group_members (person_id);
create index group_members_group_idx on public.group_members (group_id, added_at);
create index group_members_added_by_idx on public.group_members (added_by);
create index group_members_removed_by_idx on public.group_members (removed_by);

-- Messages ---------------------------------------------------------------------------------------

create table public.messages (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups (id) on delete restrict,
  sender_id uuid not null references public.profiles (id) on delete restrict,
  client_id uuid not null,
  body text check (char_length(btrim(body, E' \t\r\n')) between 1 and 2000),
  attachment_path text unique,
  attachment_mime text check (attachment_mime in ('application/pdf', 'image/jpeg', 'image/png')),
  attachment_size integer check (attachment_size between 1 and 10485760),
  hidden_at timestamptz,
  hidden_by uuid references public.profiles (id) on delete restrict,
  hidden_reason text check (char_length(btrim(hidden_reason)) between 1 and 500),
  erased_at timestamptz,
  erased_by uuid references public.profiles (id) on delete restrict,
  created_at timestamptz not null default now(),
  constraint messages_not_empty check (
    body is not null or attachment_path is not null or erased_at is not null
  ),
  constraint messages_attachment_complete check (
    num_nonnulls(attachment_path, attachment_mime, attachment_size) in (0, 3)
  ),
  constraint messages_hidden_complete check (num_nonnulls(hidden_at, hidden_by, hidden_reason) in (0, 3)),
  constraint messages_erased_complete check (
    (erased_at is null) = (erased_by is null) and (erased_at is null or hidden_at is not null)
  ),
  constraint messages_one_client_id unique (sender_id, client_id)
);
comment on column public.messages.created_at is 'The message time, from the database clock only (rule 5).';
create index messages_group_time_idx on public.messages (group_id, created_at, id);
create index messages_sender_time_idx on public.messages (sender_id, created_at);
create index messages_hidden_by_idx on public.messages (hidden_by);
create index messages_erased_by_idx on public.messages (erased_by);

create table public.message_flags (
  message_id uuid primary key references public.messages (id) on delete restrict,
  reasons text[] not null check (
    cardinality(reasons) > 0 and reasons <@ array['phone', 'email', 'link', 'number_words', 'phrase']
  ),
  reviewed_at timestamptz,
  reviewed_by uuid references public.profiles (id) on delete restrict,
  outcome public.flag_outcome,
  created_at timestamptz not null default now(),
  constraint message_flags_review_complete check (num_nonnulls(reviewed_at, reviewed_by, outcome) in (0, 3))
);
create index message_flags_waiting_idx on public.message_flags (created_at) where reviewed_at is null;
create index message_flags_reviewed_by_idx on public.message_flags (reviewed_by);

-- Push -------------------------------------------------------------------------------------------

create table public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete restrict,
  endpoint text not null unique check (endpoint ~ '^https://' and char_length(endpoint) <= 1000),
  p256dh text not null check (p256dh ~ '^[A-Za-z0-9_-]+={0,2}$' and char_length(p256dh) <= 200),
  auth text not null check (auth ~ '^[A-Za-z0-9_-]+={0,2}$' and char_length(auth) <= 50),
  platform text not null check (platform in ('android', 'ios', 'desktop', 'other')),
  last_success_at timestamptz,
  created_at timestamptz not null default now()
);
create index push_subscriptions_user_idx on public.push_subscriptions (user_id);

create table public.push_outbox (
  id bigint generated always as identity primary key,
  message_id uuid not null references public.messages (id) on delete restrict,
  recipient_id uuid not null references public.profiles (id) on delete restrict,
  status public.push_status not null default 'pending',
  attempts smallint not null default 0 check (attempts between 0 and 5),
  claimed_until timestamptz,
  last_error text check (last_error ~ '^[a-z_]{1,40}$'),
  created_at timestamptz not null default now(),
  sent_at timestamptz,
  unique (message_id, recipient_id)
);
comment on table public.push_outbox is
  'The push sender only. Never holds text, names, endpoints or phone numbers; last_error is a code.';
create index push_outbox_pending_idx on public.push_outbox (created_at) where status = 'pending';
create index push_outbox_recipient_idx on public.push_outbox (recipient_id);

-- System -----------------------------------------------------------------------------------------

-- Sign-in failures are counted per HMAC of the login ID, with no user (MC9).
alter table private.rate_events
  alter column user_id drop not null,
  add column key text check (key ~ '^[0-9a-f]{64}$'),
  add constraint rate_events_kind check (kind in ('message', 'upload', 'file_check', 'sign_in_fail')),
  add constraint rate_events_who check (
    case when kind = 'sign_in_fail' then user_id is null and key is not null
    else user_id is not null and key is null end
  );
create index rate_events_key_idx on private.rate_events (key, at) where key is not null;

alter table private.approved_password_changes
  add column approved_by uuid references public.profiles (id) on delete restrict;
create index approved_password_changes_by_idx on private.approved_password_changes (approved_by);

-- The new login ID is a phone number, so a row lives 5 minutes at most.
create table private.approved_login_changes (
  user_id uuid primary key references public.profiles (id) on delete restrict,
  new_login text not null check (new_login ~ '^\+[1-9][0-9]{7,14}[a-z]?$'),
  approved_by uuid not null references public.profiles (id) on delete restrict,
  expires_at timestamptz not null default now() + interval '5 minutes'
);
create index approved_login_changes_by_idx on private.approved_login_changes (approved_by);

-- Row-level security on every new table, with no policy yet.
alter table public.person_contacts enable row level security;
alter table public.parent_links enable row level security;
alter table public.groups enable row level security;
alter table public.group_members enable row level security;
alter table public.messages enable row level security;
alter table public.message_flags enable row level security;
alter table public.push_subscriptions enable row level security;
alter table public.push_outbox enable row level security;
alter table private.approved_login_changes enable row level security;
