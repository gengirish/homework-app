-- docs/rls-matrix.md section 4: teacher_assignments (M-teacher_assignments-01 to 10; 08 is retired)
-- 9 fixture rows: 8 current (a_tA a_tB a_tSci a_tNone a_tNew(direct, s6) a_susp a_deact a_temp) and one ENDED (a_tA_old).
begin;
\ir helpers.sqlinc
select * from no_plan();

-- 01 select -------------------------------------------------------------------------------------------
select t.x('M-teacher_assignments-01/AD: admin reads all nine, the ended one too', 'adm',
  $$select 1 from public.teacher_assignments where id::text like '7a700000%'$$, '9');
select t.xs('M-teacher_assignments-01/AT: a teacher reads only her own CURRENT assignments', array['tA','tB','tSci','tNone','tNew'],
  $$select 1 from public.teacher_assignments where id::text like '7a700000%'$$, '1');
select t.x('M-teacher_assignments-01/AT: tA reads her live one by id', 'tA', $$select 1 from public.teacher_assignments where id = t.id('a_tA')$$, '1');
select t.x('M-teacher_assignments-01/OT: tA does not read her own ENDED assignment (C36, M-transfer-42)', 'tA',
  $$select 1 from public.teacher_assignments where id = t.id('a_tA_old')$$, '0');
select t.x('M-teacher_assignments-01/OT: tA does not read tB''s assignment', 'tA', $$select 1 from public.teacher_assignments where id = t.id('a_tB')$$, '0');
select t.x('M-teacher_assignments-01/OT: tNone does not read tA''s', 'tNone', $$select 1 from public.teacher_assignments where id = t.id('a_tA')$$, '0');
select t.x('M-teacher_assignments-01/OS: s1 reads the four assignments that cover her now', 's1',
  $$select 1 from public.teacher_assignments where id::text like '7a700000%'$$, '4');
select t.x('M-teacher_assignments-01/OS: s1 reads neither the direct one for s6 nor the one for sb nor the ones of paused teachers', 's1',
  $$select 1 from public.teacher_assignments where id in (t.id('a_tNew'), t.id('a_tNone'), t.id('a_susp'), t.id('a_deact'), t.id('a_tA_old'))$$, '0');
select t.x('M-teacher_assignments-01/OS: s6 reads the direct maths one and the class science one, not the class maths ones it overrides', 's6',
  $$select 1 from public.teacher_assignments where id::text like '7a700000%'$$, '2');
select t.x('M-teacher_assignments-01/XS: s2 never reads the row that names s6 (M-teacher_assignments-07)', 's2',
  $$select 1 from public.teacher_assignments where id = t.id('a_tNew')$$, '0');
select t.x('M-teacher_assignments-01/XS: s3 reads only tNone''s', 's3', $$select 1 from public.teacher_assignments where id::text like '7a700000%'$$, '1');
select t.xs('M-teacher_assignments-01/SU: people who can''t act read nothing, teachers with own assignments included', t.grp('SU'),
  $$select 1 from public.teacher_assignments where id::text like '7a700000%'$$, '0');
select t.x('M-teacher_assignments-01/AN: refused', 'anon', $$select 1 from public.teacher_assignments$$, 'E:42501');

-- 02 insert -------------------------------------------------------------------------------------------
select t.xe('M-teacher_assignments-02/AD: admin assigns a teacher to a section', 'adm',
  $$insert into public.teacher_assignments (teacher_id, subject_id, class_id, section_id) values (t.id('tNone'), t.id('sci'), t.id('class'), t.id('sb'))$$,
  $$select count(*)::text from public.teacher_assignments where teacher_id = t.id('tNone') and subject_id = t.id('sci')$$, null, '1|1');
select t.xe('M-teacher_assignments-02/AD: ... or directly to one student', 'adm',
  $$insert into public.teacher_assignments (teacher_id, subject_id, student_id) values (t.id('tB'), t.id('sci'), t.id('s2'))$$,
  $$select count(*)::text from public.teacher_assignments where teacher_id = t.id('tB') and subject_id = t.id('sci')$$, null, '1|1');
