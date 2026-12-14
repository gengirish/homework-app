-- Tables, enums, constraints and indexes. Design: .kiro/specs/homework-app/design.md sections 2 and 3.
-- Access rules are in docs/rls-matrix.md. Nothing here is reachable until a later file grants it.

-- Nothing new is reachable by default (M-config-03). A function's EXECUTE for PUBLIC is a global
-- default, so it is revoked without "in schema".
alter default privileges for role postgres in schema public
  revoke all on tables from anon, authenticated, service_role;
alter default privileges for role postgres in schema public
  revoke all on sequences from anon, authenticated, service_role;
alter default privileges for role postgres in schema public
  revoke all on functions from anon, authenticated, service_role;
alter default privileges for role postgres
  revoke execute on functions from public;

create schema private;
comment on schema private is 'Helpers, triggers and internal tables. Never exposed through the API.';

-- Enums ------------------------------------------------------------------------------------------

create type public.user_role as enum ('admin', 'teacher', 'student');
create type public.user_status as enum ('active', 'suspended', 'deactivated');
create type public.homework_status as enum ('draft', 'published');
create type public.submission_status as enum ('draft', 'submitted', 'evaluated', 'resubmit');
create type public.notification_type as enum (
  'new_homework', 'submission_received', 'evaluated',
  'resubmission_requested', 'new_message', 'deadline_reminder'
);
create type public.alert_channel as enum ('whatsapp', 'email', 'off');
create type public.alert_status as enum ('queued', 'sent', 'delivered', 'read', 'failed');
create type public.flag_outcome as enum ('cleared', 'hidden');

-- People -----------------------------------------------------------------------------------------

create table public.profiles (
  id uuid primary key references auth.users (id) on delete restrict,
  role public.user_role not null,
  full_name text not null check (char_length(btrim(full_name)) between 1 and 100),
  first_name text not null check (char_length(btrim(first_name)) between 1 and 50),
  status public.user_status not null default 'active',
  must_change_password boolean not null default false,
  email_deliverable boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
comment on table public.profiles is
  'Readable by teachers and students in a pair, so it must never hold a phone, email or address.';
create index profiles_role_status_idx on public.profiles (role, status);

create table public.student_contacts (
  student_id uuid primary key references public.profiles (id) on delete restrict,
  email text not null,
  phone text check (phone ~ '^\+[1-9][0-9]{7,14}$'),
  address text,
  guardian_name text,
  guardian_phone text check (guardian_phone ~ '^\+[1-9][0-9]{7,14}$'),
  whatsapp_opt_in boolean not null default false,
  guardian_consent_at timestamptz,
  consent_method text check (consent_method in ('signed_form', 'in_person', 'message')),
  consent_language text check (consent_language in ('en', 'hi')),
  consent_recorded_by uuid references public.profiles (id) on delete restrict,
  consent_withdrawn_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint student_contacts_consent_complete check (
    guardian_consent_at is null
    or (consent_method is not null and consent_language is not null and consent_recorded_by is not null)
  ),
  constraint student_contacts_opt_in_needs_consent check (
    not whatsapp_opt_in
    or (guardian_phone is not null and guardian_consent_at is not null and consent_withdrawn_at is null)
  )
);
comment on table public.student_contacts is
  'Admin only. No unique constraint on email or phone: a violation message would repeat the value.';
create index student_contacts_recorded_by_idx on public.student_contacts (consent_recorded_by);

-- Classes and allocation -------------------------------------------------------------------------

create table public.classes (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 1 and 50),
  academic_year text not null check (academic_year ~ '^[0-9]{4}-[0-9]{2}$'),
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (name, academic_year)
);

create table public.sections (
  id uuid primary key default gen_random_uuid(),
  class_id uuid not null references public.classes (id) on delete restrict,
  name text not null check (char_length(btrim(name)) between 1 and 20),
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (class_id, name),
  unique (class_id, id)
);

create table public.subjects (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 1 and 50),
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index subjects_name_key on public.subjects (lower(name));

create table public.class_members (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.profiles (id) on delete restrict,
  class_id uuid not null,
  section_id uuid not null,
  roll_number smallint check (roll_number > 0),
  started_at timestamptz not null default now(),
  ended_at timestamptz,
  created_by uuid not null references public.profiles (id) on delete restrict,
  created_at timestamptz not null default now(),
  foreign key (class_id, section_id) references public.sections (class_id, id) on delete restrict
);
create unique index class_members_one_current on public.class_members (student_id) where ended_at is null;
create unique index class_members_roll_number on public.class_members (section_id, roll_number) where ended_at is null;
create index class_members_student_idx on public.class_members (student_id);
create index class_members_section_idx on public.class_members (class_id, section_id);
create index class_members_created_by_idx on public.class_members (created_by);

