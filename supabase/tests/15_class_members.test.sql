-- docs/rls-matrix.md section 4: class_members (M-class_members-01 to 08)
-- 8 fixture rows: s1 (current, in sa) + s1's ENDED stay in sb, s2 s6 st_susp st_deact st_temp (sa), s3 (sb).
begin;
\ir helpers.sqlinc
select * from no_plan();

-- 01 select -------------------------------------------------------------------------------------------
select t.x('M-class_members-01/AD: admin reads every row, ended ones too', 'adm', $$select 1 from public.class_members where id::text like '7a700000%'$$, '8');
select t.x('M-class_members-01/AT: tA reads the rows of the four students she teaches (s1 has two rows)', 'tA',
  $$select 1 from public.class_members where id::text like '7a700000%'$$, '5');
select t.x('M-class_members-01/AT: the new teacher reads the transferred student''s row', 'tNew',
  $$select 1 from public.class_members where student_id = t.id('s6')$$, '1');
select t.x('M-class_members-01/AT: tSci (a different subject, still a pair) reads s1', 'tSci',
  $$select 1 from public.class_members where student_id = t.id('s1')$$, '2');
select t.x('M-class_members-01/AT: not a deactivated student', 'tA', $$select 1 from public.class_members where student_id = t.id('st_deact')$$, '0');
select t.x('M-class_members-01/OT: a teacher with no pair reads only his own students', 'tNone',
  $$select 1 from public.class_members where id::text like '7a700000%'$$, '1');
select t.x('M-class_members-01/OT: the old teacher no longer reads the transferred student', 'tA',
  $$select 1 from public.class_members where student_id = t.id('s6')$$, '0');
select t.x('M-class_members-01/OT: s1''s ended stay in sb gives tNone nothing on s1', 'tNone',
  $$select 1 from public.class_members where student_id = t.id('s1')$$, '0');
select t.x('M-class_members-01/OS: a student reads her own rows (the current one and the ended one)', 's1',
  $$select 1 from public.class_members where id::text like '7a700000%'$$, '2');
select t.x('M-class_members-01/XS: a student never reads a classmate''s row', 's2',
  $$select 1 from public.class_members where student_id <> %me% and id::text like '7a700000%'$$, '0');
select t.xs('M-class_members-01/SU: people who can''t act read nothing, not their own row', t.grp('SU'),
  $$select 1 from public.class_members where id::text like '7a700000%'$$, '0');
select t.x('M-class_members-01/AN: refused', 'anon', $$select 1 from public.class_members$$, 'E:42501');

-- 02 to 04: no write grant at all ---------------------------------------------------------------------
select t.x('M-class_members-02/AD: no direct insert, admin included', 'adm',
  $$insert into public.class_members (student_id, class_id, section_id, created_by) values (t.id('s3'), t.id('class'), t.id('sa'), %me%)$$, 'E:42501');
select t.x('M-class_members-02/AT: refused', 'tA',
  $$insert into public.class_members (student_id, class_id, section_id, created_by) values (t.id('s3'), t.id('class'), t.id('sa'), %me%)$$, 'E:42501');
select t.x('M-class_members-02/OT: refused', 'tNone',
  $$insert into public.class_members (student_id, class_id, section_id, created_by) values (t.id('s3'), t.id('class'), t.id('sa'), %me%)$$, 'E:42501');
select t.x('M-class_members-02/OS: refused', 's1',
  $$insert into public.class_members (student_id, class_id, section_id, created_by) values (%me%, t.id('class'), t.id('sb'), %me%)$$, 'E:42501');
select t.x('M-class_members-02/XS: refused', 's2',
  $$insert into public.class_members (student_id, class_id, section_id, created_by) values (%me%, t.id('class'), t.id('sb'), %me%)$$, 'E:42501');
select t.xs('M-class_members-02/SU: refused', t.grp('SU'),
  $$insert into public.class_members (student_id, class_id, section_id, created_by) values (t.id('s3'), t.id('class'), t.id('sa'), %me%)$$, 'E:42501');
select t.x('M-class_members-02/AN: refused', 'anon',
  $$insert into public.class_members (student_id, class_id, section_id, created_by) values (t.id('s3'), t.id('class'), t.id('sa'), t.id('adm'))$$, 'E:42501');
