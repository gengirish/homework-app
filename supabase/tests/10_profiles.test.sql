-- docs/rls-matrix.md section 4: profiles (M-profiles-01 to 11)
begin;
\ir helpers.sqlinc
select * from no_plan();

-- OT for profiles = a teacher who is in no pair with the student: tNone, and tA/tB for s6 (old teachers after the
-- transfer). Teachers of another subject (tSci) and of the same subject (tB) ARE pairs for profiles, so they
-- are "assigned" here, as the matrix says (any subject).

-- 01 select ------------------------------------------------------------------------------------------
select t.x('M-profiles-01/AD: admin reads every profile', 'adm',
  $$select 1 from public.profiles where id::text like '7a700000%'$$, '19');
select t.x('M-profiles-01/AT: teacher reads self and the 4 students she teaches (not s6, s3 or the deactivated one)', 'tA',
  $$select 1 from public.profiles where id::text like '7a700000%'$$, '5');
select t.x('M-profiles-01/AT: teacher reads a student she teaches, even a suspended one', 'tA',
  $$select 1 from public.profiles where id in (t.id('s1'), t.id('st_susp'), t.id('st_temp'))$$, '3');
select t.x('M-profiles-01/AT: the new teacher reads the transferred student', 'tNew',
  $$select 1 from public.profiles where id = t.id('s6')$$, '1');
select t.x('M-profiles-01/AT: teacher of another subject is still a pair', 'tSci',
  $$select 1 from public.profiles where id = t.id('s1')$$, '1');
select t.x('M-profiles-01/AT: teacher cannot read a deactivated student', 'tA',
  $$select 1 from public.profiles where id = t.id('st_deact')$$, '0');
select t.xs('M-profiles-01/OT: teachers with no pair read no student row', array['tNone'],
  $$select 1 from public.profiles where id in (t.id('s1'), t.id('s2'), t.id('s6'), t.id('st_susp'))$$, '0');
select t.x('M-profiles-01/OT: the old teacher after the transfer no longer reads the student', 'tA',
  $$select 1 from public.profiles where id = t.id('s6')$$, '0');
select t.x('M-profiles-01/OT: ... nor does the other class teacher', 'tB',
  $$select 1 from public.profiles where id = t.id('s6')$$, '0');
select t.x('M-profiles-01/OT: teacher with no pair still reads his own row', 'tNone',
  $$select 1 from public.profiles where id = %me%$$, '1');
select t.x('M-profiles-01/OS: student reads self and the 4 teachers who teach her now', 's1',
  $$select 1 from public.profiles where id::text like '7a700000%'$$, '5');
select t.x('M-profiles-01/OS: student reads each of her teachers (tA, tB, tSci and the temp-password teacher)', 's1',
  $$select 1 from public.profiles where id in (t.id('tA'), t.id('tB'), t.id('tSci'), t.id('t_temp'))$$, '4');
select t.x('M-profiles-01/OS: student does not read a suspended or deactivated teacher', 's1',
  $$select 1 from public.profiles where id in (t.id('t_susp'), t.id('t_deact'))$$, '0');
select t.x('M-profiles-01/OS: student does not read a teacher who teaches only others', 's1',
  $$select 1 from public.profiles where id in (t.id('tNew'), t.id('tNone'))$$, '0');
select t.x('M-profiles-01/OS: the transferred student reads her new teacher and not the old one', 's6',
  $$select 1 from public.profiles where id in (t.id('tNew'), t.id('tA'), t.id('tB'))$$, '1');
select t.x('M-profiles-01/XS: other student reads only self', 's2',
  $$select 1 from public.profiles where id in (t.id('s1'), t.id('s3'), t.id('s6'))$$, '0');
select t.x('M-profiles-01/XS: other student reads own row', 's2',
  $$select 1 from public.profiles where id = %me%$$, '1');
select t.xs('M-profiles-01/SU: people who can''t act read nothing, not even their own row', t.grp('SU'),
  $$select 1 from public.profiles where id::text like '7a700000%'$$, '0');
select t.x('M-profiles-01/AN: signed out is refused', 'anon', $$select id from public.profiles$$, 'E:42501');