select t.x('M-teacher_assignments-02/AD: the teacher must have role teacher', 'adm',
  $$insert into public.teacher_assignments (teacher_id, subject_id, class_id) values (t.id('s1'), t.id('sci'), t.id('class'))$$, 'E:42501');
select t.x('M-teacher_assignments-02/AD: the teacher must not be an admin either', 'adm',
  $$insert into public.teacher_assignments (teacher_id, subject_id, class_id) values (t.id('adm'), t.id('sci'), t.id('class'))$$, 'E:42501');
select t.x('M-teacher_assignments-02/AD: student_id must name a student', 'adm',
  $$insert into public.teacher_assignments (teacher_id, subject_id, student_id) values (t.id('tB'), t.id('sci'), t.id('tA'))$$, 'E:42501');
select t.x('M-teacher_assignments-02/AD: started_at cannot be supplied', 'adm',
  $$insert into public.teacher_assignments (teacher_id, subject_id, class_id, started_at) values (t.id('tB'), t.id('sci'), t.id('class'), now())$$, 'E:42501');
select t.x('M-teacher_assignments-02/AD: ended_at cannot be supplied', 'adm',
  $$insert into public.teacher_assignments (teacher_id, subject_id, class_id, ended_at) values (t.id('tB'), t.id('sci'), t.id('class'), now())$$, 'E:42501');
select t.x('M-teacher_assignments-02/AD: created_by cannot be supplied', 'adm',
  $$insert into public.teacher_assignments (teacher_id, subject_id, class_id, created_by) values (t.id('tB'), t.id('sci'), t.id('class'), t.id('tA'))$$, 'E:42501');
select t.x('M-teacher_assignments-02/AT: a teacher cannot assign herself', 'tA',
  $$insert into public.teacher_assignments (teacher_id, subject_id, class_id, section_id) values (%me%, t.id('sci'), t.id('class'), t.id('sb'))$$, 'E:42501');
select t.x('M-teacher_assignments-02/OT: another teacher cannot either', 'tNone',
  $$insert into public.teacher_assignments (teacher_id, subject_id, class_id, section_id) values (%me%, t.id('sci'), t.id('class'), t.id('sa'))$$, 'E:42501');
select t.x('M-teacher_assignments-02/OS: a student cannot', 's1',
  $$insert into public.teacher_assignments (teacher_id, subject_id, student_id) values (t.id('tNone'), t.id('math'), %me%)$$, 'E:42501');
select t.x('M-teacher_assignments-02/XS: a student cannot', 's2',
  $$insert into public.teacher_assignments (teacher_id, subject_id, student_id) values (t.id('tNone'), t.id('math'), %me%)$$, 'E:42501');
select t.xs('M-teacher_assignments-02/SU: people who can''t act cannot, admins included', t.grp('SU'),
  $$insert into public.teacher_assignments (teacher_id, subject_id, class_id, section_id) values (t.id('tNone'), t.id('sci'), t.id('class'), t.id('sb'))$$, 'E:42501');
select t.x('M-teacher_assignments-02/AN: refused', 'anon',
  $$insert into public.teacher_assignments (teacher_id, subject_id, class_id) values (t.id('tNone'), t.id('sci'), t.id('class'))$$, 'E:42501');

-- 03 update -------------------------------------------------------------------------------------------
select t.xe('M-teacher_assignments-03/AD: admin ends a current assignment', 'adm',
  $$update public.teacher_assignments set ended_at = now() where id = t.id('a_tB')$$,
  $$select (ended_at is not null)::text from public.teacher_assignments where id = t.id('a_tB')$$, null, '1|true');
select t.x('M-teacher_assignments-03/AD: an assignment that already ended cannot be changed again (zero rows)', 'adm',
  $$update public.teacher_assignments set ended_at = now() where id = t.id('a_tA_old')$$, '0');
select t.z('M-teacher_assignments-03/AD: ... and it stays as it was', 'adm',
  $$update public.teacher_assignments set ended_at = now() where id = t.id('a_tA_old')$$, t.snap('public.teacher_assignments'));
