-- docs/rls-matrix.md section 4: homework_recipients (M-homework_recipients-01 to 06)
-- 11 fixture rows. hw_pub: s1 s2 st_susp st_deact st_temp (teacher tA) and s6 (teacher tNew: moved).
-- hw_pub2: s1 s2 (tA). hw_other: s2 (tB). hw_sci: s1 s2 (tSci).
begin;
\ir helpers.sqlinc
select * from no_plan();

-- 01 select -------------------------------------------------------------------------------------------
select t.x('M-homework_recipients-01/AD: admin reads all eleven', 'adm', $$select 1 from public.homework_recipients where homework_id::text like '7a700000%'$$, '11');
select t.x('M-homework_recipients-01/AT: tA is responsible for s1, s2, st_susp, st_temp on hw_pub and s1, s2 on hw_pub2 (not the deactivated st_deact)', 'tA',
  $$select 1 from public.homework_recipients where homework_id::text like '7a700000%'$$, '6');
select t.x('M-homework_recipients-01/AT: the new teacher reads the moved row only', 'tNew', $$select 1 from public.homework_recipients where homework_id::text like '7a700000%'$$, '1');
select t.x('M-homework_recipients-01/AT: tB reads his one', 'tB', $$select 1 from public.homework_recipients where homework_id::text like '7a700000%'$$, '1');
select t.x('M-homework_recipients-01/AT: tSci reads her two', 'tSci', $$select 1 from public.homework_recipients where homework_id::text like '7a700000%'$$, '2');
select t.x('M-homework_recipients-01/OT: the author does not read the row of the student whose homework moved (M-homework_recipients-06)', 'tA',
  $$select 1 from public.homework_recipients where student_id = t.id('s6')$$, '0');
select t.x('M-homework_recipients-01/OT: tB (same subject, not responsible) reads none of tA''s', 'tB',
  $$select 1 from public.homework_recipients where homework_id in (t.id('hw_pub'), t.id('hw_pub2'))$$, '0');
select t.x('M-homework_recipients-01/OT: tSci (other subject) reads none of tA''s', 'tSci',
  $$select 1 from public.homework_recipients where homework_id in (t.id('hw_pub'), t.id('hw_pub2'))$$, '0');
select t.x('M-homework_recipients-01/OT: tNone reads none', 'tNone', $$select 1 from public.homework_recipients where homework_id::text like '7a700000%'$$, '0');
select t.x('M-homework_recipients-01/OS: s1 reads her three rows', 's1', $$select 1 from public.homework_recipients where homework_id::text like '7a700000%'$$, '3');
select t.x('M-homework_recipients-01/OS: s2 reads her four', 's2', $$select 1 from public.homework_recipients where homework_id::text like '7a700000%'$$, '4');
select t.x('M-homework_recipients-01/OS: s6 reads hers, though her teacher changed', 's6', $$select 1 from public.homework_recipients where homework_id::text like '7a700000%'$$, '1');
select t.x('M-homework_recipients-01/XS: s2 reads no row of s1', 's2', $$select 1 from public.homework_recipients where student_id = t.id('s1')$$, '0');
select t.x('M-homework_recipients-01/XS: s3 reads none', 's3', $$select 1 from public.homework_recipients where homework_id::text like '7a700000%'$$, '0');
select t.xs('M-homework_recipients-01/SU: people who can''t act read none, the students not their own', t.grp('SU'),
  $$select 1 from public.homework_recipients where homework_id::text like '7a700000%'$$, '0');
select t.x('M-homework_recipients-01/AN: refused', 'anon', $$select 1 from public.homework_recipients$$, 'E:42501');

-- 02 to 04: select is the only grant --------------------------------------------------------------------
select t.x('M-homework_recipients-02/AD: no direct insert', 'adm',
  $$insert into public.homework_recipients (homework_id, student_id, teacher_id, due_at) values (t.id('hw_other'), t.id('s1'), t.id('tB'), now())$$, 'E:42501');
select t.x('M-homework_recipients-02/AT: the author cannot add a recipient directly', 'tA',
  $$insert into public.homework_recipients (homework_id, student_id, teacher_id, due_at) values (t.id('hw_draft'), t.id('s1'), %me%, now())$$, 'E:42501');
select t.x('M-homework_recipients-02/OT: refused', 'tB',
  $$insert into public.homework_recipients (homework_id, student_id, teacher_id, due_at) values (t.id('hw_pub'), t.id('s3'), %me%, now())$$, 'E:42501');
select t.x('M-homework_recipients-02/OS: a student cannot give herself homework', 's3',
  $$insert into public.homework_recipients (homework_id, student_id, teacher_id, due_at) values (t.id('hw_pub'), %me%, t.id('tA'), now())$$, 'E:42501');
select t.x('M-homework_recipients-02/XS: refused', 's2',
  $$insert into public.homework_recipients (homework_id, student_id, teacher_id, due_at) values (t.id('hw_other'), %me%, t.id('tB'), now())$$, 'E:42501');
select t.xs('M-homework_recipients-02/SU: refused', t.grp('SU'),
  $$insert into public.homework_recipients (homework_id, student_id, teacher_id, due_at) values (t.id('hw_other'), t.id('s3'), t.id('tB'), now())$$, 'E:42501');
