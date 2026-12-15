-- docs/rls-matrix.md section 7: my_groups, group_people, group_messages, get_upload_limits, mark_read (G-fn-05, 06, 11, 21, 24). Written from the matrix only; the policies and function bodies were not read.
-- Codes: AD coordinator, LD lead, TG/SG/PG in the group, OG other group, RM removed, AR archived group, SU can't act (nine kinds), AN signed out, SV secret key.
-- Server-only functions: everybody but SV gets 42501 (G-refusal-07). The ones people call: anything but the allowed gets not_found.
begin;
\ir helpers.sqlinc
select plan(60);

-- ===== G-fn-05 my_groups =========================================================================
select t.xs('G-fn-05/AD+LD+OG+RM+AR: my_groups: members get their groups (G here); admins get none (MO-22); the others don''t have G', t.codes('AD') || t.codes('LD') || t.codes('OG') || t.codes('RM') || t.codes('AR'), $tap$select * from public.my_groups() where group_id = t.id('G')$tap$, '0');
select t.xs('G-fn-05/TG+SG+PG: my_groups: members get their groups (G here); admins get none (MO-22); the others don''t have G', t.codes('TG') || t.codes('SG') || t.codes('PG'), $tap$select * from public.my_groups() where group_id = t.id('G')$tap$, '1');
select t.xs('G-fn-05/SU: my_groups: members get their groups (G here); admins get none (MO-22); the others don''t have G', t.codes('SU'), $tap$select * from public.my_groups() where group_id = t.id('G')$tap$, 'E:P0001:not_found');
select t.xs('G-fn-05/AN: my_groups: members get their groups (G here); admins get none (MO-22); the others don''t have G', t.codes('AN'), $tap$select * from public.my_groups() where group_id = t.id('G')$tap$, 'E:42501');
select t.xs('G-fn-05/AD+LD: my_groups answers for every active person (admins: an empty list)', t.codes('AD') || t.codes('LD'), $tap$select * from public.my_groups()$tap$, '0');
select t.xsl('G-fn-05/TG+SG+PG+OG+RM+AR: my_groups answers for every active person (admins: an empty list)', t.codes('TG') || t.codes('SG') || t.codes('PG') || t.codes('OG') || t.codes('RM') || t.codes('AR'), $tap$select * from public.my_groups()$tap$, '%');
select t.xs('G-fn-05/SU: my_groups answers for every active person (admins: an empty list)', t.codes('SU'), $tap$select * from public.my_groups()$tap$, 'E:P0001:not_found');
select t.xs('G-fn-05/AN: my_groups answers for every active person (admins: an empty list)', t.codes('AN'), $tap$select * from public.my_groups()$tap$, 'E:42501');
select t.xs('G-fn-05/OG: other-group members read their own group H', array['oT','oS','oP'], $tap$select * from public.my_groups() where group_id = t.id('H')$tap$, '1');
select t.xs('G-fn-05/RM: a removed member who is still in H sees H and never G', array['rmS'], $tap$select * from public.my_groups()$tap$, '1');
select t.xs('G-fn-05/AR: members of the archived group have no groups', array['arT','arS','arP'], $tap$select * from public.my_groups()$tap$, '0');
select t.xs('G-fn-05/SG: no phone, email or status in any value', array['sG'], $tap$select * from public.my_groups() q where to_jsonb(q)::text like '%4477009%' or to_jsonb(q)::text like '%@%' or to_jsonb(q)::text like '%suspended%'$tap$, '0');
select t.xv('G-fn-05/SG: unread counts others'' visible messages after the read point', 'sG', $tap$(select unread_count from public.my_groups() where group_id = t.id('G'))$tap$, '3');
select t.xv('G-fn-05/TG: ... for the teacher', 'tG', $tap$(select unread_count from public.my_groups() where group_id = t.id('G'))$tap$, '2');
select t.xv('G-fn-05/SG: the preview is the first line of the last message', 'sG', $tap$(select last_preview from public.my_groups() where group_id = t.id('G'))$tap$, 'Welcome from the office');
select t.seq('G-fn-05/SG: a hidden last message shows as Removed by admin', '1|Removed by admin', $tap$coord$tap$, $tap$select public.hide_message(t.id('m_adm'), 'tap')$tap$, $tap$val:sG$tap$, $tap$(select last_preview from public.my_groups() where group_id = t.id('G'))$tap$);

