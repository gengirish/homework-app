-- docs/rls-matrix.md section 4: sections (M-sections-01 to 06)
-- sa: tA (class assignment), tB, tSci, tNew (direct, for s6), s1 s2 s6 and three can't-act students are in it.
-- sb: tNone's section assignment; s3 is in it; s1 has an ENDED stay in it. sc2: empty section of class2.
begin;
\ir helpers.sqlinc
select * from no_plan();

-- 01 select -------------------------------------------------------------------------------------------
select t.x('M-sections-01/AD: admin reads all three', 'adm', $$select 1 from public.sections where id::text like '7a700000%'$$, '3');
select t.xs('M-sections-01/AT: assigned to the section (whole class, section, or directly to a student in it)', array['tA','tB','tSci','tNew'],
  $$select 1 from public.sections where id = t.id('sa')$$, '1');
select t.x('M-sections-01/AT: tNone is assigned to sb only', 'tNone', $$select 1 from public.sections where id = t.id('sb')$$, '1');
select t.xs('M-sections-01/OT: a teacher of sa does not read sb or sc2', array['tA','tB','tSci','tNew'],
  $$select 1 from public.sections where id in (t.id('sb'), t.id('sc2'))$$, '0');
select t.x('M-sections-01/OT: tNone does not read sa or sc2', 'tNone',
  $$select 1 from public.sections where id in (t.id('sa'), t.id('sc2'))$$, '0');
select t.x('M-sections-01/OT: tA read only her own section in total', 'tA', $$select 1 from public.sections where id::text like '7a700000%'$$, '1');
select t.xs('M-sections-01/OS: students read the section they are in now', array['s1','s2','s6'],
  $$select 1 from public.sections where id = t.id('sa')$$, '1');
select t.x('M-sections-01/OS: s1''s ended stay in sb gives her no access to sb', 's1',
  $$select 1 from public.sections where id = t.id('sb')$$, '0');
select t.x('M-sections-01/OS: s3 reads sb', 's3', $$select 1 from public.sections where id = t.id('sb')$$, '1');
select t.xs('M-sections-01/XS: students not in a section read nothing of it', array['s1','s2','s6'],
  $$select 1 from public.sections where id in (t.id('sc2'))$$, '0');
select t.x('M-sections-01/XS: a student of sb does not read sa', 's3', $$select 1 from public.sections where id = t.id('sa')$$, '0');
select t.xs('M-sections-01/SU: people who can''t act read none', t.grp('SU'), $$select 1 from public.sections where id::text like '7a700000%'$$, '0');
select t.x('M-sections-01/AN: refused', 'anon', $$select 1 from public.sections$$, 'E:42501');

-- 02 insert -------------------------------------------------------------------------------------------
select t.xe('M-sections-02/AD: admin adds a section', 'adm',
  $$insert into public.sections (class_id, name) values (t.id('class2'), 'TapNew')$$,
  $$select count(*)::text from public.sections where name = 'TapNew'$$, null, '1|1');
select t.x('M-sections-02/AT: refused', 'tA', $$insert into public.sections (class_id, name) values (t.id('class'), 'TapNew')$$, 'E:42501');
select t.x('M-sections-02/OT: refused', 'tNone', $$insert into public.sections (class_id, name) values (t.id('class'), 'TapNew')$$, 'E:42501');
select t.x('M-sections-02/OS: refused', 's1', $$insert into public.sections (class_id, name) values (t.id('class'), 'TapNew')$$, 'E:42501');
select t.x('M-sections-02/XS: refused', 's2', $$insert into public.sections (class_id, name) values (t.id('class'), 'TapNew')$$, 'E:42501');
select t.xs('M-sections-02/SU: refused', t.grp('SU'), $$insert into public.sections (class_id, name) values (t.id('class'), 'TapNew')$$, 'E:42501');
select t.x('M-sections-02/AN: refused', 'anon', $$insert into public.sections (class_id, name) values (t.id('class'), 'TapNew')$$, 'E:42501');

-- 03 update -------------------------------------------------------------------------------------------
select t.xe('M-sections-03/AD: admin renames a section', 'adm',
  $$update public.sections set name = 'TapRenamed' where id = t.id('sa')$$,
  $$select name from public.sections where id = t.id('sa')$$, null, '1|TapRenamed');
select t.z('M-sections-03/AT: the assigned teacher changes nothing', 'tA',
  $$update public.sections set name = 'Hacked' where id = t.id('sa')$$, t.snap('public.sections'));
