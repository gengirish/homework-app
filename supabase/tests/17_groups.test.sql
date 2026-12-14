-- docs/rls-matrix.md section 4: groups (M-groups-01 to 06)
-- g_tA and g_tA2 (owner tA, maths), g_tB (owner tB), and one each for the three teachers who can't act.
-- g_tA is the target of draft homework hw_draft (tg_d_grp) so it cannot be deleted; g_tA2 can.
begin;
\ir helpers.sqlinc
select * from no_plan();

-- 01 select -------------------------------------------------------------------------------------------
select t.x('M-groups-01/AD: admin reads every group (but may not change them)', 'adm', $$select 1 from public.groups where id::text like '7a700000%'$$, '6');
select t.x('M-groups-01/AT: the owner reads her own groups', 'tA', $$select 1 from public.groups where id::text like '7a700000%'$$, '2');
select t.x('M-groups-01/AT: tB reads only his', 'tB', $$select 1 from public.groups where id::text like '7a700000%'$$, '1');
select t.x('M-groups-01/OT: tA does not read tB''s group', 'tA', $$select 1 from public.groups where id = t.id('g_tB')$$, '0');
select t.x('M-groups-01/OT: a teacher with no group reads none', 'tNone', $$select 1 from public.groups where id::text like '7a700000%'$$, '0');
select t.x('M-groups-01/OT: the new teacher does not read the group that still holds s6', 'tNew', $$select 1 from public.groups where id = t.id('g_tA')$$, '0');
select t.x('M-groups-01/OS: a student who is in a group never reads it', 's1', $$select 1 from public.groups where id = t.id('g_tA')$$, '0');
select t.x('M-groups-01/OS: nor any other', 's1', $$select 1 from public.groups where id::text like '7a700000%'$$, '0');
select t.x('M-groups-01/XS: another student reads none', 's2', $$select 1 from public.groups where id::text like '7a700000%'$$, '0');
select t.xs('M-groups-01/SU: people who can''t act read none, teachers their own', t.grp('SU'), $$select 1 from public.groups where id::text like '7a700000%'$$, '0');
select t.x('M-groups-01/AN: refused', 'anon', $$select 1 from public.groups$$, 'E:42501');

-- 02 insert -------------------------------------------------------------------------------------------
select t.xe('M-groups-02/AT: a teacher adds a group in a subject she teaches, for herself', 'tA',
  $$insert into public.groups (teacher_id, subject_id, name) values (%me%, t.id('math'), 'Tap new group')$$,
  $$select count(*)::text from public.groups where name = 'Tap new group' and teacher_id = t.id('tA')$$, null, '1|1');
select t.x('M-groups-02/AT: ... but not in a subject she does not teach now (her ended science assignment does not count)', 'tA',
  $$insert into public.groups (teacher_id, subject_id, name) values (%me%, t.id('sci'), 'Tap new group')$$, 'E:42501');
select t.x('M-groups-02/AT: ... nor for another teacher', 'tA',
  $$insert into public.groups (teacher_id, subject_id, name) values (t.id('tB'), t.id('math'), 'Tap new group')$$, 'E:42501');
select t.x('M-groups-02/AT: ... nor with columns outside teacher_id, subject_id, name (archived_at)', 'tA',
  $$insert into public.groups (teacher_id, subject_id, name, archived_at) values (%me%, t.id('math'), 'Tap new group', now())$$, 'E:42501');
select t.x('M-groups-02/AD: an admin cannot add a group', 'adm',
  $$insert into public.groups (teacher_id, subject_id, name) values (t.id('tA'), t.id('math'), 'Tap new group')$$, 'E:42501');
select t.x('M-groups-02/OT: tSci cannot make a maths group', 'tSci',
  $$insert into public.groups (teacher_id, subject_id, name) values (%me%, t.id('math'), 'Tap new group')$$, 'E:42501');
select t.x('M-groups-02/OT: tNone cannot make a group for tA', 'tNone',
  $$insert into public.groups (teacher_id, subject_id, name) values (t.id('tA'), t.id('math'), 'Tap new group')$$, 'E:42501');
select t.x('M-groups-02/OS: a student cannot', 's1', $$insert into public.groups (teacher_id, subject_id, name) values (%me%, t.id('math'), 'Tap new group')$$, 'E:42501');
select t.x('M-groups-02/XS: a student cannot', 's2', $$insert into public.groups (teacher_id, subject_id, name) values (t.id('tA'), t.id('math'), 'Tap new group')$$, 'E:42501');
select t.xs('M-groups-02/SU: people who can''t act cannot, though they teach the subject', t.grp('SU'),
  $$insert into public.groups (teacher_id, subject_id, name) values (%me%, t.id('math'), 'Tap new group')$$, 'E:42501');
select t.x('M-groups-02/AN: refused', 'anon', $$insert into public.groups (teacher_id, subject_id, name) values (t.id('tA'), t.id('math'), 'Tap new group')$$, 'E:42501');

-- 03 update -------------------------------------------------------------------------------------------
select t.xe('M-groups-03/AT: the owner renames her group', 'tA',
  $$update public.groups set name = 'Tap renamed' where id = t.id('g_tA')$$,
  $$select name from public.groups where id = t.id('g_tA')$$, null, '1|Tap renamed');
select t.xe('M-groups-03/AT: the owner archives it', 'tA',
  $$update public.groups set archived_at = now() where id = t.id('g_tA')$$,
  $$select (archived_at is not null)::text from public.groups where id = t.id('g_tA')$$, null, '1|true');
select t.z('M-groups-03/AD: an admin changes nothing (zero rows, unchanged)', 'adm',
  $$update public.groups set name = 'Hacked' where id = t.id('g_tA')$$, t.snap('public.groups'));
