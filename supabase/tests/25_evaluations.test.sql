-- docs/rls-matrix.md section 4: evaluations (M-evaluations-01 to 08)
-- 4 fixture rows: ev_s1_v1 (v1 RETURNED: feedback and new deadline, no marks, published), ev_s1_v2 (saved, NOT published),
-- ev_s2 (published, 8/10), ev_s6 (saved by tNew, not published). hw_pub has max_marks 10.
begin;
\ir helpers.sqlinc
select * from no_plan();

-- 01 select -------------------------------------------------------------------------------------------
select t.x('M-evaluations-01/AD: admin reads all four', 'adm', $$select 1 from public.evaluations where id::text like '7a700000%'$$, '4');
select t.x('M-evaluations-01/AT: tA reads the three on her students'' submitted work, the unpublished one too', 'tA',
  $$select 1 from public.evaluations where id::text like '7a700000%'$$, '3');
select t.x('M-evaluations-01/AT: the new teacher reads s6''s, including marks saved by herself', 'tNew', $$select 1 from public.evaluations where id::text like '7a700000%'$$, '1');
select t.x('M-evaluations-01/OT: the old teacher no longer reads s6''s', 'tA', $$select 1 from public.evaluations where id = t.id('ev_s6')$$, '0');
select t.xs('M-evaluations-01/OT: tB, tSci, tNone read none', array['tB','tSci','tNone'], $$select 1 from public.evaluations where id::text like '7a700000%'$$, '0');
select t.x('M-evaluations-01/OS: s1 reads the published one (the return of version 1), not the unpublished marks of version 2 (M-result-01)', 's1',
  $$select 1 from public.evaluations where id::text like '7a700000%'$$, '1');
select t.x('M-evaluations-01/OS: ... that is ev_s1_v1', 's1', $$select 1 from public.evaluations where id = t.id('ev_s1_v1')$$, '1');
select t.x('M-evaluations-01/OS: s1 counts 0 for her submitted, unpublished version 2', 's1', $$select 1 from public.evaluations where submission_id = t.id('sub_s1_v2')$$, '0');
select t.x('M-evaluations-01/OS: s2 reads her published result', 's2', $$select 1 from public.evaluations where id = t.id('ev_s2')$$, '1');
select t.x('M-evaluations-01/OS: s6 reads nothing, her result is saved but not published', 's6', $$select 1 from public.evaluations where id::text like '7a700000%'$$, '0');
select t.x('M-evaluations-01/XS: s2 does not read s1''s returned evaluation (M-result-04)', 's2', $$select 1 from public.evaluations where id = t.id('ev_s1_v1')$$, '0');
select t.x('M-evaluations-01/XS: s1 does not read s2''s published result', 's1', $$select 1 from public.evaluations where id = t.id('ev_s2')$$, '0');
select t.xs('M-evaluations-01/SU: people who can''t act read none', t.grp('SU'), $$select 1 from public.evaluations where id::text like '7a700000%'$$, '0');
select t.x('M-evaluations-01/AN: refused', 'anon', $$select 1 from public.evaluations$$, 'E:42501');

-- 02 to 04: select is the only grant --------------------------------------------------------------------
select t.x('M-evaluations-02/AD: no insert', 'adm',
  $$insert into public.evaluations (submission_id, teacher_id, marks) values (t.id('sub_s6'), t.id('tNew'), 5)$$, 'E:42501');
select t.x('M-evaluations-02/AT: the responsible teacher cannot insert directly (save_evaluation does)', 'tA',
  $$insert into public.evaluations (submission_id, teacher_id, marks) values (t.id('sub_s2'), %me%, 5)$$, 'E:42501');
select t.x('M-evaluations-02/OT: no insert', 'tB',
  $$insert into public.evaluations (submission_id, teacher_id, marks) values (t.id('sub_s2'), %me%, 5)$$, 'E:42501');
select t.x('M-evaluations-02/OS: the student cannot grade herself', 's6',
  $$insert into public.evaluations (submission_id, teacher_id, marks) values (t.id('sub_s6'), t.id('tNew'), 10)$$, 'E:42501');
select t.x('M-evaluations-02/XS: no insert', 's2',
  $$insert into public.evaluations (submission_id, teacher_id, marks) values (t.id('sub_s6'), t.id('tNew'), 10)$$, 'E:42501');
select t.xs('M-evaluations-02/SU: no insert', t.grp('SU'),
  $$insert into public.evaluations (submission_id, teacher_id, marks) values (t.id('sub_s6'), t.id('tNew'), 10)$$, 'E:42501');
