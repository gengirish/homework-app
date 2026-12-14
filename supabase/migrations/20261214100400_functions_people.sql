-- Accounts and allocation. Design sections 7.1 to 7.4, matrix section 5.
-- A function people call takes the caller from auth.uid() and checks them first. "Missing" and "not
-- allowed" give the same answer, not_found, so ids can't be probed (C38).

-- Accounts: what people can call -----------------------------------------------------------------

-- The one function that answers whatever the caller's state, so the app can explain a suspended
-- account or ask for a new password.
create function public.my_account()
returns table (
  id uuid, role public.user_role, full_name text, first_name text,
  status public.user_status, must_change_password boolean
)
language sql stable security definer set search_path = '' as $$
  select p.id, p.role, p.full_name, p.first_name, p.status, p.must_change_password
  from public.profiles p where p.id = auth.uid();
$$;

create function public.admin_user_flags()
returns table (user_id uuid, must_change_password boolean, email_deliverable boolean)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.is_admin() then
    raise exception 'not_found';
  end if;
  return query select p.id, p.must_change_password, p.email_deliverable from public.profiles p;
end;
$$;

create function public.set_user_status(p_user_id uuid, p_status public.user_status, p_reason text default null)
returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_profile public.profiles%rowtype;
begin
  if not private.is_admin() then
    raise exception 'not_found';
  end if;
  -- All admins first, in one order, so that two can't suspend each other at the same moment.
  perform 1 from public.profiles where role = 'admin' order by id for no key update;
  if not private.is_admin() then
    raise exception 'not_found';
  end if;
  select * into v_profile from public.profiles where id = p_user_id for no key update;
  if not found or p_status is null then
    raise exception 'not_found';
  end if;
  if p_user_id = auth.uid() then
    raise exception 'not_allowed';
  end if;
  if v_profile.status = p_status then
    return;
  end if;
  if v_profile.role = 'admin' and p_status <> 'active' and not exists (
    select 1 from public.profiles p
    where p.role = 'admin' and p.id <> p_user_id and private.may_act(p.id)
  ) then
    raise exception 'not_allowed';
  end if;
  update public.profiles set status = p_status where id = p_user_id;
  -- While paused, the status blocks them. Their old sessions must not come back to life afterwards: the
  -- pause may have been for a lost phone.
  if p_status = 'active' then
    delete from auth.sessions where user_id = p_user_id;
  end if;
  perform private.audit(
    'user.status_changed', 'profiles', p_user_id::text,
    jsonb_build_object('status', v_profile.status), jsonb_build_object('status', p_status),
    nullif(btrim(p_reason), '')
  );
end;
$$;

create function public.set_guardian_consent(
  p_student_id uuid, p_given boolean, p_method text, p_language text, p_opt_in boolean
) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_contact public.student_contacts%rowtype;
begin
  if not private.is_admin() then
    raise exception 'not_found';
  end if;
  select * into v_contact from public.student_contacts where student_id = p_student_id for update;
  if not found or p_given is null then
    raise exception 'not_found';
  end if;
  if not p_given then
    if v_contact.guardian_consent_at is null or v_contact.consent_withdrawn_at is not null then
      return;
    end if;
    update public.student_contacts
    set consent_withdrawn_at = now(), whatsapp_opt_in = false, consent_recorded_by = auth.uid()
    where student_id = p_student_id;
    perform private.audit('consent.withdrawn', 'student_contacts', p_student_id::text);
    return;
  end if;
  if coalesce(p_opt_in, false) and v_contact.guardian_phone is null then
    raise exception 'phone_required';
  end if;
  update public.student_contacts
  set guardian_consent_at = now(), consent_withdrawn_at = null,
    consent_method = p_method, consent_language = p_language, consent_recorded_by = auth.uid(),
    whatsapp_opt_in = coalesce(p_opt_in, false)
  where student_id = p_student_id;
  perform private.audit(
    'consent.given', 'student_contacts', p_student_id::text, null,
    jsonb_build_object('method', p_method, 'language', p_language, 'whatsapp_opt_in', coalesce(p_opt_in, false))
  );
