-- docs/rls-matrix.md section 4: audit_log (G-audit_log-01 to 09; the entries each function writes are checked with that function). Written from the matrix only; the policies were not read.
-- Codes: AD coordinator, LD lead, TG/SG/PG teacher/student/parent in the group, OG other group, RM removed, AR archived group, SU can't act, AN signed out.
-- "This group" is G (Tap Physics); H is Tap Chemistry, A is the archived Tap Biology (helpers.sqlinc has the whole list).
begin;
\ir helpers.sqlinc
select plan(17);
select t.xs('G-audit_log-01/AD+LD: select: admins only', t.codes('AD') || t.codes('LD'), $tap$select * from public.audit_log where entity_id = 'tap-fixture'$tap$, '2');
select t.xs('G-audit_log-01/TG+SG+PG+OG+RM+AR+SU: select: admins only', t.codes('TG') || t.codes('SG') || t.codes('PG') || t.codes('OG') || t.codes('RM') || t.codes('AR') || t.codes('SU'), $tap$select * from public.audit_log where entity_id = 'tap-fixture'$tap$, '0');
select t.xs('G-audit_log-01/AN: select: admins only', t.codes('AN'), $tap$select * from public.audit_log where entity_id = 'tap-fixture'$tap$, 'E:42501');
select t.xs('MA-51/AD: filtering on one''s own actions: a member gets nothing (the coordinator wrote one fixture entry)', t.codes('AD'), $tap$select * from public.audit_log where actor_id = %me%$tap$, '1');
select t.xs('MA-51/LD+TG+SG+PG+OG+RM+AR+SU: filtering on one''s own actions: a member gets nothing (the coordinator wrote one fixture entry)', t.codes('LD') || t.codes('TG') || t.codes('SG') || t.codes('PG') || t.codes('OG') || t.codes('RM') || t.codes('AR') || t.codes('SU'), $tap$select * from public.audit_log where actor_id = %me%$tap$, '0');
select t.xs('MA-51/AN: filtering on one''s own actions: a member gets nothing (the coordinator wrote one fixture entry)', t.codes('AN'), $tap$select * from public.audit_log where actor_id = %me%$tap$, 'E:42501');
select t.xs('G-audit_log-02/AD+LD+TG+SG+PG+OG+RM+AR+SU+AN: insert is refused for everybody', t.codes('AD') || t.codes('LD') || t.codes('TG') || t.codes('SG') || t.codes('PG') || t.codes('OG') || t.codes('RM') || t.codes('AR') || t.codes('SU') || t.codes('AN'), $tap$insert into public.audit_log (action, entity) values ('x', 'y')$tap$, 'E:42501');
select t.xsl('G-audit_log-02/SV: the secret key doesn''t write entries directly', array['service'], $tap$insert into public.audit_log (action, entity) values ('x', 'y')$tap$, 'E:%');
select t.xs('G-audit_log-03/AD+LD+TG+SG+PG+OG+RM+AR+SU+AN: update is refused for everybody (MA-52)', t.codes('AD') || t.codes('LD') || t.codes('TG') || t.codes('SG') || t.codes('PG') || t.codes('OG') || t.codes('RM') || t.codes('AR') || t.codes('SU') || t.codes('AN'), $tap$update public.audit_log set action = 'x'$tap$, 'E:42501');
select t.xs('G-audit_log-04/AD+LD+TG+SG+PG+OG+RM+AR+SU+AN: delete is refused for everybody (MA-52)', t.codes('AD') || t.codes('LD') || t.codes('TG') || t.codes('SG') || t.codes('PG') || t.codes('OG') || t.codes('RM') || t.codes('AR') || t.codes('SU') || t.codes('AN'), $tap$delete from public.audit_log$tap$, 'E:42501');
select t.xs('G-audit_log-06/SV: the secret key has no UPDATE (42501)', array['service'], $tap$update public.audit_log set action = 'x'$tap$, 'E:42501');
select t.xs('G-audit_log-06/SV: no DELETE (42501)', array['service'], $tap$delete from public.audit_log$tap$, 'E:42501');
select t.xs('G-audit_log-06/SV: no TRUNCATE (42501)', array['service'], $tap$truncate public.audit_log$tap$, 'E:42501');
select t.xsl('G-audit_log-06/SV: the table owner is stopped by the append_only trigger (update)', array['su'], $tap$update public.audit_log set action = 'x' where entity_id = 'tap-fixture'$tap$, 'E:P0001:%');
select t.xsl('G-audit_log-06/SV: ... delete', array['su'], $tap$delete from public.audit_log where entity_id = 'tap-fixture'$tap$, 'E:P0001:%');
select t.xsl('G-audit_log-06/SV: ... truncate (append_only_truncate)', array['su'], $tap$truncate public.audit_log$tap$, 'E:%');
select is((select string_agg(column_name, ',' order by column_name) from information_schema.columns where table_schema = 'public' and table_name = 'audit_log')::text, 'action,actor_id,after,at,before,entity,entity_id,erased_at,id,reason', 'G-audit_log-01: the columns are exactly the matrix''s');

select * from finish();
rollback;
