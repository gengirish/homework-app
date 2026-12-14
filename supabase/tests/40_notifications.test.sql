-- docs/rls-matrix.md section 4: notifications (M-notifications-01 to 07)
-- One row per person (19), plus a second, already read, for s1. Everybody reaches only their own rows.
begin;
\ir helpers.sqlinc
select * from no_plan();

-- 01 select: only own rows -------------------------------------------------------------------------------------
select t.x('M-notifications-01/AD: an admin reads only her own row, none of the other 20', 'adm', $$select 1 from public.notifications where id::text like '7a700000%'$$, '1');
select t.x('M-notifications-01/AT: the assigned teacher reads only her own', 'tA', $$select 1 from public.notifications where id::text like '7a700000%'$$, '1');
select t.x('M-notifications-01/AT: not her student''s', 'tA', $$select 1 from public.notifications where user_id = t.id('s1')$$, '0');
select t.x('M-notifications-01/OT: another teacher reads only his own', 'tNone', $$select 1 from public.notifications where id::text like '7a700000%'$$, '1');
select t.x('M-notifications-01/OS: the student reads her two', 's1', $$select 1 from public.notifications where id::text like '7a700000%'$$, '2');
select t.x('M-notifications-01/XS: another student reads only hers', 's2', $$select 1 from public.notifications where id::text like '7a700000%'$$, '1');
select t.x('M-notifications-01/XS: not s1''s', 's2', $$select 1 from public.notifications where user_id = t.id('s1')$$, '0');
select t.x('M-notifications-01/AD: an admin cannot read a teacher''s', 'adm', $$select 1 from public.notifications where user_id = t.id('tA')$$, '0');
select t.xs('M-notifications-01/SU: people who can''t act read nothing, not their own', t.grp('SU'), $$select 1 from public.notifications where id::text like '7a700000%'$$, '0');
select t.x('M-notifications-01/AN: refused', 'anon', $$select 1 from public.notifications$$, 'E:42501');

-- 02 insert --------------------------------------------------------------------------------------------------
select t.x('M-notifications-02/AD: no insert', 'adm', $$insert into public.notifications (user_id, type, payload, dedupe_key) values (%me%, 'new_message', '{}', 'k1')$$, 'E:42501');
select t.x('M-notifications-02/AT: no insert', 'tA', $$insert into public.notifications (user_id, type, payload, dedupe_key) values (%me%, 'new_message', '{}', 'k1')$$, 'E:42501');
select t.x('M-notifications-02/OT: no insert', 'tNone', $$insert into public.notifications (user_id, type, payload, dedupe_key) values (t.id('s1'), 'new_message', '{}', 'k1')$$, 'E:42501');
select t.x('M-notifications-02/OS: no insert', 's1', $$insert into public.notifications (user_id, type, payload, dedupe_key) values (%me%, 'new_message', '{}', 'k1')$$, 'E:42501');
select t.x('M-notifications-02/XS: no insert', 's2', $$insert into public.notifications (user_id, type, payload, dedupe_key) values (t.id('s1'), 'new_message', '{}', 'k1')$$, 'E:42501');
select t.xs('M-notifications-02/SU: no insert', t.grp('SU'), $$insert into public.notifications (user_id, type, payload, dedupe_key) values (%me%, 'new_message', '{}', 'k1')$$, 'E:42501');
select t.x('M-notifications-02/AN: no insert', 'anon', $$insert into public.notifications (user_id, type, payload, dedupe_key) values (t.id('s1'), 'new_message', '{}', 'k1')$$, 'E:42501');

-- 03 update: own rows, read_at only ------------------------------------------------------------------------------
select t.xe('M-notifications-03/AD: an admin marks her own as read', 'adm',
  $$update public.notifications set read_at = now() where id = t.id('n_adm')$$,
  $$select (read_at is not null)::text from public.notifications where id = t.id('n_adm')$$, null, '1|true');
