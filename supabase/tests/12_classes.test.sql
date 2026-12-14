-- docs/rls-matrix.md section 4: classes (M-classes-01 to 06)
-- Rows: `class` (sections sa, sb; members and assignments exist) and `class2` (nobody in it, nobody assigned).
begin;
\ir helpers.sqlinc
select * from no_plan();

-- 01 select -------------------------------------------------------------------------------------------
select t.x('M-classes-01/AD: admin reads both classes', 'adm', $$select 1 from public.classes where id::text like '7a700000%'$$, '2');
select t.xs('M-classes-01/AT: a teacher with an assignment to the class, to a section of it, or directly to a student in it reads it',
  array['tA','tB','tSci','tNone','tNew'], $$select 1 from public.classes where id = t.id('class')$$, '1');
select t.xs('M-classes-01/OT: a teacher with no assignment there reads class2 (nobody does)', array['tA','tB','tSci','tNone','tNew'],
  $$select 1 from public.classes where id = t.id('class2')$$, '0');
select t.x('M-classes-01/OT: a teacher''s ENDED assignment to the class does not count (tA, ended, still reads through her live one)', 'tA',
  $$select 1 from public.classes where id::text like '7a700000%'$$, '1');
select t.xs('M-classes-01/OS: a student reads the class she is in now', array['s1','s2','s3','s6'],
  $$select 1 from public.classes where id = t.id('class')$$, '1');
select t.x('M-classes-01/OS: ... and no other class', 's1', $$select 1 from public.classes where id = t.id('class2')$$, '0');
select t.xs('M-classes-01/XS: a student who is not in class2 reads nothing of it', array['s2','s3','s6'],
  $$select 1 from public.classes where id = t.id('class2')$$, '0');
select t.xs('M-classes-01/SU: people who can''t act read neither class', t.grp('SU'),
  $$select 1 from public.classes where id::text like '7a700000%'$$, '0');
select t.x('M-classes-01/AN: signed out refused', 'anon', $$select 1 from public.classes$$, 'E:42501');

-- 02 insert -------------------------------------------------------------------------------------------
select t.xe('M-classes-02/AD: admin adds a class', 'adm',
  $$insert into public.classes (name, academic_year) values ('Tap New Class', '2098-99')$$,
  $$select count(*)::text from public.classes where name = 'Tap New Class'$$, null, '1|1');
select t.x('M-classes-02/AT: a teacher cannot add a class (insert is granted, the row is refused)', 'tA',
  $$insert into public.classes (name, academic_year) values ('Tap New Class', '2098-99')$$, 'E:42501');
select t.x('M-classes-02/OT: refused', 'tNone', $$insert into public.classes (name, academic_year) values ('Tap New Class', '2098-99')$$, 'E:42501');
select t.x('M-classes-02/OS: refused', 's1', $$insert into public.classes (name, academic_year) values ('Tap New Class', '2098-99')$$, 'E:42501');
select t.x('M-classes-02/XS: refused', 's2', $$insert into public.classes (name, academic_year) values ('Tap New Class', '2098-99')$$, 'E:42501');
select t.xs('M-classes-02/SU: refused', t.grp('SU'), $$insert into public.classes (name, academic_year) values ('Tap New Class', '2098-99')$$, 'E:42501');
select t.x('M-classes-02/AN: refused', 'anon', $$insert into public.classes (name, academic_year) values ('Tap New Class', '2098-99')$$, 'E:42501');
select t.x('M-classes-02/AD: a bad academic_year gives 23514', 'adm',
  $$insert into public.classes (name, academic_year) values ('Tap Bad', 'year')$$, 'E:23514');

-- 03 update -------------------------------------------------------------------------------------------
select t.xe('M-classes-03/AD: admin renames a class', 'adm',
  $$update public.classes set name = 'Tap Renamed' where id = t.id('class')$$,
  $$select name from public.classes where id = t.id('class')$$, null, '1|Tap Renamed');
select t.z('M-classes-03/AT: the assigned teacher can see the class but changes nothing', 'tA',
  $$update public.classes set name = 'Hacked' where id = t.id('class')$$, t.snap('public.classes'));
select t.z('M-classes-03/OT: another teacher changes nothing', 'tNone',
  $$update public.classes set name = 'Hacked'$$, t.snap('public.classes'));
select t.z('M-classes-03/OS: a member student changes nothing', 's1',
  $$update public.classes set name = 'Hacked' where id = t.id('class')$$, t.snap('public.classes'));
select t.z('M-classes-03/XS: another student changes nothing', 's2',
  $$update public.classes set name = 'Hacked'$$, t.snap('public.classes'));
