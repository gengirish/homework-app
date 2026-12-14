-- docs/rls-matrix.md section 4: submissions (M-submissions-01 to 08)
-- 8 fixture rows: s1 v1 (resubmit) and v2 (submitted) on hw_pub, s1 draft on hw_pub2, s2 (evaluated), s6 (submitted, tNew),
-- and drafts of st_susp, st_deact, st_temp on hw_pub.
begin;
\ir helpers.sqlinc
select * from no_plan();

-- 01 select -------------------------------------------------------------------------------------------
select t.x('M-submissions-01/AD: admin reads all eight, drafts included', 'adm', $$select 1 from public.submissions where id::text like '7a700000%'$$, '8');
select t.x('M-submissions-01/AT: tA reads s1''s two versions and s2''s, no drafts, not s6''s', 'tA',
  $$select 1 from public.submissions where id::text like '7a700000%'$$, '3');
select t.x('M-submissions-01/AT: the new teacher reads s6''s (moved)', 'tNew', $$select 1 from public.submissions where id::text like '7a700000%'$$, '1');
select t.x('M-submissions-01/AT: tA does not read the draft of her own student s1 (M-submit-02)', 'tA',
  $$select 1 from public.submissions where id = t.id('sub_s1_d')$$, '0');
select t.x('M-submissions-01/AT: nor the drafts of the suspended or temp-password students', 'tA',
  $$select 1 from public.submissions where id in (t.id('sub_susp'), t.id('sub_temp'), t.id('sub_deact'))$$, '0');
select t.x('M-submissions-01/OT: the old teacher reads nothing of s6''s any more', 'tA', $$select 1 from public.submissions where student_id = t.id('s6')$$, '0');
select t.xs('M-submissions-01/OT: tB, tSci, tNone read none (same subject but not responsible, other subject, no students)', array['tB','tSci','tNone'],
  $$select 1 from public.submissions where id::text like '7a700000%'$$, '0');
select t.x('M-submissions-01/OS: s1 reads her three rows, the draft included', 's1', $$select 1 from public.submissions where id::text like '7a700000%'$$, '3');
select t.x('M-submissions-01/OS: s2 reads her one', 's2', $$select 1 from public.submissions where id::text like '7a700000%'$$, '1');
select t.x('M-submissions-01/XS: s2 reads none of s1''s', 's2', $$select 1 from public.submissions where student_id = t.id('s1')$$, '0');
select t.x('M-submissions-01/XS: s3 reads none', 's3', $$select 1 from public.submissions where id::text like '7a700000%'$$, '0');
select t.xs('M-submissions-01/SU: people who can''t act read none, not even their own drafts', t.grp('SU'),
  $$select 1 from public.submissions where id::text like '7a700000%'$$, '0');
select t.x('M-submissions-01/AN: refused', 'anon', $$select 1 from public.submissions$$, 'E:42501');

-- 02 to 04: select is the only grant ---------------------------------------------------------------------
select t.x('M-submissions-02/AD: no insert', 'adm',
  $$insert into public.submissions (homework_id, student_id, version, due_at) values (t.id('hw_other'), t.id('s2'), 2, now())$$, 'E:42501');
select t.x('M-submissions-02/AT: the teacher cannot insert (return_submission does)', 'tA',
  $$insert into public.submissions (homework_id, student_id, version, due_at) values (t.id('hw_pub'), t.id('s2'), 2, now())$$, 'E:42501');
select t.x('M-submissions-02/OT: refused', 'tB',
  $$insert into public.submissions (homework_id, student_id, version, due_at) values (t.id('hw_pub'), t.id('s2'), 2, now())$$, 'E:42501');
select t.x('M-submissions-02/OS: the student cannot insert (start_submission does)', 's2',
  $$insert into public.submissions (homework_id, student_id, version, due_at) values (t.id('hw_pub2'), %me%, 1, now())$$, 'E:42501');
select t.x('M-submissions-02/XS: refused', 's3',
  $$insert into public.submissions (homework_id, student_id, version, due_at) values (t.id('hw_pub'), %me%, 1, now())$$, 'E:42501');
