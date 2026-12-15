-- docs/rls-matrix.md sections 4 and 6: realtime.messages and the channel group:{id} (G-realtime_messages-01 to 05, G-rt-01 to 13). Written from the matrix only; the policies and function bodies were not read.
-- Codes: AD coordinator, LD lead, TG/SG/PG in the group, OG other group, RM removed, AR archived group, SU can't act (nine kinds), AN signed out, SV secret key.
-- Server-only functions: everybody but SV gets 42501 (G-refusal-07). The ones people call: anything but the allowed gets not_found.
begin;
\ir helpers.sqlinc
select plan(21);
insert into realtime.messages (topic, extension, payload, private) values ('tap:b', 'broadcast', '{"tap": 1}', true), ('tap:p', 'presence', '{"tap": 2}', true);

-- ===== G-rt-01 / G-realtime_messages-01: who may read broadcasts on which topic ==================
select t.rt('G-rt-01/AD+LD+TG+SG+PG: group G: admins and current members', t.codes('AD') || t.codes('LD') || t.codes('TG') || t.codes('SG') || t.codes('PG'), 'group:' || t.id('G'), '1', 1);
select t.rt('G-rt-01/OG+RM+AR+SU+AN: group G: nobody else (other group, removed, archived group, can''t act, signed out)', t.codes('OG') || t.codes('RM') || t.codes('AR') || t.codes('SU') || t.codes('AN'), 'group:' || t.id('G'), '0', 1);
select t.rt('G-rt-01/AD+LD+OG: group H: admins and its members (oT, oS, oP)', t.codes('AD') || t.codes('LD') || t.codes('OG'), 'group:' || t.id('H'), '1', 1);
select t.rt('G-rt-01/TG+SG+PG+AR+SU+AN: group H: not G''s members, not the archived group''s', t.codes('TG') || t.codes('SG') || t.codes('PG') || t.codes('AR') || t.codes('SU') || t.codes('AN'), 'group:' || t.id('H'), '0', 1);
select t.rt('MA-06/AD+LD: the archived group A: admins may join, its own members may not', t.codes('AD') || t.codes('LD'), 'group:' || t.id('A'), '1', 1);
select t.rt('MA-06/TG+SG+PG+OG+RM+AR+SU+AN: the archived group A: members of A and everybody else may not', t.codes('TG') || t.codes('SG') || t.codes('PG') || t.codes('OG') || t.codes('RM') || t.codes('AR') || t.codes('SU') || t.codes('AN'), 'group:' || t.id('A'), '0', 1);
select t.rt('G-rt-06/AD+LD+TG+SG+PG+OG+RM+AR+SU+AN: a user topic is refused for every actor', t.codes('AD') || t.codes('LD') || t.codes('TG') || t.codes('SG') || t.codes('PG') || t.codes('OG') || t.codes('RM') || t.codes('AR') || t.codes('SU') || t.codes('AN'), 'user:' || t.id('sG'), '0', 1);
select t.rt('G-rt-06/AD+LD+TG+SG+PG+OG+RM+AR+SU+AN: a wildcard group topic', t.codes('AD') || t.codes('LD') || t.codes('TG') || t.codes('SG') || t.codes('PG') || t.codes('OG') || t.codes('RM') || t.codes('AR') || t.codes('SU') || t.codes('AN'), 'group:*', '0', 1);
select t.rt('G-rt-06/AD+LD+TG+SG+PG: realtime:*', t.codes('AD') || t.codes('LD') || t.codes('TG') || t.codes('SG') || t.codes('PG'), 'realtime:*', '0', 1);
select t.rt('G-rt-06/AD+LD+TG: a malformed group id gives zero rows, not an error', t.codes('AD') || t.codes('LD') || t.codes('TG'), 'group:not-a-uuid', '0', 1);
select t.rt('G-rt-06/AD+LD+TG: trailing text after the id', t.codes('AD') || t.codes('LD') || t.codes('TG'), 'group:' || t.id('G') || 'x', '0', 1);
select t.rt('G-rt-06/AD+TG: an empty topic', t.codes('AD') || t.codes('TG'), '', '0', 1);
select t.rt('G-rt-04/AD+LD+TG+SG+PG: a presence message is never readable, even on a topic the actor may join', t.codes('AD') || t.codes('LD') || t.codes('TG') || t.codes('SG') || t.codes('PG'), 'group:' || t.id('G'), '0', 2);