select t.x('M-class_members-03/AD: no direct update, admin included', 'adm', $$update public.class_members set ended_at = now() where student_id = t.id('s1')$$, 'E:42501');
select t.x('M-class_members-03/AT: refused', 'tA', $$update public.class_members set ended_at = now() where student_id = t.id('s1')$$, 'E:42501');
select t.x('M-class_members-03/OT: refused', 'tNone', $$update public.class_members set ended_at = now()$$, 'E:42501');
select t.x('M-class_members-03/OS: refused', 's1', $$update public.class_members set ended_at = now() where student_id = %me%$$, 'E:42501');
select t.x('M-class_members-03/XS: refused', 's2', $$update public.class_members set ended_at = now()$$, 'E:42501');
select t.xs('M-class_members-03/SU: refused', t.grp('SU'), $$update public.class_members set ended_at = now()$$, 'E:42501');
select t.x('M-class_members-03/AN: refused', 'anon', $$update public.class_members set ended_at = now()$$, 'E:42501');
select t.x('M-class_members-04/AD: no delete', 'adm', $$delete from public.class_members where student_id = t.id('s1')$$, 'E:42501');
select t.x('M-class_members-04/AT: no delete', 'tA', $$delete from public.class_members where student_id = t.id('s1')$$, 'E:42501');
select t.x('M-class_members-04/OT: no delete', 'tNone', $$delete from public.class_members$$, 'E:42501');
select t.x('M-class_members-04/OS: no delete', 's1', $$delete from public.class_members where student_id = %me%$$, 'E:42501');
select t.x('M-class_members-04/XS: no delete', 's2', $$delete from public.class_members$$, 'E:42501');
select t.xs('M-class_members-04/SU: no delete', t.grp('SU'), $$delete from public.class_members$$, 'E:42501');
select t.x('M-class_members-04/AN: no delete', 'anon', $$delete from public.class_members$$, 'E:42501');

-- 05 no column can be written directly -----------------------------------------------------------------
select t.x('M-class_members-05/AD: roll_number cannot be written directly', 'adm', $$update public.class_members set roll_number = 5 where student_id = t.id('s2')$$, 'E:42501');
select t.x('M-class_members-05/AD: nor section_id', 'adm', $$update public.class_members set section_id = t.id('sb') where student_id = t.id('s2')$$, 'E:42501');
select t.x('M-class_members-05/AT: nor by a teacher', 'tA', $$update public.class_members set roll_number = 5 where student_id = t.id('s2')$$, 'E:42501');
select t.x('M-class_members-05/OT: nor by another teacher', 'tNone', $$update public.class_members set section_id = t.id('sa')$$, 'E:42501');
select t.x('M-class_members-05/OS: nor by the student', 's1', $$update public.class_members set section_id = t.id('sb') where student_id = %me%$$, 'E:42501');
select t.x('M-class_members-05/XS: nor by a classmate', 's2', $$update public.class_members set roll_number = 1$$, 'E:42501');
select t.xs('M-class_members-05/SU: nor by anyone who can''t act', t.grp('SU'), $$update public.class_members set roll_number = 1$$, 'E:42501');
select t.x('M-class_members-05/AN: nor signed out', 'anon', $$update public.class_members set roll_number = 1$$, 'E:42501');

-- 06 a student sees only their own row ------------------------------------------------------------------
select t.x('M-class_members-06/OS: s1 asks for a classmate''s row by id', 's1', $$select 1 from public.class_members where id = t.id('cm_s2')$$, '0');
select t.x('M-class_members-06/XS: s2 asks for s1''s rows by section', 's2',
  $$select 1 from public.class_members where section_id = t.id('sa') and student_id <> %me%$$, '0');
select t.x('M-class_members-06/AD: the admin sees the whole section', 'adm', $$select 1 from public.class_members where section_id = t.id('sa') and ended_at is null$$, '6');
select t.x('M-class_members-06/AT: the teacher sees the section only through her students', 'tA',
  $$select 1 from public.class_members where section_id = t.id('sa') and ended_at is null$$, '4');
select t.x('M-class_members-06/OT: tNone sees only sb', 'tNone', $$select 1 from public.class_members where section_id = t.id('sa')$$, '0');
select t.xs('M-class_members-06/SU: nothing', t.grp('SU'), $$select 1 from public.class_members where section_id = t.id('sa')$$, '0');
select t.x('M-class_members-06/AN: refused', 'anon', $$select 1 from public.class_members where section_id = t.id('sa')$$, 'E:42501');