exception when check_violation or not_null_violation then
  -- Postgres puts the whole row, contact details included, in the detail of this error (M-leak-10).
  raise exception 'invalid_value';
end;
$$;

-- The only way the app itself can add an entry. Two actions, and ids and report filters only (C34).
create function public.log_admin_event(p_action text, p_target_user uuid default null, p_details jsonb default null)
returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_details jsonb := coalesce(nullif(p_details, 'null'::jsonb), '{}'::jsonb);
  v_item record;
begin
  if not private.is_admin() then
    raise exception 'not_found';
  end if;
  if jsonb_typeof(v_details) <> 'object' then
    raise exception 'bad_action';
  end if;

  if p_action = 'user.invite_sent' then
    if v_details <> '{}'::jsonb or not exists (select 1 from public.profiles where id = p_target_user) then
      raise exception 'bad_action';
    end if;
    perform private.audit(p_action, 'profiles', p_target_user::text);
    return;
  end if;

  if p_action is distinct from 'report.exported' or p_target_user is not null
    or coalesce(v_details ->> 'report', '') not in (
      'homework_status', 'late', 'performance', 'teacher_evaluation', 'activity'
    ) then
    raise exception 'bad_action';
  end if;
  for v_item in select e.key, e.value, v_details ->> e.key as text_value from jsonb_each(v_details) e loop
    continue when v_item.key = 'report' or v_item.value = 'null'::jsonb;
    if jsonb_typeof(v_item.value) <> 'string' then
      raise exception 'bad_action';
    end if;
    if v_item.key in ('from', 'to') then
      if v_item.text_value !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' then
        raise exception 'bad_action';
      end if;
    elsif v_item.key in ('class_id', 'subject_id', 'teacher_id') then
      if v_item.text_value !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
        raise exception 'bad_action';
      end if;
    else
      raise exception 'bad_action';
    end if;
  end loop;
  perform private.audit(p_action, 'reports', null, null, jsonb_strip_nulls(v_details));
end;
$$;

-- Accounts: server only --------------------------------------------------------------------------

-- Checks the admin the server acts for. The server has already verified their session.
create function private.check_admin_actor(p_actor uuid) returns void
language plpgsql stable security definer set search_path = '' as $$
begin
  if p_actor is null or not private.has_role(p_actor, 'admin') or not private.may_act(p_actor) then
    raise exception 'not_found';
  end if;
end;
$$;

-- The login already exists in Auth and can do nothing until this has run. The email is copied from
-- Auth, so the two can't differ.
create function public.create_user_records(
  p_actor uuid,
  p_user_id uuid,
  p_role public.user_role,
  p_full_name text,
  p_first_name text,
  p_contacts jsonb default null,
  p_email_deliverable boolean default true,
  p_must_change_password boolean default false
) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_email text;
begin
  perform private.check_admin_actor(p_actor);
  select u.email into v_email from auth.users u where u.id = p_user_id;
  if v_email is null then
    raise exception 'not_found';
  end if;
  insert into public.profiles (id, role, full_name, first_name, email_deliverable, must_change_password)
  values (
    p_user_id, p_role, btrim(p_full_name), btrim(p_first_name),
    coalesce(p_email_deliverable, true), coalesce(p_must_change_password, false)
  );
  if p_role = 'student' then
    insert into public.student_contacts (student_id, email, phone, address, guardian_name, guardian_phone)
    values (
      p_user_id, v_email,
      nullif(btrim(p_contacts ->> 'phone'), ''),
      nullif(btrim(p_contacts ->> 'address'), ''),
      nullif(btrim(p_contacts ->> 'guardian_name'), ''),
      nullif(btrim(p_contacts ->> 'guardian_phone'), '')
    );
  end if;
  perform private.audit(
    'user.created', 'profiles', p_user_id::text, null, jsonb_build_object('role', p_role), null, p_actor
  );
exception when check_violation or not_null_violation then
  -- Postgres puts the whole row, contact details included, in the detail of this error (M-leak-10).
  raise exception 'invalid_value';
end;
$$;

