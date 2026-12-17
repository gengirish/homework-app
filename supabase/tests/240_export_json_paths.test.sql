-- docs/rls-matrix.md G-fn-49 export_group_json, G-messages-14 (no person reads attachment_path) and G-fn-50 attachment_path_for.
-- Migrations 20261217100000_export_json_and_paths and 20261217100100_attachment_path_for.
-- Codes: AD coordinator, LD lead, TG/SG/PG in the group, OG other group, RM removed, AR archived group, SU can't act, AN signed out.
-- Group G has 9 fixture messages; archived group A has 1.
begin;
\ir helpers.sqlinc
select plan(28);

-- ===== G-fn-49 export_group_json =================================================================
select t.xv('G-fn-49/AD: an admin gets every message in the range as one JSON array', 'coord', $tap$(select jsonb_array_length(public.export_group_json(t.id('G'), now() - interval '30 days', now() + interval '1 day', 'csv'))::text)$tap$, '9');
select t.xv('G-fn-49/LD: a lead the same', 'lead', $tap$(select jsonb_array_length(public.export_group_json(t.id('G'), now() - interval '30 days', now() + interval '1 day', 'pdf'))::text)$tap$, '9');
select t.xs('G-fn-49/TG+SG+PG+OG+RM+AR+SU: not_found for everyone else', t.codes('TG') || t.codes('SG') || t.codes('PG') || t.codes('OG') || t.codes('RM') || t.codes('AR') || t.codes('SU'), $tap$select public.export_group_json(t.id('G'), now() - interval '30 days', now() + interval '1 day', 'csv')$tap$, 'E:P0001:not_found');
select t.xs('G-fn-49/AN: signed out can''t call it', t.codes('AN'), $tap$select public.export_group_json(t.id('G'), now() - interval '30 days', now() + interval '1 day', 'csv')$tap$, 'E:42501');
select is((select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'export_group_json' and has_function_privilege('anon', p.oid, 'execute'))::text, '0', 'G-fn-49/AN: anon has no execute');
select t.x('G-fn-49/AD: a random group is not_found', 'coord', $tap$select public.export_group_json(gen_random_uuid(), now() - interval '30 days', now() + interval '1 day', 'csv')$tap$, 'E:P0001:not_found');
select t.x('G-fn-49/AD: from after to is invalid_value', 'coord', $tap$select public.export_group_json(t.id('G'), now(), now() - interval '1 day', 'csv')$tap$, 'E:P0001:invalid_value');
select t.x('G-fn-49/AD: a bad format is invalid_value (export_group checks it)', 'coord', $tap$select public.export_group_json(t.id('G'), now() - interval '30 days', now() + interval '1 day', 'docx')$tap$, 'E:P0001:invalid_value');
select t.xv('G-fn-49/AD: exactly export_group''s rows, oldest first', 'coord', $tap$(select (public.export_group_json(t.id('G'), now() - interval '30 days', now() + interval '1 day', 'csv') = (select jsonb_agg(to_jsonb(e) order by e.created_at, e.message_id) from public.export_group(t.id('G'), now() - interval '30 days', now() + interval '1 day', 'csv') e))::text)$tap$, 'true');
select t.xact('G-fn-49/AD: audited once as group.exported', 'coord', $tap$select public.export_group_json(t.id('G'), now() - interval '30 days', now() + interval '1 day', 'csv')$tap$, 'group.exported', '1|1');
select t.xv('G-fn-49/AD: no phone, email, login ID or storage path in the JSON', 'coord', $tap$(select (j::text like '%4477009%' or j::text like '%@%' or j::text like '%login.example%' or j::text like '%' || t.id('f_att') || '.pdf%')::text from public.export_group_json(t.id('G'), now() - interval '30 days', now() + interval '1 day', 'pdf') j)$tap$, 'false');
select t.xv('G-fn-49/AD: an empty range is an empty array', 'coord', $tap$(select public.export_group_json(t.id('G'), now() + interval '1 day', now() + interval '2 days', 'csv')::text)$tap$, '[]');

-- 20,000 rows is the most one export holds (EXPORT_MAX_ROWS); the archived group A already has 1.
-- The message triggers (flags, outbox, rate limit, broadcast) are off for this bulk insert only.
alter table public.messages disable trigger user;
insert into public.messages (group_id, sender_id, client_id, body)
select t.id('A'), t.id('coord'), gen_random_uuid(), 'bulk ' || i from generate_series(1, 19999) i;
alter table public.messages enable trigger user;
select t.xv('G-fn-49/AD: 20,000 rows come back in one piece (no Data API row cap)', 'coord', $tap$(select jsonb_array_length(public.export_group_json(t.id('A'), now() - interval '30 days', now() + interval '1 day', 'csv'))::text)$tap$, '20000');
alter table public.messages disable trigger user;
insert into public.messages (group_id, sender_id, client_id, body) values (t.id('A'), t.id('coord'), gen_random_uuid(), 'one too many');
alter table public.messages enable trigger user;
select t.x('G-fn-49/AD: 20,001 is too_many_rows, refused before anything is built or audited', 'coord', $tap$select public.export_group_json(t.id('A'), now() - interval '30 days', now() + interval '1 day', 'csv')$tap$, 'E:P0001:too_many_rows');