select t.x('M-teacher_assignments-03/AD: no column other than ended_at (teacher_id)', 'adm',
  $$update public.teacher_assignments set teacher_id = t.id('tNone') where id = t.id('a_tB')$$, 'E:42501');
select t.x('M-teacher_assignments-03/AD: no column other than ended_at (subject_id)', 'adm',
  $$update public.teacher_assignments set subject_id = t.id('sci') where id = t.id('a_tB')$$, 'E:42501');
select t.z('M-teacher_assignments-03/AT: a teacher cannot end her own assignment: zero rows, unchanged', 'tA',
  $$update public.teacher_assignments set ended_at = now() where id = t.id('a_tA')$$, t.snap('public.teacher_assignments'));
select t.z('M-teacher_assignments-03/OT: another teacher cannot end it', 'tNone',
  $$update public.teacher_assignments set ended_at = now() where id = t.id('a_tA')$$, t.snap('public.teacher_assignments'));
select t.z('M-teacher_assignments-03/OS: a student cannot end one that covers her', 's1',
  $$update public.teacher_assignments set ended_at = now() where id = t.id('a_tA')$$, t.snap('public.teacher_assignments'));
select t.z('M-teacher_assignments-03/XS: another student cannot', 's3',
  $$update public.teacher_assignments set ended_at = now()$$, t.snap('public.teacher_assignments'));
select t.zs('M-teacher_assignments-03/SU: people who can''t act cannot', t.grp('SU'),
  $$update public.teacher_assignments set ended_at = now()$$, t.snap('public.teacher_assignments'));
select t.x('M-teacher_assignments-03/AN: refused', 'anon', $$update public.teacher_assignments set ended_at = now()$$, 'E:42501');

-- 04 delete -------------------------------------------------------------------------------------------
select t.x('M-teacher_assignments-04/AD: no delete', 'adm', $$delete from public.teacher_assignments where id = t.id('a_tB')$$, 'E:42501');
select t.x('M-teacher_assignments-04/AT: no delete', 'tA', $$delete from public.teacher_assignments where id = t.id('a_tA')$$, 'E:42501');
select t.x('M-teacher_assignments-04/OT: no delete', 'tNone', $$delete from public.teacher_assignments$$, 'E:42501');
select t.x('M-teacher_assignments-04/OS: no delete', 's1', $$delete from public.teacher_assignments$$, 'E:42501');
select t.x('M-teacher_assignments-04/XS: no delete', 's2', $$delete from public.teacher_assignments$$, 'E:42501');
select t.xs('M-teacher_assignments-04/SU: no delete', t.grp('SU'), $$delete from public.teacher_assignments$$, 'E:42501');
select t.x('M-teacher_assignments-04/AN: no delete', 'anon', $$delete from public.teacher_assignments$$, 'E:42501');

-- 05 exactly one of class_id and student_id; section only with class -----------------------------------
select t.x('M-teacher_assignments-05/AD: both class and student gives 23514', 'adm',
  $$insert into public.teacher_assignments (teacher_id, subject_id, class_id, student_id) values (t.id('tB'), t.id('sci'), t.id('class'), t.id('s2'))$$, 'E:23514');
select t.x('M-teacher_assignments-05/AD: neither gives 23514', 'adm',
  $$insert into public.teacher_assignments (teacher_id, subject_id) values (t.id('tB'), t.id('sci'))$$, 'E:23514');
select t.x('M-teacher_assignments-05/AD: a section without a class gives 23514 (or its foreign key)', 'adm',
  $$insert into public.teacher_assignments (teacher_id, subject_id, student_id, section_id) values (t.id('tB'), t.id('sci'), t.id('s2'), t.id('sa'))$$, 'E:23514');
select t.x('M-teacher_assignments-05/AT: a teacher breaking the shape still gets 42501 from the policy first', 'tA',
  $$insert into public.teacher_assignments (teacher_id, subject_id, class_id, student_id) values (%me%, t.id('sci'), t.id('class'), t.id('s2'))$$, 'E:42501');