-- ===== G-realtime_messages-02 .. 04: no writes ===================================================
select t.xs('G-realtime_messages-02/AD+LD+TG+SG+PG+OG+RM+AR+SU+AN: insert is refused (no INSERT policy: no browser can send, G-rt-03, G-realtime_messages-05)', t.codes('AD') || t.codes('LD') || t.codes('TG') || t.codes('SG') || t.codes('PG') || t.codes('OG') || t.codes('RM') || t.codes('AR') || t.codes('SU') || t.codes('AN'), $tap$insert into realtime.messages (topic, extension, payload, private) values ('group:' || t.id('G'), 'broadcast', '{}', true)$tap$, 'E:42501');
select t.xs('G-realtime_messages-05/AD+LD+TG+SG+PG+OG+RM+AR+SU+AN: insert of a presence message is refused too', t.codes('AD') || t.codes('LD') || t.codes('TG') || t.codes('SG') || t.codes('PG') || t.codes('OG') || t.codes('RM') || t.codes('AR') || t.codes('SU') || t.codes('AN'), $tap$insert into realtime.messages (topic, extension, payload, private) values ('group:' || t.id('G'), 'presence', '{}', true)$tap$, 'E:42501');
select t.xs('G-realtime_messages-03/AD+LD+TG+SG+PG+OG+RM+AR+SU+AN: update changes no row', t.codes('AD') || t.codes('LD') || t.codes('TG') || t.codes('SG') || t.codes('PG') || t.codes('OG') || t.codes('RM') || t.codes('AR') || t.codes('SU') || t.codes('AN'), $tap$update realtime.messages set payload = '{}' where payload->>'tap' = '1'$tap$, '0');
select t.xs('G-realtime_messages-04/AD+LD+TG+SG+PG+OG+RM+AR+SU+AN: delete removes no row', t.codes('AD') || t.codes('LD') || t.codes('TG') || t.codes('SG') || t.codes('PG') || t.codes('OG') || t.codes('RM') || t.codes('AR') || t.codes('SU') || t.codes('AN'), $tap$delete from realtime.messages where payload->>'tap' = '1'$tap$, 'E:42501');

-- ===== G-rt-08, G-rt-10 payloads =================================================================
select t.xse('G-rt-10: hiding a message sends message_hidden with the id on the group''s topic', array['coord'], $tap$select public.hide_message(t.id('m_norm'), 'tap')$tap$, $tap$select count(*)::text from realtime.messages where topic = 'group:' || t.id('G') and event = 'message_hidden' and payload::text like '%' || t.id('m_norm') || '%'$tap$, null, '1|1');
select t.xse('G-rt-08: the message_hidden payload has one key, no text and no reason', array['coord'], $tap$select public.hide_message(t.id('m_norm'), 'a private reason')$tap$, $tap$select count(*)::text from realtime.messages where event = 'message_hidden' and (payload::text like '%private reason%' or payload::text like '%Physics homework%' or (select count(*) from jsonb_object_keys(payload - 'id')) <> 1)$tap$, null, '1|0');
select t.xse('G-rt-08: no event goes on any topic but the group''s', array['coord'], $tap$select public.hide_message(t.id('m_norm'), 'tap')$tap$, $tap$select count(*)::text from realtime.messages where event in ('message_hidden', 'message_created') and topic <> 'group:' || t.id('G') and payload->>'message_id' = t.id('m_norm')::text$tap$, null, '1|0');
select is((select count(*) from pg_publication_tables where pubname = 'supabase_realtime' and schemaname in ('public', 'private'))::text, '0', 'G-rt-12: the publication supabase_realtime holds no table of this app');

select * from finish();
rollback;
