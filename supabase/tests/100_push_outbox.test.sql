-- docs/rls-matrix.md section 4: push_outbox (G-push_outbox-01 to 07; claim_push is in 190). Written from the matrix only; the policies were not read.
-- Codes: AD coordinator, LD lead, TG/SG/PG teacher/student/parent in the group, OG other group, RM removed, AR archived group, SU can't act, AN signed out.
-- "This group" is G (Tap Physics); H is Tap Chemistry, A is the archived Tap Biology (helpers.sqlinc has the whole list).
begin;
\ir helpers.sqlinc
select plan(12);
select t.xs('G-push_outbox-01/AD+LD+TG+SG+PG+OG+RM+AR+SU+AN: select is refused for everybody (no grant): admins read daily counts through push_health only', t.codes('AD') || t.codes('LD') || t.codes('TG') || t.codes('SG') || t.codes('PG') || t.codes('OG') || t.codes('RM') || t.codes('AR') || t.codes('SU') || t.codes('AN'), $tap$select * from public.push_outbox$tap$, 'E:42501');
select t.xs('G-push_outbox-02/AD+LD+TG+SG+PG+OG+RM+AR+SU+AN: insert is refused for everybody', t.codes('AD') || t.codes('LD') || t.codes('TG') || t.codes('SG') || t.codes('PG') || t.codes('OG') || t.codes('RM') || t.codes('AR') || t.codes('SU') || t.codes('AN'), $tap$insert into public.push_outbox (message_id, recipient_id) values (t.id('m_norm'), t.id('tG'))$tap$, 'E:42501');
select t.xs('G-push_outbox-03/AD+LD+TG+SG+PG+OG+RM+AR+SU+AN: update is refused for everybody', t.codes('AD') || t.codes('LD') || t.codes('TG') || t.codes('SG') || t.codes('PG') || t.codes('OG') || t.codes('RM') || t.codes('AR') || t.codes('SU') || t.codes('AN'), $tap$update public.push_outbox set status = 'sent'$tap$, 'E:42501');
select t.xs('G-push_outbox-04/AD+LD+TG+SG+PG+OG+RM+AR+SU+AN: delete is refused for everybody', t.codes('AD') || t.codes('LD') || t.codes('TG') || t.codes('SG') || t.codes('PG') || t.codes('OG') || t.codes('RM') || t.codes('AR') || t.codes('SU') || t.codes('AN'), $tap$delete from public.push_outbox$tap$, 'E:42501');
select t.xsl('G-push_outbox-01/SV: the secret key doesn''t select directly: function only (claim_push, record_push_result, sweep)', array['service'], $tap$select * from public.push_outbox$tap$, 'E:%');
select t.xsl('G-push_outbox-02/SV: the secret key doesn''t insert directly: function only (claim_push, record_push_result, sweep)', array['service'], $tap$insert into public.push_outbox (message_id, recipient_id) values (t.id('m_norm'), t.id('tG'))$tap$, 'E:%');
select t.xsl('G-push_outbox-03/SV: the secret key doesn''t update directly: function only (claim_push, record_push_result, sweep)', array['service'], $tap$update public.push_outbox set status = 'sent'$tap$, 'E:%');
select t.xsl('G-push_outbox-04/SV: the secret key doesn''t delete directly: function only (claim_push, record_push_result, sweep)', array['service'], $tap$delete from public.push_outbox$tap$, 'E:%');
select is((select string_agg(column_name, ',' order by column_name) from information_schema.columns where table_schema = 'public' and table_name = 'push_outbox')::text, 'attempts,claimed_until,created_at,id,last_error,message_id,recipient_id,sent_at,status', 'G-push_outbox-05: no text, name, endpoint or phone number column');
select t.xs('G-push_outbox-02: (message_id, recipient_id) is unique (23505)', array['su'], $tap$insert into public.push_outbox (message_id, recipient_id) values (t.id('m_norm'), t.id('tG'))$tap$, 'E:23505');
select t.xs('G-push_outbox-07: attempts above 5 breaks the check (23514)', array['su'], $tap$update public.push_outbox set attempts = 6 where id = 9001$tap$, 'E:23514');
select is((select count(*) from public.push_outbox where last_error is not null and last_error !~ '^[a-z_]+$')::text, '0', 'G-push_outbox-05: last_error holds codes only (lower case words)');

select * from finish();
rollback;