-- 02 insert ------------------------------------------------------------------------------------------
select t.x('M-profiles-02/AD: no INSERT grant, even for an admin', 'adm',
  $$insert into public.profiles (id, role, full_name, first_name) values (gen_random_uuid(), 'student', 'Nobody', 'No')$$, 'E:42501');
select t.x('M-profiles-02/AT: teacher cannot insert', 'tA',
  $$insert into public.profiles (id, role, full_name, first_name) values (gen_random_uuid(), 'student', 'Nobody', 'No')$$, 'E:42501');
select t.x('M-profiles-02/OT: teacher cannot insert', 'tNone',
  $$insert into public.profiles (id, role, full_name, first_name) values (gen_random_uuid(), 'student', 'Nobody', 'No')$$, 'E:42501');
select t.x('M-profiles-02/OS: student cannot insert', 's1',
  $$insert into public.profiles (id, role, full_name, first_name) values (gen_random_uuid(), 'admin', 'Nobody', 'No')$$, 'E:42501');
select t.x('M-profiles-02/XS: student cannot insert', 's2',
  $$insert into public.profiles (id, role, full_name, first_name) values (%me%, 'admin', 'Nobody', 'No')$$, 'E:42501');
select t.xs('M-profiles-02/SU: cannot insert', t.grp('SU'),
  $$insert into public.profiles (id, role, full_name, first_name) values (gen_random_uuid(), 'student', 'Nobody', 'No')$$, 'E:42501');
select t.x('M-profiles-02/AN: signed out cannot insert', 'anon',
  $$insert into public.profiles (id, role, full_name, first_name) values (gen_random_uuid(), 'student', 'Nobody', 'No')$$, 'E:42501');

-- 03 update names ------------------------------------------------------------------------------------
select t.xe('M-profiles-03/AD: admin changes a student''s full_name', 'adm',
  $$update public.profiles set full_name = 'Tap Renamed' where id = t.id('s1')$$,
  $$select full_name from public.profiles where id = t.id('s1')$$, null, '1|Tap Renamed');
select t.xe('M-profiles-03/AD: admin changes a teacher''s first_name', 'adm',
  $$update public.profiles set first_name = 'Renamed' where id = t.id('tA')$$,
  $$select first_name from public.profiles where id = t.id('tA')$$, null, '1|Renamed');
select t.xe('M-profiles-03/AD: admin changes another admin', 'adm',
  $$update public.profiles set full_name = 'Tap Renamed' where id = t.id('adm_susp')$$,
  $$select full_name from public.profiles where id = t.id('adm_susp')$$, null, '1|Tap Renamed');
select t.x('M-profiles-03/AD: a name outside its check gives 23514 (M-refusal-12)', 'adm',
  $$update public.profiles set full_name = '' where id = t.id('s1')$$, 'E:23514');
select t.z('M-profiles-03/AT: teacher changes a student she teaches: zero rows, unchanged', 'tA',
  $$update public.profiles set full_name = 'Hacked' where id = t.id('s1')$$,
  $$select md5(string_agg(p::text, ',' order by id)) from public.profiles p where id::text like '7a700000%'$$);
select t.z('M-profiles-03/AT: teacher changes her own name: zero rows', 'tA',
  $$update public.profiles set full_name = 'Hacked' where id = %me%$$,
  $$select md5(string_agg(p::text, ',' order by id)) from public.profiles p where id::text like '7a700000%'$$);
select t.z('M-profiles-03/OT: teacher changes a student he does not teach: zero rows', 'tNone',
  $$update public.profiles set first_name = 'Hacked' where id = t.id('s1')$$,
  $$select md5(string_agg(p::text, ',' order by id)) from public.profiles p where id::text like '7a700000%'$$);
select t.z('M-profiles-03/OT: the old teacher changes the transferred student: zero rows', 'tA',
  $$update public.profiles set first_name = 'Hacked' where id = t.id('s6')$$,
  $$select md5(string_agg(p::text, ',' order by id)) from public.profiles p where id::text like '7a700000%'$$);
select t.z('M-profiles-03/OS: student changes her own name: zero rows', 's1',
  $$update public.profiles set full_name = 'Hacked' where id = %me%$$,
  $$select md5(string_agg(p::text, ',' order by id)) from public.profiles p where id::text like '7a700000%'$$);