-- ===== G-fn-06 group_people ======================================================================
select t.xs('G-fn-06/AD+LD+TG+SG+PG: group_people lists current members who aren''t deactivated', t.codes('AD') || t.codes('LD') || t.codes('TG') || t.codes('SG') || t.codes('PG'), $tap$select * from public.group_people(t.id('G'))$tap$, '9');
select t.xs('G-fn-06/OG+RM+AR+SU: group_people lists current members who aren''t deactivated', t.codes('OG') || t.codes('RM') || t.codes('AR') || t.codes('SU'), $tap$select * from public.group_people(t.id('G'))$tap$, 'E:P0001:not_found');
select t.xs('G-fn-06/AN: group_people lists current members who aren''t deactivated', t.codes('AN'), $tap$select * from public.group_people(t.id('G'))$tap$, 'E:42501');
select t.xs('MA-02/AD+LD+TG+SG+PG+OG+RM+AR+SU: a made-up group id gives the same refusal as a real one the caller can''t read', t.codes('AD') || t.codes('LD') || t.codes('TG') || t.codes('SG') || t.codes('PG') || t.codes('OG') || t.codes('RM') || t.codes('AR') || t.codes('SU'), $tap$select * from public.group_people(gen_random_uuid())$tap$, 'E:P0001:not_found');
select t.xs('MA-02/AN: a made-up group id gives the same refusal as a real one the caller can''t read', t.codes('AN'), $tap$select * from public.group_people(gen_random_uuid())$tap$, 'E:42501');
select t.xv('G-fn-06/AD: the labels: teacher', 'coord', $tap$(select label from public.group_people(t.id('G')) where person_id = t.id('tG'))$tap$, 'Teacher');
select t.xv('G-fn-06/AD: student', 'coord', $tap$(select label from public.group_people(t.id('G')) where person_id = t.id('sG'))$tap$, 'Student');
select t.xv('G-fn-06/AD: a parent of a current member', 'coord', $tap$(select label from public.group_people(t.id('G')) where person_id = t.id('pG'))$tap$, 'Parent of Riya K.');
select t.xv('G-fn-06/AD: a parent of two current members names both', 'coord', $tap$(select (label like 'Parent of %' and label like '%Riya K.%' and label like '%Kabir K.%')::text from public.group_people(t.id('G')) where person_id = t.id('p2'))$tap$, 'true');
select t.xv('MA-15/AD: a parent whose only child is in another group is just Parent', 'coord', $tap$(select label from public.group_people(t.id('G')) where person_id = t.id('pX'))$tap$, 'Parent');
select t.xv('G-fn-06/SG: is_me marks the caller', 'sG', $tap$(select is_me::text from public.group_people(t.id('G')) where person_id = t.id('sG'))$tap$, 'true');
select t.xv('G-fn-06/SG: no removed member, deactivated person or admin is listed', 'sG', $tap$(select count(*) from public.group_people(t.id('G')) where person_id in (t.id('rmS'), t.id('rmT'), t.id('rmP'), t.id('p_deact'), t.id('coord'), t.id('lead')))$tap$, '0');
select t.xv('G-fn-06/SG: a suspended member is listed and nothing says so', 'sG', $tap$(select count(*) from public.group_people(t.id('G')) q where person_id = t.id('t_susp') and to_jsonb(q)::text not like '%suspended%')$tap$, '1');
select t.xs('MA-11/SG: no phone, email, login ID or status in any value', array['sG'], $tap$select * from public.group_people(t.id('G')) q where to_jsonb(q)::text like '%4477009%' or to_jsonb(q)::text like '%@%' or to_jsonb(q)::text ilike '%status%'$tap$, '0');