select t.zs('M-classes-03/SU: people who can''t act change nothing', t.grp('SU'),
  $$update public.classes set name = 'Hacked'$$, t.snap('public.classes'));
select t.x('M-classes-03/AN: refused', 'anon', $$update public.classes set name = 'Hacked'$$, 'E:42501');

-- 04 delete -------------------------------------------------------------------------------------------
select t.x('M-classes-04/AD: no delete for an admin', 'adm', $$delete from public.classes where id = t.id('class2')$$, 'E:42501');
select t.x('M-classes-04/AT: no delete', 'tA', $$delete from public.classes where id = t.id('class')$$, 'E:42501');
select t.x('M-classes-04/OT: no delete', 'tNone', $$delete from public.classes$$, 'E:42501');
select t.x('M-classes-04/OS: no delete', 's1', $$delete from public.classes$$, 'E:42501');
select t.x('M-classes-04/XS: no delete', 's2', $$delete from public.classes$$, 'E:42501');
select t.xs('M-classes-04/SU: no delete', t.grp('SU'), $$delete from public.classes$$, 'E:42501');
select t.x('M-classes-04/AN: no delete', 'anon', $$delete from public.classes$$, 'E:42501');

-- 05 which columns change -----------------------------------------------------------------------------
select t.xe('M-classes-05/AD: admin changes academic_year', 'adm',
  $$update public.classes set academic_year = '2097-98' where id = t.id('class2')$$,
  $$select academic_year from public.classes where id = t.id('class2')$$, null, '1|2097-98');
select t.xe('M-classes-05/AD: admin sets archived_at on an empty class', 'adm',
  $$update public.classes set archived_at = now() where id = t.id('class2')$$,
  $$select (archived_at is not null)::text from public.classes where id = t.id('class2')$$, null, '1|true');
select t.x('M-classes-05/AD: admin cannot change id', 'adm', $$update public.classes set id = gen_random_uuid() where id = t.id('class2')$$, 'E:42501');
select t.x('M-classes-05/AD: admin cannot change created_at', 'adm', $$update public.classes set created_at = now() where id = t.id('class2')$$, 'E:42501');
select t.x('M-classes-05/AT: a teacher changing archived_at gets zero rows', 'tA',
  $$update public.classes set archived_at = now() where id = t.id('class')$$, '0');
select t.x('M-classes-05/OT: another teacher changing academic_year gets zero rows', 'tNone',
  $$update public.classes set academic_year = '2090-91' where id = t.id('class')$$, '0');
select t.x('M-classes-05/OS: a student changing academic_year gets zero rows', 's1',
  $$update public.classes set academic_year = '2090-91' where id = t.id('class')$$, '0');
select t.x('M-classes-05/XS: a student changing archived_at gets zero rows', 's2',
  $$update public.classes set archived_at = now() where id = t.id('class')$$, '0');
select t.xs('M-classes-05/SU: nothing changes', t.grp('SU'), $$update public.classes set archived_at = now()$$, '0');
select t.x('M-classes-05/AN: refused', 'anon', $$update public.classes set archived_at = now()$$, 'E:42501');

-- 06 archive instead of delete ------------------------------------------------------------------------
select t.x('M-classes-06/AD: archiving a class with current members and assignments is refused with in_use', 'adm',
  $$update public.classes set archived_at = now() where id = t.id('class')$$, 'E:P0001:in_use');
select t.xe('M-classes-06/AD: archiving a class that nobody uses works', 'adm',
  $$update public.classes set archived_at = now() where id = t.id('class2')$$,
  $$select (archived_at is not null)::text from public.classes where id = t.id('class2')$$, null, '1|true');
select t.x('M-classes-06/AT: a teacher cannot archive it either (zero rows)', 'tA',
  $$update public.classes set archived_at = now() where id = t.id('class')$$, '0');
select t.x('M-classes-06/OT: zero rows', 'tNone', $$update public.classes set archived_at = now() where id = t.id('class')$$, '0');
select t.x('M-classes-06/OS: zero rows', 's1', $$update public.classes set archived_at = now() where id = t.id('class')$$, '0');
select t.x('M-classes-06/XS: zero rows', 's2', $$update public.classes set archived_at = now() where id = t.id('class')$$, '0');
select t.xs('M-classes-06/SU: zero rows', t.grp('SU'), $$update public.classes set archived_at = now() where id = t.id('class2')$$, '0');
select t.x('M-classes-06/AN: refused', 'anon', $$update public.classes set archived_at = now()$$, 'E:42501');

select * from finish();
rollback;