select t.xe('M-notifications-03/AT: a teacher marks her own', 'tA',
  $$update public.notifications set read_at = now() where user_id = %me%$$,
  $$select (read_at is not null)::text from public.notifications where id = t.id('n_tA')$$, null, '1|true');
select t.xe('M-notifications-03/OT: another teacher marks his own', 'tNone',
  $$update public.notifications set read_at = now() where user_id = %me%$$,
  $$select (read_at is not null)::text from public.notifications where id = t.id('n_tNone')$$, null, '1|true');
select t.xe('M-notifications-03/OS: a student marks her own', 's1',
  $$update public.notifications set read_at = now() where id = t.id('n_s1')$$,
  $$select (read_at is not null)::text from public.notifications where id = t.id('n_s1')$$, null, '1|true');
select t.xe('M-notifications-03/XS: another student marks hers', 's2',
  $$update public.notifications set read_at = now() where user_id = %me%$$,
  $$select (read_at is not null)::text from public.notifications where id = t.id('n_s2')$$, null, '1|true');
select t.z('M-notifications-03/AD: an admin cannot mark a student''s', 'adm',
  $$update public.notifications set read_at = now() where user_id = t.id('s1')$$, t.snap('public.notifications'));
select t.z('M-notifications-03/AT: nor can a teacher mark her student''s', 'tA',
  $$update public.notifications set read_at = now() where user_id = t.id('s1')$$, t.snap('public.notifications'));
select t.z('M-notifications-03/OT: nor another teacher', 'tNone', $$update public.notifications set read_at = now() where user_id = t.id('tA')$$, t.snap('public.notifications'));
select t.z('M-notifications-03/OS: nor the student a teacher''s', 's1', $$update public.notifications set read_at = now() where user_id = t.id('tA')$$, t.snap('public.notifications'));
select t.z('M-notifications-03/XS: nor another student', 's2', $$update public.notifications set read_at = now() where user_id = t.id('s1')$$, t.snap('public.notifications'));
select t.zs('M-notifications-03/SU: people who can''t act mark nothing, not their own', t.grp('SU'),
  $$update public.notifications set read_at = now() where user_id = %me%$$, t.snap('public.notifications'));
select t.x('M-notifications-03/AN: refused', 'anon', $$update public.notifications set read_at = now()$$, 'E:42501');
select t.x('M-notifications-03/AD: only read_at (payload)', 'adm', $$update public.notifications set payload = '{}' where user_id = %me%$$, 'E:42501');
select t.x('M-notifications-03/AT: only read_at (type)', 'tA', $$update public.notifications set type = 'new_message' where user_id = %me%$$, 'E:42501');
select t.x('M-notifications-03/OT: only read_at (user_id: handing a row to someone else)', 'tNone', $$update public.notifications set user_id = t.id('s1') where user_id = %me%$$, 'E:42501');
select t.x('M-notifications-03/OS: only read_at (dedupe_key)', 's1', $$update public.notifications set dedupe_key = 'x' where user_id = %me%$$, 'E:42501');
select t.x('M-notifications-03/XS: only read_at (created_at)', 's2', $$update public.notifications set created_at = now() where user_id = %me%$$, 'E:42501');
select t.xs('M-notifications-03/SU: other columns are refused for them too', t.grp('SU'), $$update public.notifications set payload = '{}' where user_id = %me%$$, 'E:42501');

-- 04 delete --------------------------------------------------------------------------------------------------
select t.x('M-notifications-04/AD: no delete', 'adm', $$delete from public.notifications where user_id = %me%$$, 'E:42501');
select t.x('M-notifications-04/AT: no delete', 'tA', $$delete from public.notifications where user_id = %me%$$, 'E:42501');
select t.x('M-notifications-04/OT: no delete', 'tNone', $$delete from public.notifications where user_id = %me%$$, 'E:42501');
select t.x('M-notifications-04/OS: no delete', 's1', $$delete from public.notifications where user_id = %me%$$, 'E:42501');
select t.x('M-notifications-04/XS: no delete', 's2', $$delete from public.notifications where user_id = %me%$$, 'E:42501');
select t.xs('M-notifications-04/SU: no delete', t.grp('SU'), $$delete from public.notifications where user_id = %me%$$, 'E:42501');
select t.x('M-notifications-04/AN: no delete', 'anon', $$delete from public.notifications$$, 'E:42501');

