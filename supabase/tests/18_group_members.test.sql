-- docs/rls-matrix.md section 4: group_members (M-group_members-01 to 06)
-- Rows: (g_tA, s1), (g_tA, s6) (s6 now belongs to tNew: the row stays, tA cannot see it), (g_tB, s2).
begin;
\ir helpers.sqlinc
select * from no_plan();

-- 01 select -------------------------------------------------------------------------------------------
select t.x('M-group_members-01/AD: admin reads all three rows', 'adm', $$select 1 from public.group_members where group_id::text like '7a700000%'$$, '3');
select t.x('M-group_members-01/AT: the owner reads s1 but not s6, whom she no longer teaches', 'tA',
  $$select 1 from public.group_members where group_id::text like '7a700000%'$$, '1');
select t.x('M-group_members-01/AT: ... the row for s6 is simply invisible', 'tA', $$select 1 from public.group_members where student_id = t.id('s6')$$, '0');
select t.x('M-group_members-01/AT: tB reads his member', 'tB', $$select 1 from public.group_members where group_id::text like '7a700000%'$$, '1');
select t.x('M-group_members-01/OT: tA does not read tB''s group members', 'tA', $$select 1 from public.group_members where group_id = t.id('g_tB')$$, '0');
select t.x('M-group_members-01/OT: the new teacher does not read the old teacher''s group', 'tNew', $$select 1 from public.group_members where student_id = t.id('s6')$$, '0');
select t.x('M-group_members-01/OT: a teacher with no group reads none', 'tNone', $$select 1 from public.group_members$$, '0');
select t.x('M-group_members-01/OS: a student in a group never reads the membership', 's1', $$select 1 from public.group_members where student_id = %me%$$, '0');
select t.x('M-group_members-01/XS: another student reads none', 's2', $$select 1 from public.group_members where student_id = %me%$$, '0');
select t.xs('M-group_members-01/SU: people who can''t act read none', t.grp('SU'), $$select 1 from public.group_members where group_id::text like '7a700000%'$$, '0');
select t.x('M-group_members-01/AN: refused', 'anon', $$select 1 from public.group_members$$, 'E:42501');

-- 02 insert -------------------------------------------------------------------------------------------
select t.xe('M-group_members-02/AT: the owner adds a student she teaches the subject', 'tA',
  $$insert into public.group_members (group_id, student_id) values (t.id('g_tA2'), t.id('s2'))$$,
  $$select count(*)::text from public.group_members where group_id = t.id('g_tA2')$$, null, '1|1');
select t.x('M-group_members-02/AT: a student she does not teach now (s6, transferred): 42501', 'tA',
  $$insert into public.group_members (group_id, student_id) values (t.id('g_tA2'), t.id('s6'))$$, 'E:42501');
select t.x('M-group_members-02/AT: a student of another section (s3): 42501', 'tA',
  $$insert into public.group_members (group_id, student_id) values (t.id('g_tA2'), t.id('s3'))$$, 'E:42501');
select t.x('M-group_members-02/AT: a made-up student id gives the same 42501 (M-leak-08)', 'tA',
  $$insert into public.group_members (group_id, student_id) values (t.id('g_tA2'), gen_random_uuid())$$, 'E:42501');
select t.x('M-group_members-02/AT: another teacher''s group: 42501', 'tA',
  $$insert into public.group_members (group_id, student_id) values (t.id('g_tB'), t.id('s1'))$$, 'E:42501');
select t.x('M-group_members-02/AT: a suspended student she teaches is allowed (M-seen-suspended-05)', 'tA',
  $$insert into public.group_members (group_id, student_id) values (t.id('g_tA2'), t.id('st_susp'))$$, '1');
select t.x('M-group_members-02/AT: a deactivated student is refused (M-seen-deactivated-05)', 'tA',
  $$insert into public.group_members (group_id, student_id) values (t.id('g_tA2'), t.id('st_deact'))$$, 'E:42501');
select t.x('M-group_members-02/AD: an admin cannot add members', 'adm',
  $$insert into public.group_members (group_id, student_id) values (t.id('g_tA2'), t.id('s2'))$$, 'E:42501');
select t.x('M-group_members-02/OT: tNone cannot add to tA''s group', 'tNone',
  $$insert into public.group_members (group_id, student_id) values (t.id('g_tA2'), t.id('s3'))$$, 'E:42501');
select t.x('M-group_members-02/OT: tSci cannot add a student to a maths group of hers (none), nor tA''s', 'tSci',
  $$insert into public.group_members (group_id, student_id) values (t.id('g_tA2'), t.id('s1'))$$, 'E:42501');
select t.x('M-group_members-02/OS: a student cannot add herself', 's1',
  $$insert into public.group_members (group_id, student_id) values (t.id('g_tA2'), %me%)$$, 'E:42501');
select t.x('M-group_members-02/XS: a student cannot add anyone', 's2',
  $$insert into public.group_members (group_id, student_id) values (t.id('g_tA2'), %me%)$$, 'E:42501');
select t.xs('M-group_members-02/SU: people who can''t act cannot, even in their own group', t.grp('SU'),
  $$insert into public.group_members (group_id, student_id) values (t.id('g_susp'), t.id('s2')), (t.id('g_deact'), t.id('s2')), (t.id('g_temp'), t.id('s2'))$$, 'E:42501');
