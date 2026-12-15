-- Saving a draft in one step, and knowing how many students it would reach.
--
-- A target that names a student is hidden from a teacher who no longer teaches them (M-homework_targets-01),
-- so the teacher could neither see nor remove it, and publish_homework refused the draft for good.
-- save_homework replaces the whole list, hidden rows included. It also keeps the homework and its targets
-- together: either everything is saved or nothing is.

-- Exactly the students a publish by this teacher would reach now. Not granted to anyone.
create function private.homework_audience(p_homework uuid, p_teacher uuid) returns setof uuid
language sql stable security definer set search_path = '' as $$
  select chosen.student_id
  from (
    select t.student_id from public.homework_targets t
    where t.homework_id = p_homework and t.student_id is not null
    union
    select m.student_id from public.homework_targets t
    join public.class_members m
      on m.class_id = t.class_id and (t.section_id is null or m.section_id = t.section_id) and m.ended_at is null
    where t.homework_id = p_homework
    union
    select gm.student_id from public.homework_targets t
    join public.group_members gm on gm.group_id = t.group_id
    where t.homework_id = p_homework
  ) chosen
  join public.profiles p on p.id = chosen.student_id and p.status = 'active'
  join public.homework h on h.id = p_homework
  where private.teaches_as(p_teacher, chosen.student_id, h.subject_id);
$$;

create function public.save_homework(
  p_subject_id uuid,
  p_title text,
  p_targets jsonb,
  p_homework_id uuid default null,
  p_instructions text default null,
  p_deadline timestamptz default null,
  p_max_marks numeric default null
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_id uuid := p_homework_id;
  v_status public.homework_status;
begin
  if not private.teaches_subject(p_subject_id) then
    raise exception 'not_found';
  end if;

  if v_id is null then
    insert into public.homework (teacher_id, subject_id, title, instructions, deadline, max_marks)
    values (auth.uid(), p_subject_id, p_title, p_instructions, p_deadline, p_max_marks)
    returning id into v_id;
  else
    select h.status into v_status from public.homework h
    where h.id = v_id and h.teacher_id = auth.uid() for update;
    if not found then
      raise exception 'not_found';
    end if;
    if v_status = 'published' then
      raise exception 'already_published';
    end if;
    update public.homework set
      subject_id = p_subject_id, title = p_title, instructions = p_instructions,
      deadline = p_deadline, max_marks = p_max_marks
    where id = v_id;
    delete from public.homework_targets where homework_id = v_id;
  end if;

  -- The same test as the insert policy. Someone else's student and a made-up id get the same answer.
  if exists (
    select 1 from jsonb_to_recordset(coalesce(p_targets, '[]'))
      as t (class_id uuid, section_id uuid, group_id uuid, student_id uuid)
    where not private.may_target(v_id, t.class_id, t.section_id, t.group_id, t.student_id)
  ) then
    raise exception 'target_not_assigned';
  end if;
  insert into public.homework_targets (homework_id, class_id, section_id, group_id, student_id)
  select v_id, t.class_id, t.section_id, t.group_id, t.student_id
  from jsonb_to_recordset(coalesce(p_targets, '[]'))
    as t (class_id uuid, section_id uuid, group_id uuid, student_id uuid)
  on conflict do nothing;
  return v_id;
end;
$$;

-- For the page that asks "Publish this homework for 28 students?".
create function public.count_homework_audience(p_homework_id uuid) returns integer
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.authors_draft(p_homework_id) then
    raise exception 'not_found';
  end if;
  return (select count(*) from private.homework_audience(p_homework_id, auth.uid()));
end;
$$;

-- The same as before, except that the list of students now comes from homework_audience.
create or replace function public.publish_homework(p_homework_id uuid) returns integer
language plpgsql security definer set search_path = '' as $$
declare
  v_homework public.homework%rowtype;
  v_missing text[];
  v_count integer;
  v_channel public.alert_channel;
  v_template text;
begin
  if not private.is_teacher() then
    raise exception 'not_found';
  end if;
  select * into v_homework from public.homework h
  where h.id = p_homework_id and h.teacher_id = auth.uid() for update;
  if not found then
    raise exception 'not_found';
  end if;
  if v_homework.status = 'published' then
    raise exception 'already_published';
  end if;

  v_missing := array_remove(array[
    case when v_homework.pdf_path is null then 'pdf' end,
    case when v_homework.deadline is null then 'deadline' end,
    case when v_homework.max_marks is null then 'max_marks' end,
    case when not exists (
      select 1 from public.homework_targets t where t.homework_id = p_homework_id
    ) then 'targets' end
  ], null);
  if cardinality(v_missing) > 0 then
    raise exception 'incomplete:%', array_to_string(v_missing, ',');
  end if;
  if v_homework.deadline <= now() then
    raise exception 'deadline_past';
  end if;
  -- The subject can have changed since a target was added, so groups are checked again as well.
  if exists (
    select 1 from public.homework_targets t
    left join public.groups g on g.id = t.group_id
    where t.homework_id = p_homework_id and (
      (t.student_id is not null and not private.teaches_as(auth.uid(), t.student_id, v_homework.subject_id))
      or (t.group_id is not null and (g.teacher_id, g.subject_id) is distinct from (auth.uid(), v_homework.subject_id))
    )
  ) then
    raise exception 'target_not_assigned';
  end if;

  update public.homework set status = 'published', published_at = now() where id = p_homework_id;

  insert into public.homework_recipients (homework_id, student_id, teacher_id, due_at)
  select p_homework_id, chosen.student_id, auth.uid(), v_homework.deadline
  from private.homework_audience(p_homework_id, auth.uid()) as chosen (student_id)
  order by chosen.student_id;
  get diagnostics v_count = row_count;
  if v_count = 0 then
    raise exception 'no_recipients';
  end if;

  select s.alert_channel, case s.alert_channel when 'email' then 'email_new_homework' else s.whatsapp_template end
  into v_channel, v_template from public.settings s;
  if v_channel <> 'off' then
    insert into public.whatsapp_log (homework_id, student_id, channel, template)
    select r.homework_id, r.student_id, v_channel, v_template
    from public.homework_recipients r
    where r.homework_id = p_homework_id and private.alert_allowed(r.student_id, v_channel);
  end if;

  perform private.audit(
    'homework.published', 'homework', p_homework_id::text, null, jsonb_build_object('recipients', v_count)
  );
  return v_count;
end;
$$;

revoke execute on function private.homework_audience(uuid, uuid) from public, authenticated;

grant execute on function
  public.save_homework(uuid, text, jsonb, uuid, text, timestamptz, numeric),
  public.count_homework_audience(uuid)
to authenticated;