-- ===== G-fn-24 group_messages ====================================================================
select t.xs('G-fn-24/AD+LD+TG+SG+PG: group_messages: admins and current members; hidden and erased come back as placeholders', t.codes('AD') || t.codes('LD') || t.codes('TG') || t.codes('SG') || t.codes('PG'), $tap$select * from public.group_messages(t.id('G'))$tap$, '9');
select t.xs('G-fn-24/OG+RM+AR+SU: group_messages: admins and current members; hidden and erased come back as placeholders', t.codes('OG') || t.codes('RM') || t.codes('AR') || t.codes('SU'), $tap$select * from public.group_messages(t.id('G'))$tap$, 'E:P0001:not_found');
select t.xs('G-fn-24/AN: group_messages: admins and current members; hidden and erased come back as placeholders', t.codes('AN'), $tap$select * from public.group_messages(t.id('G'))$tap$, 'E:42501');
select t.xs('G-fn-24/AD+LD: an archived group: admins only (MA-06)', t.codes('AD') || t.codes('LD'), $tap$select * from public.group_messages(t.id('A'))$tap$, '1');
select t.xs('G-fn-24/TG+SG+PG+OG+RM+AR+SU: an archived group: admins only (MA-06)', t.codes('TG') || t.codes('SG') || t.codes('PG') || t.codes('OG') || t.codes('RM') || t.codes('AR') || t.codes('SU'), $tap$select * from public.group_messages(t.id('A'))$tap$, 'E:P0001:not_found');
select t.xs('G-fn-24/AN: an archived group: admins only (MA-06)', t.codes('AN'), $tap$select * from public.group_messages(t.id('A'))$tap$, 'E:42501');
select t.xs('G-fn-24/SG: the limit argument counts', array['sG'], $tap$select * from public.group_messages(t.id('G'), null, null, 3)$tap$, '3');
select t.xs('G-fn-24/SG: a limit over 100 is cut to 100 at most (only 9 exist)', array['sG'], $tap$select * from public.group_messages(t.id('G'), null, null, 1000)$tap$, '9');
select t.xs('G-fn-24/SG: ''after'' returns the later messages', array['sG'], $tap$select * from public.group_messages(t.id('G'), null, now() - interval '65 minutes')$tap$, '1');
select t.xs('G-fn-24/SG: ''before'' returns the earlier ones', array['sG'], $tap$select * from public.group_messages(t.id('G'), now() - interval '4 hours')$tap$, '2');
select t.xv('G-messages-07/SG: a hidden message has is_hidden and no body or attachment', 'sG', $tap$(select (is_hidden and body is null and attachment_mime is null and attachment_size is null)::text from public.group_messages(t.id('G')) where id = t.id('m_hid'))$tap$, 'true');
select t.xv('G-fn-24/SG: an erased message too', 'sG', $tap$(select (is_hidden and body is null)::text from public.group_messages(t.id('G')) where id = t.id('m_erased'))$tap$, 'true');
select t.xv('G-fn-24/AD: also for admins (the originals are in messages and audit_log)', 'coord', $tap$(select (is_hidden and body is null)::text from public.group_messages(t.id('G')) where id = t.id('m_hid'))$tap$, 'true');
select t.xv('MA-64/SG: a removed member''s name and label still show on their message', 'sG', $tap$(select sender_name || '/' || sender_label from public.group_messages(t.id('G')) where id = t.id('m_rm'))$tap$, 'Leo F./Student');
select t.xv('MA-64/SG: an admin who posted shows with the label Admin', 'sG', $tap$(select sender_name || '/' || sender_label from public.group_messages(t.id('G')) where id = t.id('m_adm'))$tap$, 'Kavya M./Admin');
select t.xv('G-fn-24/SG: is_mine', 'sG', $tap$(select is_mine::text from public.group_messages(t.id('G')) where id = t.id('m_norm'))$tap$, 'true');
select t.xv('G-fn-24/SG: the attachment''s mime and size come back', 'sG', $tap$(select attachment_mime || '/' || attachment_size from public.group_messages(t.id('G')) where id = t.id('m_att'))$tap$, 'application/pdf/500');
select t.xs('MA-11/SG: no phone, email, login ID, status, path or flag in any value', array['sG'], $tap$select * from public.group_messages(t.id('G')) q where to_jsonb(q)::text like '%4477009%' or to_jsonb(q)::text like '%@%' or to_jsonb(q)::text ilike '%status%' or to_jsonb(q)::text ilike '%flag%' or to_jsonb(q)::text like '%' || t.id('f_att') || '%'$tap$, '0');
select t.seq('MA-05: remove a member, add them back: they see the whole history again, the messages sent while away included', '1|E:P0001:not_found|1|1|10', $tap$coord$tap$, $tap$select public.remove_member(t.id('G'), t.id('sGH'))$tap$, $tap$val:sGH$tap$, $tap$(select count(*) from public.group_messages(t.id('G')))$tap$, $tap$coord$tap$, $tap$select 1 from public.add_members(t.id('G'), array[t.id('sGH')])$tap$, $tap$coord$tap$, $tap$select 1 from public.send_message(t.id('G'), gen_random_uuid(), 'while away')$tap$, $tap$val:sGH$tap$, $tap$(select count(*) from public.group_messages(t.id('G')))$tap$);