select t.x('M-evaluations-02/AN: no insert', 'anon',
  $$insert into public.evaluations (submission_id, teacher_id, marks) values (t.id('sub_s6'), t.id('tNew'), 10)$$, 'E:42501');
select t.x('M-evaluations-03/AD: no update', 'adm', $$update public.evaluations set marks = 1$$, 'E:42501');
select t.x('M-evaluations-03/AT: the teacher cannot update directly', 'tA', $$update public.evaluations set marks = 10 where id = t.id('ev_s1_v2')$$, 'E:42501');
select t.x('M-evaluations-03/OT: no update', 'tB', $$update public.evaluations set marks = 10$$, 'E:42501');
select t.x('M-evaluations-03/OS: the student cannot change her result', 's2', $$update public.evaluations set marks = 10 where id = t.id('ev_s2')$$, 'E:42501');
select t.x('M-evaluations-03/XS: no update', 's1', $$update public.evaluations set marks = 10$$, 'E:42501');
select t.xs('M-evaluations-03/SU: no update', t.grp('SU'), $$update public.evaluations set marks = 10$$, 'E:42501');
select t.x('M-evaluations-03/AN: no update', 'anon', $$update public.evaluations set marks = 10$$, 'E:42501');
select t.x('M-evaluations-04/AD: no delete', 'adm', $$delete from public.evaluations$$, 'E:42501');
select t.x('M-evaluations-04/AT: no delete', 'tA', $$delete from public.evaluations where id = t.id('ev_s1_v2')$$, 'E:42501');
select t.x('M-evaluations-04/OT: no delete', 'tB', $$delete from public.evaluations$$, 'E:42501');
select t.x('M-evaluations-04/OS: no delete', 's2', $$delete from public.evaluations$$, 'E:42501');
select t.x('M-evaluations-04/XS: no delete', 's1', $$delete from public.evaluations$$, 'E:42501');
select t.xs('M-evaluations-04/SU: no delete', t.grp('SU'), $$delete from public.evaluations$$, 'E:42501');
select t.x('M-evaluations-04/AN: no delete', 'anon', $$delete from public.evaluations$$, 'E:42501');

-- 05 nobody writes any column directly -------------------------------------------------------------------
select t.x('M-evaluations-05/AD: not teacher_id (the functions set it to the caller)', 'adm', $$update public.evaluations set teacher_id = %me% where id = t.id('ev_s2')$$, 'E:42501');
select t.x('M-evaluations-05/AT: not published_at (database clock)', 'tA', $$update public.evaluations set published_at = now() where id = t.id('ev_s1_v2')$$, 'E:42501');
select t.x('M-evaluations-05/AT: not feedback', 'tA', $$update public.evaluations set feedback = 'x' where id = t.id('ev_s1_v2')$$, 'E:42501');
select t.x('M-evaluations-05/OT: not grade', 'tB', $$update public.evaluations set grade = 'A'$$, 'E:42501');
select t.x('M-evaluations-05/OS: not corrected_at', 's2', $$update public.evaluations set corrected_at = null where id = t.id('ev_s2')$$, 'E:42501');
select t.x('M-evaluations-05/XS: not marks', 's1', $$update public.evaluations set marks = 10$$, 'E:42501');
select t.xs('M-evaluations-05/SU: not anything', t.grp('SU'), $$update public.evaluations set grade = 'A'$$, 'E:42501');
select t.x('M-evaluations-05/AN: not anything', 'anon', $$update public.evaluations set grade = 'A'$$, 'E:42501');

-- 06 marks between 0 and max_marks, grade at most 10 characters ---------------------------------------------
select t.x('M-evaluations-06/AD: (table owner) a grade of 11 characters breaks the check: 23514', 'su',
  $$update public.evaluations set grade = 'ABCDEFGHIJK' where id = t.id('ev_s2')$$, 'E:23514');
select t.x('M-evaluations-06/AD: (table owner) negative marks break the check: 23514', 'su',
  $$update public.evaluations set marks = -1 where id = t.id('ev_s2')$$, 'E:23514');
-- The maximum is on the homework, so the functions check it. They are the only way to write marks.
select t.x('M-evaluations-06/AT: save_evaluation refuses marks above max_marks (hw_pub max is 10)', 'tA',
  $$select public.save_evaluation(t.id('sub_s1_v2'), 10.5)$$, 'E:P0001:marks_range');
select t.x('M-evaluations-06/AT: publish_evaluation refuses them too', 'tA',
  $$select public.publish_evaluation(t.id('sub_s1_v2'), 10.5)$$, 'E:P0001:marks_range');
