-- docs/rls-matrix.md G-fn-47 admin_group_history and G-fn-48 admin_group_events (task C.4).
-- Codes: AD coordinator, LD lead, TG/SG/PG in the group, OG other group, RM removed, AR archived group, SU can't act, AN signed out.
-- Group G's fixture messages, oldest first: m_old, m_rm, m_norm, m_att, m_erased, m_tg, m_hid, m_flag, m_adm.
begin;
\ir helpers.sqlinc
select plan(38);

-- ===== G-fn-47 admin_group_history ===============================================================
select t.xs('G-fn-47/AD+LD: admins read any group', t.codes('AD') || t.codes('LD'), $tap$select * from public.admin_group_history(t.id('G'))$tap$, '9');
select t.xs('G-fn-47/TG+SG+PG+OG+RM+AR+SU: not_found for everyone else', t.codes('TG') || t.codes('SG') || t.codes('PG') || t.codes('OG') || t.codes('RM') || t.codes('AR') || t.codes('SU'), $tap$select * from public.admin_group_history(t.id('G'))$tap$, 'E:P0001:not_found');
select t.xs('G-fn-47/AN: signed out can''t call it', t.codes('AN'), $tap$select * from public.admin_group_history(t.id('G'))$tap$, 'E:42501');
select t.x('G-fn-47/AD: an archived group is read the same way (M7)', 'coord', $tap$select * from public.admin_group_history(t.id('A'))$tap$, '1');
select t.x('G-fn-47/AD: a random group is not_found', 'coord', $tap$select * from public.admin_group_history(gen_random_uuid())$tap$, 'E:P0001:not_found');
select t.xnoaud('G-fn-47/AD: reading writes no audit entry', 'coord', $tap$select * from public.admin_group_history(t.id('G'))$tap$, '9|0');
select t.xv('G-fn-47/AD: newest first (same time: later entry first)', 'coord', $tap$(select string_agg(message_id::text, ',') from public.admin_group_history(t.id('G'), p_limit => 3))$tap$,
  t.id('m_adm') || ',' || t.id('m_flag') || ',' || t.id('m_hid'));
select t.xv('G-fn-47/AD: a hidden message keeps its original, who hid it and the reason', 'coord', $tap$(select concat_ws('/', body, status, hidden_by_name, hidden_reason) from public.admin_group_history(t.id('G')) where message_id = t.id('m_hid'))$tap$,
  (select concat_ws('/', 'hidden words here', 'hidden', display_name, 'rude') from public.profiles where id = t.id('coord')));
select t.xv('G-fn-47/AD: an erased message has no body and status erased', 'coord', $tap$(select coalesce(body, 'NULL') || '/' || status from public.admin_group_history(t.id('G')) where message_id = t.id('m_erased'))$tap$, 'NULL/erased');
select t.xv('G-fn-47/AD: flag reasons and outcome come back', 'coord', $tap$(select array_to_string(flag_reasons, ',') || '/' || coalesce(flag_outcome, 'waiting') from public.admin_group_history(t.id('G')) where message_id = t.id('m_flag'))$tap$, 'phone/waiting');
select t.xv('G-fn-47/AD: the label is the database''s (MC24)', 'coord', $tap$(select sender_label from public.admin_group_history(t.id('G')) where message_id = t.id('m_tg'))$tap$, 'Teacher');
select t.xv('G-fn-47/AD: a removed sender is not a current member', 'coord', $tap$(select sender_is_member::text from public.admin_group_history(t.id('G')) where message_id = t.id('m_rm'))$tap$, 'false');
select t.xv('G-fn-47/AD: a current sender is', 'coord', $tap$(select sender_is_member::text from public.admin_group_history(t.id('G')) where message_id = t.id('m_norm'))$tap$, 'true');
select t.xv('G-fn-47/AD: a file is named by the system and has no path', 'coord', $tap$(select kind || '/' || file_name || '/' || attachment_size from public.admin_group_history(t.id('G')) where message_id = t.id('m_att'))$tap$,
  'pdf/pdf-' || left(t.id('m_att')::text, 8) || '.pdf/500');
select t.xv('G-fn-47: no column holds a path, phone, email or login', 'su', $tap$(select count(*) from information_schema.parameters where specific_schema = 'public' and specific_name like 'admin_group_history%' and parameter_mode = 'OUT' and parameter_name ~ '(path|phone|email|login|url|status_)')$tap$, '0');
select t.x('G-fn-47/AD: type text', 'coord', $tap$select * from public.admin_group_history(t.id('G'), p_type => 'text')$tap$, '7');
select t.x('G-fn-47/AD: type pdf', 'coord', $tap$select * from public.admin_group_history(t.id('G'), p_type => 'pdf')$tap$, '1');
select t.x('G-fn-47/AD: type photo', 'coord', $tap$select * from public.admin_group_history(t.id('G'), p_type => 'photo')$tap$, '0');
select t.x('G-fn-47/AD: type hidden (erased included)', 'coord', $tap$select * from public.admin_group_history(t.id('G'), p_type => 'hidden')$tap$, '2');
select t.x('G-fn-47/AD: type flagged', 'coord', $tap$select * from public.admin_group_history(t.id('G'), p_type => 'flagged')$tap$, '2');
select t.x('G-fn-47/AD: by sender', 'coord', $tap$select * from public.admin_group_history(t.id('G'), p_sender => t.id('tG'))$tap$, '2');
select t.x('G-fn-47/AD: by time range, from inclusive and to exclusive', 'coord', $tap$select * from public.admin_group_history(t.id('G'), p_from => (select created_at from public.messages where id = t.id('m_norm')), p_to => (select created_at from public.messages where id = t.id('m_tg')))$tap$, '3');
select t.xv('G-fn-47/AD: the next page starts after the last row', 'coord', $tap$(select string_agg(message_id::text, ',') from public.admin_group_history(t.id('G'), p_before_at => (select created_at from public.messages where id = t.id('m_hid')), p_before_id => t.id('m_hid'), p_limit => 2))$tap$,
  t.id('m_tg') || ',' || t.id('m_erased'));