select t.z('M-profiles-03/XS: student changes a classmate: zero rows', 's2',
  $$update public.profiles set full_name = 'Hacked' where id = t.id('s1')$$,
  $$select md5(string_agg(p::text, ',' order by id)) from public.profiles p where id::text like '7a700000%'$$);
select t.zs('M-profiles-03/SU: people who can''t act change nothing', t.grp('SU'),
  $$update public.profiles set full_name = 'Hacked' where id = %me% or id = t.id('s1')$$,
  $$select md5(string_agg(p::text, ',' order by id)) from public.profiles p where id::text like '7a700000%'$$);
select t.x('M-profiles-03/AN: signed out gets 42501', 'anon',
  $$update public.profiles set full_name = 'Hacked' where id = t.id('s1')$$, 'E:42501');

-- 04 delete ------------------------------------------------------------------------------------------
select t.x('M-profiles-04/AD: nobody deletes, admin included (no grant)', 'adm',
  $$delete from public.profiles where id = t.id('s1')$$, 'E:42501');
select t.x('M-profiles-04/AT: no delete', 'tA', $$delete from public.profiles where id = t.id('s1')$$, 'E:42501');
select t.x('M-profiles-04/OT: no delete', 'tNone', $$delete from public.profiles where id = %me%$$, 'E:42501');
select t.x('M-profiles-04/OS: no delete', 's1', $$delete from public.profiles where id = %me%$$, 'E:42501');
select t.x('M-profiles-04/XS: no delete', 's2', $$delete from public.profiles where id = t.id('s1')$$, 'E:42501');
select t.xs('M-profiles-04/SU: no delete', t.grp('SU'), $$delete from public.profiles where id = %me%$$, 'E:42501');
select t.x('M-profiles-04/AN: no delete', 'anon', $$delete from public.profiles where id = t.id('s1')$$, 'E:42501');

-- 05 column grants on select -------------------------------------------------------------------------
select t.xs('M-profiles-05/AD+AT+OT+OS+XS: must_change_password is not readable', array['adm','tA','tNone','s1','s2'],
  $$select must_change_password from public.profiles$$, 'E:42501');
select t.xs('M-profiles-05/AD+AT+OT+OS+XS: email_deliverable is not readable', array['adm','tA','tNone','s1','s2'],
  $$select email_deliverable from public.profiles$$, 'E:42501');
select t.xs('M-profiles-05/AD+AT+OT+OS+XS: select * fails', array['adm','tA','tNone','s1','s2'],
  $$select * from public.profiles$$, 'E:42501');
select t.xs('M-profiles-05/SU: also refused, whatever the rows', t.grp('SU'),
  $$select must_change_password from public.profiles where id = %me%$$, 'E:42501');
select t.xs('M-profiles-05/AN: signed out refused', array['anon'], $$select must_change_password from public.profiles$$, 'E:42501');
select t.x('M-profiles-05/AD: the five granted columns do work', 'adm',
  $$select id, role, full_name, first_name, status from public.profiles where id::text like '7a700000%'$$, '19');
select t.x('M-profiles-05/AT: the five granted columns do work', 'tA',
  $$select id, role, full_name, first_name, status from public.profiles where id = t.id('s1')$$, '1');
select t.x('M-profiles-05/OS: the five granted columns do work', 's1',
  $$select id, role, full_name, first_name, status from public.profiles where id = %me%$$, '1');
select is((select string_agg(column_name::text, ',' order by column_name)
           from information_schema.column_privileges
           where table_schema = 'public' and table_name = 'profiles' and grantee = 'authenticated' and privilege_type = 'SELECT'),
  'first_name,full_name,id,role,status', 'M-profiles-05/AD..XS: authenticated has SELECT on exactly the five columns');
select is((select count(*)::int from information_schema.column_privileges
           where table_schema = 'public' and table_name = 'profiles' and grantee = 'anon'),
  0, 'M-profiles-05/AN: anon has no column privilege at all');

-- 06 column grants on update -------------------------------------------------------------------------
select t.xs('M-profiles-06/AD+AT+OT+OS+XS: role cannot be updated directly', array['adm','tA','tNone','s1','s2'],
  $$update public.profiles set role = 'admin' where id = %me%$$, 'E:42501');
