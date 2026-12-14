-- docs/rls-matrix.md section 4: subjects (M-subjects-01 to 06)
-- math: tA tB tNone t_* teach it, tNew directly. sci: tSci teaches it (and tA's assignment for it has ENDED).
-- free: nobody teaches it.
begin;
\ir helpers.sqlinc
select * from no_plan();

-- 01 select -------------------------------------------------------------------------------------------
select t.x('M-subjects-01/AD: admin reads all three', 'adm', $$select 1 from public.subjects where id::text like '7a700000%'$$, '3');
select t.xs('M-subjects-01/AT: a teacher reads the subject she holds a current assignment in (math)', array['tA','tB','tNone','tNew'],
  $$select 1 from public.subjects where id::text like '7a700000%'$$, '1');
select t.x('M-subjects-01/AT: the science teacher reads science only', 'tSci',
  $$select 1 from public.subjects where id = t.id('sci')$$, '1');
select t.x('M-subjects-01/AT: ... and not maths or the free subject', 'tSci',
  $$select 1 from public.subjects where id in (t.id('math'), t.id('free'))$$, '0');
select t.xs('M-subjects-01/OT: nobody teaches free, and tA''s ended science assignment gives her nothing', array['tA','tB','tNone','tNew','tSci'],
  $$select 1 from public.subjects where id = t.id('free')$$, '0');
select t.x('M-subjects-01/OT: tA does not read science', 'tA', $$select 1 from public.subjects where id = t.id('sci')$$, '0');
select t.x('M-subjects-01/OS: s1 reads the two subjects she is taught now', 's1', $$select 1 from public.subjects where id::text like '7a700000%'$$, '2');
select t.x('M-subjects-01/OS: s6 (maths from the new teacher, science from the class) reads both', 's6',
  $$select 1 from public.subjects where id::text like '7a700000%'$$, '2');
select t.x('M-subjects-01/XS: s3 is taught maths only (tNone), so no science and no free', 's3',
  $$select 1 from public.subjects where id in (t.id('sci'), t.id('free'))$$, '0');
select t.x('M-subjects-01/XS: s2 does not read the free subject', 's2', $$select 1 from public.subjects where id = t.id('free')$$, '0');
select t.xs('M-subjects-01/SU: people who can''t act read none', t.grp('SU'), $$select 1 from public.subjects where id::text like '7a700000%'$$, '0');
select t.x('M-subjects-01/AN: refused', 'anon', $$select 1 from public.subjects$$, 'E:42501');

-- 02 insert -------------------------------------------------------------------------------------------
select t.xe('M-subjects-02/AD: admin adds a subject', 'adm',
  $$insert into public.subjects (name) values ('Tap History')$$,
  $$select count(*)::text from public.subjects where name = 'Tap History'$$, null, '1|1');
select t.x('M-subjects-02/AT: refused', 'tA', $$insert into public.subjects (name) values ('Tap History')$$, 'E:42501');
select t.x('M-subjects-02/OT: refused', 'tNone', $$insert into public.subjects (name) values ('Tap History')$$, 'E:42501');
select t.x('M-subjects-02/OS: refused', 's1', $$insert into public.subjects (name) values ('Tap History')$$, 'E:42501');
select t.x('M-subjects-02/XS: refused', 's2', $$insert into public.subjects (name) values ('Tap History')$$, 'E:42501');
select t.xs('M-subjects-02/SU: refused', t.grp('SU'), $$insert into public.subjects (name) values ('Tap History')$$, 'E:42501');
select t.x('M-subjects-02/AN: refused', 'anon', $$insert into public.subjects (name) values ('Tap History')$$, 'E:42501');

-- 03 update -------------------------------------------------------------------------------------------
select t.xe('M-subjects-03/AD: admin renames a subject', 'adm',
  $$update public.subjects set name = 'Tap Renamed' where id = t.id('math')$$,
  $$select name from public.subjects where id = t.id('math')$$, null, '1|Tap Renamed');
select t.z('M-subjects-03/AT: the teacher of the subject changes nothing', 'tA',
  $$update public.subjects set name = 'Hacked' where id = t.id('math')$$, t.snap('public.subjects'));
select t.z('M-subjects-03/OT: another teacher changes nothing', 'tSci', $$update public.subjects set name = 'Hacked'$$, t.snap('public.subjects'));
select t.z('M-subjects-03/OS: a student taught the subject changes nothing', 's1',
  $$update public.subjects set name = 'Hacked'$$, t.snap('public.subjects'));
select t.z('M-subjects-03/XS: another student changes nothing', 's3', $$update public.subjects set name = 'Hacked'$$, t.snap('public.subjects'));
select t.zs('M-subjects-03/SU: people who can''t act change nothing', t.grp('SU'), $$update public.subjects set name = 'Hacked'$$, t.snap('public.subjects'));
select t.x('M-subjects-03/AN: refused', 'anon', $$update public.subjects set name = 'Hacked'$$, 'E:42501');

-- 04 delete -------------------------------------------------------------------------------------------
select t.x('M-subjects-04/AD: no delete', 'adm', $$delete from public.subjects where id = t.id('free')$$, 'E:42501');
select t.x('M-subjects-04/AT: no delete', 'tA', $$delete from public.subjects where id = t.id('math')$$, 'E:42501');
select t.x('M-subjects-04/OT: no delete', 'tSci', $$delete from public.subjects$$, 'E:42501');
select t.x('M-subjects-04/OS: no delete', 's1', $$delete from public.subjects$$, 'E:42501');
select t.x('M-subjects-04/XS: no delete', 's2', $$delete from public.subjects$$, 'E:42501');
select t.xs('M-subjects-04/SU: no delete', t.grp('SU'), $$delete from public.subjects$$, 'E:42501');
select t.x('M-subjects-04/AN: no delete', 'anon', $$delete from public.subjects$$, 'E:42501');

-- 05 columns ------------------------------------------------------------------------------------------
select t.xe('M-subjects-05/AD: admin sets archived_at on a free subject', 'adm',
  $$update public.subjects set archived_at = now() where id = t.id('free')$$,
  $$select (archived_at is not null)::text from public.subjects where id = t.id('free')$$, null, '1|true');
select t.x('M-subjects-05/AD: id cannot change', 'adm', $$update public.subjects set id = gen_random_uuid() where id = t.id('free')$$, 'E:42501');
select t.x('M-subjects-05/AD: created_at cannot change', 'adm', $$update public.subjects set created_at = now() where id = t.id('free')$$, 'E:42501');
select t.x('M-subjects-05/AT: teacher gets zero rows changing archived_at', 'tA', $$update public.subjects set archived_at = now() where id = t.id('math')$$, '0');
select t.x('M-subjects-05/OT: zero rows', 'tSci', $$update public.subjects set archived_at = now() where id = t.id('sci')$$, '0');
select t.x('M-subjects-05/OS: zero rows', 's1', $$update public.subjects set archived_at = now() where id = t.id('math')$$, '0');
select t.x('M-subjects-05/XS: zero rows', 's2', $$update public.subjects set archived_at = now() where id = t.id('math')$$, '0');
select t.xs('M-subjects-05/SU: zero rows', t.grp('SU'), $$update public.subjects set archived_at = now()$$, '0');
select t.x('M-subjects-05/AN: refused', 'anon', $$update public.subjects set archived_at = now()$$, 'E:42501');

-- 06 archive ------------------------------------------------------------------------------------------
select t.x('M-subjects-06/AD: archiving a subject with current assignments is refused (in_use)', 'adm',
  $$update public.subjects set archived_at = now() where id = t.id('math')$$, 'E:P0001:in_use');
select t.x('M-subjects-06/AD: ... also science', 'adm', $$update public.subjects set archived_at = now() where id = t.id('sci')$$, 'E:P0001:in_use');
select t.xe('M-subjects-06/AD: a subject nobody teaches can be archived', 'adm',
  $$update public.subjects set archived_at = now() where id = t.id('free')$$,
  $$select (archived_at is not null)::text from public.subjects where id = t.id('free')$$, null, '1|true');
select t.x('M-subjects-06/AT: a teacher cannot archive', 'tA', $$update public.subjects set archived_at = now() where id = t.id('math')$$, '0');
select t.x('M-subjects-06/OT: zero rows', 'tSci', $$update public.subjects set archived_at = now() where id = t.id('math')$$, '0');
select t.x('M-subjects-06/OS: zero rows', 's1', $$update public.subjects set archived_at = now() where id = t.id('sci')$$, '0');
select t.x('M-subjects-06/XS: zero rows', 's2', $$update public.subjects set archived_at = now() where id = t.id('free')$$, '0');
select t.xs('M-subjects-06/SU: zero rows', t.grp('SU'), $$update public.subjects set archived_at = now() where id = t.id('free')$$, '0');
select t.x('M-subjects-06/AN: refused', 'anon', $$update public.subjects set archived_at = now() where id = t.id('free')$$, 'E:42501');

select * from finish();
rollback;