-- 05 a trigger overwrites read_at with the database time ----------------------------------------------------------
select t.xe('M-notifications-05/AD: whatever time an admin sends, the stored one is the database clock', 'adm',
  $$update public.notifications set read_at = '2000-01-01 00:00:00+00' where id = t.id('n_adm')$$,
  $$select (read_at > now() - interval '1 day')::text from public.notifications where id = t.id('n_adm')$$, null, '1|true');
select t.xe('M-notifications-05/AT: same for a teacher', 'tA',
  $$update public.notifications set read_at = '2099-01-01 00:00:00+00' where id = t.id('n_tA')$$,
  $$select (read_at < now() + interval '1 day')::text from public.notifications where id = t.id('n_tA')$$, null, '1|true');
select t.xe('M-notifications-05/OT: same', 'tNone',
  $$update public.notifications set read_at = '2000-01-01 00:00:00+00' where id = t.id('n_tNone')$$,
  $$select (read_at > now() - interval '1 day')::text from public.notifications where id = t.id('n_tNone')$$, null, '1|true');
select t.xe('M-notifications-05/OS: same for a student, also for a row that was already read', 's1',
  $$update public.notifications set read_at = '2000-01-01 00:00:00+00' where id = t.id('n_s1_b')$$,
  $$select (read_at > now() - interval '1 day')::text from public.notifications where id = t.id('n_s1_b')$$, null, '1|true');
select t.xe('M-notifications-05/XS: same', 's2',
  $$update public.notifications set read_at = '2000-01-01 00:00:00+00' where id = t.id('n_s2')$$,
  $$select (read_at > now() - interval '1 day')::text from public.notifications where id = t.id('n_s2')$$, null, '1|true');
select t.zs('M-notifications-05/SU: people who can''t act cannot even choose a time', t.grp('SU'),
  $$update public.notifications set read_at = '2000-01-01 00:00:00+00' where user_id = %me%$$, t.snap('public.notifications'));
select t.x('M-notifications-05/AN: refused', 'anon', $$update public.notifications set read_at = '2000-01-01 00:00:00+00'$$, 'E:42501');

-- 06 payload: ids only ---------------------------------------------------------------------------------------
select t.x('M-notifications-06/AD: (table owner) a name in the payload breaks the check: 23514', 'su',
  $$insert into public.notifications (user_id, type, payload, dedupe_key) values (t.id('s1'), 'evaluated', '{"title": "Maths homework"}', 'k-bad-1')$$, 'E:23514');
select t.x('M-notifications-06/AD: (table owner) nor a mark', 'su',
  $$insert into public.notifications (user_id, type, payload, dedupe_key) values (t.id('s1'), 'evaluated', '{"marks": 9, "homework_id": "x"}', 'k-bad-2')$$, 'E:23514');
select t.x('M-notifications-06/AD: (table owner) nor chat text', 'su',
  $$insert into public.notifications (user_id, type, payload, dedupe_key) values (t.id('s1'), 'new_message', '{"text": "hello"}', 'k-bad-3')$$, 'E:23514');
select t.x('M-notifications-06/AD: (table owner) a payload that is not an object', 'su',
  $$insert into public.notifications (user_id, type, payload, dedupe_key) values (t.id('s1'), 'new_message', '["x"]', 'k-bad-4')$$, 'E:23514');
select t.x('M-notifications-06/AD: (table owner) the three allowed keys are fine', 'su',
  $$insert into public.notifications (user_id, type, payload, dedupe_key) values (t.id('s1'), 'new_message', jsonb_build_object('homework_id', t.id('hw_pub'), 'submission_id', t.id('sub_s2'), 'conversation_id', t.id('c_open')), 'k-ok')$$, '1');