select t.xs('M-profiles-06/AD+AT+OT+OS+XS: status cannot be updated directly', array['adm','tA','tNone','s1','s2'],
  $$update public.profiles set status = 'suspended' where id = t.id('s2')$$, 'E:42501');
select t.xs('M-profiles-06/AD+AT+OT+OS+XS: id cannot be updated', array['adm','tA','tNone','s1','s2'],
  $$update public.profiles set id = gen_random_uuid() where id = t.id('s2')$$, 'E:42501');
select t.xs('M-profiles-06/AD+AT+OT+OS+XS: flags cannot be updated', array['adm','tA','tNone','s1','s2'],
  $$update public.profiles set must_change_password = false, email_deliverable = true where id = %me%$$, 'E:42501');
select t.xs('M-profiles-06/SU: refused too', t.grp('SU'), $$update public.profiles set status = 'active' where id = %me%$$, 'E:42501');
select t.x('M-profiles-06/AN: refused too', 'anon', $$update public.profiles set status = 'active' where id = t.id('s1')$$, 'E:42501');
select is((select string_agg(column_name::text, ',' order by column_name)
           from information_schema.column_privileges
           where table_schema = 'public' and table_name = 'profiles' and grantee = 'authenticated' and privilege_type = 'UPDATE'),
  'first_name,full_name', 'M-profiles-06/AD: authenticated has UPDATE on first_name and full_name only');

-- 07 role never changes ------------------------------------------------------------------------------
select is(left(t.run('su', $$update public.profiles set role = 'admin' where id = t.id('tA')$$), 2), 'E:',
  'M-profiles-07/AD: even the table owner cannot change a role (trigger)');
select is((select role::text from public.profiles where id = t.id('tA')), 'teacher', 'M-profiles-07/AD: the role is still teacher');
select t.x('M-profiles-07/AT: teacher cannot promote herself', 'tA', $$update public.profiles set role = 'admin' where id = %me%$$, 'E:42501');
select t.x('M-profiles-07/OT: teacher cannot promote himself', 'tNone', $$update public.profiles set role = 'admin' where id = %me%$$, 'E:42501');
select t.x('M-profiles-07/OS: student cannot become a teacher', 's1', $$update public.profiles set role = 'teacher' where id = %me%$$, 'E:42501');
select t.x('M-profiles-07/XS: student cannot become a teacher', 's2', $$update public.profiles set role = 'teacher' where id = %me%$$, 'E:42501');
select t.xs('M-profiles-07/SU: cannot change a role', t.grp('SU'), $$update public.profiles set role = 'admin' where id = %me%$$, 'E:42501');
select t.x('M-profiles-07/AN: cannot change a role', 'anon', $$update public.profiles set role = 'admin' where id = t.id('s1')$$, 'E:42501');

-- 08 exact columns, nothing with contact details ------------------------------------------------------
select set_eq($$select column_name::text from information_schema.columns where table_schema = 'public' and table_name = 'profiles'$$,
  $$values ('id'),('role'),('full_name'),('first_name'),('status'),('must_change_password'),('email_deliverable'),('created_at'),('updated_at')$$,
  'M-profiles-08/AD+AT+OT+OS+XS+SU+AN: profiles has exactly the nine columns, no phone, email or address');
select is((select count(*)::int from information_schema.columns
           where table_schema = 'public' and column_name ~* '(phone|e_?mail|address|guardian)'
             and table_name <> 'student_contacts'
             and not (table_name = 'profiles' and column_name = 'email_deliverable')),
  0, 'M-profiles-08/AT+OT+OS+XS: no other public table has a contact-looking column (M-whatsapp_log-06, M-student_contacts)');

-- 09 who cannot read whom ----------------------------------------------------------------------------
select t.x('M-profiles-09/AT: teacher cannot read another teacher or an admin', 'tA',
  $$select 1 from public.profiles where id in (t.id('tB'), t.id('tSci'), t.id('adm'), t.id('tNew'))$$, '0');
select t.x('M-profiles-09/AT: teacher cannot read a classmate-of-her-student outside her pairs', 'tNone',
  $$select 1 from public.profiles where id in (t.id('s2'), t.id('tA'), t.id('adm'))$$, '0');
select t.x('M-profiles-09/OT: teacher cannot read other teachers either', 'tNone',
  $$select 1 from public.profiles where role = 'teacher' and id <> %me%$$, '0');