select t.xs('M-submissions-02/SU: refused', t.grp('SU'),
  $$insert into public.submissions (homework_id, student_id, version, due_at) values (t.id('hw_pub'), t.id('s2'), 2, now())$$, 'E:42501');
select t.x('M-submissions-02/AN: refused', 'anon',
  $$insert into public.submissions (homework_id, student_id, version, due_at) values (t.id('hw_pub'), t.id('s2'), 2, now())$$, 'E:42501');
select t.x('M-submissions-03/AD: no update', 'adm', $$update public.submissions set status = 'evaluated'$$, 'E:42501');
select t.x('M-submissions-03/AT: the teacher cannot update directly', 'tA', $$update public.submissions set status = 'evaluated' where id = t.id('sub_s1_v2')$$, 'E:42501');
select t.x('M-submissions-03/OT: refused', 'tB', $$update public.submissions set status = 'evaluated'$$, 'E:42501');
select t.x('M-submissions-03/OS: the student cannot submit by updating (M-submit-04)', 's1', $$update public.submissions set status = 'submitted' where id = t.id('sub_s1_d')$$, 'E:42501');
select t.x('M-submissions-03/XS: refused', 's2', $$update public.submissions set status = 'submitted'$$, 'E:42501');
select t.xs('M-submissions-03/SU: refused', t.grp('SU'), $$update public.submissions set status = 'submitted'$$, 'E:42501');
select t.x('M-submissions-03/AN: refused', 'anon', $$update public.submissions set status = 'submitted'$$, 'E:42501');
select t.x('M-submissions-04/AD: no delete', 'adm', $$delete from public.submissions$$, 'E:42501');
select t.x('M-submissions-04/AT: no delete', 'tA', $$delete from public.submissions where id = t.id('sub_s2')$$, 'E:42501');
select t.x('M-submissions-04/OT: no delete', 'tB', $$delete from public.submissions$$, 'E:42501');
select t.x('M-submissions-04/OS: no delete', 's1', $$delete from public.submissions where id = t.id('sub_s1_d')$$, 'E:42501');
select t.x('M-submissions-04/XS: no delete', 's2', $$delete from public.submissions$$, 'E:42501');
select t.xs('M-submissions-04/SU: no delete', t.grp('SU'), $$delete from public.submissions$$, 'E:42501');
select t.x('M-submissions-04/AN: no delete', 'anon', $$delete from public.submissions$$, 'E:42501');

-- 05 nobody writes any column directly -------------------------------------------------------------------
select t.x('M-submissions-05/AD: not even an admin, any column (version)', 'adm', $$update public.submissions set version = 9 where id = t.id('sub_s2')$$, 'E:42501');
select t.x('M-submissions-05/AT: not the responsible teacher (due_at)', 'tA', $$update public.submissions set due_at = now() where id = t.id('sub_s2')$$, 'E:42501');
select t.x('M-submissions-05/OT: not another teacher', 'tB', $$update public.submissions set due_at = now()$$, 'E:42501');
select t.x('M-submissions-05/OS: not the owner (homework_id, student_id)', 's1', $$update public.submissions set student_id = t.id('s2') where id = t.id('sub_s1_d')$$, 'E:42501');
select t.x('M-submissions-05/XS: not another student', 's2', $$update public.submissions set student_id = %me%$$, 'E:42501');
select t.xs('M-submissions-05/SU: not people who can''t act', t.grp('SU'), $$update public.submissions set version = 9$$, 'E:42501');
select t.x('M-submissions-05/AN: not signed out', 'anon', $$update public.submissions set version = 9$$, 'E:42501');

-- 06 submitted_at comes from the database clock ---------------------------------------------------------
select t.x('M-submissions-06/OS: the student cannot write submitted_at', 's1', $$update public.submissions set submitted_at = now() where id = t.id('sub_s1_d')$$, 'E:42501');
select t.x('M-submissions-06/OS: nor insert it', 's1',
  $$insert into public.submissions (homework_id, student_id, version, status, due_at, submitted_at) values (t.id('hw_pub2'), %me%, 2, 'submitted', now(), now() - interval '5 days')$$, 'E:42501');