create table public.teacher_assignments (
  id uuid primary key default gen_random_uuid(),
  teacher_id uuid not null references public.profiles (id) on delete restrict,
  subject_id uuid not null references public.subjects (id) on delete restrict,
  class_id uuid references public.classes (id) on delete restrict,
  section_id uuid,
  student_id uuid references public.profiles (id) on delete restrict,
  started_at timestamptz not null default now(),
  ended_at timestamptz,
  created_by uuid not null default auth.uid() references public.profiles (id) on delete restrict,
  created_at timestamptz not null default now(),
  foreign key (class_id, section_id) references public.sections (class_id, id) on delete restrict,
  constraint teacher_assignments_one_scope check (num_nonnulls(class_id, student_id) = 1),
  constraint teacher_assignments_section_needs_class check (section_id is null or class_id is not null)
);
comment on table public.teacher_assignments is 'Drives every teacher rule. See private.assigned_as.';
create unique index teacher_assignments_no_duplicate
  on public.teacher_assignments (teacher_id, subject_id, class_id, section_id, student_id)
  nulls not distinct where ended_at is null;
create index teacher_assignments_by_class on public.teacher_assignments (class_id, section_id, subject_id) where ended_at is null;
create index teacher_assignments_by_student on public.teacher_assignments (student_id, subject_id) where ended_at is null;
create index teacher_assignments_teacher_idx on public.teacher_assignments (teacher_id, subject_id);
create index teacher_assignments_subject_idx on public.teacher_assignments (subject_id);
create index teacher_assignments_section_idx on public.teacher_assignments (class_id, section_id);
create index teacher_assignments_student_idx on public.teacher_assignments (student_id);
create index teacher_assignments_created_by_idx on public.teacher_assignments (created_by);

-- Groups -----------------------------------------------------------------------------------------

create table public.groups (
  id uuid primary key default gen_random_uuid(),
  teacher_id uuid not null default auth.uid() references public.profiles (id) on delete restrict,
  subject_id uuid not null references public.subjects (id) on delete restrict,
  name text not null check (char_length(btrim(name)) between 1 and 50),
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (teacher_id, subject_id, name)
);
create index groups_subject_idx on public.groups (subject_id);

create table public.group_members (
  group_id uuid not null references public.groups (id) on delete cascade,
  student_id uuid not null references public.profiles (id) on delete restrict,
  created_at timestamptz not null default now(),
  primary key (group_id, student_id)
);
create index group_members_student_idx on public.group_members (student_id);

-- Homework ---------------------------------------------------------------------------------------

create table public.homework (
  id uuid primary key default gen_random_uuid(),
  teacher_id uuid not null default auth.uid() references public.profiles (id) on delete restrict,
  subject_id uuid not null references public.subjects (id) on delete restrict,
  title text not null check (char_length(btrim(title)) between 1 and 120),
  instructions text check (char_length(instructions) <= 5000),
  pdf_path text unique,
  pdf_size integer check (pdf_size > 0),
  deadline timestamptz check (isfinite(deadline)),
  max_marks numeric(5, 2) check (max_marks > 0 and max_marks < 1000),
  status public.homework_status not null default 'draft',
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint homework_published_is_complete check (
    case status
      when 'draft' then published_at is null
      else published_at is not null and pdf_path is not null and deadline is not null and max_marks is not null
    end
  )
);
create index homework_teacher_idx on public.homework (teacher_id, status, created_at desc);
create index homework_subject_idx on public.homework (subject_id);

create table public.homework_targets (
  id uuid primary key default gen_random_uuid(),
  homework_id uuid not null references public.homework (id) on delete cascade,
  class_id uuid references public.classes (id) on delete restrict,
  section_id uuid,
  group_id uuid references public.groups (id) on delete restrict,
  student_id uuid references public.profiles (id) on delete restrict,
  created_at timestamptz not null default now(),
  foreign key (class_id, section_id) references public.sections (class_id, id) on delete restrict,
  constraint homework_targets_one_kind check (num_nonnulls(class_id, group_id, student_id) = 1),
  constraint homework_targets_section_needs_class check (section_id is null or class_id is not null),
  unique nulls not distinct (homework_id, class_id, section_id, group_id, student_id)
);
create index homework_targets_section_idx on public.homework_targets (class_id, section_id);
create index homework_targets_group_idx on public.homework_targets (group_id);
create index homework_targets_student_idx on public.homework_targets (student_id);

create table public.homework_recipients (
  homework_id uuid not null references public.homework (id) on delete restrict,
  student_id uuid not null references public.profiles (id) on delete restrict,
  teacher_id uuid not null references public.profiles (id) on delete restrict,
  due_at timestamptz not null,
  created_at timestamptz not null default now(),
  primary key (homework_id, student_id)
);
comment on column public.homework_recipients.teacher_id is
  'The responsible teacher for this student''s copy. Moves on a transfer; homework.teacher_id never does.';