select t.x('M-group_members-02/AN: refused', 'anon',
  $$insert into public.group_members (group_id, student_id) values (t.id('g_tA2'), t.id('s2'))$$, 'E:42501');

-- 03 update: never -------------------------------------------------------------------------------------
select t.x('M-group_members-03/AD: no UPDATE grant', 'adm', $$update public.group_members set student_id = t.id('s3')$$, 'E:42501');
select t.x('M-group_members-03/AT: the owner cannot update either', 'tA', $$update public.group_members set student_id = t.id('s2') where group_id = t.id('g_tA')$$, 'E:42501');
select t.x('M-group_members-03/OT: no', 'tNone', $$update public.group_members set student_id = t.id('s3')$$, 'E:42501');
select t.x('M-group_members-03/OS: no', 's1', $$update public.group_members set student_id = t.id('s3')$$, 'E:42501');
select t.x('M-group_members-03/XS: no', 's2', $$update public.group_members set student_id = t.id('s3')$$, 'E:42501');
select t.xs('M-group_members-03/SU: no', t.grp('SU'), $$update public.group_members set student_id = t.id('s3')$$, 'E:42501');
select t.x('M-group_members-03/AN: no', 'anon', $$update public.group_members set student_id = t.id('s3')$$, 'E:42501');

-- 04 delete -------------------------------------------------------------------------------------------
select t.xe('M-group_members-04/AT: the owner removes a student she teaches from her group', 'tA',
  $$delete from public.group_members where group_id = t.id('g_tA') and student_id = t.id('s1')$$,
  $$select count(*)::text from public.group_members where group_id = t.id('g_tA')$$, null, '1|1');
select t.z('M-group_members-04/AT: the row of the student she no longer teaches (s6) cannot be removed: zero rows, unchanged', 'tA',
  $$delete from public.group_members where group_id = t.id('g_tA') and student_id = t.id('s6')$$, t.snap('public.group_members'));
select t.z('M-group_members-04/AT: another teacher''s group: zero rows', 'tA', $$delete from public.group_members where group_id = t.id('g_tB')$$, t.snap('public.group_members'));
select t.z('M-group_members-04/AD: an admin removes nothing', 'adm', $$delete from public.group_members$$, t.snap('public.group_members'));
select t.z('M-group_members-04/OT: another teacher removes nothing', 'tB', $$delete from public.group_members where group_id = t.id('g_tA')$$, t.snap('public.group_members'));
select t.z('M-group_members-04/OS: a student cannot remove herself', 's1', $$delete from public.group_members where student_id = %me%$$, t.snap('public.group_members'));
select t.z('M-group_members-04/XS: another student removes nothing', 's2', $$delete from public.group_members$$, t.snap('public.group_members'));
select t.zs('M-group_members-04/SU: people who can''t act remove nothing', t.grp('SU'), $$delete from public.group_members$$, t.snap('public.group_members'));
select t.x('M-group_members-04/AN: refused', 'anon', $$delete from public.group_members$$, 'E:42501');

-- 05 no column is ever updated (see 03; plus the primary key pair) ------------------------------------------
select t.x('M-group_members-05/AT: group_id cannot be moved', 'tA', $$update public.group_members set group_id = t.id('g_tA2') where group_id = t.id('g_tA')$$, 'E:42501');
select t.x('M-group_members-05/AD: group_id cannot be moved by an admin', 'adm', $$update public.group_members set group_id = t.id('g_tA2')$$, 'E:42501');
select t.x('M-group_members-05/OT: refused', 'tB', $$update public.group_members set group_id = t.id('g_tA2')$$, 'E:42501');
select t.x('M-group_members-05/OS: refused', 's1', $$update public.group_members set created_at = now()$$, 'E:42501');
select t.x('M-group_members-05/XS: refused', 's2', $$update public.group_members set created_at = now()$$, 'E:42501');
select t.xs('M-group_members-05/SU: refused', t.grp('SU'), $$update public.group_members set created_at = now()$$, 'E:42501');
select t.x('M-group_members-05/AN: refused', 'anon', $$update public.group_members set created_at = now()$$, 'E:42501');

-- 06 a student who left the teacher: the row may stay, but is invisible -------------------------------------
select t.x('M-group_members-06/AD: the admin still sees the row for s6', 'adm', $$select 1 from public.group_members where student_id = t.id('s6')$$, '1');
select t.x('M-group_members-06/AT: the old teacher cannot see it', 'tA', $$select 1 from public.group_members where student_id = t.id('s6')$$, '0');
select t.x('M-group_members-06/OT: the new teacher cannot see it', 'tNew', $$select 1 from public.group_members where student_id = t.id('s6')$$, '0');
select t.x('M-group_members-06/OS: s6 herself cannot see it', 's6', $$select 1 from public.group_members where student_id = %me%$$, '0');
select t.x('M-group_members-06/XS: another student cannot', 's2', $$select 1 from public.group_members where student_id = t.id('s6')$$, '0');
select t.xs('M-group_members-06/SU: nobody who can''t act', t.grp('SU'), $$select 1 from public.group_members where student_id = t.id('s6')$$, '0');
select t.x('M-group_members-06/AN: refused', 'anon', $$select 1 from public.group_members where student_id = t.id('s6')$$, 'E:42501');

select * from finish();
rollback;
