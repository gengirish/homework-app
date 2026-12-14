-- docs/rls-matrix.md section 4: submission_files (M-submission_files-01 to 08)
-- 9 fixture rows: f_s1_v1 (returned v1), f_s1_v2 (submitted), f_s2 (evaluated), f_s6 (submitted, tNew),
-- f_d1 + f_d2 (s1's DRAFT on hw_pub2), and one file on each draft of st_susp, st_deact, st_temp.
begin;
\ir helpers.sqlinc
select * from no_plan();

-- 01 select -------------------------------------------------------------------------------------------
select t.x('M-submission_files-01/AD: admin reads all nine, draft files included', 'adm', $$select 1 from public.submission_files where id::text like '7a700000%'$$, '9');
select t.x('M-submission_files-01/AT: tA reads the files of s1''s two versions and of s2, none from a draft (M-submission_files-08)', 'tA',
  $$select 1 from public.submission_files where id::text like '7a700000%'$$, '3');
select t.x('M-submission_files-01/AT: the new teacher reads s6''s file', 'tNew', $$select 1 from public.submission_files where id::text like '7a700000%'$$, '1');
select t.x('M-submission_files-01/AT: tA does not read s1''s draft files', 'tA', $$select 1 from public.submission_files where id in (t.id('f_d1'), t.id('f_d2'))$$, '0');
select t.x('M-submission_files-01/OT: the old teacher no longer reads s6''s file', 'tA', $$select 1 from public.submission_files where id = t.id('f_s6')$$, '0');
select t.xs('M-submission_files-01/OT: tB, tSci, tNone read none', array['tB','tSci','tNone'], $$select 1 from public.submission_files where id::text like '7a700000%'$$, '0');
select t.x('M-submission_files-01/OS: s1 reads her four files, her draft files too', 's1', $$select 1 from public.submission_files where id::text like '7a700000%'$$, '4');
select t.x('M-submission_files-01/OS: s2 reads her one', 's2', $$select 1 from public.submission_files where id::text like '7a700000%'$$, '1');
select t.x('M-submission_files-01/XS: s2 reads none of s1''s', 's2', $$select 1 from public.submission_files where submission_id in (t.id('sub_s1_v1'), t.id('sub_s1_v2'), t.id('sub_s1_d'))$$, '0');
select t.x('M-submission_files-01/XS: s3 reads none', 's3', $$select 1 from public.submission_files where id::text like '7a700000%'$$, '0');
select t.xs('M-submission_files-01/SU: people who can''t act read none, even the files of their own drafts', t.grp('SU'),
  $$select 1 from public.submission_files where id::text like '7a700000%'$$, '0');
select t.x('M-submission_files-01/AN: refused', 'anon', $$select 1 from public.submission_files$$, 'E:42501');

-- 02 insert: only via attach_submission_file [server] ----------------------------------------------------
select t.x('M-submission_files-02/AD: no insert', 'adm',
  $$insert into public.submission_files (submission_id, position, path, mime, size) values (t.id('sub_s1_d'), 3, 'x/y/z.pdf', 'application/pdf', 5)$$, 'E:42501');
select t.x('M-submission_files-02/AT: no insert', 'tA',
  $$insert into public.submission_files (submission_id, position, path, mime, size) values (t.id('sub_s1_d'), 3, 'x/y/z.pdf', 'application/pdf', 5)$$, 'E:42501');
select t.x('M-submission_files-02/OT: no insert', 'tB',
  $$insert into public.submission_files (submission_id, position, path, mime, size) values (t.id('sub_s1_d'), 3, 'x/y/z.pdf', 'application/pdf', 5)$$, 'E:42501');
select t.x('M-submission_files-02/OS: the browser cannot add a row with its own mime and size (M-submission_files-05)', 's1',
  $$insert into public.submission_files (submission_id, position, path, mime, size) values (t.id('sub_s1_d'), 3, 'x/y/z.pdf', 'application/pdf', 5)$$, 'E:42501');
select t.x('M-submission_files-02/XS: no insert', 's2',
  $$insert into public.submission_files (submission_id, position, path, mime, size) values (t.id('sub_s1_d'), 3, 'x/y/z.pdf', 'application/pdf', 5)$$, 'E:42501');
select t.xs('M-submission_files-02/SU: no insert', t.grp('SU'),
  $$insert into public.submission_files (submission_id, position, path, mime, size) values (t.id('sub_s1_d'), 3, 'x/y/z.pdf', 'application/pdf', 5)$$, 'E:42501');
select t.x('M-submission_files-02/AN: no insert', 'anon',
  $$insert into public.submission_files (submission_id, position, path, mime, size) values (t.id('sub_s1_d'), 3, 'x/y/z.pdf', 'application/pdf', 5)$$, 'E:42501');

-- 03 update: owner, draft, position only; admin only through erase_content ------------------------------
select t.xe('M-submission_files-03/OS: the owner reorders a file of her draft', 's1',
  $$update public.submission_files set position = 3 where id = t.id('f_d2')$$,
  $$select position::text from public.submission_files where id = t.id('f_d2')$$, null, '1|3');
select t.z('M-submission_files-03/OS: a file of a submitted version cannot be reordered: zero rows, unchanged (M-submission_files-07)', 's1',
  $$update public.submission_files set position = 3 where id = t.id('f_s1_v2')$$, t.snap('public.submission_files'));
select t.z('M-submission_files-03/OS: nor one of a returned version (M-submit-09)', 's1',
  $$update public.submission_files set position = 3 where id = t.id('f_s1_v1')$$, t.snap('public.submission_files'));
select t.x('M-submission_files-03/OS: path cannot be changed', 's1', $$update public.submission_files set path = 'x/y.pdf' where id = t.id('f_d1')$$, 'E:42501');
select t.x('M-submission_files-03/OS: mime cannot be changed', 's1', $$update public.submission_files set mime = 'image/png' where id = t.id('f_d1')$$, 'E:42501');
select t.x('M-submission_files-03/OS: size cannot be changed', 's1', $$update public.submission_files set size = 1 where id = t.id('f_d1')$$, 'E:42501');
select t.x('M-submission_files-03/OS: erased_at cannot be set by the owner', 's1', $$update public.submission_files set erased_at = now() where id = t.id('f_d1')$$, 'E:42501');
select t.x('M-submission_files-03/OS: submission_id cannot be changed (moving a file to another answer)', 's1', $$update public.submission_files set submission_id = t.id('sub_s1_v2') where id = t.id('f_d1')$$, 'E:42501');
select t.x('M-submission_files-03/AD: an admin cannot set erased_at directly (erase_content does)', 'adm',
  $$update public.submission_files set erased_at = now() where id = t.id('f_s2')$$, 'E:42501');
select t.z('M-submission_files-03/AD: an admin cannot reorder either: zero rows', 'adm',
  $$update public.submission_files set position = 5 where id = t.id('f_s2')$$, t.snap('public.submission_files'));
select t.z('M-submission_files-03/AT: the teacher cannot reorder: zero rows', 'tA',
  $$update public.submission_files set position = 5 where id = t.id('f_s2')$$, t.snap('public.submission_files'));
select t.x('M-submission_files-03/AT: nor touch other columns', 'tA', $$update public.submission_files set mime = 'image/png' where id = t.id('f_s2')$$, 'E:42501');
select t.z('M-submission_files-03/OT: another teacher: zero rows', 'tB', $$update public.submission_files set position = 5$$, t.snap('public.submission_files'));
select t.z('M-submission_files-03/XS: another student cannot reorder s1''s draft files: zero rows', 's2',
  $$update public.submission_files set position = 5 where id = t.id('f_d2')$$, t.snap('public.submission_files'));
select t.zs('M-submission_files-03/SU: a student who can''t act cannot reorder even her own draft file; the others have none', t.grp('SU'),
  $$update public.submission_files set position = 5$$, t.snap('public.submission_files'));
select t.x('M-submission_files-03/AN: refused', 'anon', $$update public.submission_files set position = 5$$, 'E:42501');

-- 04 delete: owner, draft only ----------------------------------------------------------------------------
select t.xe('M-submission_files-04/OS: the owner removes a file of her draft', 's1',
  $$delete from public.submission_files where id = t.id('f_d2')$$,
  $$select count(*)::text from public.submission_files where id = t.id('f_d2')$$, null, '1|0');
select t.z('M-submission_files-04/OS: a file of a submitted version stays (M-submit-03): zero rows', 's1',
  $$delete from public.submission_files where id = t.id('f_s1_v2')$$, t.snap('public.submission_files'));
select t.z('M-submission_files-04/OS: nor one of a returned version', 's1', $$delete from public.submission_files where id = t.id('f_s1_v1')$$, t.snap('public.submission_files'));
select t.z('M-submission_files-04/AD: an admin deletes nothing', 'adm', $$delete from public.submission_files$$, t.snap('public.submission_files'));
select t.z('M-submission_files-04/AT: the teacher deletes nothing', 'tA', $$delete from public.submission_files$$, t.snap('public.submission_files'));
select t.z('M-submission_files-04/OT: another teacher deletes nothing', 'tB', $$delete from public.submission_files$$, t.snap('public.submission_files'));
select t.z('M-submission_files-04/XS: another student cannot delete s1''s draft file', 's2', $$delete from public.submission_files where id = t.id('f_d1')$$, t.snap('public.submission_files'));
select t.zs('M-submission_files-04/SU: people who can''t act delete nothing, a student not her own draft file', t.grp('SU'),
  $$delete from public.submission_files$$, t.snap('public.submission_files'));
select t.x('M-submission_files-04/AN: refused', 'anon', $$delete from public.submission_files$$, 'E:42501');

-- 05 a row exists only after the file check --------------------------------------------------------------
select t.x('M-submission_files-05/OS: even a row that looks valid cannot be inserted by the browser', 's1',
  $$insert into public.submission_files (submission_id, position, path, mime, size) values (t.id('sub_s1_d'), 3, t.id('hw_pub2') || '/' || t.id('s1') || '/1/' || t.id('o_new') || '.pdf', 'application/pdf', 100)$$, 'E:42501');
select t.x('M-submission_files-05/OS: the file check results (mime, size) cannot be rewritten afterwards either', 's1',
  $$update public.submission_files set size = 99 where id = t.id('f_d1')$$, 'E:42501');
select t.x('M-submission_files-05/AD: no insert for an admin', 'adm',
  $$insert into public.submission_files (submission_id, position, path, mime, size) values (t.id('sub_s2'), 2, 'a/b/c.pdf', 'application/pdf', 5)$$, 'E:42501');
select t.x('M-submission_files-05/AT: none for a teacher', 'tA',
  $$insert into public.submission_files (submission_id, position, path, mime, size) values (t.id('sub_s2'), 2, 'a/b/c.pdf', 'application/pdf', 5)$$, 'E:42501');
select t.x('M-submission_files-05/OT: none for another teacher', 'tNone',
  $$insert into public.submission_files (submission_id, position, path, mime, size) values (t.id('sub_s2'), 2, 'a/b/c.pdf', 'application/pdf', 5)$$, 'E:42501');
select t.x('M-submission_files-05/XS: none for another student', 's2',
  $$insert into public.submission_files (submission_id, position, path, mime, size) values (t.id('sub_s2'), 2, 'a/b/c.pdf', 'application/pdf', 5)$$, 'E:42501');
select t.xs('M-submission_files-05/SU: none for people who can''t act', t.grp('SU'),
  $$insert into public.submission_files (submission_id, position, path, mime, size) values (t.id('sub_s2'), 2, 'a/b/c.pdf', 'application/pdf', 5)$$, 'E:42501');
select t.x('M-submission_files-05/AN: none signed out', 'anon',
  $$insert into public.submission_files (submission_id, position, path, mime, size) values (t.id('sub_s2'), 2, 'a/b/c.pdf', 'application/pdf', 5)$$, 'E:42501');

-- 06 no original file name -----------------------------------------------------------------------------
select set_eq($$select column_name::text from information_schema.columns where table_schema = 'public' and table_name = 'submission_files'$$,
  $$values ('id'),('submission_id'),('position'),('path'),('mime'),('size'),('erased_at'),('created_at')$$,
  'M-submission_files-06/AD+AT+OT+OS+XS+SU+AN: the table has exactly these eight columns, no file name');
select t.x('M-submission_files-06/OS: the paths she reads hold ids and an extension only', 's1',
  $$select 1 from public.submission_files where path !~ '^[0-9a-f-]{36}/[0-9a-f-]{36}/[0-9]+/[0-9a-f-]{36}\.(pdf|jpg|jpeg|png)$'$$, '0');
select t.x('M-submission_files-06/AT: the paths the teacher reads hold ids and an extension only', 'tA',
  $$select 1 from public.submission_files where path !~ '^[0-9a-f-]{36}/[0-9a-f-]{36}/[0-9]+/[0-9a-f-]{36}\.(pdf|jpg|jpeg|png)$'$$, '0');
select t.x('M-submission_files-06/AD: the admin sees the same pattern on every row', 'adm',
  $$select 1 from public.submission_files where id::text like '7a700000%' and path !~ '^[0-9a-f-]{36}/[0-9a-f-]{36}/[0-9]+/[0-9a-f-]{36}\.(pdf|jpg|jpeg|png)$'$$, '0');

-- 07 once not a draft nothing changes except by erasure -----------------------------------------------------
select t.z('M-submission_files-07/OS: the owner cannot reorder a submitted file', 's1', $$update public.submission_files set position = 4 where id = t.id('f_s1_v2')$$, t.snap('public.submission_files'));
select t.z('M-submission_files-07/OS: nor remove it', 's1', $$delete from public.submission_files where id = t.id('f_s1_v2')$$, t.snap('public.submission_files'));
select t.z('M-submission_files-07/AD: an admin changes no evaluated file', 'adm', $$delete from public.submission_files where id = t.id('f_s2')$$, t.snap('public.submission_files'));
select t.z('M-submission_files-07/AT: the teacher neither', 'tA', $$update public.submission_files set position = 4 where id = t.id('f_s2')$$, t.snap('public.submission_files'));
select t.z('M-submission_files-07/OT: another teacher neither', 'tB', $$delete from public.submission_files where id = t.id('f_s2')$$, t.snap('public.submission_files'));
select t.z('M-submission_files-07/XS: another student neither', 's2', $$delete from public.submission_files where id = t.id('f_s1_v2')$$, t.snap('public.submission_files'));
select t.zs('M-submission_files-07/SU: people who can''t act neither', t.grp('SU'), $$delete from public.submission_files where id = t.id('f_s1_v2')$$, t.snap('public.submission_files'));
select t.x('M-submission_files-07/AN: signed out', 'anon', $$delete from public.submission_files where id = t.id('f_s1_v2')$$, 'E:42501');

-- 08 the teacher cannot see draft files --------------------------------------------------------------------
select t.x('M-submission_files-08/AT: the responsible teacher reads no draft file', 'tA',
  $$select 1 from public.submission_files where submission_id in (select id from public.submissions where status = 'draft')$$, '0');
select t.x('M-submission_files-08/AD: the admin does', 'adm',
  $$select 1 from public.submission_files where submission_id in (select id from public.submissions where status = 'draft') and id::text like '7a700000%'$$, '5');
select t.x('M-submission_files-08/OT: another teacher does not', 'tB', $$select 1 from public.submission_files where id in (t.id('f_d1'), t.id('f_d2'))$$, '0');
select t.x('M-submission_files-08/OS: the owner does', 's1', $$select 1 from public.submission_files where id in (t.id('f_d1'), t.id('f_d2'))$$, '2');
select t.x('M-submission_files-08/XS: another student does not', 's2', $$select 1 from public.submission_files where id in (t.id('f_d1'), t.id('f_d2'))$$, '0');
select t.xs('M-submission_files-08/SU: nobody who can''t act does', t.grp('SU'), $$select 1 from public.submission_files where id in (t.id('f_d1'), t.id('f_susp'), t.id('f_temp'))$$, '0');
select t.x('M-submission_files-08/AN: refused', 'anon', $$select 1 from public.submission_files where id = t.id('f_d1')$$, 'E:42501');

select * from finish();
rollback;
