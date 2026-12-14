-- docs/rls-matrix.md: M-function-39, and the reminder half of M-seen-suspended-08 and M-seen-deactivated-08. Also R13.2, R13.3, R13.10.
begin;
\ir helpers.sqlinc
select * from no_plan();

set local session_replication_role = replica;
create function t.hw(k text, due interval, published interval) returns void language sql as $$
  insert into public.homework (id, teacher_id, subject_id, title, pdf_path, pdf_size, deadline, max_marks, status, published_at)
  values (t.id(k), t.id('tA'), t.id('math'), 'Tap ' || k, t.id(k) || '/' || t.id(k || '_pdf') || '.pdf', 100, now() + due, 10, 'published', now() - published) $$;
create function t.gave(k text, s text) returns void language sql as $$
  insert into public.homework_recipients (homework_id, student_id, teacher_id, due_at)
  select h.id, t.id(s), h.teacher_id, h.deadline from public.homework h where h.id = t.id(k) $$;
create function t.ver(k text, s text, v int, st text, made interval) returns void language sql as $$
  insert into public.submissions (homework_id, student_id, version, status, due_at, submitted_at, created_at)
  select h.id, t.id(s), v, st::public.submission_status, h.deadline, case when st <> 'draft' then now() - interval '1 hour' end, now() - made
  from public.homework h where h.id = t.id(k) $$;

select t.hw('r_open', '10 hours', '5 days'), t.hw('r_new', '10 hours', '2 hours'), t.hw('r_edge', '24 hours', '0 hours'),
  t.hw('r_far', '24 hours 1 minute', '5 days'), t.hw('r_past', '0 hours', '5 days'), t.hw('r_back', '10 hours', '5 days');
select t.gave('r_open', s) from unnest(array['s1', 's2', 's3', 's6', 'st_susp', 'st_deact', 'st_temp']) s;
select t.gave(k, 's1') from unnest(array['r_new', 'r_edge', 'r_far', 'r_past', 'r_back']) k;
select t.gave('r_back', 's2');
select t.ver('r_open', 's2', 1, 'draft', '1 hour'), t.ver('r_open', 's3', 1, 'submitted', '2 days'), t.ver('r_open', 's6', 1, 'evaluated', '2 days');
select t.ver('r_back', 's1', 1, 'resubmit', '4 days'), t.ver('r_back', 's1', 2, 'draft', '30 hours');
select t.ver('r_back', 's2', 1, 'resubmit', '4 days'), t.ver('r_back', 's2', 2, 'draft', '2 hours');
set local session_replication_role = origin;

-- How many reminders a student has for a homework after the job has run once, or more often.
create function t.reminded(label text, k text, s text, n text, runs int default 1) returns text language sql as $f$
  select t.xe(label, 'service', 'select public.create_deadline_reminders() from generate_series(1, ' || runs || ')',
    format($q$select count(*)::text from public.notifications where type = 'deadline_reminder' and user_id = t.id(%L) and payload ->> 'homework_id' = t.id(%L)::text$q$, s, k),
    null, runs || '|' || n) $f$;
grant execute on all functions in schema t to public;

select * from t.deny('M-function-39', $$select public.create_deadline_reminders()$$, 'AD AT OT OS XS SU AN', 'E:42501');

select t.reminded('R13.2: not opened yet, due in 10 hours: one reminder', 'r_open', 's1', '1');
select t.reminded('R13.2: opened but not handed in: one reminder', 'r_open', 's2', '1');
select t.reminded('R13.10: handed in: none', 'r_open', 's3', '0');
select t.reminded('R13.10: evaluated: none', 'r_open', 's6', '0');
select t.reminded('R13.3: two runs make one reminder', 'r_open', 's1', '1', 2);
select t.reminded('M-seen-suspended-08: none for a suspended student', 'r_open', 'st_susp', '0');
select t.reminded('M-seen-deactivated-08: none for a deactivated student', 'r_open', 'st_deact', '0');
select t.reminded('a student with a temporary password still gets theirs', 'r_open', 'st_temp', '1');
select t.reminded('R13.2: published less than 24 hours before the deadline: none', 'r_new', 's1', '0');
select t.reminded('R13.2: exactly 24 hours left, and published exactly 24 hours before: one', 'r_edge', 's1', '1');
select t.reminded('R13.2: more than 24 hours left: none', 'r_far', 's1', '0');
select t.reminded('R13.2: the deadline is now: none', 'r_past', 's1', '0');
select t.reminded('R13.2: returned more than 24 hours before the new deadline: one', 'r_back', 's1', '1');
select t.reminded('R13.2: returned less than 24 hours before the new deadline: none', 'r_back', 's2', '0');

select t.xe('a returned version has its own key, so an earlier reminder does not block it', 'service', $$select public.create_deadline_reminders()$$,
  $$select dedupe_key from public.notifications where user_id = t.id('s1') and dedupe_key like 'reminder:' || t.id('r_back') || '%'$$, null,
  '1|reminder:' || t.id('r_back') || ':2');
select t.xe('the payload holds the homework id and nothing else', 'service', $$select public.create_deadline_reminders()$$,
  $$select string_agg(distinct k, ',') from public.notifications n, jsonb_object_keys(n.payload) k where n.type = 'deadline_reminder'$$, null, '1|homework_id');
-- Counted, not a fixed number: the database can hold other homework, such as what the API tests leave behind.
select t.xe('it returns how many it made', 'service', $$select set_config('tap.made', public.create_deadline_reminders()::text, true)$$,
  $$select (count(*) = current_setting('tap.made')::bigint and count(*) >= 5)::text from public.notifications where type = 'deadline_reminder' and created_at = now()$$,
  null, '1|true');

select * from finish();
rollback;
