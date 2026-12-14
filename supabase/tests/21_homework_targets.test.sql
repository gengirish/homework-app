-- docs/rls-matrix.md section 4: homework_targets (M-homework_targets-01 to 07)
-- Rows: tg_pub (published hw_pub, class sa); on the draft hw_draft: tg_d_class (sa), tg_d_s1, tg_d_s6, tg_d_grp (group g_tA).
-- tA authors both homeworks. She no longer teaches s6, so tg_d_s6 is invisible to her.
begin;
\ir helpers.sqlinc
select * from no_plan();

-- 01 select -------------------------------------------------------------------------------------------
select t.x('M-homework_targets-01/AD: admin reads all five', 'adm', $$select 1 from public.homework_targets where id::text like '7a700000%'$$, '5');
select t.x('M-homework_targets-01/AT: the author reads the class, group and s1 targets, not the one that names s6', 'tA',
  $$select 1 from public.homework_targets where id::text like '7a700000%'$$, '4');
select t.x('M-homework_targets-01/AT: the target that names s6 is invisible to her', 'tA', $$select 1 from public.homework_targets where id = t.id('tg_d_s6')$$, '0');
select t.x('M-homework_targets-01/OT: the new teacher of s6 is not the author and reads none', 'tNew', $$select 1 from public.homework_targets$$, '0');
select t.xs('M-homework_targets-01/OT: other teachers read none', array['tB','tSci','tNone'], $$select 1 from public.homework_targets where id::text like '7a700000%'$$, '0');
select t.x('M-homework_targets-01/OS: a student targeted by name reads nothing (M-homework_targets-07)', 's1', $$select 1 from public.homework_targets$$, '0');
select t.x('M-homework_targets-01/OS: a recipient of the published homework reads nothing', 's2', $$select 1 from public.homework_targets where homework_id = t.id('hw_pub')$$, '0');
select t.xs('M-homework_targets-01/XS: other students read nothing', array['s3','s6'], $$select 1 from public.homework_targets$$, '0');
select t.xs('M-homework_targets-01/SU: people who can''t act read nothing', t.grp('SU'), $$select 1 from public.homework_targets where id::text like '7a700000%'$$, '0');
select t.x('M-homework_targets-01/AN: refused', 'anon', $$select 1 from public.homework_targets$$, 'E:42501');

-- 02 insert -------------------------------------------------------------------------------------------
select t.xe('M-homework_targets-02/AT: the author targets a student she teaches', 'tA',
  $$insert into public.homework_targets (homework_id, student_id) values (t.id('hw_draft'), t.id('s2'))$$,
  $$select count(*)::text from public.homework_targets where homework_id = t.id('hw_draft') and student_id = t.id('s2')$$, null, '1|1');
select t.xe('M-homework_targets-02/AT: ... or her own group of the same subject', 'tA',
  $$insert into public.homework_targets (homework_id, group_id) values (t.id('hw_draft'), t.id('g_tA2'))$$,
  $$select count(*)::text from public.homework_targets where group_id = t.id('g_tA2')$$, null, '1|1');
select t.x('M-homework_targets-02/AT: a student she does not teach (s3): 42501', 'tA',
  $$insert into public.homework_targets (homework_id, student_id) values (t.id('hw_draft'), t.id('s3'))$$, 'E:42501');
select t.x('M-homework_targets-02/AT: the transferred student (s6): 42501 (M-transfer-08)', 'tA',
  $$insert into public.homework_targets (homework_id, student_id) values (t.id('hw_draft'), t.id('s6'))$$, 'E:42501');
select t.x('M-homework_targets-02/AT: a made-up student id: the same 42501 (M-homework_targets-06)', 'tA',
  $$insert into public.homework_targets (homework_id, student_id) values (t.id('hw_draft'), gen_random_uuid())$$, 'E:42501');
select t.x('M-homework_targets-02/AT: a deactivated student: 42501', 'tA',
  $$insert into public.homework_targets (homework_id, student_id) values (t.id('hw_draft'), t.id('st_deact'))$$, 'E:42501');