-- ===== G-messages-14 attachment_path is never granted to a person ================================
select is(has_column_privilege('authenticated', 'public.messages', 'attachment_path', 'select')::text, 'false', 'G-messages-14: authenticated can''t select attachment_path');
select is((select string_agg(a.attname::text, ',' order by a.attname) from pg_attribute a where a.attrelid = 'public.messages'::regclass and a.attnum > 0 and not a.attisdropped and has_column_privilege('authenticated', a.attrelid, a.attnum, 'select'))::text,
  'attachment_mime,attachment_size,body,client_id,created_at,erased_at,erased_by,group_id,hidden_at,hidden_by,hidden_reason,id,sender_id', 'G-messages-14: every other column is selectable');
select t.xs('G-messages-14/AD+LD+TG+SG+PG: asking for the path is refused, admins included', t.codes('AD') || t.codes('LD') || t.codes('TG') || t.codes('SG') || t.codes('PG'), $tap$select attachment_path from public.messages where id = t.id('m_att')$tap$, 'E:42501');
select t.xs('G-messages-14/AD+LD+TG+SG+PG: the message itself is still readable by id', t.codes('AD') || t.codes('LD') || t.codes('TG') || t.codes('SG') || t.codes('PG'), $tap$select id, attachment_mime, attachment_size from public.messages where id = t.id('m_att')$tap$, '1');

-- ===== G-fn-50 attachment_path_for (server-only) =================================================
select t.xs('G-fn-50/AD+LD+TG+SG+PG+OG+RM+AR+SU+AN: nobody calls it with a user token', t.codes('AD') || t.codes('LD') || t.codes('TG') || t.codes('SG') || t.codes('PG') || t.codes('OG') || t.codes('RM') || t.codes('AR') || t.codes('SU') || t.codes('AN'), $tap$select public.attachment_path_for(t.id('sG'), t.id('m_att'))$tap$, 'E:42501');
select t.xv('G-fn-50/SV: for a student in the group, the path', 'service', $tap$(select coalesce(public.attachment_path_for(t.id('sG'), t.id('m_att')), 'NULL'))$tap$, t.id('G') || '/' || t.id('f_att') || '.pdf');
select t.xv('G-fn-50/SV: for a teacher in the group, the path', 'service', $tap$(select coalesce(public.attachment_path_for(t.id('tG'), t.id('m_att')), 'NULL'))$tap$, t.id('G') || '/' || t.id('f_att') || '.pdf');
select t.xv('G-fn-50/SV: for a coordinator, the path', 'service', $tap$(select coalesce(public.attachment_path_for(t.id('coord'), t.id('m_att')), 'NULL'))$tap$, t.id('G') || '/' || t.id('f_att') || '.pdf');
select t.xv('G-fn-50/SV: for a teacher of another group, nothing', 'service', $tap$(select coalesce(public.attachment_path_for(t.id('oT'), t.id('m_att')), 'NULL'))$tap$, 'NULL');
select t.xv('G-fn-50/SV: for a removed member, nothing', 'service', $tap$(select coalesce(public.attachment_path_for(t.id('rmT'), t.id('m_att')), 'NULL'))$tap$, 'NULL');
select t.xv('G-fn-50/SV: for a suspended member, nothing', 'service', $tap$(select coalesce(public.attachment_path_for(t.id('t_susp'), t.id('m_att')), 'NULL'))$tap$, 'NULL');
select t.xv('G-fn-50/SV: a text message has no path', 'service', $tap$(select coalesce(public.attachment_path_for(t.id('coord'), t.id('m_norm')), 'NULL'))$tap$, 'NULL');
select t.xv('G-fn-50/SV: an erased message has none, even for an admin', 'service', $tap$(select coalesce(public.attachment_path_for(t.id('lead'), t.id('m_erased')), 'NULL'))$tap$, 'NULL');
select t.seq('G-fn-50/SV: after hiding: nothing for a member, the path for an admin', 'NULL|' || t.id('G') || '/' || t.id('f_att') || '.pdf', $tap$_coord$tap$, $tap$select public.hide_message(t.id('m_att'), 'tap')$tap$, $tap$val:service$tap$, $tap$(select coalesce(public.attachment_path_for(t.id('sG'), t.id('m_att')), 'NULL'))$tap$, $tap$val:service$tap$, $tap$(select coalesce(public.attachment_path_for(t.id('coord'), t.id('m_att')), 'NULL'))$tap$);

select * from finish();
rollback;