select t.x('M-teacher_assignments-05/OT: same', 'tNone',
  $$insert into public.teacher_assignments (teacher_id, subject_id) values (%me%, t.id('sci'))$$, 'E:42501');
select t.x('M-teacher_assignments-05/OS: same', 's1',
  $$insert into public.teacher_assignments (teacher_id, subject_id) values (t.id('tB'), t.id('sci'))$$, 'E:42501');
select t.x('M-teacher_assignments-05/XS: same', 's2',
  $$insert into public.teacher_assignments (teacher_id, subject_id) values (t.id('tB'), t.id('sci'))$$, 'E:42501');
select t.xs('M-teacher_assignments-05/SU: same', t.grp('SU'),
  $$insert into public.teacher_assignments (teacher_id, subject_id) values (t.id('tB'), t.id('sci'))$$, 'E:42501');
select t.x('M-teacher_assignments-05/AN: same', 'anon',
  $$insert into public.teacher_assignments (teacher_id, subject_id) values (t.id('tB'), t.id('sci'))$$, 'E:42501');

-- 06 only ended_at, only once; the database sets the time --------------------------------------------------
select t.xe('M-teacher_assignments-06/AD: whatever time the admin sends, the database time is stored', 'adm',
  $$update public.teacher_assignments set ended_at = '2000-01-01 00:00:00+00' where id = t.id('a_tB')$$,
  $$select (ended_at > now() - interval '1 day' and ended_at < now() + interval '1 day')::text from public.teacher_assignments where id = t.id('a_tB')$$, null, '1|true');
select t.x('M-teacher_assignments-06/AD: ended_at cannot be cleared again (the row is no longer open: zero rows)', 'adm',
  $$update public.teacher_assignments set ended_at = null where id = t.id('a_tA_old')$$, '0');
select t.x('M-teacher_assignments-06/AT: a teacher sending a past time changes nothing', 'tA',
  $$update public.teacher_assignments set ended_at = '2000-01-01' where id = t.id('a_tA')$$, '0');
select t.x('M-teacher_assignments-06/OT: nothing', 'tB', $$update public.teacher_assignments set ended_at = '2000-01-01' where id = t.id('a_tB')$$, '0');
select t.x('M-teacher_assignments-06/OS: nothing', 's1', $$update public.teacher_assignments set ended_at = '2000-01-01' where id = t.id('a_tA')$$, '0');
select t.x('M-teacher_assignments-06/XS: nothing', 's2', $$update public.teacher_assignments set ended_at = '2000-01-01'$$, '0');
select t.xs('M-teacher_assignments-06/SU: nothing', t.grp('SU'), $$update public.teacher_assignments set ended_at = '2000-01-01'$$, '0');
select t.x('M-teacher_assignments-06/AN: refused', 'anon', $$update public.teacher_assignments set ended_at = '2000-01-01'$$, 'E:42501');

-- 07 a student sees only what covers her, never a row naming another student ----------------------------
select t.x('M-teacher_assignments-07/AD: the admin sees the direct row naming s6', 'adm', $$select 1 from public.teacher_assignments where student_id = t.id('s6')$$, '1');
select t.x('M-teacher_assignments-07/AT: the new teacher reads her own direct row', 'tNew', $$select 1 from public.teacher_assignments where student_id = t.id('s6')$$, '1');
select t.x('M-teacher_assignments-07/AT: the old teacher reads no row that names s6', 'tA', $$select 1 from public.teacher_assignments where student_id is not null$$, '0');
select t.x('M-teacher_assignments-07/OS: s6 reads the row that names her', 's6', $$select 1 from public.teacher_assignments where student_id = %me%$$, '1');
select t.xs('M-teacher_assignments-07/XS: other students read no row naming someone else', array['s1','s2','s3'],
  $$select 1 from public.teacher_assignments where student_id is not null$$, '0');
