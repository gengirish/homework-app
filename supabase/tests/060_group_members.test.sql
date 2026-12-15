-- docs/rls-matrix.md section 4: group_members (G-group_members-01 to 09). Written from the matrix only; the policies were not read.
-- Codes: AD coordinator, LD lead, TG/SG/PG teacher/student/parent in the group, OG other group, RM removed, AR archived group, SU can't act, AN signed out.
-- "This group" is G (Tap Physics); H is Tap Chemistry, A is the archived Tap Biology (helpers.sqlinc has the whole list).
begin;
\ir helpers.sqlinc
select plan(29);

-- ===== select ====================================================================================
select t.xs('G-group_members-01/AD+LD: every row of G, removed ones included: admins only; a member sees only their own', t.codes('AD') || t.codes('LD'), $tap$select * from public.group_members where group_id = t.id('G')$tap$, '14');
select t.xs('G-group_members-01/TG+SG+PG: every row of G, removed ones included: admins only; a member sees only their own', t.codes('TG') || t.codes('SG') || t.codes('PG'), $tap$select * from public.group_members where group_id = t.id('G')$tap$, '1');
select t.xs('G-group_members-01/OG+RM+AR+SU: every row of G, removed ones included: admins only; a member sees only their own', t.codes('OG') || t.codes('RM') || t.codes('AR') || t.codes('SU'), $tap$select * from public.group_members where group_id = t.id('G')$tap$, '0');
select t.xs('G-group_members-01/AN: every row of G, removed ones included: admins only; a member sees only their own', t.codes('AN'), $tap$select * from public.group_members where group_id = t.id('G')$tap$, 'E:42501');
select t.xs('G-group_members-01/AD+LD: a removed member''s old row: admins read it; the removed member does not (not even their own)', t.codes('AD') || t.codes('LD'), $tap$select * from public.group_members where group_id = t.id('G') and person_id = t.id('rmS')$tap$, '1');
select t.xs('G-group_members-01/TG+SG+PG+OG+RM+AR+SU: a removed member''s old row: admins read it; the removed member does not (not even their own)', t.codes('TG') || t.codes('SG') || t.codes('PG') || t.codes('OG') || t.codes('RM') || t.codes('AR') || t.codes('SU'), $tap$select * from public.group_members where group_id = t.id('G') and person_id = t.id('rmS')$tap$, '0');
select t.xs('G-group_members-01/AN: a removed member''s old row: admins read it; the removed member does not (not even their own)', t.codes('AN'), $tap$select * from public.group_members where group_id = t.id('G') and person_id = t.id('rmS')$tap$, 'E:42501');
select t.xs('G-group_members-01/AD+LD+OG+RM+AR+SU: own current row in G', t.codes('AD') || t.codes('LD') || t.codes('OG') || t.codes('RM') || t.codes('AR') || t.codes('SU'), $tap$select * from public.group_members where group_id = t.id('G') and person_id = %me%$tap$, '0');
select t.xs('G-group_members-01/TG+SG+PG: own current row in G', t.codes('TG') || t.codes('SG') || t.codes('PG'), $tap$select * from public.group_members where group_id = t.id('G') and person_id = %me%$tap$, '1');
select t.xs('G-group_members-01/AN: own current row in G', t.codes('AN'), $tap$select * from public.group_members where group_id = t.id('G') and person_id = %me%$tap$, 'E:42501');
select t.xs('G-group_members-05/AD+LD: other people''s rows in G (last_read_at never works as a read receipt, MA-65)', t.codes('AD') || t.codes('LD'), $tap$select last_read_at from public.group_members where group_id = t.id('G') and person_id <> %me%$tap$, '14');
select t.xs('G-group_members-05/TG+SG+PG+OG+RM+AR+SU: other people''s rows in G (last_read_at never works as a read receipt, MA-65)', t.codes('TG') || t.codes('SG') || t.codes('PG') || t.codes('OG') || t.codes('RM') || t.codes('AR') || t.codes('SU'), $tap$select last_read_at from public.group_members where group_id = t.id('G') and person_id <> %me%$tap$, '0');
select t.xs('G-group_members-05/AN: other people''s rows in G (last_read_at never works as a read receipt, MA-65)', t.codes('AN'), $tap$select last_read_at from public.group_members where group_id = t.id('G') and person_id <> %me%$tap$, 'E:42501');
select t.xs('G-group_members-01/AR: a member of the archived group reads no row of it', array['arT','arS','arP'], $tap$select * from public.group_members where group_id = t.id('A')$tap$, '0');
select t.xs('G-group_members-01/AD: admins read the archived group''s rows', array['coord'], $tap$select * from public.group_members where group_id = t.id('A')$tap$, '3');