select t.x('G-fn-47/AD: an unknown type is invalid_value', 'coord', $tap$select * from public.admin_group_history(t.id('G'), p_type => 'video')$tap$, 'E:P0001:invalid_value');
select t.x('G-fn-47/AD: half a cursor is invalid_value', 'coord', $tap$select * from public.admin_group_history(t.id('G'), p_before_at => now())$tap$, 'E:P0001:invalid_value');
select t.x('G-fn-47/AD: from after to is invalid_value', 'coord', $tap$select * from public.admin_group_history(t.id('G'), p_from => now(), p_to => now() - interval '1 day')$tap$, 'E:P0001:invalid_value');

-- ===== G-fn-48 admin_group_events ================================================================
select t.xs('G-fn-48/TG+SG+PG+OG+RM+AR+SU: not_found for everyone else', t.codes('TG') || t.codes('SG') || t.codes('PG') || t.codes('OG') || t.codes('RM') || t.codes('AR') || t.codes('SU'), $tap$select * from public.admin_group_events(t.id('G'))$tap$, 'E:P0001:not_found');
select t.xs('G-fn-48/AN: signed out can''t call it', t.codes('AN'), $tap$select * from public.admin_group_events(t.id('G'))$tap$, 'E:42501');
select t.xs('G-fn-48/AD+LD: admins read any group''s changes', t.codes('AD') || t.codes('LD'), $tap$select * from public.admin_group_events(t.id('G'))$tap$, '2');
select t.x('G-fn-48/AD: an archived group the same way', 'coord', $tap$select * from public.admin_group_events(t.id('A'))$tap$, '0');
select t.xnoaud('G-fn-48/AD: reading writes no audit entry', 'coord', $tap$select * from public.admin_group_events(t.id('G'))$tap$, '2|0');
select t.xv('G-fn-48/AD: a hide is listed with who hid it and why', 'coord', $tap$(select action || ':' || actor_name || ':' || reason from public.admin_group_events(t.id('G')) where message_id = t.id('m_hid'))$tap$,
  (select 'message.hidden:' || display_name || ':rude' from public.profiles where id = t.id('coord')));
select t.xv('G-fn-48/AD: an erasure is listed once, as an erasure by the lead, never as a hide', 'coord', $tap$(select string_agg(action || ':' || actor_name || ':' || coalesce(reason, ''), ',') from public.admin_group_events(t.id('G')) where message_id = t.id('m_erased'))$tap$,
  (select 'content.erased:' || display_name || ':legal request' from public.profiles where id = t.id('lead')));
select t.xv('G-fn-48/AD: the next page starts after the last row', 'coord', $tap$(with f as (select at, event_key from public.admin_group_events(t.id('G')) order by at desc, event_key desc)
  select (select array_agg(event_key) from public.admin_group_events(t.id('G'), p_before_at => (select at from f limit 1), p_before_key => (select event_key from f limit 1)))
    = (select array_agg(event_key) from (select event_key from f offset 1) x))$tap$, 'true');
select t.seq('G-fn-48/AD: adding and removing a member is listed with both names, newest first (same time: later entry first)',
  (select 'member.removed:' || c.display_name || ':' || s.display_name || ',member.added:' || c.display_name || ':' || s.display_name from public.profiles c, public.profiles s where c.id = t.id('coord') and s.id = t.id('fs1')),
  '_coord', $tap$select * from public.add_members(t.id('G'), array[t.id('fs1')]::uuid[])$tap$,
  '_coord', $tap$select public.remove_member(t.id('G'), t.id('fs1'))$tap$,
  'val:coord', $tap$(select string_agg(action || ':' || actor_name || ':' || person_name, ',' order by at desc, event_key desc) from public.admin_group_events(t.id('G')) where action like 'member.%')$tap$);
select t.seq('G-fn-48/AD: archive and restore are listed with the reason',
  'group.restored:,group.archived:term over',
  '_coord', $tap$select public.archive_group(t.id('G'), 'term over')$tap$,
  '_coord', $tap$select public.restore_group(t.id('G'))$tap$,
  'val:coord', $tap$(select string_agg(action || ':' || coalesce(reason, ''), ',' order by at desc, event_key desc) from public.admin_group_events(t.id('G')) where action like 'group.%')$tap$);
select t.xv('G-fn-48/AD: another group''s events never appear', 'coord', $tap$(select count(*) from public.admin_group_events(t.id('H')))$tap$, '0');
select t.x('G-fn-48/AD: half a cursor is invalid_value', 'coord', $tap$select * from public.admin_group_events(t.id('G'), p_before_key => 'a1')$tap$, 'E:P0001:invalid_value');

select * from finish();
rollback;