select t.x('M-profiles-09/OS: student cannot read a classmate, a stranger teacher or an admin', 's1',
  $$select 1 from public.profiles where id in (t.id('s2'), t.id('s3'), t.id('tNew'), t.id('adm'))$$, '0');
select t.x('M-profiles-09/XS: student cannot read a classmate', 's2', $$select 1 from public.profiles where id = t.id('s1')$$, '0');
select t.x('M-profiles-09/AD: the admin reads admins too', 'adm',
  $$select 1 from public.profiles where role = 'admin' and id::text like '7a700000%'$$, '4');
select t.xs('M-profiles-09/SU: nothing to read', t.grp('SU'), $$select 1 from public.profiles where id <> %me%$$, '0');
select t.x('M-profiles-09/AN: refused', 'anon', $$select 1 from public.profiles$$, 'E:42501');
update auth.users set raw_user_meta_data = '{"full_name": "Edited By User", "role": "admin"}' where id = t.id('s1');
select is((select full_name || '/' || role::text from public.profiles where id = t.id('s1')), 'Tap Student One/student',
  'M-profiles-09/OS: editing user_metadata changes neither the name nor the role');

-- 10 and 11 the password flag ------------------------------------------------------------------------
select t.xs('M-profiles-10/AD+AT+OT+OS+XS: nobody clears the flag directly', array['adm','tA','tNone','s1','s2'],
  $$update public.profiles set must_change_password = false where id = t.id('st_temp')$$, 'E:42501');
select t.xs('M-profiles-10/SU: the person with the temporary password cannot clear it either', t.grp('SU'),
  $$update public.profiles set must_change_password = false where id = %me%$$, 'E:42501');
select t.x('M-profiles-10/AN: refused', 'anon', $$update public.profiles set must_change_password = false where id = t.id('st_temp')$$, 'E:42501');
select t.xs('M-profiles-11/AD+AT+OT+OS+XS: nobody sets the flag directly', array['adm','tA','tNone','s1','s2'],
  $$update public.profiles set must_change_password = true where id = t.id('s2')$$, 'E:42501');
select t.x('M-profiles-11/AN: refused', 'anon', $$update public.profiles set must_change_password = true where id = t.id('s2')$$, 'E:42501');
select t.xs('M-profiles-11/SU: refused', t.grp('SU'), $$update public.profiles set must_change_password = true where id = %me%$$, 'E:42501');
-- From the moment the flag is set the person can't act. Done with triggers off, because only server functions may set it.
set local session_replication_role = replica;
update public.profiles set must_change_password = true where id in (t.id('tNone'), t.id('s2'), t.id('adm'));
set local session_replication_role = origin;
select t.x('M-profiles-11/OT: a teacher flagged now reads nothing, not even his own row', 'tNone', $$select 1 from public.profiles$$, '0');
select t.x('M-profiles-11/XS: a student flagged now reads nothing', 's2', $$select 1 from public.profiles$$, '0');
select t.x('M-profiles-11/AD: an admin flagged now reads nothing', 'adm', $$select 1 from public.profiles$$, '0');
select t.x('M-profiles-11/AT: a teacher whose student is flagged still reads that student', 'tA',
  $$select 1 from public.profiles where id = t.id('s2')$$, '1');

-- token problems: a token without a live session can do nothing ----------------------------------------
select t.x('M-profiles-01/AT: token whose session does not exist reads nothing', 'ghost:tA', $$select 1 from public.profiles$$, '0');
select t.x('M-profiles-01/AD: admin token with no session_id reads nothing', 'nosid:adm', $$select 1 from public.profiles$$, '0');
select t.x('M-profiles-01/OS: student token carrying someone else''s session reads nothing', 'wrongsid:s1', $$select 1 from public.profiles$$, '0');
select t.x('M-profiles-03/AD: admin with a dead session changes nothing', 'ghost:adm',
  $$update public.profiles set full_name = 'Hacked' where id = t.id('s1')$$, '0');
delete from auth.sessions where id = t.sid('tA');
select t.x('M-profiles-01/AT: a session ended after the token was issued: the next statement reads nothing', 'tA',
  $$select 1 from public.profiles$$, '0');

select * from finish();
rollback;