select t.xe('M-evaluations-06/AD: (table owner) marks equal to max_marks are fine, a grade of 10 characters too', 'su',
  $$update public.evaluations set marks = 10, grade = 'ABCDEFGHIJ' where id = t.id('ev_s1_v2')$$,
  $$select marks::text || '/' || grade from public.evaluations where id = t.id('ev_s1_v2')$$, null, '1|10.00/ABCDEFGHIJ');
select t.x('M-evaluations-06/AT: the teacher cannot write marks directly, in or out of range', 'tA', $$update public.evaluations set marks = 11 where id = t.id('ev_s1_v2')$$, 'E:42501');
select t.x('M-evaluations-06/OT: no', 'tNone', $$update public.evaluations set marks = 11$$, 'E:42501');
select t.x('M-evaluations-06/OS: no', 's2', $$update public.evaluations set marks = 11$$, 'E:42501');
select t.x('M-evaluations-06/XS: no', 's1', $$update public.evaluations set grade = 'A+'$$, 'E:42501');
select t.xs('M-evaluations-06/SU: no', t.grp('SU'), $$update public.evaluations set marks = 11$$, 'E:42501');
select t.x('M-evaluations-06/AN: no', 'anon', $$update public.evaluations set marks = 11$$, 'E:42501');

-- 07 after publishing only publish_evaluation changes marks; after a return nothing changes ------------------
select t.x('M-evaluations-07/AT: the teacher cannot correct a published result by update', 'tA', $$update public.evaluations set marks = 9 where id = t.id('ev_s2')$$, 'E:42501');
select t.x('M-evaluations-07/AT: nor a returned one', 'tA', $$update public.evaluations set feedback = 'changed' where id = t.id('ev_s1_v1')$$, 'E:42501');
select t.x('M-evaluations-07/AD: not even an admin', 'adm', $$update public.evaluations set marks = 9 where id = t.id('ev_s2')$$, 'E:42501');
select t.x('M-evaluations-07/OT: not another teacher', 'tB', $$update public.evaluations set marks = 9 where id = t.id('ev_s2')$$, 'E:42501');
select t.x('M-evaluations-07/OS: not the student', 's2', $$update public.evaluations set marks = 10 where id = t.id('ev_s2')$$, 'E:42501');
select t.x('M-evaluations-07/XS: not another student', 's1', $$update public.evaluations set marks = 10$$, 'E:42501');
select t.xs('M-evaluations-07/SU: not people who can''t act', t.grp('SU'), $$update public.evaluations set marks = 10$$, 'E:42501');
select t.x('M-evaluations-07/AN: not signed out', 'anon', $$update public.evaluations set marks = 10$$, 'E:42501');

-- 08 corrected_at ----------------------------------------------------------------------------------------
select t.x('M-evaluations-08/OS: the student can read corrected_at (null for a never-corrected result)', 's2',
  $$select corrected_at from public.evaluations where id = t.id('ev_s2') and corrected_at is null$$, '1');
select t.x('M-evaluations-08/AD: the admin reads the same', 'adm', $$select corrected_at from public.evaluations where id = t.id('ev_s2') and corrected_at is null$$, '1');
select t.x('M-evaluations-08/AT: the teacher reads the same', 'tA', $$select corrected_at from public.evaluations where id = t.id('ev_s2') and corrected_at is null$$, '1');
select t.x('M-evaluations-08/OT: another teacher reads nothing', 'tB', $$select corrected_at from public.evaluations where id = t.id('ev_s2')$$, '0');
select t.x('M-evaluations-08/XS: another student reads nothing', 's1', $$select corrected_at from public.evaluations where id = t.id('ev_s2')$$, '0');
select t.xs('M-evaluations-08/SU: nobody who can''t act reads anything', t.grp('SU'), $$select corrected_at from public.evaluations where id = t.id('ev_s2')$$, '0');
select t.x('M-evaluations-08/AT: nobody sets corrected_at by hand', 'tA', $$update public.evaluations set corrected_at = now() where id = t.id('ev_s2')$$, 'E:42501');
select t.x('M-evaluations-08/AN: refused', 'anon', $$select corrected_at from public.evaluations$$, 'E:42501');

-- the returned evaluation as the student sees it (M-result-08): feedback and new deadline, no marks or grade
select t.x('M-evaluations-01/OS: s1 sees feedback and the new deadline of the return, marks and grade null', 's1',
  $$select 1 from public.evaluations where id = t.id('ev_s1_v1') and marks is null and grade is null and feedback is not null and revised_deadline is not null$$, '1');

select * from finish();
rollback;