-- ===== insert, update, delete ====================================================================
select t.xs('G-group_members-02/AD+LD+TG+SG+PG+OG+RM+AR+SU+AN: a direct insert is refused for everybody (MA-16)', t.codes('AD') || t.codes('LD') || t.codes('TG') || t.codes('SG') || t.codes('PG') || t.codes('OG') || t.codes('RM') || t.codes('AR') || t.codes('SU') || t.codes('AN'), $tap$insert into public.group_members (group_id, person_id, added_by) values (t.id('G'), t.id('fs1'), t.id('coord'))$tap$, 'E:42501');
select t.xs('G-group_members-03/AD+LD+TG+SG+PG+OG+RM+AR+SU+AN: a direct update of last_read_at is refused for everybody (mark_read only)', t.codes('AD') || t.codes('LD') || t.codes('TG') || t.codes('SG') || t.codes('PG') || t.codes('OG') || t.codes('RM') || t.codes('AR') || t.codes('SU') || t.codes('AN'), $tap$update public.group_members set last_read_at = now() where group_id = t.id('G') and person_id = t.id('sG')$tap$, 'E:42501');
select t.xs('G-group_members-03/AD+LD+TG+SG+PG+OG+RM+AR+SU+AN: a direct update of removed_at is refused for everybody (remove_member only)', t.codes('AD') || t.codes('LD') || t.codes('TG') || t.codes('SG') || t.codes('PG') || t.codes('OG') || t.codes('RM') || t.codes('AR') || t.codes('SU') || t.codes('AN'), $tap$update public.group_members set removed_at = now() where group_id = t.id('G') and person_id = t.id('sG')$tap$, 'E:42501');
select t.xs('G-group_members-04/AD+LD+TG+SG+PG+OG+RM+AR+SU+AN: a delete is refused for everybody', t.codes('AD') || t.codes('LD') || t.codes('TG') || t.codes('SG') || t.codes('PG') || t.codes('OG') || t.codes('RM') || t.codes('AR') || t.codes('SU') || t.codes('AN'), $tap$delete from public.group_members where group_id = t.id('G') and person_id = t.id('rmS')$tap$, 'E:42501');
select t.xs('G-group_members-07/SV: the secret key can''t delete a row (no_delete)', array['service'], $tap$delete from public.group_members where group_id = t.id('G') and person_id = t.id('rmS')$tap$, 'E:42501');
select t.xsl('G-group_members-07/SV: nor the table owner', array['su'], $tap$delete from public.group_members where group_id = t.id('G') and person_id = t.id('rmS')$tap$, 'E:P0001:%');

-- ===== rules =====================================================================================
select t.xsl('G-group_members-06: a trigger refuses any update but removal and last_read_at (added_by)', array['su'], $tap$update public.group_members set added_by = t.id('lead') where group_id = t.id('G') and person_id = t.id('sG')$tap$, 'E:P0001:%');
select t.xsl('G-group_members-06: ... added_at (the clock can''t be set)', array['su'], $tap$update public.group_members set added_at = now() - interval '1 day' where group_id = t.id('G') and person_id = t.id('sG')$tap$, 'E:P0001:%');
select t.xsl('G-group_members-06: ... last_read_at never moves back', array['su'], $tap$update public.group_members set last_read_at = now() - interval '10 days' where group_id = t.id('G') and person_id = t.id('sG')$tap$, 'E:P0001:%');
select t.xsl('G-group_members-06: ... a removal can''t be undone', array['su'], $tap$update public.group_members set removed_at = null where group_id = t.id('G') and person_id = t.id('rmS') and removed_at is not null$tap$, 'E:P0001:%');
select t.xs('G-group_members-06: last_read_at may move forward', array['su'], $tap$update public.group_members set last_read_at = now() where group_id = t.id('G') and person_id = t.id('sG')$tap$, '1');
select t.xsl('G-group_members-09: an admin can''t be a member (trigger)', array['su'], $tap$insert into public.group_members (group_id, person_id, added_by) values (t.id('G'), t.id('coord'), t.id('coord'))$tap$, 'E:%');
select t.xs('G-group_members-09: a person has at most one current row per group (23505)', array['su'], $tap$insert into public.group_members (group_id, person_id, added_by) values (t.id('G'), t.id('tG'), t.id('coord'))$tap$, 'E:23505');
select t.xs('G-group_members-08: a person removed and added back has two rows in G, one of them current', array['su'], $tap$select 1 from public.group_members where group_id = t.id('G') and person_id = t.id('readd')$tap$, '2');

select * from finish();
rollback;