select t.x('M-homework_targets-02/AT: a suspended student she teaches is allowed (M-seen-suspended-05)', 'tA',
  $$insert into public.homework_targets (homework_id, student_id) values (t.id('hw_draft'), t.id('st_susp'))$$, '1');
select t.x('M-homework_targets-02/AT: another teacher''s group: 42501', 'tA',
  $$insert into public.homework_targets (homework_id, group_id) values (t.id('hw_draft'), t.id('g_tB'))$$, 'E:42501');
select t.x('M-homework_targets-02/AT: a section where she teaches nobody (sb): 42501', 'tA',
  $$insert into public.homework_targets (homework_id, class_id, section_id) values (t.id('hw_draft'), t.id('class'), t.id('sb'))$$, 'E:42501');
select t.x('M-homework_targets-02/AT: a class she does not teach in (class2): 42501', 'tA',
  $$insert into public.homework_targets (homework_id, class_id) values (t.id('hw_draft'), t.id('class2'))$$, 'E:42501');
select t.x('M-homework_targets-02/AT: a published homework gets no new target (M-publish-08)', 'tA',
  $$insert into public.homework_targets (homework_id, student_id) values (t.id('hw_pub'), t.id('s2'))$$, 'E:42501');
select t.x('M-homework_targets-02/AD: an admin cannot add a target', 'adm',
  $$insert into public.homework_targets (homework_id, student_id) values (t.id('hw_draft'), t.id('s2'))$$, 'E:42501');
select t.x('M-homework_targets-02/OT: another teacher cannot add one to tA''s draft', 'tB',
  $$insert into public.homework_targets (homework_id, student_id) values (t.id('hw_draft'), t.id('s2'))$$, 'E:42501');
select t.x('M-homework_targets-02/OT: the new teacher cannot add one to hw_pub', 'tNew',
  $$insert into public.homework_targets (homework_id, student_id) values (t.id('hw_pub'), t.id('s6'))$$, 'E:42501');
select t.x('M-homework_targets-02/OS: a student cannot', 's1', $$insert into public.homework_targets (homework_id, student_id) values (t.id('hw_draft'), %me%)$$, 'E:42501');
select t.x('M-homework_targets-02/XS: a student cannot', 's2', $$insert into public.homework_targets (homework_id, student_id) values (t.id('hw_draft'), %me%)$$, 'E:42501');
select t.xs('M-homework_targets-02/SU: people who can''t act cannot target, not even in their own draft', t.grp('SU'),
  $$insert into public.homework_targets (homework_id, student_id) values (t.id('hw_susp'), t.id('s2')), (t.id('hw_deact'), t.id('s2')), (t.id('hw_temp'), t.id('s2'))$$, 'E:42501');
select t.x('M-homework_targets-02/AN: refused', 'anon', $$insert into public.homework_targets (homework_id, student_id) values (t.id('hw_draft'), t.id('s2'))$$, 'E:42501');

-- 03 update: nobody --------------------------------------------------------------------------------------
select t.x('M-homework_targets-03/AD: no UPDATE grant', 'adm', $$update public.homework_targets set student_id = t.id('s2')$$, 'E:42501');
select t.x('M-homework_targets-03/AT: the author cannot update; delete and insert instead', 'tA',
  $$update public.homework_targets set student_id = t.id('s2') where id = t.id('tg_d_s1')$$, 'E:42501');
select t.x('M-homework_targets-03/OT: no', 'tB', $$update public.homework_targets set student_id = t.id('s2')$$, 'E:42501');
select t.x('M-homework_targets-03/OS: no', 's1', $$update public.homework_targets set student_id = %me%$$, 'E:42501');
select t.x('M-homework_targets-03/XS: no', 's2', $$update public.homework_targets set student_id = %me%$$, 'E:42501');
select t.xs('M-homework_targets-03/SU: no', t.grp('SU'), $$update public.homework_targets set student_id = %me%$$, 'E:42501');
select t.x('M-homework_targets-03/AN: no', 'anon', $$update public.homework_targets set student_id = null$$, 'E:42501');

