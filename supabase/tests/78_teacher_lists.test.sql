-- docs/rls-matrix.md section 5: M-function-51 my_students and M-function-52 my_homework_counts.
-- tA teaches maths to section SA: s1, s2, st_susp and st_temp. Not st_deact (deactivated), and not s6,
-- who sits in SA but was moved to tNew for maths.
begin;
\ir helpers.sqlinc
select * from no_plan();

-- ===== M-function-51 my_students ================================================================
select t.x('M-function-51/AT: four students, one subject each', 'tA', $$select * from public.my_students()$$, '4');
select t.x('M-function-51/AT: the four are s1, s2, the suspended one and the one on a temporary password', 'tA',
  $$select * from public.my_students() where subject_id = t.id('math') and student_id in (t.id('s1'), t.id('s2'), t.id('st_susp'), t.id('st_temp'))$$, '4');
select t.x('M-function-51/AT: not s6, who is in her section but has another maths teacher (C2)', 'tA', $$select * from public.my_students() where student_id = t.id('s6')$$, '0');
select t.x('M-function-51/AT: the teacher s6 was moved to gets only s6', 'tNew', $$select * from public.my_students() where student_id = t.id('s6') and subject_id = t.id('math')$$, '1');
select t.x('M-function-51/AT: ... and nobody else', 'tNew', $$select * from public.my_students()$$, '1');
select t.x('M-function-51/AT: the science teacher of the section does teach s6, science only', 'tSci',
  $$select * from public.my_students() where student_id = t.id('s6') and subject_id = t.id('sci')$$, '1');
select t.x('M-function-51/OT: a teacher of the other section gets only her own student', 'tNone', $$select * from public.my_students() where student_id = t.id('s3')$$, '1');
select t.x('M-function-51/OT: ... and nobody of section SA', 'tNone', $$select * from public.my_students() where student_id <> t.id('s3')$$, '0');
select t.setup($$update public.teacher_assignments set ended_at = now() where id = t.id('a_tA')$$);
select t.x('M-function-51/AT: nobody once the assignment has ended', 'tA', $$select * from public.my_students()$$, '0');
select t.setup($$update public.teacher_assignments set ended_at = null where id = t.id('a_tA')$$);
select * from t.deny('M-function-51', $$select * from public.my_students()$$, 'AD OS XS SU AN');

-- ===== M-function-52 my_homework_counts =========================================================
create function t.counts(hw text) returns text language sql immutable as $$
  select format('select * from public.my_homework_counts() c where c.homework_id = t.id(%L) and (c.recipients, c.handed_in, c.waiting, c.late, c.is_open) = ', hw)
$$;
select t.x('M-function-52/AT: hw_pub: 4 students (not s6, who moved, nor the deactivated one), 2 handed in, 1 waiting', 'tA', t.counts('hw_pub') || '(4, 2, 1, 0, true)', '1');
select t.x('M-function-52/AT: hw_pub2: 2 students, and a draft isn''t handed in, so the count doesn''t give it away', 'tA', t.counts('hw_pub2') || '(2, 0, 0, 0, true)', '1');
select t.x('M-function-52/AT: her draft is listed, with nobody and not open', 'tA', t.counts('hw_draft') || '(0, 0, 0, 0, false)', '1');
select t.x('M-function-52/AT: her own three and no one else''s', 'tA', $$select * from public.my_homework_counts()$$, '3');
select t.x('M-function-52/AT: the teacher s6 moved to sees that homework, counting s6 only (R4.17)', 'tNew', t.counts('hw_pub') || '(1, 1, 1, 0, true)', '1');
select t.x('M-function-52/AT: ... and nothing else', 'tNew', $$select * from public.my_homework_counts()$$, '1');
select t.x('M-function-52/OT: a teacher of the same students and subject sees nothing of tA''s', 'tB', $$select * from public.my_homework_counts() where homework_id <> t.id('hw_other')$$, '0');
select t.x('M-function-52/OT: a teacher who has set nothing gets no rows', 'tNone', $$select * from public.my_homework_counts()$$, '0');
select t.setup($$update public.submissions set is_late = true where id in (t.id('sub_s2'), t.id('sub_s1_v1'))$$);
select t.x('M-function-52/AT: late counts the latest version only', 'tA', t.counts('hw_pub') || '(4, 2, 1, 1, true)', '1');
select t.setup($$update public.homework_recipients set due_at = now() - interval '1 hour' where homework_id = t.id('hw_pub2')$$);
select t.setup($$update public.homework set deadline = now() - interval '1 hour' where id = t.id('hw_pub2')$$);
select t.x('M-function-52/AT: not open once every deadline has passed', 'tA', t.counts('hw_pub2') || '(2, 0, 0, 0, false)', '1');
select t.setup($$update public.homework_recipients set due_at = now() + interval '1 day' where homework_id = t.id('hw_pub2') and student_id = t.id('s1')$$);
select t.x('M-function-52/AT: open again while one student has a later deadline', 'tA', t.counts('hw_pub2') || '(2, 0, 0, 0, true)', '1');
select t.setup($$update public.teacher_assignments set ended_at = now() where id = t.id('a_tA')$$);
select t.x('M-function-52/AT: after every student has left, the author still sees the homework, with nobody in it (R4.22)', 'tA', t.counts('hw_pub') || '(0, 0, 0, 0, true)', '1');
select * from t.deny('M-function-52', $$select * from public.my_homework_counts()$$, 'AD OS XS SU AN');

select * from finish();
rollback;
