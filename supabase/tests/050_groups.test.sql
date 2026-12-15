-- docs/rls-matrix.md section 4: groups (G-groups-01 to 07). Written from the matrix only; the policies were not read.
-- Codes: AD coordinator, LD lead, TG/SG/PG teacher/student/parent in the group, OG other group, RM removed, AR archived group, SU can't act, AN signed out.
-- "This group" is G (Tap Physics); H is Tap Chemistry, A is the archived Tap Biology (helpers.sqlinc has the whole list).
begin;
\ir helpers.sqlinc
select plan(24);

-- ===== select ====================================================================================
select t.xs('G-groups-01/AD+LD+TG+SG+PG: this group (G): admins and its current members', t.codes('AD') || t.codes('LD') || t.codes('TG') || t.codes('SG') || t.codes('PG'), $tap$select * from public.groups where id = t.id('G')$tap$, '1');
select t.xs('G-groups-01/OG+RM+AR+SU: this group (G): admins and its current members', t.codes('OG') || t.codes('RM') || t.codes('AR') || t.codes('SU'), $tap$select * from public.groups where id = t.id('G')$tap$, '0');
select t.xs('G-groups-01/AN: this group (G): admins and its current members', t.codes('AN'), $tap$select * from public.groups where id = t.id('G')$tap$, 'E:42501');
select t.xs('G-groups-01/AD+LD+OG: another group (H, chemistry): its members and admins only', t.codes('AD') || t.codes('LD') || t.codes('OG'), $tap$select * from public.groups where id = t.id('H')$tap$, '1');
select t.xs('G-groups-01/TG+SG+PG+AR+SU: another group (H, chemistry): its members and admins only', t.codes('TG') || t.codes('SG') || t.codes('PG') || t.codes('AR') || t.codes('SU'), $tap$select * from public.groups where id = t.id('H')$tap$, '0');
select t.xs('G-groups-01/AN: another group (H, chemistry): its members and admins only', t.codes('AN'), $tap$select * from public.groups where id = t.id('H')$tap$, 'E:42501');
select t.xs('G-groups-06/AD+LD: an archived group (A) disappears for its members at once: admins read it, AR doesn''t', t.codes('AD') || t.codes('LD'), $tap$select * from public.groups where id = t.id('A')$tap$, '1');
select t.xs('G-groups-06/TG+SG+PG+OG+RM+AR+SU: an archived group (A) disappears for its members at once: admins read it, AR doesn''t', t.codes('TG') || t.codes('SG') || t.codes('PG') || t.codes('OG') || t.codes('RM') || t.codes('AR') || t.codes('SU'), $tap$select * from public.groups where id = t.id('A')$tap$, '0');
select t.xs('G-groups-06/AN: an archived group (A) disappears for its members at once: admins read it, AR doesn''t', t.codes('AN'), $tap$select * from public.groups where id = t.id('A')$tap$, 'E:42501');
select t.xs('G-groups-06/AD+LD: the other archived group (A2)', t.codes('AD') || t.codes('LD'), $tap$select * from public.groups where id = t.id('A2')$tap$, '1');
select t.xs('G-groups-06/TG+SG+PG+OG+RM+AR+SU: the other archived group (A2)', t.codes('TG') || t.codes('SG') || t.codes('PG') || t.codes('OG') || t.codes('RM') || t.codes('AR') || t.codes('SU'), $tap$select * from public.groups where id = t.id('A2')$tap$, '0');
select t.xs('G-groups-06/AN: the other archived group (A2)', t.codes('AN'), $tap$select * from public.groups where id = t.id('A2')$tap$, 'E:42501');
select t.xs('G-groups-01/RM: a removed member who is still in H reads H but not G', array['rmS'], $tap$select 1 from public.groups where id = t.id('H')$tap$, '1');
select t.xs('G-groups-01/RM: ... not G', array['rmT','rmS','rmP'], $tap$select 1 from public.groups where id = t.id('G')$tap$, '0');

-- ===== insert, update, delete ====================================================================
select t.xs('G-groups-02/AD+LD+TG+SG+PG+OG+RM+AR+SU+AN: a direct insert is refused for everybody, admins included (MA-71)', t.codes('AD') || t.codes('LD') || t.codes('TG') || t.codes('SG') || t.codes('PG') || t.codes('OG') || t.codes('RM') || t.codes('AR') || t.codes('SU') || t.codes('AN'), $tap$insert into public.groups (name, subject_id, class_id, created_by) values ('Tap Direct', t.id('sub_phys'), t.id('cl_y10'), t.id('coord'))$tap$, 'E:42501');
select t.xs('G-groups-03/AD+LD+TG+SG+PG+OG+RM+AR+SU+AN: a direct update is refused for everybody, admins included (MA-71)', t.codes('AD') || t.codes('LD') || t.codes('TG') || t.codes('SG') || t.codes('PG') || t.codes('OG') || t.codes('RM') || t.codes('AR') || t.codes('SU') || t.codes('AN'), $tap$update public.groups set name = 'Tap Hacked' where id = t.id('G')$tap$, 'E:42501');
select t.xs('G-groups-04/AD+LD+TG+SG+PG+OG+RM+AR+SU+AN: a delete is refused for everybody', t.codes('AD') || t.codes('LD') || t.codes('TG') || t.codes('SG') || t.codes('PG') || t.codes('OG') || t.codes('RM') || t.codes('AR') || t.codes('SU') || t.codes('AN'), $tap$delete from public.groups where id = t.id('A2')$tap$, 'E:42501');
select t.xsl('G-groups-05/SV: the secret key can''t delete a group (no_delete, MO-23)', array['service'], $tap$delete from public.groups where id = t.id('A2')$tap$, 'E:%');
select t.xsl('G-groups-05/SV: nor the table owner', array['su'], $tap$delete from public.groups where id = t.id('A2')$tap$, 'E:P0001:%');

-- ===== rules =====================================================================================
select is((select count(*) from pg_indexes where schemaname = 'public' and tablename = 'groups' and indexdef ilike '%unique%' and indexdef ilike '%lower%' and indexdef ilike '%archived_at is null%')::text, '1', 'G-groups-07: a unique index on lower(btrim(name)) where archived_at is null');
select t.xs('G-groups-07: a name of 61 characters breaks the check (23514)', array['su'], $tap$insert into public.groups (name, subject_id, class_id, created_by) values (repeat('x', 61), t.id('sub_phys'), t.id('cl_y10'), t.id('coord'))$tap$, 'E:23514');
select t.xs('G-groups-07: a name of spaces only breaks the check (23514)', array['su'], $tap$insert into public.groups (name, subject_id, class_id, created_by) values ('   ', t.id('sub_phys'), t.id('cl_y10'), t.id('coord'))$tap$, 'E:23514');
select t.xs('G-groups-07: two active groups can''t share a name, ignoring case (23505)', array['su'], $tap$insert into public.groups (name, subject_id, class_id, created_by) values ('TAP PHYSICS ', t.id('sub_phys'), t.id('cl_y10'), t.id('coord'))$tap$, 'E:23505');
select t.xs('G-groups-07: an archived group''s name can be used again', array['su'], $tap$insert into public.groups (name, subject_id, class_id, created_by) values ('Tap Biology', t.id('sub_phys'), t.id('cl_y10'), t.id('coord'))$tap$, '1');

select * from finish();
rollback;