select t.z('M-groups-03/OT: another teacher changes nothing', 'tB', $$update public.groups set name = 'Hacked' where id = t.id('g_tA')$$, t.snap('public.groups'));
select t.z('M-groups-03/OT: tNone changes nothing', 'tNone', $$update public.groups set name = 'Hacked'$$, t.snap('public.groups'));
select t.z('M-groups-03/OS: a member student changes nothing', 's1', $$update public.groups set name = 'Hacked' where id = t.id('g_tA')$$, t.snap('public.groups'));
select t.z('M-groups-03/XS: another student changes nothing', 's2', $$update public.groups set name = 'Hacked'$$, t.snap('public.groups'));
select t.zs('M-groups-03/SU: people who can''t act change nothing, not even their own group', t.grp('SU'),
  $$update public.groups set name = 'Hacked'$$, t.snap('public.groups'));
select t.x('M-groups-03/AN: refused', 'anon', $$update public.groups set name = 'Hacked'$$, 'E:42501');

-- 04 delete -------------------------------------------------------------------------------------------
select t.xe('M-groups-04/AT: the owner deletes a group nothing refers to', 'tA',
  $$delete from public.groups where id = t.id('g_tA2')$$,
  $$select count(*)::text from public.groups where id = t.id('g_tA2')$$, null, '1|0');
select t.x('M-groups-04/AT: a group that a homework target refers to gives 23503', 'tA',
  $$delete from public.groups where id = t.id('g_tA')$$, 'E:23503');
select t.x('M-groups-04/AT: another teacher''s group: zero rows', 'tA', $$delete from public.groups where id = t.id('g_tB')$$, '0');
select t.z('M-groups-04/AD: an admin deletes nothing', 'adm', $$delete from public.groups where id = t.id('g_tA2')$$, t.snap('public.groups'));
select t.z('M-groups-04/OT: another teacher deletes nothing', 'tB', $$delete from public.groups where id = t.id('g_tA2')$$, t.snap('public.groups'));
select t.z('M-groups-04/OS: a student deletes nothing', 's1', $$delete from public.groups$$, t.snap('public.groups'));
select t.z('M-groups-04/XS: a student deletes nothing', 's2', $$delete from public.groups$$, t.snap('public.groups'));
select t.zs('M-groups-04/SU: people who can''t act delete nothing', t.grp('SU'), $$delete from public.groups$$, t.snap('public.groups'));
select t.x('M-groups-04/AN: refused', 'anon', $$delete from public.groups$$, 'E:42501');

-- 05 teacher_id and subject_id are fixed -----------------------------------------------------------------
select t.x('M-groups-05/AT: the owner cannot change subject_id', 'tA', $$update public.groups set subject_id = t.id('sci') where id = t.id('g_tA2')$$, 'E:42501');
select t.x('M-groups-05/AT: nor teacher_id', 'tA', $$update public.groups set teacher_id = t.id('tB') where id = t.id('g_tA2')$$, 'E:42501');
select t.x('M-groups-05/AD: an admin cannot either', 'adm', $$update public.groups set teacher_id = t.id('tB') where id = t.id('g_tA2')$$, 'E:42501');
select t.x('M-groups-05/OT: another teacher cannot', 'tB', $$update public.groups set teacher_id = %me% where id = t.id('g_tA2')$$, 'E:42501');
select t.x('M-groups-05/OS: a student cannot', 's1', $$update public.groups set subject_id = t.id('sci') where id = t.id('g_tA')$$, 'E:42501');
select t.x('M-groups-05/XS: a student cannot', 's2', $$update public.groups set subject_id = t.id('sci')$$, 'E:42501');
select t.xs('M-groups-05/SU: people who can''t act cannot', t.grp('SU'), $$update public.groups set teacher_id = %me%$$, 'E:42501');
select t.x('M-groups-05/AN: refused', 'anon', $$update public.groups set teacher_id = t.id('tB')$$, 'E:42501');

-- 06 admins can read groups but not change them ------------------------------------------------------------
select t.x('M-groups-06/AD: an admin reads a group', 'adm', $$select 1 from public.groups where id = t.id('g_tA')$$, '1');
select t.x('M-groups-06/AD: ... and may not insert', 'adm', $$insert into public.groups (teacher_id, subject_id, name) values (t.id('tA'), t.id('math'), 'x')$$, 'E:42501');
select t.z('M-groups-06/AD: ... nor update', 'adm', $$update public.groups set name = 'x' where id = t.id('g_tA')$$, t.snap('public.groups'));
select t.z('M-groups-06/AD: ... nor delete', 'adm', $$delete from public.groups where id = t.id('g_tA2')$$, t.snap('public.groups'));
select t.x('M-groups-06/AT: the owner can change what an admin cannot', 'tA', $$update public.groups set name = 'y' where id = t.id('g_tA2')$$, '1');
select t.x('M-groups-06/OT: another teacher cannot read it', 'tNone', $$select 1 from public.groups where id = t.id('g_tA2')$$, '0');
select t.x('M-groups-06/OS: a student cannot read it', 's1', $$select 1 from public.groups where id = t.id('g_tA2')$$, '0');
select t.x('M-groups-06/XS: a student cannot read it', 's2', $$select 1 from public.groups where id = t.id('g_tA2')$$, '0');
select t.xs('M-groups-06/SU: an admin who can''t act reads nothing of it', t.grp('SU'), $$select 1 from public.groups where id = t.id('g_tA2')$$, '0');
select t.x('M-groups-06/AN: refused', 'anon', $$select 1 from public.groups where id = t.id('g_tA2')$$, 'E:42501');

select * from finish();
rollback;
