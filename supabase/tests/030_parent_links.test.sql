-- docs/rls-matrix.md section 4: parent_links (G-parent_links-01 to 07). Written from the matrix only; the policies were not read.
-- Codes: AD coordinator, LD lead, TG/SG/PG teacher/student/parent in the group, OG other group, RM removed, AR archived group, SU can't act, AN signed out.
-- "This group" is G (Tap Physics); H is Tap Chemistry, A is the archived Tap Biology (helpers.sqlinc has the whole list).
begin;
\ir helpers.sqlinc
select plan(8);
select t.xs('G-parent_links-01/AD+LD: select a link: admins only', t.codes('AD') || t.codes('LD'), $tap$select * from public.parent_links where parent_id = t.id('pG')$tap$, '1');
select t.xs('G-parent_links-01/TG+SG+PG+OG+RM+AR+SU: select a link: admins only', t.codes('TG') || t.codes('SG') || t.codes('PG') || t.codes('OG') || t.codes('RM') || t.codes('AR') || t.codes('SU'), $tap$select * from public.parent_links where parent_id = t.id('pG')$tap$, '0');
select t.xs('G-parent_links-01/AN: select a link: admins only', t.codes('AN'), $tap$select * from public.parent_links where parent_id = t.id('pG')$tap$, 'E:42501');
select t.xs('G-parent_links-06/AD+LD+TG+SG+PG+OG+RM+AR+SU: own links: a parent can''t read their own links, a student can''t find their parents (MA-14)', t.codes('AD') || t.codes('LD') || t.codes('TG') || t.codes('SG') || t.codes('PG') || t.codes('OG') || t.codes('RM') || t.codes('AR') || t.codes('SU'), $tap$select 1 from public.parent_links where parent_id = %me% or student_id = %me%$tap$, '0');
select t.xs('G-parent_links-06/AN: own links: a parent can''t read their own links, a student can''t find their parents (MA-14)', t.codes('AN'), $tap$select 1 from public.parent_links where parent_id = %me% or student_id = %me%$tap$, 'E:42501');
select t.xs('G-parent_links-02/AD+LD+TG+SG+PG+OG+RM+AR+SU+AN: a direct insert is refused for everybody (MA-71)', t.codes('AD') || t.codes('LD') || t.codes('TG') || t.codes('SG') || t.codes('PG') || t.codes('OG') || t.codes('RM') || t.codes('AR') || t.codes('SU') || t.codes('AN'), $tap$insert into public.parent_links (parent_id, student_id, created_by) values (t.id('fpar'), t.id('fs1'), t.id('coord'))$tap$, 'E:42501');
select t.xs('G-parent_links-03/AD+LD+TG+SG+PG+OG+RM+AR+SU+AN: an update is refused for everybody', t.codes('AD') || t.codes('LD') || t.codes('TG') || t.codes('SG') || t.codes('PG') || t.codes('OG') || t.codes('RM') || t.codes('AR') || t.codes('SU') || t.codes('AN'), $tap$update public.parent_links set created_by = t.id('lead') where parent_id = t.id('pG')$tap$, 'E:42501');
select t.xs('G-parent_links-04/AD+LD+TG+SG+PG+OG+RM+AR+SU+AN: a direct delete is refused for everybody (MA-71)', t.codes('AD') || t.codes('LD') || t.codes('TG') || t.codes('SG') || t.codes('PG') || t.codes('OG') || t.codes('RM') || t.codes('AR') || t.codes('SU') || t.codes('AN'), $tap$delete from public.parent_links where parent_id = t.id('pG')$tap$, 'E:42501');

select * from finish();
rollback;