create index homework_recipients_student_idx on public.homework_recipients (student_id, due_at);
create index homework_recipients_teacher_idx on public.homework_recipients (teacher_id, homework_id);

-- Submissions and evaluations --------------------------------------------------------------------

create table public.submissions (
  id uuid primary key default gen_random_uuid(),
  homework_id uuid not null,
  student_id uuid not null,
  version smallint not null check (version >= 1),
  status public.submission_status not null default 'draft',
  due_at timestamptz not null,
  submitted_at timestamptz,
  is_late boolean not null default false,
  created_at timestamptz not null default now(),
  foreign key (homework_id, student_id)
    references public.homework_recipients (homework_id, student_id) on delete restrict,
  constraint submissions_time_when_submitted check ((status = 'draft') = (submitted_at is null)),
  unique (homework_id, student_id, version)
);
create unique index submissions_one_open on public.submissions (homework_id, student_id)
  where status in ('draft', 'submitted');
create index submissions_status_idx on public.submissions (status, submitted_at);
create index submissions_student_idx on public.submissions (student_id);

create table public.submission_files (
  id uuid primary key default gen_random_uuid(),
  submission_id uuid not null references public.submissions (id) on delete restrict,
  position smallint not null check (position > 0),
  path text not null unique,
  mime text not null check (mime in ('application/pdf', 'image/jpeg', 'image/png')),
  size integer not null check (size > 0),
  erased_at timestamptz,
  created_at timestamptz not null default now(),
  unique (submission_id, position) deferrable initially immediate
);

create table public.evaluations (
  id uuid primary key default gen_random_uuid(),
  submission_id uuid not null unique references public.submissions (id) on delete restrict,
  teacher_id uuid not null references public.profiles (id) on delete restrict,
  marks numeric(5, 2) check (marks >= 0),
  grade text check (char_length(grade) between 1 and 10),
  feedback text check (char_length(feedback) <= 5000),
  revised_deadline timestamptz check (isfinite(revised_deadline)),
  published_at timestamptz,
  corrected_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint evaluations_return_has_no_marks check (
    revised_deadline is null or (marks is null and grade is null and feedback is not null)
  ),
  constraint evaluations_published_is_complete check (
    published_at is null or num_nonnulls(marks, revised_deadline) = 1
  ),
  constraint evaluations_corrected_needs_result check (
    corrected_at is null or (published_at is not null and marks is not null)
  )
);
create index evaluations_teacher_idx on public.evaluations (teacher_id);

-- Chat -------------------------------------------------------------------------------------------

create table public.conversations (
  id uuid primary key default gen_random_uuid(),
  teacher_id uuid not null references public.profiles (id) on delete restrict,
  student_id uuid not null references public.profiles (id) on delete restrict,
  last_message_at timestamptz,
  closed_at timestamptz,
  created_at timestamptz not null default now()
);
create unique index conversations_one_open on public.conversations (teacher_id, student_id) where closed_at is null;
create index conversations_student_idx on public.conversations (student_id);
create index conversations_teacher_idx on public.conversations (teacher_id);

create table public.messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations (id) on delete restrict,
  sender_id uuid not null default auth.uid() references public.profiles (id) on delete restrict,
  body text check (char_length(btrim(body)) >= 1 and char_length(body) <= 2000),
  attachment_path text unique,
  attachment_mime text check (attachment_mime in ('application/pdf', 'image/jpeg', 'image/png')),
  attachment_size integer check (attachment_size > 0),
  hidden_at timestamptz,
  hidden_by uuid references public.profiles (id) on delete restrict,
  hidden_reason text,
  erased_at timestamptz,
  created_at timestamptz not null default now(),
  constraint messages_not_empty check (
    body is not null or attachment_path is not null or erased_at is not null
  ),
  constraint messages_attachment_complete check (
    num_nonnulls(attachment_path, attachment_mime, attachment_size) in (0, 3)
  )
);
create index messages_conversation_idx on public.messages (conversation_id, created_at);
create index messages_sender_idx on public.messages (sender_id, created_at);
create index messages_hidden_by_idx on public.messages (hidden_by);

create table public.message_flags (
  message_id uuid primary key references public.messages (id) on delete restrict,
  reasons text[] not null check (
    cardinality(reasons) > 0 and reasons <@ array['phone', 'email', 'link', 'number_words']
  ),
  reviewed_at timestamptz,
  reviewed_by uuid references public.profiles (id) on delete restrict,
  outcome public.flag_outcome,
  created_at timestamptz not null default now()
);
create index message_flags_waiting_idx on public.message_flags (created_at) where reviewed_at is null;
create index message_flags_reviewed_by_idx on public.message_flags (reviewed_by);