select t.x('M-teacher_assignments-07/OT: a teacher with no direct assignment reads none', 'tNone', $$select 1 from public.teacher_assignments where student_id is not null$$, '0');
select t.xs('M-teacher_assignments-07/SU: nothing', t.grp('SU'), $$select 1 from public.teacher_assignments where student_id is not null$$, '0');
select t.x('M-teacher_assignments-07/AN: refused', 'anon', $$select 1 from public.teacher_assignments where student_id is not null$$, 'E:42501');

-- 09 only current rows count; ended rows are admin-only reading ------------------------------------------
select t.x('M-teacher_assignments-09/AD: the admin reads the ended row', 'adm', $$select 1 from public.teacher_assignments where ended_at is not null and id::text like '7a700000%'$$, '1');
select t.xs('M-teacher_assignments-09/AT+OT: no teacher reads an ended row', array['tA','tB','tSci','tNone','tNew'],
  $$select 1 from public.teacher_assignments where ended_at is not null$$, '0');
select t.xs('M-teacher_assignments-09/OS+XS: no student does', array['s1','s2','s3','s6'], $$select 1 from public.teacher_assignments where ended_at is not null$$, '0');
select t.xs('M-teacher_assignments-09/SU: nobody who can''t act', t.grp('SU'), $$select 1 from public.teacher_assignments where ended_at is not null$$, '0');
select t.x('M-teacher_assignments-09/AN: refused', 'anon', $$select 1 from public.teacher_assignments where ended_at is not null$$, 'E:42501');
select t.x('M-teacher_assignments-09/AT: ended assignment gives no access: tA''s old science assignment in sb does not open s3', 'tA',
  $$select 1 from public.profiles where id = t.id('s3')$$, '0');

-- 10 any insert or update can close conversations (table owner, since only admins may write and they use functions) ----
select t.xe('M-teacher_assignments-10/AD: a direct maths assignment of tNew for s1 closes tA''s chat with s1 and nobody else''s', 'su',
  $$insert into public.teacher_assignments (teacher_id, subject_id, student_id, created_by) values (t.id('tNew'), t.id('math'), t.id('s1'), t.id('adm'))$$,
  $$select (select closed_at is not null from public.conversations where id = t.id('c_open'))::text
    || '|' || (select closed_at is null from public.conversations where id = t.id('c_sci'))::text
    || '|' || (select closed_at is null from public.conversations where id = t.id('c_s2'))::text$$, null, '1|true|true|true');
select t.xe('M-teacher_assignments-10/AD: ending tA''s class assignment closes her chats with every student she teaches nothing else', 'su',
  $$update public.teacher_assignments set ended_at = now() where id = t.id('a_tA')$$,
  $$select (select count(*) from public.conversations where teacher_id = t.id('tA') and closed_at is not null and id <> t.id('c_closed'))::text
    || '|' || (select count(*) from public.conversations where teacher_id <> t.id('tA') and closed_at is not null and id::text like '7a700000%')::text$$, null, '1|5|0');
select t.x('M-teacher_assignments-10/AT: a teacher cannot trigger it herself', 'tA', $$update public.teacher_assignments set ended_at = now() where id = t.id('a_tA')$$, '0');
select t.x('M-teacher_assignments-10/OT: nor another', 'tNone', $$update public.teacher_assignments set ended_at = now() where id = t.id('a_tA')$$, '0');
select t.x('M-teacher_assignments-10/OS: nor a student', 's1', $$update public.teacher_assignments set ended_at = now() where id = t.id('a_tA')$$, '0');
select t.x('M-teacher_assignments-10/XS: nor another', 's2', $$update public.teacher_assignments set ended_at = now() where id = t.id('a_tA')$$, '0');
select t.xs('M-teacher_assignments-10/SU: nor people who can''t act', t.grp('SU'), $$update public.teacher_assignments set ended_at = now() where id = t.id('a_tA')$$, '0');
select t.x('M-teacher_assignments-10/AN: refused', 'anon', $$update public.teacher_assignments set ended_at = now() where id = t.id('a_tA')$$, 'E:42501');

select * from finish();
rollback;
