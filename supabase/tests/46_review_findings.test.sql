-- What the independent review of 14 Dec 2026 found, so that it can't come back.
begin;
\ir helpers.sqlinc
select * from no_plan();

-- M-leak-13 The planner must know nothing about private values. If this names a new column, give it
-- "set statistics 0" in its migration, as 20261214100600_estimates.sql does.
select is((
  select string_agg(a.attrelid::regclass || '.' || a.attname, ', ')
  from pg_attribute a
  join pg_class c on c.oid = a.attrelid
  join pg_type ty on ty.oid = a.atttypid
  where c.relnamespace = 'public'::regnamespace and c.relkind in ('r', 'p') and a.attnum > 0 and not a.attisdropped
    and (c.relname in ('student_contacts', 'evaluations') or not (ty.typname in ('uuid', 'bool', 'timestamptz') or ty.typtype = 'e'))
    and a.attstattarget is distinct from 0
), null, 'M-leak-13/AT: no column with private values collects statistics');
analyze public.student_contacts, public.profiles, public.messages, public.evaluations;
select is((
  select count(*) from pg_stats where schemaname = 'public'
    and (tablename in ('student_contacts', 'evaluations') or attname in ('full_name', 'first_name', 'body', 'title'))
), 0::bigint, 'M-leak-13/AT: and there are none, also after analyze');

create function t.prefer(p text) returns text language plpgsql as $$
begin
  perform set_config('request.headers', json_build_object('prefer', p)::text, true);
  perform private.check_request();
  return 'allowed';
exception when others then return sqlstate;
end $$;
select is(t.prefer('count=planned'), 'PT400', 'M-leak-13/AT: a planned count is refused');
select is(t.prefer('return=minimal, count=estimated'), 'PT400', 'M-leak-13/AT: so is an estimated one');
select is(t.prefer('count=exact'), 'allowed', 'M-leak-13/AT: an exact count is not');

-- M-suspended-16 Only a sign-in with a password counts.
select t.x('M-suspended-16/AT: a teacher signed in with an emailed link sees no one', 'link:tA', $$select 1 from public.profiles$$, '0');
select t.x('M-suspended-16/OS: a student sees nothing of their own either', 'link:s1', $$select 1 from public.homework_recipients$$, '0');
select t.x('M-suspended-16/AD: an admin can do nothing', 'link:adm', $$select public.set_user_status(t.id('s1'), 'suspended')$$, 'E:P0001:not_found');

-- M-evaluations-06 "Not a number" sorts above every number in Postgres, and infinity is a date.
select t.x('M-homework-05/AT: NaN is not a maximum mark', 'tA', $$update public.homework set max_marks = 'NaN' where id = t.id('hw_draft')$$, 'E:23514');
select t.x('M-homework-05/AT: a deadline has to be a real date', 'tA', $$update public.homework set deadline = 'infinity' where id = t.id('hw_draft')$$, 'E:23514');
select t.x('M-evaluations-06/AT: NaN is not a mark', 'tA', $$select public.save_evaluation(t.id('sub_s1_v2'), 'NaN')$$, 'E:P0001:marks_range');
select t.x('M-evaluations-06/AT: a new deadline has to be a real date too', 'tA', $$select public.return_submission(t.id('sub_s1_v2'), 'Please redo question 2', 'infinity')$$, 'E:23514');

select * from finish();
rollback;
