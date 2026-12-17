-- docs/rls-matrix.md G-fn-49 export_group_json and G-messages-14 (no person reads attachment_path).
-- Migration 20261217100000_export_json_and_paths.
-- Codes: AD coordinator, LD lead, TG/SG/PG in the group, OG other group, RM removed, AR archived group, SU can't act, AN signed out.
-- Group G has 9 fixture messages; archived group A has 1.
begin;
\ir helpers.sqlinc
select plan(18);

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

select * from finish();
rollback;