-- 07 only current rows count in every condition ---------------------------------------------------------
select t.x('M-class_members-07/OS: s1''s ended stay in sb does not make her a member of sb for sections or classes', 's1',
  $$select 1 from public.sections where id = t.id('sb')$$, '0');
select t.x('M-class_members-07/OT: tNone teaches section sb, where s1 once was: no access to s1 on any table', 'tNone',
  $$select 1 from public.profiles where id = t.id('s1')
    union all select 1 from public.class_members where student_id = t.id('s1')
    union all select 1 from public.homework_recipients where student_id = t.id('s1')$$, '0');
select t.x('M-class_members-07/AT: tA''s ended assignment (science, sb) gives her no access to s3 in sb', 'tA',
  $$select 1 from public.profiles where id = t.id('s3')$$, '0');
select t.x('M-class_members-07/AD: the admin does see history', 'adm', $$select 1 from public.class_members where student_id = t.id('s1')$$, '2');
select t.x('M-class_members-07/XS: another student has no use of a classmate''s past', 's3', $$select 1 from public.class_members where student_id = t.id('s1')$$, '0');
select t.xs('M-class_members-07/SU: nothing', t.grp('SU'), $$select 1 from public.class_members where student_id = t.id('s1')$$, '0');
select t.x('M-class_members-07/AN: refused', 'anon', $$select 1 from public.class_members where student_id = t.id('s1')$$, 'E:42501');

-- 08 any insert or update can close conversations (checked with the table owner, since nobody else may write) --
select t.xe('M-class_members-08/AD: ending s1''s stay closes her open chats whose pair is no longer allocated, and writes an audit entry', 'su',
  $$update public.class_members set ended_at = now() where id = t.id('cm_s1')$$,
  $$select (select count(*) from public.conversations where id in (t.id('c_open'), t.id('c_sci')) and closed_at is not null)::text
    || '|' || (select count(*) from public.conversations where id = t.id('c_s2') and closed_at is null)::text
    || '|' || (select count(*) > 0 from public.audit_log where entity = 'conversations')::text$$, null, '1|2|1|true');
select t.xe('M-class_members-08/AD: moving s1 to a section that tA also teaches keeps tA''s chat open and closes tSci''s', 'su',
  $$insert into public.teacher_assignments (teacher_id, subject_id, class_id, section_id, created_by) values (t.id('tA'), t.id('math'), t.id('class'), t.id('sb'), t.id('adm'));
    update public.class_members set ended_at = now() where id = t.id('cm_s1');
    insert into public.class_members (student_id, class_id, section_id, roll_number, created_by) values (t.id('s1'), t.id('class'), t.id('sb'), 77, t.id('adm'))$$,
  $$select (select closed_at is null from public.conversations where id = t.id('c_open'))::text
    || '|' || (select closed_at is not null from public.conversations where id = t.id('c_sci'))::text$$, null, '1|true|true');
select t.xe('M-class_members-08/OT: moving a student who has no chat closes no chat', 'su',
  $$update public.class_members set ended_at = now() where id = t.id('cm_s3');
    insert into public.class_members (student_id, class_id, section_id, roll_number, created_by) values (t.id('s3'), t.id('class'), t.id('sa'), 88, t.id('adm'))$$,
  $$select count(*)::text from public.conversations where closed_at is not null and id::text like '7a700000%' and id <> t.id('c_closed')$$, null, '1|0');
select t.x('M-class_members-08/AT: a teacher cannot trigger it herself', 'tA', $$update public.class_members set ended_at = now() where student_id = t.id('s1')$$, 'E:42501');
select t.x('M-class_members-08/OS: nor a student', 's1', $$update public.class_members set ended_at = now() where student_id = %me%$$, 'E:42501');
select t.x('M-class_members-08/XS: nor another student', 's2', $$update public.class_members set ended_at = now()$$, 'E:42501');
select t.xs('M-class_members-08/SU: nor people who can''t act', t.grp('SU'), $$update public.class_members set ended_at = now()$$, 'E:42501');
select t.x('M-class_members-08/AN: nor signed out', 'anon', $$update public.class_members set ended_at = now()$$, 'E:42501');

select * from finish();
rollback;
