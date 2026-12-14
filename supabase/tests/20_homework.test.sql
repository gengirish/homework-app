-- docs/rls-matrix.md section 4: homework (M-homework-01 to 08)
-- 8 fixture rows: published hw_pub (tA; recipients s1 s2 s6(tNew) st_susp st_deact st_temp), hw_pub2 (tA; s1 s2),
-- hw_other (tB; s2), hw_sci (tSci; s1 s2); draft hw_draft (tA); drafts hw_susp hw_deact hw_temp (the can't-act teachers).
begin;
\ir helpers.sqlinc
select * from no_plan();

-- 01 select -------------------------------------------------------------------------------------------
select t.x('M-homework-01/AD: admin reads all eight', 'adm', $$select 1 from public.homework where id::text like '7a700000%'$$, '8');
select t.x('M-homework-01/AT: the author reads her three (two published, one draft)', 'tA', $$select 1 from public.homework where id::text like '7a700000%'$$, '3');
select t.x('M-homework-01/AT: the responsible teacher who is not the author reads the homework of her recipient', 'tNew',
  $$select 1 from public.homework where id::text like '7a700000%'$$, '1');
select t.x('M-homework-01/AT: ... that is hw_pub', 'tNew', $$select 1 from public.homework where id = t.id('hw_pub')$$, '1');
select t.x('M-homework-01/AT: tB reads his own', 'tB', $$select 1 from public.homework where id::text like '7a700000%'$$, '1');
select t.x('M-homework-01/AT: tSci reads hers', 'tSci', $$select 1 from public.homework where id::text like '7a700000%'$$, '1');
select t.x('M-homework-01/OT: the other maths teacher, responsible for nobody of tA''s homework, reads none of it (M-publish-03)', 'tB',
  $$select 1 from public.homework where id in (t.id('hw_pub'), t.id('hw_pub2'), t.id('hw_draft'))$$, '0');
select t.x('M-homework-01/OT: the science teacher of the same students reads none of it', 'tSci',
  $$select 1 from public.homework where id in (t.id('hw_pub'), t.id('hw_pub2'), t.id('hw_draft'))$$, '0');
select t.x('M-homework-01/OT: a teacher who teaches the students nothing reads none', 'tNone', $$select 1 from public.homework where id::text like '7a700000%'$$, '0');
select t.x('M-homework-01/OT: tA does not read tB''s or tSci''s homework', 'tA', $$select 1 from public.homework where id in (t.id('hw_other'), t.id('hw_sci'))$$, '0');
select t.x('M-homework-01/OT: the author keeps reading homework whose student moved away (the old teacher of s6)', 'tA',
  $$select 1 from public.homework where id = t.id('hw_pub')$$, '1');
select t.x('M-homework-01/OS: s1 reads the three published homeworks she was given, no draft (M-publish-01)', 's1',
  $$select 1 from public.homework where id::text like '7a700000%'$$, '3');
select t.x('M-homework-01/OS: s2 reads four', 's2', $$select 1 from public.homework where id::text like '7a700000%'$$, '4');
select t.x('M-homework-01/OS: s6 reads hw_pub only', 's6', $$select 1 from public.homework where id::text like '7a700000%'$$, '1');
select t.x('M-homework-01/XS: s3 was given nothing', 's3', $$select 1 from public.homework where id::text like '7a700000%'$$, '0');
select t.x('M-homework-01/XS: s1 does not read tB''s homework given to s2', 's1', $$select 1 from public.homework where id = t.id('hw_other')$$, '0');
select t.x('M-homework-01/XS: nor a draft that targets her (M-publish-01)', 's1', $$select 1 from public.homework where id = t.id('hw_draft')$$, '0');
select t.xs('M-homework-01/SU: people who can''t act read none, not even their own draft or the homework given to them', t.grp('SU'),
  $$select 1 from public.homework where id::text like '7a700000%'$$, '0');
select t.x('M-homework-01/AN: refused', 'anon', $$select 1 from public.homework$$, 'E:42501');

-- 02 insert -------------------------------------------------------------------------------------------
select t.xe('M-homework-02/AT: a teacher adds her own draft in a subject she teaches', 'tA',
  $$insert into public.homework (teacher_id, subject_id, title, instructions, deadline, max_marks) values (%me%, t.id('math'), 'Tap new', 'x', now() + interval '3 days', 10)$$,
  $$select count(*)::text from public.homework where title = 'Tap new' and status = 'draft'$$, null, '1|1');
select t.x('M-homework-02/AT: teacher_id defaults to herself', 'tA',
  $$insert into public.homework (subject_id, title) values (t.id('math'), 'Tap new')$$, '1');
select t.x('M-homework-02/AT: not in a subject she does not teach now (ended assignment)', 'tA',
  $$insert into public.homework (teacher_id, subject_id, title) values (%me%, t.id('sci'), 'Tap new')$$, 'E:42501');
select t.x('M-homework-02/AT: not for another teacher', 'tA',
  $$insert into public.homework (teacher_id, subject_id, title) values (t.id('tB'), t.id('math'), 'Tap new')$$, 'E:42501');
select t.x('M-homework-02/AT: not already published', 'tA',
  $$insert into public.homework (teacher_id, subject_id, title, status) values (%me%, t.id('math'), 'Tap new', 'published')$$, 'E:42501');
select t.x('M-homework-02/AT: no pdf_path directly', 'tA',
  $$insert into public.homework (teacher_id, subject_id, title, pdf_path) values (%me%, t.id('math'), 'Tap new', 'x/y.pdf')$$, 'E:42501');
select t.x('M-homework-02/AT: no pdf_size directly', 'tA',
  $$insert into public.homework (teacher_id, subject_id, title, pdf_size) values (%me%, t.id('math'), 'Tap new', 5)$$, 'E:42501');
select t.x('M-homework-02/AT: no published_at directly', 'tA',
  $$insert into public.homework (teacher_id, subject_id, title, published_at) values (%me%, t.id('math'), 'Tap new', now())$$, 'E:42501');
select t.x('M-homework-02/AT: a title outside its check gives 23514 (M-refusal-12)', 'tA',
  $$insert into public.homework (teacher_id, subject_id, title) values (%me%, t.id('math'), '')$$, 'E:23514');
select t.x('M-homework-02/AD: an admin cannot add homework', 'adm',
  $$insert into public.homework (teacher_id, subject_id, title) values (t.id('tA'), t.id('math'), 'Tap new')$$, 'E:42501');
select t.x('M-homework-02/OT: the science teacher cannot add maths homework', 'tSci',
  $$insert into public.homework (teacher_id, subject_id, title) values (%me%, t.id('math'), 'Tap new')$$, 'E:42501');
select t.x('M-homework-02/OT: tNone cannot add it in tA''s name', 'tNone',
  $$insert into public.homework (teacher_id, subject_id, title) values (t.id('tA'), t.id('math'), 'Tap new')$$, 'E:42501');
select t.x('M-homework-02/OS: a student cannot', 's1', $$insert into public.homework (teacher_id, subject_id, title) values (%me%, t.id('math'), 'Tap new')$$, 'E:42501');
select t.x('M-homework-02/XS: a student cannot', 's2', $$insert into public.homework (teacher_id, subject_id, title) values (t.id('tA'), t.id('math'), 'Tap new')$$, 'E:42501');
select t.xs('M-homework-02/SU: people who can''t act cannot, a teacher who teaches the subject included', t.grp('SU'),
  $$insert into public.homework (teacher_id, subject_id, title) values (%me%, t.id('math'), 'Tap new')$$, 'E:42501');
select t.x('M-homework-02/AN: refused', 'anon', $$insert into public.homework (teacher_id, subject_id, title) values (t.id('tA'), t.id('math'), 'Tap new')$$, 'E:42501');

-- 03 update -------------------------------------------------------------------------------------------
select t.xe('M-homework-03/AT: the author edits her draft', 'tA',
  $$update public.homework set title = 'Tap edited', instructions = 'new', deadline = now() + interval '9 days', max_marks = 20 where id = t.id('hw_draft')$$,
  $$select title || '/' || max_marks::text from public.homework where id = t.id('hw_draft')$$, null, '1|Tap edited/20.00');
select t.x('M-homework-03/AT: she cannot move it to a subject she does not teach (the row after the change must pass)', 'tA',
  $$update public.homework set subject_id = t.id('sci') where id = t.id('hw_draft')$$, 'E:42501');
select t.z('M-homework-03/AT: published homework cannot be edited by its author: zero rows, unchanged (M-homework-06)', 'tA',
  $$update public.homework set title = 'Hacked' where id = t.id('hw_pub')$$, t.snap('public.homework'));
select t.z('M-homework-03/AT: the responsible teacher who is not the author cannot edit it (M-homework-07)', 'tNew',
  $$update public.homework set title = 'Hacked' where id = t.id('hw_pub')$$, t.snap('public.homework'));
select t.z('M-homework-03/AD: an admin edits nothing, drafts included', 'adm',
  $$update public.homework set title = 'Hacked' where id = t.id('hw_draft')$$, t.snap('public.homework'));
select t.z('M-homework-03/AD: ... nor published', 'adm', $$update public.homework set title = 'Hacked' where id = t.id('hw_pub')$$, t.snap('public.homework'));
select t.z('M-homework-03/OT: another teacher does not edit tA''s draft', 'tB', $$update public.homework set title = 'Hacked' where id = t.id('hw_draft')$$, t.snap('public.homework'));
select t.z('M-homework-03/OT: tNone edits nothing', 'tNone', $$update public.homework set title = 'Hacked'$$, t.snap('public.homework'));
select t.z('M-homework-03/OS: a recipient edits nothing', 's1', $$update public.homework set title = 'Hacked'$$, t.snap('public.homework'));
select t.z('M-homework-03/XS: another student edits nothing', 's3', $$update public.homework set title = 'Hacked'$$, t.snap('public.homework'));
select t.zs('M-homework-03/SU: people who can''t act edit nothing, not even their own draft', t.grp('SU'),
  $$update public.homework set title = 'Hacked'$$, t.snap('public.homework'));
select t.x('M-homework-03/AN: refused', 'anon', $$update public.homework set title = 'Hacked'$$, 'E:42501');

-- 04 delete -------------------------------------------------------------------------------------------
select t.xe('M-homework-04/AT: the author deletes her draft', 'tA',
  $$delete from public.homework where id = t.id('hw_draft')$$,
  $$select count(*)::text from public.homework where id = t.id('hw_draft')$$, null, '1|0');
select t.z('M-homework-04/AT: published homework cannot be deleted (M-homework-06): zero rows', 'tA',
  $$delete from public.homework where id = t.id('hw_pub')$$, t.snap('public.homework'));
select t.z('M-homework-04/AT: the non-author responsible teacher cannot delete it', 'tNew', $$delete from public.homework where id = t.id('hw_pub')$$, t.snap('public.homework'));
select t.z('M-homework-04/AD: an admin deletes nothing', 'adm', $$delete from public.homework where id = t.id('hw_draft')$$, t.snap('public.homework'));
select t.z('M-homework-04/OT: another teacher deletes nothing', 'tB', $$delete from public.homework where id = t.id('hw_draft')$$, t.snap('public.homework'));
select t.z('M-homework-04/OS: a student deletes nothing', 's1', $$delete from public.homework$$, t.snap('public.homework'));
select t.z('M-homework-04/XS: a student deletes nothing', 's2', $$delete from public.homework$$, t.snap('public.homework'));
select t.zs('M-homework-04/SU: people who can''t act delete nothing', t.grp('SU'), $$delete from public.homework$$, t.snap('public.homework'));
select t.x('M-homework-04/AN: refused', 'anon', $$delete from public.homework$$, 'E:42501');

-- 05 columns only the functions may write -------------------------------------------------------------
select t.x('M-homework-05/AT: pdf_path only through attach_homework_pdf', 'tA', $$update public.homework set pdf_path = 'a/b.pdf' where id = t.id('hw_draft')$$, 'E:42501');
select t.x('M-homework-05/AT: pdf_size likewise', 'tA', $$update public.homework set pdf_size = 5 where id = t.id('hw_draft')$$, 'E:42501');
select t.x('M-homework-05/AT: status only through publish_homework', 'tA', $$update public.homework set status = 'published' where id = t.id('hw_draft')$$, 'E:42501');
select t.x('M-homework-05/AT: published_at likewise', 'tA', $$update public.homework set published_at = now() where id = t.id('hw_draft')$$, 'E:42501');
select t.x('M-homework-05/AT: teacher_id never changes', 'tA', $$update public.homework set teacher_id = t.id('tB') where id = t.id('hw_draft')$$, 'E:42501');
select t.x('M-homework-05/AD: an admin cannot set status', 'adm', $$update public.homework set status = 'draft' where id = t.id('hw_pub')$$, 'E:42501');
select t.x('M-homework-05/AD: nor teacher_id', 'adm', $$update public.homework set teacher_id = t.id('tB') where id = t.id('hw_pub')$$, 'E:42501');
select t.x('M-homework-05/OT: another teacher cannot', 'tB', $$update public.homework set pdf_path = 'a/b.pdf' where id = t.id('hw_draft')$$, 'E:42501');
select t.x('M-homework-05/OS: a student cannot', 's1', $$update public.homework set status = 'draft' where id = t.id('hw_pub')$$, 'E:42501');
select t.x('M-homework-05/XS: a student cannot', 's2', $$update public.homework set pdf_path = null where id = t.id('hw_pub')$$, 'E:42501');
select t.xs('M-homework-05/SU: people who can''t act cannot', t.grp('SU'), $$update public.homework set status = 'draft'$$, 'E:42501');
select t.x('M-homework-05/AN: refused', 'anon', $$update public.homework set status = 'draft'$$, 'E:42501');

-- 06 published: nothing changes, by anyone ----------------------------------------------------------------
select t.x('M-homework-06/AD: not even the secret-key role may change a published row', 'service',
  $$update public.homework set title = 'Hacked' where id = t.id('hw_pub')$$, 'E:42501');
select t.x('M-homework-06/AD: nor delete it', 'service', $$delete from public.homework where id = t.id('hw_pub')$$, 'E:42501');
select t.z('M-homework-06/AT: the author, zero rows', 'tA', $$update public.homework set max_marks = 99 where id = t.id('hw_pub2')$$, t.snap('public.homework'));
select t.z('M-homework-06/OT: another teacher, zero rows', 'tB', $$update public.homework set max_marks = 99 where id = t.id('hw_pub')$$, t.snap('public.homework'));
select t.z('M-homework-06/OS: a recipient, zero rows', 's1', $$update public.homework set max_marks = 99 where id = t.id('hw_pub')$$, t.snap('public.homework'));
select t.z('M-homework-06/XS: another student, zero rows', 's3', $$update public.homework set max_marks = 99 where id = t.id('hw_pub')$$, t.snap('public.homework'));
select t.zs('M-homework-06/SU: people who can''t act, zero rows', t.grp('SU'), $$delete from public.homework where id = t.id('hw_pub')$$, t.snap('public.homework'));
select t.x('M-homework-06/AN: refused', 'anon', $$delete from public.homework where id = t.id('hw_pub')$$, 'E:42501');

-- 07 a responsible non-author reads but never changes ------------------------------------------------------
select t.x('M-homework-07/AT: the new teacher of s6 reads the row', 'tNew', $$select title from public.homework where id = t.id('hw_pub')$$, '1');
select t.z('M-homework-07/AT: ... and cannot change it', 'tNew', $$update public.homework set instructions = 'x' where id = t.id('hw_pub')$$, t.snap('public.homework'));
select t.x('M-homework-07/AD: the admin reads it', 'adm', $$select 1 from public.homework where id = t.id('hw_pub')$$, '1');
select t.x('M-homework-07/OT: a maths teacher responsible for nobody reads nothing', 'tB', $$select 1 from public.homework where id = t.id('hw_pub')$$, '0');
select t.x('M-homework-07/OS: the student reads it', 's6', $$select 1 from public.homework where id = t.id('hw_pub')$$, '1');
select t.x('M-homework-07/XS: another student does not', 's3', $$select 1 from public.homework where id = t.id('hw_pub')$$, '0');
select t.xs('M-homework-07/SU: people who can''t act do not', t.grp('SU'), $$select 1 from public.homework where id = t.id('hw_pub')$$, '0');
select t.x('M-homework-07/AN: refused', 'anon', $$select 1 from public.homework where id = t.id('hw_pub')$$, 'E:42501');

-- 08 moving homework changes the recipient, not the homework ----------------------------------------------
select t.x('M-homework-08/AD: homework.teacher_id is still the author while s6''s copy belongs to the new teacher', 'adm',
  $$select 1 from public.homework h join public.homework_recipients r on r.homework_id = h.id
    where h.id = t.id('hw_pub') and h.teacher_id = t.id('tA') and r.student_id = t.id('s6') and r.teacher_id = t.id('tNew')$$, '1');
select t.x('M-homework-08/AT: the old author still reads the row, the new teacher reads it too', 'tNew',
  $$select 1 from public.homework h where h.id = t.id('hw_pub') and h.teacher_id = t.id('tA')$$, '1');
select t.x('M-homework-08/OT: tB sees neither', 'tB',
  $$select 1 from public.homework h where h.id = t.id('hw_pub')$$, '0');
select t.x('M-homework-08/OS: s6 reads the row that names the old teacher as author', 's6',
  $$select 1 from public.homework h where h.id = t.id('hw_pub') and h.teacher_id = t.id('tA')$$, '1');
select t.x('M-homework-08/XS: s3 does not', 's3', $$select 1 from public.homework h where h.id = t.id('hw_pub')$$, '0');
select t.xs('M-homework-08/SU: nobody who can''t act', t.grp('SU'), $$select 1 from public.homework h where h.id = t.id('hw_pub')$$, '0');
select t.x('M-homework-08/AN: refused', 'anon', $$select 1 from public.homework h where h.id = t.id('hw_pub')$$, 'E:42501');

select * from finish();
rollback;