select t.z('M-sections-03/OT: another teacher changes nothing', 'tNone', $$update public.sections set name = 'Hacked'$$, t.snap('public.sections'));
select t.z('M-sections-03/OS: a member changes nothing', 's1', $$update public.sections set name = 'Hacked' where id = t.id('sa')$$, t.snap('public.sections'));
select t.z('M-sections-03/XS: another student changes nothing', 's3', $$update public.sections set name = 'Hacked'$$, t.snap('public.sections'));
select t.zs('M-sections-03/SU: people who can''t act change nothing', t.grp('SU'), $$update public.sections set name = 'Hacked'$$, t.snap('public.sections'));
select t.x('M-sections-03/AN: refused', 'anon', $$update public.sections set name = 'Hacked'$$, 'E:42501');

-- 04 delete -------------------------------------------------------------------------------------------
select t.x('M-sections-04/AD: no delete', 'adm', $$delete from public.sections where id = t.id('sc2')$$, 'E:42501');
select t.x('M-sections-04/AT: no delete', 'tA', $$delete from public.sections where id = t.id('sa')$$, 'E:42501');
select t.x('M-sections-04/OT: no delete', 'tNone', $$delete from public.sections$$, 'E:42501');
select t.x('M-sections-04/OS: no delete', 's1', $$delete from public.sections$$, 'E:42501');
select t.x('M-sections-04/XS: no delete', 's2', $$delete from public.sections$$, 'E:42501');
select t.xs('M-sections-04/SU: no delete', t.grp('SU'), $$delete from public.sections$$, 'E:42501');
select t.x('M-sections-04/AN: no delete', 'anon', $$delete from public.sections$$, 'E:42501');

-- 05 columns ------------------------------------------------------------------------------------------
select t.xe('M-sections-05/AD: admin sets archived_at on an empty section', 'adm',
  $$update public.sections set archived_at = now() where id = t.id('sc2')$$,
  $$select (archived_at is not null)::text from public.sections where id = t.id('sc2')$$, null, '1|true');
select t.x('M-sections-05/AD: class_id is fixed once set', 'adm', $$update public.sections set class_id = t.id('class2') where id = t.id('sa')$$, 'E:42501');
select t.x('M-sections-05/AD: id cannot change', 'adm', $$update public.sections set id = gen_random_uuid() where id = t.id('sc2')$$, 'E:42501');
select t.x('M-sections-05/AT: zero rows for archived_at', 'tA', $$update public.sections set archived_at = now() where id = t.id('sa')$$, '0');
select t.x('M-sections-05/OT: zero rows for archived_at', 'tNone', $$update public.sections set archived_at = now() where id = t.id('sb')$$, '0');
select t.x('M-sections-05/OS: zero rows', 's1', $$update public.sections set archived_at = now() where id = t.id('sa')$$, '0');
select t.x('M-sections-05/XS: zero rows', 's3', $$update public.sections set archived_at = now() where id = t.id('sa')$$, '0');
select t.xs('M-sections-05/SU: zero rows', t.grp('SU'), $$update public.sections set archived_at = now()$$, '0');
select t.x('M-sections-05/AN: refused', 'anon', $$update public.sections set archived_at = now()$$, 'E:42501');

-- 06 archive ------------------------------------------------------------------------------------------
select t.x('M-sections-06/AD: archiving a section with current members is refused (in_use)', 'adm',
  $$update public.sections set archived_at = now() where id = t.id('sa')$$, 'E:P0001:in_use');
select t.x('M-sections-06/AD: archiving a section with only an assignment is refused (in_use)', 'adm',
  $$update public.sections set archived_at = now() where id = t.id('sb')$$, 'E:P0001:in_use');
select t.xe('M-sections-06/AD: an unused section can be archived', 'adm',
  $$update public.sections set archived_at = now() where id = t.id('sc2')$$,
  $$select (archived_at is not null)::text from public.sections where id = t.id('sc2')$$, null, '1|true');
select t.x('M-sections-06/AT: a teacher cannot archive', 'tA', $$update public.sections set archived_at = now() where id = t.id('sa')$$, '0');
select t.x('M-sections-06/OT: zero rows', 'tNone', $$update public.sections set archived_at = now() where id = t.id('sa')$$, '0');
select t.x('M-sections-06/OS: zero rows', 's1', $$update public.sections set archived_at = now() where id = t.id('sa')$$, '0');
select t.x('M-sections-06/XS: zero rows', 's2', $$update public.sections set archived_at = now() where id = t.id('sc2')$$, '0');
select t.xs('M-sections-06/SU: zero rows', t.grp('SU'), $$update public.sections set archived_at = now() where id = t.id('sc2')$$, '0');
select t.x('M-sections-06/AN: refused', 'anon', $$update public.sections set archived_at = now() where id = t.id('sc2')$$, 'E:42501');

select * from finish();
rollback;
