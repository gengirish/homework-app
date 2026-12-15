-- docs/rls-matrix.md section 4: message_flags (G-message_flags-01 to 06). Written from the matrix only; the policies were not read.
-- Codes: AD coordinator, LD lead, TG/SG/PG teacher/student/parent in the group, OG other group, RM removed, AR archived group, SU can't act, AN signed out.
-- "This group" is G (Tap Physics); H is Tap Chemistry, A is the archived Tap Biology (helpers.sqlinc has the whole list).
begin;
\ir helpers.sqlinc
select plan(13);
select t.xs('G-message_flags-01/AD+LD: select a flag: admins only, the sender included in ''no one else''', t.codes('AD') || t.codes('LD'), $tap$select * from public.message_flags where message_id = t.id('m_flag')$tap$, '1');
select t.xs('G-message_flags-01/TG+SG+PG+OG+RM+AR+SU: select a flag: admins only, the sender included in ''no one else''', t.codes('TG') || t.codes('SG') || t.codes('PG') || t.codes('OG') || t.codes('RM') || t.codes('AR') || t.codes('SU'), $tap$select * from public.message_flags where message_id = t.id('m_flag')$tap$, '0');
select t.xs('G-message_flags-01/AN: select a flag: admins only, the sender included in ''no one else''', t.codes('AN'), $tap$select * from public.message_flags where message_id = t.id('m_flag')$tap$, 'E:42501');
select t.xs('MA-53/SG: the sender s2 reads no flag', array['s2'], $tap$select * from public.message_flags$tap$, '0');
select t.xs('G-message_flags-02/AD+LD+TG+SG+PG+OG+RM+AR+SU+AN: a direct insert is refused for everybody', t.codes('AD') || t.codes('LD') || t.codes('TG') || t.codes('SG') || t.codes('PG') || t.codes('OG') || t.codes('RM') || t.codes('AR') || t.codes('SU') || t.codes('AN'), $tap$insert into public.message_flags (message_id, reasons) values (t.id('m_norm'), array['phone'])$tap$, 'E:42501');
select t.xsl('G-message_flags-02/SV: not even the secret key writes a flag directly (only the trigger)', array['service'], $tap$insert into public.message_flags (message_id, reasons) values (t.id('m_norm'), array['phone'])$tap$, 'E:%');
select t.xs('G-message_flags-03/AD+LD+TG+SG+PG+OG+RM+AR+SU+AN: a direct update is refused for everybody (review_flag only)', t.codes('AD') || t.codes('LD') || t.codes('TG') || t.codes('SG') || t.codes('PG') || t.codes('OG') || t.codes('RM') || t.codes('AR') || t.codes('SU') || t.codes('AN'), $tap$update public.message_flags set outcome = 'cleared', reviewed_at = now() where message_id = t.id('m_flag')$tap$, 'E:42501');
select t.xs('G-message_flags-04/AD+LD+TG+SG+PG+OG+RM+AR+SU+AN: a delete is refused for everybody', t.codes('AD') || t.codes('LD') || t.codes('TG') || t.codes('SG') || t.codes('PG') || t.codes('OG') || t.codes('RM') || t.codes('AR') || t.codes('SU') || t.codes('AN'), $tap$delete from public.message_flags where message_id = t.id('m_flag')$tap$, 'E:42501');
select t.xsl('G-message_flags-04/SV: the secret key can''t delete a flag (no_delete, MO-23)', array['service'], $tap$delete from public.message_flags where message_id = t.id('m_flag')$tap$, 'E:%');
select is((select count(*) from public.message_flags f where exists (select 1 from unnest(f.reasons) r where r not in ('phone', 'email', 'link', 'number_words', 'phrase')))::text, '0', 'G-message_flags-06: reasons hold codes only');
select t.xs('G-message_flags-05/AD+LD+TG+SG+PG: group_messages has no flag column and no text about flags', t.codes('AD') || t.codes('LD') || t.codes('TG') || t.codes('SG') || t.codes('PG'), $tap$select 1 from public.group_messages(t.id('G')) q where to_jsonb(q)::text ilike '%flag%'$tap$, '0');
select t.xs('G-message_flags-05/OG+RM+AR+SU: group_messages has no flag column and no text about flags', t.codes('OG') || t.codes('RM') || t.codes('AR') || t.codes('SU'), $tap$select 1 from public.group_messages(t.id('G')) q where to_jsonb(q)::text ilike '%flag%'$tap$, 'E:P0001:not_found');
select t.xs('G-message_flags-05/AN: group_messages has no flag column and no text about flags', t.codes('AN'), $tap$select 1 from public.group_messages(t.id('G')) q where to_jsonb(q)::text ilike '%flag%'$tap$, 'E:42501');

select * from finish();
rollback;