select t.x('M-submissions-06/XS: another student cannot', 's2', $$update public.submissions set submitted_at = now() - interval '5 days'$$, 'E:42501');
select t.x('M-submissions-06/AT: nor the teacher', 'tA', $$update public.submissions set submitted_at = now() where id = t.id('sub_s1_v2')$$, 'E:42501');
select t.x('M-submissions-06/OT: nor another teacher', 'tB', $$update public.submissions set submitted_at = now()$$, 'E:42501');
select t.x('M-submissions-06/AD: nor an admin', 'adm', $$update public.submissions set submitted_at = now()$$, 'E:42501');
select t.xs('M-submissions-06/SU: nor people who can''t act', t.grp('SU'), $$update public.submissions set submitted_at = now()$$, 'E:42501');
select t.x('M-submissions-06/AN: nor signed out', 'anon', $$update public.submissions set submitted_at = now()$$, 'E:42501');
select is((select count(*)::int from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where n.nspname = 'public' and pg_get_function_identity_arguments(p.oid) ~* '(submitted_at|is_late|submit_time)'),
  0, 'M-submissions-06/AD+AT+OS: no public function takes a submission time or lateness from its caller');

-- 07 is_late is not writable ---------------------------------------------------------------------------
select t.x('M-submissions-07/OS: the student cannot set is_late', 's1', $$update public.submissions set is_late = false where id = t.id('sub_s1_v2')$$, 'E:42501');
select t.x('M-submissions-07/AT: nor the teacher', 'tA', $$update public.submissions set is_late = false where id = t.id('sub_s1_v2')$$, 'E:42501');
select t.x('M-submissions-07/AD: nor an admin', 'adm', $$update public.submissions set is_late = true$$, 'E:42501');
select t.x('M-submissions-07/OT: nor another teacher', 'tB', $$update public.submissions set is_late = true$$, 'E:42501');
select t.x('M-submissions-07/XS: nor another student', 's2', $$update public.submissions set is_late = true$$, 'E:42501');
select t.xs('M-submissions-07/SU: nor people who can''t act', t.grp('SU'), $$update public.submissions set is_late = true$$, 'E:42501');
select t.x('M-submissions-07/AN: nor signed out', 'anon', $$update public.submissions set is_late = true$$, 'E:42501');

-- 08 after submit only status changes: version, due_at, submitted_at, is_late never -------------------------
select t.x('M-submissions-08/OS: the owner cannot touch a submitted version''s version', 's1', $$update public.submissions set version = 5 where id = t.id('sub_s1_v2')$$, 'E:42501');
select t.x('M-submissions-08/OS: nor its due_at', 's1', $$update public.submissions set due_at = now() + interval '30 days' where id = t.id('sub_s1_v1')$$, 'E:42501');
select t.x('M-submissions-08/AT: the responsible teacher cannot change status of a submitted version directly', 'tA',
  $$update public.submissions set status = 'evaluated' where id = t.id('sub_s1_v2')$$, 'E:42501');
select t.x('M-submissions-08/AD: nor an admin', 'adm', $$update public.submissions set status = 'draft' where id = t.id('sub_s2')$$, 'E:42501');
select t.x('M-submissions-08/OT: nor another teacher', 'tB', $$update public.submissions set status = 'draft'$$, 'E:42501');
select t.x('M-submissions-08/XS: nor another student', 's2', $$update public.submissions set status = 'draft'$$, 'E:42501');
select t.xs('M-submissions-08/SU: nor people who can''t act', t.grp('SU'), $$update public.submissions set status = 'draft'$$, 'E:42501');
select t.x('M-submissions-08/AN: nor signed out', 'anon', $$update public.submissions set status = 'draft'$$, 'E:42501');
select is((select status::text || is_late::text from public.submissions where id = t.id('sub_s1_v1')), 'resubmitfalse',
  'M-submissions-08/AD: version 1 of s1 is still as it was (status resubmit, on time)');

select * from finish();
rollback;