-- 04 delete -------------------------------------------------------------------------------------------
select t.xe('M-homework_targets-04/AT: the author removes a visible target of her draft', 'tA',
  $$delete from public.homework_targets where id = t.id('tg_d_s1')$$,
  $$select count(*)::text from public.homework_targets where id = t.id('tg_d_s1')$$, null, '1|0');
select t.z('M-homework_targets-04/AT: the target that names s6 is invisible, so zero rows, unchanged', 'tA',
  $$delete from public.homework_targets where id = t.id('tg_d_s6')$$, t.snap('public.homework_targets'));
select t.z('M-homework_targets-04/AT: a target of a published homework stays (M-publish-08)', 'tA',
  $$delete from public.homework_targets where id = t.id('tg_pub')$$, t.snap('public.homework_targets'));
select t.z('M-homework_targets-04/AD: an admin deletes nothing', 'adm', $$delete from public.homework_targets$$, t.snap('public.homework_targets'));
select t.z('M-homework_targets-04/OT: another teacher deletes nothing', 'tB', $$delete from public.homework_targets$$, t.snap('public.homework_targets'));
select t.z('M-homework_targets-04/OT: the new teacher deletes nothing', 'tNew', $$delete from public.homework_targets where homework_id = t.id('hw_pub')$$, t.snap('public.homework_targets'));
select t.z('M-homework_targets-04/OS: a student deletes nothing', 's1', $$delete from public.homework_targets$$, t.snap('public.homework_targets'));
select t.z('M-homework_targets-04/XS: a student deletes nothing', 's2', $$delete from public.homework_targets$$, t.snap('public.homework_targets'));
select t.zs('M-homework_targets-04/SU: people who can''t act delete nothing', t.grp('SU'), $$delete from public.homework_targets$$, t.snap('public.homework_targets'));
select t.x('M-homework_targets-04/AN: refused', 'anon', $$delete from public.homework_targets$$, 'E:42501');

-- 05 shape: one kind, section only with class; no column is updated --------------------------------------
select t.x('M-homework_targets-05/AD: (table owner) two kinds at once, class and student, give 23514', 'su',
  $$insert into public.homework_targets (homework_id, class_id, student_id) values (t.id('hw_draft'), t.id('class2'), t.id('s2'))$$, 'E:23514');
select t.x('M-homework_targets-05/AD: (table owner) no kind at all gives 23514', 'su',
  $$insert into public.homework_targets (homework_id) values (t.id('hw_draft'))$$, 'E:23514');
select t.x('M-homework_targets-05/AD: (table owner) a section without a class gives 23514', 'su',
  $$insert into public.homework_targets (homework_id, student_id, section_id) values (t.id('hw_draft'), t.id('s2'), t.id('sa'))$$, 'E:23514');
select t.x('M-homework_targets-05/AT: a target of no kind from the author breaks the check: 23514 (M-refusal-12)', 'tA',
  $$insert into public.homework_targets (homework_id) values (t.id('hw_draft'))$$, 'E:23514');
select t.x('M-homework_targets-05/OT: no kind from another teacher: 42501', 'tB', $$insert into public.homework_targets (homework_id) values (t.id('hw_draft'))$$, 'E:42501');
select t.x('M-homework_targets-05/OS: a student: 42501', 's1', $$insert into public.homework_targets (homework_id) values (t.id('hw_draft'))$$, 'E:42501');
select t.x('M-homework_targets-05/XS: a student: 42501', 's2', $$insert into public.homework_targets (homework_id) values (t.id('hw_draft'))$$, 'E:42501');
select t.xs('M-homework_targets-05/SU: 42501', t.grp('SU'), $$insert into public.homework_targets (homework_id) values (t.id('hw_draft'))$$, 'E:42501');
select t.x('M-homework_targets-05/AN: 42501', 'anon', $$insert into public.homework_targets (homework_id) values (t.id('hw_draft'))$$, 'E:42501');