-- Called before the server sets a temporary password, so that password never gives access.
create function public.require_password_change(
  p_actor uuid, p_user_id uuid, p_email_deliverable boolean default null
) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.check_admin_actor(p_actor);
  update public.profiles
  set must_change_password = true, email_deliverable = coalesce(p_email_deliverable, email_deliverable)
  where id = p_user_id;
  if not found then
    raise exception 'not_found';
  end if;
  perform private.audit('user.temporary_password_set', 'profiles', p_user_id::text, null, null, null, p_actor);
end;
$$;

create function public.clear_must_change_password(p_user_id uuid) returns void
language sql security definer set search_path = '' as $$
  update public.profiles set must_change_password = false where id = p_user_id and must_change_password;
$$;

-- Called by the server just before it sets a password. It ends every session first, so that nobody who is
-- signed in as this person can use the approval for a password of their own.
create function public.approve_password_change(p_user_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.profiles where id = p_user_id) then
    raise exception 'not_found';
  end if;
  delete from auth.sessions where user_id = p_user_id;
  insert into private.approved_password_changes (user_id) values (p_user_id)
  on conflict (user_id) do update set expires_at = excluded.expires_at;
end;
$$;

create function public.approve_email_change(p_actor uuid, p_user_id uuid, p_new_email text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.check_admin_actor(p_actor);
  if not exists (select 1 from public.profiles where id = p_user_id) then
    raise exception 'not_found';
  end if;
  insert into private.approved_email_changes (user_id, new_email, approved_by)
  values (p_user_id, lower(btrim(p_new_email)), p_actor)
  on conflict (user_id) do update
  set new_email = excluded.new_email, approved_by = excluded.approved_by, expires_at = excluded.expires_at;
end;
$$;

-- Allocation -------------------------------------------------------------------------------------

-- One allocation change at a time. Admins are few, and this rules out deadlocks between them.
create function private.lock_allocation() returns void
language sql security definer set search_path = '' as $$
  select pg_advisory_xact_lock(hashtextextended('allocation', 0));
$$;

-- "Open" means the latest version has no published result. No version yet counts as open.
create function private.is_open_work(p_homework uuid, p_student uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((
    select s.status <> 'evaluated' from public.submissions s
    where s.homework_id = p_homework and s.student_id = p_student
    order by s.version desc limit 1
  ), true);
$$;

create function public.move_student(
  p_student_id uuid, p_to_section uuid, p_roll_number integer default null, p_move_open boolean default false
) returns table (moved integer, left_without_teacher integer)
language plpgsql security definer set search_path = '' as $$
declare
  v_current public.class_members%rowtype;
  v_class uuid;
  v_archived boolean;
  v_row record;
  v_new_teacher uuid;
begin
  if not private.is_admin() then
    raise exception 'not_found';
  end if;
  perform private.lock_allocation();
  if not private.has_role(p_student_id, 'student') then
    raise exception 'not_found';
  end if;
  moved := 0;
  left_without_teacher := 0;

  perform 1 from public.homework_recipients r where r.student_id = p_student_id order by r.homework_id for update;
  select * into v_current from public.class_members m
  where m.student_id = p_student_id and m.ended_at is null for update;

  if p_to_section is null then
    if v_current.id is null then
      raise exception 'same_section';
    end if;
  else
    select s.class_id, s.archived_at is not null or c.archived_at is not null into v_class, v_archived
    from public.sections s join public.classes c on c.id = s.class_id
    where s.id = p_to_section for share;
    if v_class is null then
      raise exception 'not_found';
    end if;
    -- The same section with a new roll number is how a roll number is corrected.
    if v_current.section_id = p_to_section
      and (p_roll_number is null or p_roll_number = v_current.roll_number) then
      raise exception 'same_section';
    end if;
    if v_archived then
      raise exception 'section_archived';
    end if;
    if exists (
      select 1 from public.class_members m
      where m.section_id = p_to_section and m.roll_number = p_roll_number
        and m.ended_at is null and m.student_id <> p_student_id
    ) then
      raise exception 'roll_number_taken';
    end if;
  end if;

  if v_current.id is not null then
    update public.class_members set ended_at = now() where id = v_current.id;
  end if;
  if p_to_section is not null then
    insert into public.class_members (student_id, class_id, section_id, roll_number, created_by)
    values (p_student_id, v_class, p_to_section, p_roll_number, auth.uid());
  end if;
  perform private.audit(
    case when v_current.id is null then 'student.placed'
      when p_to_section is null then 'student.removed_from_section'
      else 'student.moved' end,
    'class_members', p_student_id::text,
    case when v_current.id is not null
      then jsonb_build_object('section_id', v_current.section_id, 'roll_number', v_current.roll_number) end,
    case when p_to_section is not null
      then jsonb_build_object('section_id', p_to_section, 'roll_number', p_roll_number) end
  );

  for v_row in
    select r.homework_id, r.teacher_id, h.subject_id
    from public.homework_recipients r join public.homework h on h.id = r.homework_id
    where r.student_id = p_student_id
      and private.is_open_work(r.homework_id, r.student_id)
      and not private.teaches_as(r.teacher_id, r.student_id, h.subject_id)
  loop
    v_new_teacher := null;
    if p_move_open then
      select case when count(*) = 1 then (array_agg(t.teacher_id))[1] end into v_new_teacher
      from (
        select distinct a.teacher_id from public.teacher_assignments a
        where a.subject_id = v_row.subject_id and a.ended_at is null
          and private.teaches_as(a.teacher_id, p_student_id, v_row.subject_id)
      ) t;
    end if;
    if v_new_teacher is null then
      left_without_teacher := left_without_teacher + 1;
    else
      update public.homework_recipients set teacher_id = v_new_teacher
      where homework_id = v_row.homework_id and student_id = p_student_id;
      perform private.audit(
        'homework.reassigned', 'homework_recipients', v_row.homework_id::text,
        jsonb_build_object('student_id', p_student_id, 'teacher_id', v_row.teacher_id),
        jsonb_build_object('student_id', p_student_id, 'teacher_id', v_new_teacher)
      );
      moved := moved + 1;
    end if;
  end loop;
  return next;
end;
$$;

-- Moves one student's open homework in one subject, from teachers who no longer teach them.
-- p_from limits it to one old teacher. Returns how many moved and how many were left.
create function private.hand_over(
  p_student uuid, p_subject uuid, p_from uuid, p_to uuid, p_move_open boolean
) returns integer[]
language plpgsql security definer set search_path = '' as $$
declare
  v_row record;
  v_moved integer := 0;
  v_left integer := 0;
begin
  for v_row in
    select r.homework_id, r.teacher_id
    from public.homework_recipients r join public.homework h on h.id = r.homework_id
    where r.student_id = p_student and h.subject_id = p_subject and r.teacher_id <> p_to
      and (p_from is null or r.teacher_id = p_from)
      and private.is_open_work(r.homework_id, r.student_id)
      and not private.teaches_as(r.teacher_id, r.student_id, h.subject_id)
  loop
    if p_move_open and private.teaches_as(p_to, p_student, p_subject) then
      update public.homework_recipients set teacher_id = p_to
      where homework_id = v_row.homework_id and student_id = p_student;
      perform private.audit(
        'homework.reassigned', 'homework_recipients', v_row.homework_id::text,
        jsonb_build_object('student_id', p_student, 'teacher_id', v_row.teacher_id),
        jsonb_build_object('student_id', p_student, 'teacher_id', p_to)
      );
      v_moved := v_moved + 1;
    else
      v_left := v_left + 1;
    end if;
  end loop;
  return array[v_moved, v_left];
end;
$$;

create function private.check_new_teacher(p_teacher uuid) returns void
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.has_role(p_teacher, 'teacher') then
    raise exception 'not_found';
  end if;
  if not exists (select 1 from public.profiles where id = p_teacher and status = 'active') then
    raise exception 'teacher_inactive';
  end if;
end;
$$;

create function public.transfer_student(
  p_student_id uuid, p_subject_id uuid, p_to_teacher_id uuid, p_move_open boolean default false
) returns table (moved integer, left_without_teacher integer)
language plpgsql security definer set search_path = '' as $$
declare
  v_old uuid[];
  v_counts integer[];
begin
  if not private.is_admin() then
    raise exception 'not_found';
  end if;
  perform private.lock_allocation();
  if not exists (
    select 1 from public.profiles where id = p_student_id and role = 'student' and status <> 'deactivated'
  ) or not exists (select 1 from public.subjects where id = p_subject_id) then
    raise exception 'not_found';
  end if;
  perform private.check_new_teacher(p_to_teacher_id);

  select array_agg(t.teacher_id) into v_old
  from (
    select distinct a.teacher_id from public.teacher_assignments a
    where a.subject_id = p_subject_id and a.ended_at is null
      and private.assigned_as(a.teacher_id, p_student_id, p_subject_id)
  ) t;
  if v_old = array[p_to_teacher_id] then
    raise exception 'already_assigned';
  end if;

  -- The same rows an evaluation locks, so the two can't overlap (M-function-43).
  perform 1 from public.homework_recipients r
  where r.student_id = p_student_id
    and r.homework_id in (select h.id from public.homework h where h.subject_id = p_subject_id)
  order by r.homework_id for update;

  update public.teacher_assignments set ended_at = now()
  where student_id = p_student_id and subject_id = p_subject_id and ended_at is null;
  insert into public.teacher_assignments (teacher_id, subject_id, student_id, created_by)
  values (p_to_teacher_id, p_subject_id, p_student_id, auth.uid());

  v_counts := private.hand_over(p_student_id, p_subject_id, null, p_to_teacher_id, coalesce(p_move_open, false));
  perform private.audit(
    'student.transferred', 'profiles', p_student_id::text,
    jsonb_build_object('subject_id', p_subject_id, 'teacher_ids', to_jsonb(coalesce(v_old, '{}'))),
    jsonb_build_object('subject_id', p_subject_id, 'teacher_ids', jsonb_build_array(p_to_teacher_id))
  );
  return query select v_counts[1], v_counts[2];
end;
$$;

create function public.replace_teacher(
  p_assignment_id uuid, p_to_teacher_id uuid, p_move_open boolean default false
) returns table (moved integer, left_without_teacher integer)
language plpgsql security definer set search_path = '' as $$
declare
  v_old public.teacher_assignments%rowtype;
  v_student uuid;
  v_counts integer[];
begin
  if not private.is_admin() then
    raise exception 'not_found';
  end if;
  perform private.lock_allocation();
  select * into v_old from public.teacher_assignments where id = p_assignment_id and ended_at is null for update;
  if not found then
    raise exception 'not_found';
  end if;
  perform private.check_new_teacher(p_to_teacher_id);
  if exists (
    select 1 from public.teacher_assignments a
    where a.teacher_id = p_to_teacher_id and a.subject_id = v_old.subject_id and a.ended_at is null
      and a.class_id is not distinct from v_old.class_id
      and a.section_id is not distinct from v_old.section_id
      and a.student_id is not distinct from v_old.student_id
  ) then
    raise exception 'already_assigned';
  end if;
  moved := 0;
  left_without_teacher := 0;

  perform 1 from public.homework_recipients r
  where r.teacher_id = v_old.teacher_id
    and r.homework_id in (select h.id from public.homework h where h.subject_id = v_old.subject_id)
  order by r.homework_id, r.student_id for update;

  update public.teacher_assignments set ended_at = now() where id = v_old.id;
  insert into public.teacher_assignments (teacher_id, subject_id, class_id, section_id, student_id, created_by)
  values (p_to_teacher_id, v_old.subject_id, v_old.class_id, v_old.section_id, v_old.student_id, auth.uid());

  for v_student in
    select distinct r.student_id
    from public.homework_recipients r join public.homework h on h.id = r.homework_id
    where r.teacher_id = v_old.teacher_id and h.subject_id = v_old.subject_id
      and (
        r.student_id = v_old.student_id
        or exists (
          select 1 from public.class_members m
          where m.student_id = r.student_id and m.ended_at is null and m.class_id = v_old.class_id
            and (v_old.section_id is null or m.section_id = v_old.section_id)
        )
      )
  loop
    v_counts := private.hand_over(
      v_student, v_old.subject_id, v_old.teacher_id, p_to_teacher_id, coalesce(p_move_open, false)
    );
    moved := moved + v_counts[1];
    left_without_teacher := left_without_teacher + v_counts[2];
  end loop;
  return next;
end;
$$;

create function public.reassign_homework(p_homework_id uuid, p_student_ids uuid[], p_to_teacher_id uuid)
returns integer
language plpgsql security definer set search_path = '' as $$
declare
  v_subject uuid;
  v_students uuid[];
  v_row record;
  v_count integer := 0;
begin
  if not private.is_admin() then
    raise exception 'not_found';
  end if;
  perform private.lock_allocation();
  select h.subject_id into v_subject from public.homework h where h.id = p_homework_id;
  select array_agg(distinct s) into v_students from unnest(p_student_ids) s;
  perform 1 from public.homework_recipients r
  where r.homework_id = p_homework_id and r.student_id = any (v_students)
  order by r.student_id for update;
  if v_subject is null or v_students is null or cardinality(v_students) <> (
    select count(*) from public.homework_recipients r
    where r.homework_id = p_homework_id and r.student_id = any (v_students)
  ) then
    raise exception 'not_found';
  end if;
  if exists (
    select 1 from unnest(v_students) s where not private.teaches_as(p_to_teacher_id, s, v_subject)
  ) then
    raise exception 'not_assigned';
  end if;
  for v_row in
    select r.student_id, r.teacher_id from public.homework_recipients r
    where r.homework_id = p_homework_id and r.student_id = any (v_students) and r.teacher_id <> p_to_teacher_id
  loop
    update public.homework_recipients set teacher_id = p_to_teacher_id
    where homework_id = p_homework_id and student_id = v_row.student_id;
    perform private.audit(
      'homework.reassigned', 'homework_recipients', p_homework_id::text,
      jsonb_build_object('student_id', v_row.student_id, 'teacher_id', v_row.teacher_id),
      jsonb_build_object('student_id', v_row.student_id, 'teacher_id', p_to_teacher_id)
    );
    v_count := v_count + 1;
  end loop;
  return v_count;
end;
$$;

create function public.needs_teacher()
returns table (
  homework_id uuid, title text, subject_id uuid, subject_name text,
  student_id uuid, student_name text, teacher_id uuid, teacher_name text,
  due_at timestamptz, latest_status public.submission_status
)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.is_admin() then
    raise exception 'not_found';
  end if;
  return query
  select h.id, h.title, j.id, j.name, s.id, s.full_name, t.id, t.full_name, r.due_at, latest.status
  from public.homework_recipients r
  join public.homework h on h.id = r.homework_id
  join public.subjects j on j.id = h.subject_id
  join public.profiles s on s.id = r.student_id
  join public.profiles t on t.id = r.teacher_id
  left join lateral (
    select b.status from public.submissions b
    where b.homework_id = r.homework_id and b.student_id = r.student_id
    order by b.version desc limit 1
  ) latest on true
  where s.status <> 'deactivated'
    and latest.status is distinct from 'evaluated'
    and not private.teaches_as(r.teacher_id, r.student_id, h.subject_id)
  order by r.due_at, s.full_name;
end;
$$;

-- Who can run what -------------------------------------------------------------------------------

grant execute on function
  public.my_account(),
  public.admin_user_flags(),
  public.set_user_status(uuid, public.user_status, text),
  public.set_guardian_consent(uuid, boolean, text, text, boolean),
  public.log_admin_event(text, uuid, jsonb),
  public.move_student(uuid, uuid, integer, boolean),
  public.transfer_student(uuid, uuid, uuid, boolean),
  public.replace_teacher(uuid, uuid, boolean),
  public.reassign_homework(uuid, uuid[], uuid),
  public.needs_teacher()
to authenticated;

grant execute on function
  public.create_user_records(uuid, uuid, public.user_role, text, text, jsonb, boolean, boolean),
  public.require_password_change(uuid, uuid, boolean),
  public.clear_must_change_password(uuid),
  public.approve_password_change(uuid),
  public.approve_email_change(uuid, uuid, text)
to service_role;
