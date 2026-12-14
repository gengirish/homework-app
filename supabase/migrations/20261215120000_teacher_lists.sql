-- Two reads for the teacher's homework screens that a teacher can't work out alone.

-- Who the caller teaches, subject by subject. Screens can't tell: a direct assignment to another teacher
-- wins over the class (C2), and a teacher can't see other teachers' assignments (M-teacher_assignments-01).
create function public.my_students() returns table (student_id uuid, subject_id uuid)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.is_teacher() then
    raise exception 'not_found';
  end if;
  return query
  select reachable.student, reachable.subject
  from (
    select a.student_id as student, a.subject_id as subject from public.teacher_assignments a
    where a.teacher_id = auth.uid() and a.ended_at is null and a.student_id is not null
    union
    select m.student_id, a.subject_id from public.teacher_assignments a
    join public.class_members m
      on m.class_id = a.class_id and (a.section_id is null or m.section_id = a.section_id) and m.ended_at is null
    where a.teacher_id = auth.uid() and a.ended_at is null
  ) reachable
  where private.teaches_as(auth.uid(), reachable.student, reachable.subject);
end;
$$;

-- The caller's homework with its counts (R4.17): what they wrote, and what they are now responsible for.
-- Only students they teach the subject now are counted. Counted here because the API returns at most
-- 1,000 rows, so a count made from rows would be wrong without saying so.
create function public.my_homework_counts() returns table (
  homework_id uuid,
  recipients integer,
  handed_in integer,
  waiting integer,
  late integer,
  is_open boolean
)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.is_teacher() then
    raise exception 'not_found';
  end if;
  return query
  with taught as materialized (
    select s.student_id, s.subject_id from public.my_students() s
  ), work as (
    select r.homework_id, r.due_at, latest.status, latest.is_late
    from public.homework_recipients r
    join public.homework h on h.id = r.homework_id
    join taught on taught.student_id = r.student_id and taught.subject_id = h.subject_id
    left join lateral (
      select s.status, s.is_late from public.submissions s
      where s.homework_id = r.homework_id and s.student_id = r.student_id
      order by s.version desc limit 1
    ) latest on true
    where r.teacher_id = auth.uid()
  )
  select h.id,
    count(w.homework_id)::integer,
    (count(*) filter (where w.status in ('submitted', 'evaluated')))::integer,
    (count(*) filter (where w.status = 'submitted'))::integer,
    (count(*) filter (where w.status in ('submitted', 'evaluated') and w.is_late))::integer,
    -- A student whose work was sent back can have a later deadline than the rest.
    h.status = 'published' and coalesce(greatest(h.deadline, max(w.due_at)) > now(), false)
  from public.homework h
  left join work w on w.homework_id = h.id
  where h.teacher_id = auth.uid() or w.homework_id is not null
  group by h.id;
end;
$$;

grant execute on function public.my_students(), public.my_homework_counts() to authenticated;