-- 06 unassigned and made-up students fail the same way -----------------------------------------------------
select is(t.run('tA', $$insert into public.homework_targets (homework_id, student_id) values (t.id('hw_draft'), t.id('s3'))$$),
  t.run('tA', $$insert into public.homework_targets (homework_id, student_id) values (t.id('hw_draft'), gen_random_uuid())$$),
  'M-homework_targets-06/AT: a real unassigned student and a made-up id fail identically');
select is(t.run('tA', $$insert into public.homework_targets (homework_id, group_id) values (t.id('hw_draft'), t.id('g_tB'))$$),
  t.run('tA', $$insert into public.homework_targets (homework_id, group_id) values (t.id('hw_draft'), gen_random_uuid())$$),
  'M-homework_targets-06/AT: a real foreign group and a made-up group id fail identically (no 23503)');
select is(t.run('tB', $$insert into public.homework_targets (homework_id, student_id) values (t.id('hw_draft'), t.id('s2'))$$),
  t.run('tB', $$insert into public.homework_targets (homework_id, student_id) values (gen_random_uuid(), gen_random_uuid())$$),
  'M-homework_targets-06/OT: a real foreign draft and a made-up homework id fail identically');
select is(t.run('s1', $$insert into public.homework_targets (homework_id, student_id) values (t.id('hw_draft'), t.id('s3'))$$),
  t.run('s1', $$insert into public.homework_targets (homework_id, student_id) values (gen_random_uuid(), gen_random_uuid())$$),
  'M-homework_targets-06/OS: for a student too');
select is(t.run('s2', $$insert into public.homework_targets (homework_id, student_id) values (t.id('hw_draft'), t.id('s3'))$$),
  t.run('s2', $$insert into public.homework_targets (homework_id, student_id) values (gen_random_uuid(), gen_random_uuid())$$),
  'M-homework_targets-06/XS: for a student too');
select is(t.run('adm', $$insert into public.homework_targets (homework_id, student_id) values (t.id('hw_draft'), t.id('s3'))$$),
  t.run('adm', $$insert into public.homework_targets (homework_id, student_id) values (gen_random_uuid(), gen_random_uuid())$$),
  'M-homework_targets-06/AD: for an admin too');
select is(t.run('t_temp', $$insert into public.homework_targets (homework_id, student_id) values (t.id('hw_temp'), t.id('s3'))$$),
  t.run('t_temp', $$insert into public.homework_targets (homework_id, student_id) values (gen_random_uuid(), gen_random_uuid())$$),
  'M-homework_targets-06/SU: for someone who can''t act too');
select is(t.run('anon', $$insert into public.homework_targets (homework_id, student_id) values (t.id('hw_draft'), t.id('s3'))$$),
  t.run('anon', $$insert into public.homework_targets (homework_id, student_id) values (gen_random_uuid(), gen_random_uuid())$$),
  'M-homework_targets-06/AN: for signed out too');

-- 07 students never read this table ---------------------------------------------------------------------
select t.x('M-homework_targets-07/OS: a recipient asks for the targets of her own homework', 's1', $$select 1 from public.homework_targets where homework_id in (t.id('hw_pub'), t.id('hw_pub2'))$$, '0');
select t.x('M-homework_targets-07/XS: another student asks', 's3', $$select 1 from public.homework_targets$$, '0');
select t.x('M-homework_targets-07/AT: the teacher who is only responsible reads none', 'tNew', $$select 1 from public.homework_targets where homework_id = t.id('hw_pub')$$, '0');
select t.x('M-homework_targets-07/AD: the admin reads them', 'adm', $$select 1 from public.homework_targets where homework_id = t.id('hw_pub')$$, '1');
select t.x('M-homework_targets-07/OT: another teacher does not', 'tNone', $$select 1 from public.homework_targets where homework_id = t.id('hw_pub')$$, '0');
select t.xs('M-homework_targets-07/SU: nobody who can''t act', t.grp('SU'), $$select 1 from public.homework_targets where homework_id = t.id('hw_pub')$$, '0');
select t.x('M-homework_targets-07/AN: refused', 'anon', $$select 1 from public.homework_targets where homework_id = t.id('hw_pub')$$, 'E:42501');

select * from finish();
rollback;