select t.x('M-homework_recipients-02/AN: refused', 'anon',
  $$insert into public.homework_recipients (homework_id, student_id, teacher_id, due_at) values (t.id('hw_other'), t.id('s3'), t.id('tB'), now())$$, 'E:42501');
select t.x('M-homework_recipients-03/AD: no direct update (reassign_homework and the others are functions)', 'adm',
  $$update public.homework_recipients set teacher_id = t.id('tNone')$$, 'E:42501');
select t.x('M-homework_recipients-03/AT: the responsible teacher cannot update (return_submission is a function)', 'tA',
  $$update public.homework_recipients set due_at = now() where student_id = t.id('s1')$$, 'E:42501');
select t.x('M-homework_recipients-03/OT: refused', 'tB', $$update public.homework_recipients set teacher_id = %me%$$, 'E:42501');
select t.x('M-homework_recipients-03/OS: a student cannot move her own deadline', 's1', $$update public.homework_recipients set due_at = now() + interval '30 days' where student_id = %me%$$, 'E:42501');
select t.x('M-homework_recipients-03/XS: refused', 's2', $$update public.homework_recipients set due_at = now()$$, 'E:42501');
select t.xs('M-homework_recipients-03/SU: refused', t.grp('SU'), $$update public.homework_recipients set due_at = now()$$, 'E:42501');
select t.x('M-homework_recipients-03/AN: refused', 'anon', $$update public.homework_recipients set due_at = now()$$, 'E:42501');
select t.x('M-homework_recipients-04/AD: no delete', 'adm', $$delete from public.homework_recipients$$, 'E:42501');
select t.x('M-homework_recipients-04/AT: no delete', 'tA', $$delete from public.homework_recipients where student_id = t.id('s1')$$, 'E:42501');
select t.x('M-homework_recipients-04/OT: no delete', 'tB', $$delete from public.homework_recipients$$, 'E:42501');
select t.x('M-homework_recipients-04/OS: no delete', 's1', $$delete from public.homework_recipients where student_id = %me%$$, 'E:42501');
select t.x('M-homework_recipients-04/XS: no delete', 's2', $$delete from public.homework_recipients$$, 'E:42501');
select t.xs('M-homework_recipients-04/SU: no delete', t.grp('SU'), $$delete from public.homework_recipients$$, 'E:42501');
select t.x('M-homework_recipients-04/AN: no delete', 'anon', $$delete from public.homework_recipients$$, 'E:42501');

-- 05 teacher_id and due_at change only through functions ----------------------------------------------------
select t.x('M-homework_recipients-05/AD: teacher_id cannot be updated directly, admin included', 'adm',
  $$update public.homework_recipients set teacher_id = t.id('tNone') where student_id = t.id('s6')$$, 'E:42501');
select t.x('M-homework_recipients-05/AT: due_at cannot be updated directly by the teacher', 'tNew',
  $$update public.homework_recipients set due_at = now() where student_id = t.id('s6')$$, 'E:42501');
select t.x('M-homework_recipients-05/OT: the old teacher cannot take the row back', 'tA',
  $$update public.homework_recipients set teacher_id = %me% where student_id = t.id('s6')$$, 'E:42501');
select t.x('M-homework_recipients-05/OS: the student cannot', 's6', $$update public.homework_recipients set due_at = now() + interval '9 days' where student_id = %me%$$, 'E:42501');
select t.x('M-homework_recipients-05/XS: another student cannot', 's2', $$update public.homework_recipients set teacher_id = %me%$$, 'E:42501');
select t.xs('M-homework_recipients-05/SU: nobody who can''t act can', t.grp('SU'), $$update public.homework_recipients set teacher_id = %me%$$, 'E:42501');
select t.x('M-homework_recipients-05/AN: refused', 'anon', $$update public.homework_recipients set teacher_id = t.id('tA')$$, 'E:42501');

-- 06 the author sees no row for a student whose homework has moved -------------------------------------------
select t.x('M-homework_recipients-06/AD: the admin sees s6''s row (teacher tNew)', 'adm',
  $$select 1 from public.homework_recipients where student_id = t.id('s6') and teacher_id = t.id('tNew')$$, '1');
select t.x('M-homework_recipients-06/AT: the new teacher sees it', 'tNew', $$select 1 from public.homework_recipients where student_id = t.id('s6')$$, '1');
select t.x('M-homework_recipients-06/OT: the author (old teacher) does not, though the homework is hers', 'tA',
  $$select 1 from public.homework_recipients where homework_id = t.id('hw_pub') and student_id = t.id('s6')$$, '0');
select t.x('M-homework_recipients-06/OT: ... and her count for hw_pub leaves s6 out', 'tA',
  $$select 1 from public.homework_recipients where homework_id = t.id('hw_pub')$$, '4');
select t.x('M-homework_recipients-06/OS: s6 still sees her own row', 's6', $$select 1 from public.homework_recipients where student_id = %me%$$, '1');
select t.x('M-homework_recipients-06/XS: s1 does not see it', 's1', $$select 1 from public.homework_recipients where student_id = t.id('s6')$$, '0');
select t.xs('M-homework_recipients-06/SU: nobody who can''t act', t.grp('SU'), $$select 1 from public.homework_recipients where student_id = t.id('s6')$$, '0');
select t.x('M-homework_recipients-06/AN: refused', 'anon', $$select 1 from public.homework_recipients where student_id = t.id('s6')$$, 'E:42501');

select * from finish();
rollback;
