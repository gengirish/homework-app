-- Local load-test data at the planned scale (M17, R14.12): 400 students, 500 parents, 40 teachers, 500 groups.
-- Everyone is invented. Login numbers are +44 7700 918000 and up, clear of the seed and the other tests.
-- Run by scripts/load/run.mjs, on the LOCAL database only, right after the seed. `pnpm db:reset` removes it:
-- nothing here can be deleted one row at a time, because people, groups and messages are kept (rule 6).
--
-- There are also 100 people who have left: accounts are never deleted, so the total passes the 1,000 rows the API
-- returns at once, and a list that is not read in pages loses people.
--
-- Ids: ...01nnnn students, ...02nnnn parents, ...03nnnn teachers, ...04nnnn people who left, ...05nnnn groups, ...07nnnn sessions.

\set ON_ERROR_STOP on
begin;

create function pg_temp.lid(p_kind integer, p_n integer) returns uuid language sql immutable as $$
  select ('00000000-0000-4000-9000-' || lpad((p_kind * 10000 + p_n)::text, 12, '0'))::uuid;
$$;

create temp table load_people on commit drop as
select row_number() over (order by kind, n)::integer as seq, pg_temp.lid(kind, n) as id, kind, n,
  case kind when 1 then 'student' when 2 then 'parent' when 3 then 'teacher' else 'student' end as role,
  case kind when 1 then 'Student' when 2 then 'Parent' when 3 then 'Teacher' else 'Former' end || ' Load' || n as name
from (
  select 1 as kind, generate_series(1, 400) as n
  union all select 2, generate_series(1, 500)
  union all select 3, generate_series(1, 40)
  union all select 4, generate_series(1, 100)
) x;

-- People: the login and the records, as the app makes them. Nobody signs in with a password here.
insert into auth.users (
  instance_id, id, aud, role, email, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data,
  created_at, updated_at, confirmation_token, recovery_token, email_change, email_change_token_new,
  email_change_token_current, reauthentication_token, phone_change, phone_change_token
)
select '00000000-0000-0000-0000-000000000000', id, 'authenticated', 'authenticated',
  '44770091' || (8000 + seq) || '@login.example.com', extensions.crypt(gen_random_uuid()::text, extensions.gen_salt('bf', 4)),
  now(), '{"provider": "email", "providers": ["email"]}', '{}', now(), now(), '', '', '', '', '', '', '', ''
from load_people;

select count(public.create_user_records(
  '00000000-0000-4000-8000-000000000001', id, role::public.user_role, name, name, false,
  '+44770091' || (8000 + seq), null, null
)::text) as people from load_people;

update public.profiles set status = 'deactivated' where id in (select id from load_people where kind = 4);

-- One signed-in phone each for everyone still here. The last session is the seeded lead's, for the admin reads.
insert into auth.sessions (id, user_id, created_at, updated_at, aal)
select pg_temp.lid(7, seq), id, now(), now(), 'aal1'::auth.aal_level from load_people where kind < 4
union all select pg_temp.lid(7, 9999), '00000000-0000-4000-8000-000000000001', now(), now(), 'aal1'::auth.aal_level;

-- Parent 1 to 400 for the same student; parents 401 to 500 are second parents of students 1 to 100.
insert into public.parent_links (parent_id, student_id, created_by)
select pg_temp.lid(2, n), pg_temp.lid(1, case when n <= 400 then n else n - 400 end), '00000000-0000-4000-8000-000000000001'
from generate_series(1, 500) n;

insert into public.subjects (id, name) select pg_temp.lid(8, n), 'Load subject ' || n from generate_series(1, 10) n;
insert into public.classes (id, name, academic_year) select pg_temp.lid(9, n), 'Load class ' || n, '2026-27' from generate_series(1, 10) n;

insert into public.groups (id, name, subject_id, class_id, created_by)
select pg_temp.lid(5, n), 'Load group ' || n, pg_temp.lid(8, 1 + n % 10), pg_temp.lid(9, 1 + (n / 10) % 10),
  '00000000-0000-4000-8000-000000000001'
from generate_series(1, 500) n;

-- Groups 1 to 20 are whole classes (25 students and their parents, about 55 people). The other 480 are small:
-- 4 students, their parents and a teacher. Every student is in about six groups.
create temp table load_members on commit drop as
with students as (
  select g as grp, 1 + ((g - 1) * 20 + s) % 400 as student from generate_series(1, 20) g, generate_series(0, 24) s
  union
  select g, 1 + ((g - 21) * 4 + s) % 400 from generate_series(21, 500) g, generate_series(0, 3) s
)
select grp, pg_temp.lid(1, student) as person from students
union select grp, pg_temp.lid(2, student) from students
union select grp, pg_temp.lid(2, student + 400) from students where student <= 100
union select g, pg_temp.lid(3, 1 + g % 40) from generate_series(1, 500) g;

-- Read points spread over three weeks, so unread counts run from none to the 100 cap.
insert into public.group_members (group_id, person_id, added_by, added_at, last_read_at)
select pg_temp.lid(5, grp), person, '00000000-0000-4000-8000-000000000001', now() - interval '91 days',
  now() - (abs(hashtext(grp::text || person::text)) % 500) * interval '1 hour'
from load_members;

-- 90 days of history: 5,000 messages in group 1 (R10.8), 2,000 in each other large group, 200 in each small one.
-- The trigger for new messages is off for this load only: it allows 20 a minute and would queue a push for each.
alter table public.messages disable trigger created;
insert into public.messages (group_id, sender_id, client_id, body, created_at)
select pg_temp.lid(5, g.n), m.people[1 + (i * 7) % cardinality(m.people)], gen_random_uuid(),
  (array[
    'Please finish the worksheet before our next class and bring any questions you have.',
    'Thank you, that explanation of the second question really helped.',
    'Will the test cover the whole chapter or only the first half?',
    'Class starts at the usual time on Thursday. Bring a ruler and a calculator.',
    'I have uploaded my corrections. Could you check the last part when you have time?'
  ])[1 + i % 5],
  now() - interval '90 days' + (i::float8 / g.total) * interval '90 days' - interval '1 minute'
from (
  select n, case when n = 1 then 5000 when n <= 20 then 2000 else 200 end as total from generate_series(1, 500) n
) g
join (select grp, array_agg(person order by person) as people from load_members group by grp) m on m.grp = g.n
cross join lateral generate_series(1, g.total) i;
alter table public.messages enable trigger created;
update public.groups g set last_message_at = (select max(created_at) from public.messages m where m.group_id = g.id)
where g.id in (select pg_temp.lid(5, n) from generate_series(1, 500) n);

-- Three people in five have a phone set up. The address is invented and the runner never contacts it.
insert into public.push_subscriptions (user_id, endpoint, p256dh, auth, platform)
select id, 'https://push.example.com/load/' || seq, 'load', 'load', 'android' from load_people where seq % 5 < 3 and kind < 4;

-- The push queue keeps 30 days of rows (MC39).
insert into public.push_outbox (message_id, recipient_id, status, attempts, created_at, sent_at)
select m.id, gm.person_id, 'sent', 1, m.created_at, m.created_at
from public.messages m
join public.group_members gm on gm.group_id = m.group_id and gm.person_id <> m.sender_id
where m.created_at > now() - interval '30 days' and m.group_id in (select pg_temp.lid(5, n) from generate_series(1, 500) n);

commit;
analyze;

select (select count(*) from public.profiles) as people, (select count(*) from public.groups) as groups,
  (select count(*) from public.group_members) as memberships, (select count(*) from public.messages) as messages,
  (select count(*) from public.push_outbox) as push_rows;