-- ===== G-fn-11 mark_read =========================================================================
select t.xs('G-fn-11/AD+LD+OG+RM+AR+SU: mark_read: members only; admins are never members (MO-22, MA-76)', t.codes('AD') || t.codes('LD') || t.codes('OG') || t.codes('RM') || t.codes('AR') || t.codes('SU'), $tap$select public.mark_read(t.id('G'), t.id('m_adm'))$tap$, 'E:P0001:not_found');
select t.xs('G-fn-11/TG+SG+PG: mark_read: members only; admins are never members (MO-22, MA-76)', t.codes('TG') || t.codes('SG') || t.codes('PG'), $tap$select public.mark_read(t.id('G'), t.id('m_adm'))$tap$, '1');
select t.xs('G-fn-11/AN: mark_read: members only; admins are never members (MO-22, MA-76)', t.codes('AN'), $tap$select public.mark_read(t.id('G'), t.id('m_adm'))$tap$, 'E:42501');
select t.xv('G-fn-11/SG: returns the unread total across their groups', 'sG', $tap$public.mark_read(t.id('G'), t.id('m_adm'))$tap$, '0');
select t.xs('MA-75/SG: a message from another group: not_found', array['sG'], $tap$select public.mark_read(t.id('G'), t.id('m_h'))$tap$, 'E:P0001:not_found');
select t.xse('MA-75/SG: an older message than the read point changes nothing', array['sG'], $tap$select public.mark_read(t.id('G'), t.id('m_old'))$tap$, null, t.snap('public.group_members'), '1|same');
select t.seq('G-group_members-06: last_read_at moves forward to the message''s database time', '1|true', $tap$sG$tap$, $tap$select public.mark_read(t.id('G'), t.id('m_adm'))$tap$, $tap$val:su$tap$, $tap$(select (last_read_at = (select created_at from public.messages where id = t.id('m_adm')))::text from public.group_members where group_id = t.id('G') and person_id = t.id('sG') and removed_at is null)$tap$);

-- ===== G-fn-21 get_upload_limits =================================================================
select t.xs('G-fn-21/AD+LD+TG+SG+PG+OG+RM+AR: get_upload_limits answers every active person', t.codes('AD') || t.codes('LD') || t.codes('TG') || t.codes('SG') || t.codes('PG') || t.codes('OG') || t.codes('RM') || t.codes('AR'), $tap$select * from public.get_upload_limits()$tap$, '1');
select t.xs('G-fn-21/SU: get_upload_limits answers every active person', t.codes('SU'), $tap$select * from public.get_upload_limits()$tap$, 'E:P0001:not_found');
select t.xs('G-fn-21/AN: get_upload_limits answers every active person', t.codes('AN'), $tap$select * from public.get_upload_limits()$tap$, 'E:42501');
select t.xv('G-fn-21/SG: 10 MB, three types, one file', 'sG', $tap$(select max_file_bytes::text || '/' || max_files_per_message::text || '/' || cardinality(allowed_mime)::text from public.get_upload_limits())$tap$, '10485760/1/3');

select * from finish();
rollback;