select t.x('M-notifications-06/AT: every payload the teacher reads holds only the three id keys', 'tA',
  $$select 1 from public.notifications where payload - array['homework_id', 'submission_id', 'conversation_id'] <> '{}'::jsonb$$, '0');
select t.x('M-notifications-06/OT: same for another teacher', 'tNone', $$select 1 from public.notifications where payload - array['homework_id', 'submission_id', 'conversation_id'] <> '{}'::jsonb$$, '0');
select t.x('M-notifications-06/OS: same for a student', 's1', $$select 1 from public.notifications where payload - array['homework_id', 'submission_id', 'conversation_id'] <> '{}'::jsonb$$, '0');
select t.x('M-notifications-06/XS: same', 's2', $$select 1 from public.notifications where payload - array['homework_id', 'submission_id', 'conversation_id'] <> '{}'::jsonb$$, '0');
select t.x('M-notifications-06/AD: and the admin reads every one of the own rows with ids only', 'adm', $$select 1 from public.notifications where jsonb_typeof(payload) <> 'object'$$, '0');
select t.xs('M-notifications-06/SU: nobody who can''t act reads one', t.grp('SU'), $$select 1 from public.notifications where payload <> '{}'::jsonb$$, '0');
select t.x('M-notifications-06/AN: refused', 'anon', $$select payload from public.notifications$$, 'E:42501');

-- 07 only triggers and jobs create rows; one row per event and person ------------------------------------------
select t.x('M-notifications-07/AD: (table owner) the same event twice for one person violates the unique key', 'su',
  $$insert into public.notifications (user_id, type, payload, dedupe_key) values (t.id('s1'), 'new_message', '{}', 'tap-s1'), (t.id('s1'), 'new_message', '{}', 'tap-s1')$$, 'E:23505');
select t.x('M-notifications-07/AD: (table owner) the same key for two different people is fine', 'su',
  $$insert into public.notifications (user_id, type, payload, dedupe_key) values (t.id('s1'), 'new_message', '{}', 'tap-shared'), (t.id('s2'), 'new_message', '{}', 'tap-shared')$$, '2');
select t.x('M-notifications-07/AT: a teacher cannot create one for herself', 'tA', $$insert into public.notifications (user_id, type, payload, dedupe_key) values (%me%, 'new_message', '{}', 'k-x')$$, 'E:42501');
select t.x('M-notifications-07/OT: nor for another', 'tNone', $$insert into public.notifications (user_id, type, payload, dedupe_key) values (t.id('s1'), 'new_message', '{}', 'k-x')$$, 'E:42501');
select t.x('M-notifications-07/OS: a student cannot', 's1', $$insert into public.notifications (user_id, type, payload, dedupe_key) values (%me%, 'new_message', '{}', 'k-x')$$, 'E:42501');
select t.x('M-notifications-07/XS: nor another', 's2', $$insert into public.notifications (user_id, type, payload, dedupe_key) values (t.id('s1'), 'new_message', '{}', 'k-x')$$, 'E:42501');
select t.x('M-notifications-07/AD: nor an admin', 'adm', $$insert into public.notifications (user_id, type, payload, dedupe_key) values (t.id('s1'), 'new_message', '{}', 'k-x')$$, 'E:42501');
select t.xs('M-notifications-07/SU: nor people who can''t act', t.grp('SU'), $$insert into public.notifications (user_id, type, payload, dedupe_key) values (%me%, 'new_message', '{}', 'k-x')$$, 'E:42501');
select t.x('M-notifications-07/AN: nor signed out', 'anon', $$insert into public.notifications (user_id, type, payload, dedupe_key) values (t.id('s1'), 'new_message', '{}', 'k-x')$$, 'E:42501');

select * from finish();
rollback;
