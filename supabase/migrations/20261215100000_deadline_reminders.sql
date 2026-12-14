-- The hourly reminder job (design.md 8.3, R13.2, R13.3, R13.10).
-- A version published or returned less than a day before its deadline gets none: the student has only
-- just been told about it. The key holds the version, so a second run adds nothing, and work that was
-- sent back gets its own reminder.
create function public.create_deadline_reminders() returns integer
language plpgsql security definer set search_path = '' as $$
declare
  v_count integer;
begin
  insert into public.notifications (user_id, type, payload, dedupe_key)
  select r.student_id, 'deadline_reminder', jsonb_build_object('homework_id', r.homework_id),
    'reminder:' || r.homework_id::text || ':' || coalesce(latest.version, 1)::text
  from public.homework_recipients r
  join public.homework h on h.id = r.homework_id
  join public.profiles p on p.id = r.student_id and p.status = 'active'
  left join lateral (
    select s.version, s.status, s.created_at from public.submissions s
    where s.homework_id = r.homework_id and s.student_id = r.student_id
    order by s.version desc limit 1
  ) latest on true
  where r.due_at > now() and r.due_at <= now() + interval '24 hours'
    and coalesce(latest.status, 'draft') = 'draft'
    -- Version 1 starts when the homework is published, however late the student first opens it.
    and case when latest.version > 1 then latest.created_at else h.published_at end <= r.due_at - interval '24 hours'
  on conflict (user_id, dedupe_key) do nothing;
  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

create index homework_recipients_due_idx on public.homework_recipients (due_at);

grant execute on function public.create_deadline_reminders() to service_role;