-- Notifications and alerts -----------------------------------------------------------------------

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete restrict,
  type public.notification_type not null,
  payload jsonb not null check (
    jsonb_typeof(payload) = 'object'
    and payload - array['homework_id', 'submission_id', 'conversation_id'] = '{}'::jsonb
  ),
  dedupe_key text not null,
  read_at timestamptz,
  created_at timestamptz not null default now(),
  unique (user_id, dedupe_key)
);
create index notifications_user_idx on public.notifications (user_id, created_at desc);
create index notifications_unread_idx on public.notifications (user_id, created_at desc) where read_at is null;

create table public.whatsapp_log (
  id uuid primary key default gen_random_uuid(),
  homework_id uuid not null,
  student_id uuid not null,
  channel public.alert_channel not null default 'whatsapp' check (channel <> 'off'),
  template text not null,
  status public.alert_status not null default 'queued',
  attempts smallint not null default 0 check (attempts between 0 and 5),
  claimed_until timestamptz,
  meta_message_id text unique,
  error_code text,
  sent_at timestamptz,
  delivered_at timestamptz,
  read_at timestamptz,
  failed_at timestamptz,
  created_at timestamptz not null default now(),
  foreign key (homework_id, student_id)
    references public.homework_recipients (homework_id, student_id) on delete restrict,
  unique (homework_id, student_id, template)
);
comment on table public.whatsapp_log is 'Never holds a phone number or an email. error_code is a code, not a message.';
create index whatsapp_log_queued_idx on public.whatsapp_log (created_at) where status = 'queued';
create index whatsapp_log_student_idx on public.whatsapp_log (student_id);

-- System -----------------------------------------------------------------------------------------

create table public.audit_log (
  id bigint generated always as identity primary key,
  actor_id uuid references public.profiles (id) on delete restrict,
  action text not null,
  entity text not null,
  entity_id text,
  before jsonb,
  after jsonb,
  reason text,
  at timestamptz not null default now(),
  erased_at timestamptz
);
comment on column public.audit_log.actor_id is 'Null means the system (a job).';
create index audit_log_entity_idx on public.audit_log (entity, entity_id, at);
create index audit_log_actor_idx on public.audit_log (actor_id, at);
create index audit_log_at_idx on public.audit_log (at);

create table public.settings (
  id boolean primary key default true check (id),
  school_name text not null default 'School' check (char_length(btrim(school_name)) between 1 and 100),
  max_file_mb smallint not null default 10 check (max_file_mb between 1 and 20),
  max_files_per_version smallint not null default 10 check (max_files_per_version between 1 and 20),
  allowed_mime text[] not null default array['application/pdf', 'image/jpeg', 'image/png'] check (
    cardinality(allowed_mime) > 0
    and allowed_mime <@ array['application/pdf', 'image/jpeg', 'image/png']
  ),
  alert_channel public.alert_channel not null default 'off',
  whatsapp_template text not null default 'new_homework_alert',
  whatsapp_template_language text not null default 'en',
  updated_by uuid references public.profiles (id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index settings_updated_by_idx on public.settings (updated_by);
insert into public.settings default values;

create table private.rate_events (
  user_id uuid not null,
  kind text not null,
  at timestamptz not null default now()
);
create index rate_events_idx on private.rate_events (user_id, kind, at);

create table private.approved_email_changes (
  user_id uuid primary key references public.profiles (id) on delete restrict,
  new_email text not null check (new_email = lower(new_email)),
  approved_by uuid not null references public.profiles (id) on delete restrict,
  expires_at timestamptz not null default now() + interval '5 minutes'
);
create index approved_email_changes_by_idx on private.approved_email_changes (approved_by);
-- The same for passwords: only the server may change one (K5).
create table private.approved_password_changes (
  user_id uuid primary key references auth.users (id) on delete cascade,
  expires_at timestamptz not null default now() + interval '1 minute'
);

-- Row-level security on every table, with no policy yet: nothing is readable.
alter table public.profiles enable row level security;
alter table public.student_contacts enable row level security;
alter table public.classes enable row level security;
alter table public.sections enable row level security;
alter table public.subjects enable row level security;
alter table public.class_members enable row level security;
alter table public.teacher_assignments enable row level security;
alter table public.groups enable row level security;
alter table public.group_members enable row level security;
alter table public.homework enable row level security;
alter table public.homework_targets enable row level security;
alter table public.homework_recipients enable row level security;
alter table public.submissions enable row level security;
alter table public.submission_files enable row level security;
alter table public.evaluations enable row level security;
alter table public.conversations enable row level security;
alter table public.messages enable row level security;
alter table public.message_flags enable row level security;
alter table public.notifications enable row level security;
alter table public.whatsapp_log enable row level security;
alter table public.audit_log enable row level security;
alter table public.settings enable row level security;
alter table private.rate_events enable row level security;
alter table private.approved_email_changes enable row level security;
alter table private.approved_password_changes enable row level security;
