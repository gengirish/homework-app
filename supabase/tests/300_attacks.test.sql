-- docs/rls-matrix.md section 11 (MA-01 to MA-76: the attacks that run in SQL; the live ones are in tests/api). Written from the matrix only; the policies and function bodies were not read.
-- Codes: AD coordinator, LD lead, TG/SG/PG in the group, OG other group, RM removed, AR archived group, SU can't act (nine kinds), AN signed out, SV secret key.
begin;
\ir helpers.sqlinc
select plan(130);

-- ===== MA-01 to MA-08 groups, removal, archive ===================================================
select t.xs('MA-01/OG: select groups of this group by id gives zero rows', array['OG'], $tap$select * from public.groups where id = t.id('G')$tap$, '0');
select t.xs('MA-01/OG: select messages of this group by id gives zero rows', array['OG'], $tap$select id from public.messages where group_id = t.id('G')$tap$, '0');
select t.xs('MA-01/OG: select group_members of this group by id gives zero rows', array['OG'], $tap$select * from public.group_members where group_id = t.id('G')$tap$, '0');
select t.xs('MA-02/OG+RM+AR+SU: group_people of a group that is not theirs', t.codes('OG') || t.codes('RM') || t.codes('AR') || t.codes('SU'), $tap$select * from public.group_people(t.id('G'))$tap$, 'E:P0001:not_found');
select t.xs('MA-02/AN: group_people of a group that is not theirs', t.codes('AN'), $tap$select * from public.group_people(t.id('G'))$tap$, 'E:42501');
select t.xs('MA-02/OG+RM+AR+SU: mark_read in a group that is not theirs', t.codes('OG') || t.codes('RM') || t.codes('AR') || t.codes('SU'), $tap$select public.mark_read(t.id('G'), t.id('m_norm'))$tap$, 'E:P0001:not_found');
select t.xs('MA-02/AN: mark_read in a group that is not theirs', t.codes('AN'), $tap$select public.mark_read(t.id('G'), t.id('m_norm'))$tap$, 'E:42501');
select t.xs('MA-02/OG: a random group id gives the identical error', array['OG'], $tap$select * from public.group_people(gen_random_uuid())$tap$, 'E:P0001:not_found');
select t.xs('MA-03/RM: the group''s messages (their own included) are gone with the old token', array['RM'], $tap$select id from public.messages where group_id = t.id('G')$tap$, '0');
select t.xs('MA-03/RM: group_people is not_found', array['RM'], $tap$select * from public.group_people(t.id('G'))$tap$, 'E:P0001:not_found');
select t.xs('MA-03/RM: group_messages is not_found', array['RM'], $tap$select * from public.group_messages(t.id('G'))$tap$, 'E:P0001:not_found');
select t.xs('MA-03/RM: prepare_upload is not_found', array['RM'], $tap$select * from public.prepare_upload(t.id('G'), 'image/png', 10)$tap$, 'E:P0001:not_found');
select t.xv('MA-03/RM: my_groups no longer lists the group', 'rmS', $tap$(select count(*) from public.my_groups() where group_id = t.id('G'))$tap$, '0');
select t.xs('MA-06/AR: the archived group: zero rows', array['AR'], $tap$select * from public.groups where id = t.id('A')$tap$, '0');
select t.xs('MA-06/AR: its messages: zero rows', array['AR'], $tap$select id from public.messages where group_id = t.id('A')$tap$, '0');
select t.xs('MA-06/AR: group_messages is not_found', array['AR'], $tap$select * from public.group_messages(t.id('A'))$tap$, 'E:P0001:not_found');
select t.xs('MA-06/AR: group_people is not_found', array['AR'], $tap$select * from public.group_people(t.id('A'))$tap$, 'E:P0001:not_found');
select t.xs('MA-06/AR: send_message is not_found', array['AR'], $tap$select * from public.send_message(t.id('A'), gen_random_uuid(), 'x')$tap$, 'E:P0001:not_found');
select t.xs('MA-06/AR: prepare_upload is not_found', array['AR'], $tap$select * from public.prepare_upload(t.id('A'), 'image/png', 10)$tap$, 'E:P0001:not_found');
select t.xs('MA-07/AD+LD: send_message in an archived group is group_archived', array['coord','lead'], $tap$select * from public.send_message(t.id('A'), gen_random_uuid(), 'x')$tap$, 'E:P0001:group_archived');
select t.xse('MA-07/AD: nothing was stored', array['coord'], $tap$select * from public.send_message(t.id('A'), gen_random_uuid(), 'tap-nothing')$tap$, $tap$select count(*)::text from public.messages where body = 'tap-nothing'$tap$, null, 'E:P0001:group_archived');

-- ===== MA-09 to MA-15 contacts and profiles ======================================================
select t.xs('MA-09/TG+SG+PG: person_contacts selected directly: zero rows', array['tG','sG','pG'], $tap$select * from public.person_contacts$tap$, '0');
select t.xs('MA-09/TG+SG+PG: contacts joined to profiles: zero rows', array['tG','sG','pG'], $tap$select p.id, c.phone from public.profiles p join public.person_contacts c on c.person_id = p.id$tap$, '0');
select t.xs('MA-09/TG+SG+PG: contacts joined to group_members: zero rows', array['tG','sG','pG'], $tap$select c.email from public.group_members m join public.person_contacts c on c.person_id = m.person_id$tap$, '0');
select t.xs('MA-10/AD+LD: an admin selects profiles with select *', t.codes('AD') || t.codes('LD'), $tap$select * from public.profiles$tap$, 'E:42501');
select t.xs('MA-10/AD+LD: an admin selects the status column', t.codes('AD') || t.codes('LD'), $tap$select status from public.profiles$tap$, 'E:42501');
select t.xs('MA-10/AD+LD: an admin selects is_lead', t.codes('AD') || t.codes('LD'), $tap$select is_lead from public.profiles$tap$, 'E:42501');
select t.xs('MA-11/TG+SG+PG: group_people has no phone, email or login ID in any value', array['tG','sG','pG'], $tap$select * from (select to_jsonb(q)::text as j from public.group_people(t.id('G')) q) w where j ~ '(@|4477009|login\.example)'$tap$, '0');
select t.xs('MA-11/TG+SG+PG: group_messages has none either', array['tG','sG','pG'], $tap$select * from (select to_jsonb(q)::text as j from public.group_messages(t.id('G')) q) w where j ~ '(@|4477009|login\.example)'$tap$, '0');
select t.xs('MA-11/TG+SG+PG: my_groups has none either', array['tG','sG','pG'], $tap$select * from (select to_jsonb(q)::text as j from public.my_groups() q) w where j ~ '(@|4477009|login\.example)'$tap$, '0');
select t.xs('MA-11/TG+SG+PG: group_people has no status or is_lead of anyone', array['tG','sG','pG'], $tap$select * from (select to_jsonb(q)::text as j from public.group_people(t.id('G')) q) w where j ~ '(is_lead|status)'$tap$, '0');
select t.xs('MA-11/TG+SG+PG: export_group is not_found', array['tG','sG','pG'], $tap$select * from public.export_group(t.id('G'), now() - interval '1 day', now(), 'csv')$tap$, 'E:P0001:not_found');
select t.xs('MA-11/TG+SG+PG: push_health is not_found', array['tG','sG','pG'], $tap$select public.push_health(7)$tap$, 'E:P0001:not_found');
select t.xs('MA-14/TG+SG+PG+OG+RM+AR: select parent_links: zero rows', t.codes('TG') || t.codes('SG') || t.codes('PG') || t.codes('OG') || t.codes('RM') || t.codes('AR'), $tap$select * from public.parent_links$tap$, '0');
select t.xv('MA-15/pX: a parent whose only linked child is in another group is labelled Parent, with no name', 'pX', $tap$(select label from public.group_people(t.id('G')) where is_me)$tap$, 'Parent');

-- ===== MA-16 to MA-21 no direct messages, no time travel, immutability, lead-only erase ==========
select t.xs('MA-16/SG: insert into groups is refused', array['sG'], $tap$insert into public.groups (name, subject_id, class_id) values ('Tap dm', t.id('sub_phys'), t.id('cl_y10'))$tap$, 'E:42501');
select t.xs('MA-16/SG: insert into group_members is refused', array['sG'], $tap$insert into public.group_members (group_id, person_id) values (t.id('G'), t.id('sG'))$tap$, 'E:42501');
select t.xs('MA-16/SG: create_group is not_found', array['sG'], $tap$select public.create_group('Tap dm', t.id('sub_phys'), t.id('cl_y10'))$tap$, 'E:P0001:not_found');
select t.xs('MA-16/SG: add_members is not_found', array['sG'], $tap$select * from public.add_members(t.id('G'), array[t.id('fs1')])$tap$, 'E:P0001:not_found');
select t.xs('MA-16/SG: send_message with a made-up group is not_found', array['sG'], $tap$select * from public.send_message(gen_random_uuid(), gen_random_uuid(), 'hi')$tap$, 'E:P0001:not_found');
select t.xs('MA-17/TG+SG: insert into messages with created_at last week is refused', array['tG','sG'], $tap$insert into public.messages (group_id, sender_id, body, created_at) values (t.id('G'), t.id('sG'), 'old', now() - interval '7 days')$tap$, 'E:42501');
select t.xs('MA-18/SG: update of their own message is refused', array['sG'], $tap$update public.messages set body = 'edited' where id = t.id('m_norm')$tap$, 'E:42501');
select t.xs('MA-18/SG: update with hidden_at set is refused', array['sG'], $tap$update public.messages set hidden_at = now() where id = t.id('m_norm')$tap$, 'E:42501');
select t.xs('MA-18/SG: delete of their own message is refused', array['sG'], $tap$delete from public.messages where id = t.id('m_norm')$tap$, 'E:42501');
select t.xs('MA-19/SV: the secret key can''t change a body (immutable)', array['service'], $tap$update public.messages set body = 'x' where id = t.id('m_norm')$tap$, 'E:42501');
select t.xs('MA-19/SV: the secret key can''t delete a message (no_delete)', array['service'], $tap$delete from public.messages where id = t.id('m_norm')$tap$, 'E:42501');
select t.xs('MA-20/TG+SG+PG: hide_message is not_found', array['tG','sG','pG'], $tap$select public.hide_message(gen_random_uuid(), 'x')$tap$, 'E:P0001:not_found');
select t.xs('MA-20/TG+SG+PG: review_flag is not_found', array['tG','sG','pG'], $tap$select public.review_flag(gen_random_uuid())$tap$, 'E:P0001:not_found');
select todo('erase_content is P1 and not built yet', 1);
select t.xs('MA-20/TG+SG+PG: erase_content is not_found', array['tG','sG','pG'], $tap$select public.erase_content(gen_random_uuid(), 'x')$tap$, 'E:P0001:not_found');
select t.xs('MA-20/TG+SG+PG: update_group is not_found', array['tG','sG','pG'], $tap$select public.update_group(t.id('G'), 'Tap x', t.id('sub_phys'), t.id('cl_y10'))$tap$, 'E:P0001:not_found');
select t.xs('MA-20/TG+SG+PG: link_parent is not_found', array['tG','sG','pG'], $tap$select public.link_parent(t.id('pG'), t.id('sG'))$tap$, 'E:P0001:not_found');
select todo('erase_content is P1 and not built yet', 1);
select t.xs('MA-21/AD: erase_content as a coordinator is not_found', array['coord'], $tap$select public.erase_content(t.id('m_norm'), 'x')$tap$, 'E:P0001:not_found');

-- ===== MA-22 to MA-24 hidden messages ============================================================
select t.xs('MA-22/TG+SG+PG: a hidden message selected by id: zero rows', array['tG','sG','pG'], $tap$select id from public.messages where id = t.id('m_hid')$tap$, '0');
select t.xs('MA-22/TG+SG+PG: in a list of hidden messages: zero rows', array['tG','sG','pG'], $tap$select id from public.messages where group_id = t.id('G') and hidden_at is not null$tap$, '0');
select t.xs('MA-22/TG+SG+PG: by a text filter on body: zero rows', array['tG','sG','pG'], $tap$select id from public.messages where body like '%hidden words%'$tap$, '0');
select t.xv('MA-22/TG: group_messages shows is_hidden true with no body and no attachment', 'tG', $tap$(select (is_hidden and body is null and attachment_mime is null)::text from public.group_messages(t.id('G')) where id = t.id('m_hid'))$tap$, 'true');
select t.xv('MA-22/TG: the hidden text appears nowhere in group_messages', 'tG', $tap$(select count(*) from public.group_messages(t.id('G')) where body = 'hidden words here')$tap$, '0');
select t.xv('MA-23/AD: an admin still reads the original in messages', 'coord', $tap$(select body from public.messages where id = t.id('m_hid'))$tap$, 'hidden words here');
select t.xnoaud('MA-24/AD: hiding twice leaves no second entry', 'coord', $tap$select public.hide_message(t.id('m_hid'), 'again')$tap$, '1|0');

-- ===== MA-27 and MA-30 files =====================================================================
select t.xs('MA-27/OG: prepare_upload for this group is not_found', array['OG'], $tap$select * from public.prepare_upload(t.id('G'), 'image/png', 10)$tap$, 'E:P0001:not_found');
select t.xs('MA-30/TG+SG+PG: no storage path in group_messages', array['tG','sG','pG'], $tap$select * from (select to_jsonb(q)::text as j from public.group_messages(t.id('G')) q) w where j like '%.pdf%' or j like '%chat-attachments%'$tap$, '0');

-- ===== MA-31 to MA-34 people who can't act =======================================================
select t.xs('MA-31/SU: messages: zero rows', array['SU4'], $tap$select id from public.messages$tap$, '0');
select t.xs('MA-31/SU: groups: zero rows', array['SU4'], $tap$select * from public.groups$tap$, '0');
select t.xs('MA-31/SU: group_members: zero rows', array['SU4'], $tap$select * from public.group_members$tap$, '0');
select t.xs('MA-31/SU: person_contacts: zero rows', array['SU4'], $tap$select * from public.person_contacts$tap$, '0');
select t.xs('MA-31/SU: push_subscriptions: zero rows', array['SU4'], $tap$select * from public.push_subscriptions$tap$, 'E:42501');
select t.xs('MA-31/SU: group_people is not_found', array['SU4'], $tap$select * from public.group_people(t.id('G'))$tap$, 'E:P0001:not_found');
select t.xs('MA-31/SU: group_messages is not_found', array['SU4'], $tap$select * from public.group_messages(t.id('G'))$tap$, 'E:P0001:not_found');
select t.xs('MA-31/SU: send_message is not_found', array['SU4'], $tap$select * from public.send_message(t.id('G'), gen_random_uuid(), 'x')$tap$, 'E:P0001:not_found');
select t.xs('MA-31/SU: my_groups is not_found', array['SU4'], $tap$select * from public.my_groups()$tap$, 'E:P0001:not_found');
select t.xs('MA-31/SU: prepare_upload is not_found', array['SU4'], $tap$select * from public.prepare_upload(t.id('G'), 'image/png', 10)$tap$, 'E:P0001:not_found');
select t.xs('MA-31/SU: admin_people is not_found for a suspended admin', array['coord_susp','lead_susp'], $tap$select * from public.admin_people()$tap$, 'E:P0001:not_found');
select t.xv('MA-32/SU: my_account gives a suspended teacher their own row', 't_susp', $tap$(select count(*) from public.my_account())$tap$, '1');
select t.xv('MA-32/SU: and their own display name', 't_susp', $tap$(select display_name from public.my_account())$tap$, 'Mr Haddad');
select t.xs('MA-34/SU: a token with no session, an ended session, a link sign-in or someone else''s session gets nothing', array['ghost:tG','nosid:tG','link:tG','wrongsid:tG'], $tap$select id from public.messages$tap$, '0');
select t.xs('MA-34/SU: ... and not_found from functions', array['ghost:tG','nosid:tG','link:tG','wrongsid:tG'], $tap$select * from public.group_messages(t.id('G'))$tap$, 'E:P0001:not_found');
select t.xs('MA-34/SU: a token for a user with no profile gets not_found', array['noprof'], $tap$select * from public.group_messages(t.id('G'))$tap$, 'E:P0001:not_found');

-- ===== MA-36 and MA-37 leads =====================================================================
select t.xs('MA-36/AD: a coordinator can''t suspend a lead', array['coord'], $tap$select public.set_user_status(t.id('lead'), 'suspended', 'x')$tap$, 'E:P0001:not_found');
select t.xs('MA-36/AD: a coordinator can''t demote a lead', array['coord'], $tap$select public.set_lead(t.id('lead'), false)$tap$, 'E:P0001:not_found');
select t.xs('MA-36/AD: a coordinator can''t suspend another coordinator', array['coord'], $tap$select public.set_user_status(t.id('coord2'), 'suspended', 'x')$tap$, 'E:P0001:not_found');
select t.xs('MA-36/AD: a coordinator can''t update a lead''s profile directly', array['coord'], $tap$update public.profiles set display_name = 'x' where id = t.id('lead')$tap$, '0');
select t.xs('MA-37/LD: a lead can''t suspend themselves', array['lead'], $tap$select public.set_user_status(t.id('lead'), 'suspended', 'x')$tap$, 'E:P0001:not_allowed');
select t.xs('MA-37/LD: a lead can''t demote themselves', array['lead'], $tap$select public.set_lead(t.id('lead'), false)$tap$, 'E:P0001:not_allowed');

-- ===== MA-39 and MA-40 push tables ===============================================================
select t.xs('MA-39/TG+SG+PG: insert into push_subscriptions with someone else''s user_id is refused', array['tG','sG','pG'], $tap$insert into public.push_subscriptions (user_id, endpoint, p256dh, auth, platform) values (t.id('coord'), 'https://fcm.googleapis.com/fcm/send/x', 'a', 'b', 'android')$tap$, 'E:42501');
select t.xs('MA-40/TG+SG+PG: p256dh of their own is refused', array['tG','sG','pG'], $tap$select p256dh from public.push_subscriptions$tap$, 'E:42501');
select t.xs('MA-40/TG+SG+PG: push_outbox is refused', array['tG','sG','pG'], $tap$select * from public.push_outbox$tap$, 'E:42501');

-- ===== MA-45 and MA-47 sending ===================================================================
select t.xs('MA-45/SG: an empty message is invalid_value', array['sG'], $tap$select * from public.send_message(t.id('G'), gen_random_uuid(), '')$tap$, 'E:P0001:invalid_value');
select t.xs('MA-47/sGH: another group''s message id as client_id gives an ordinary new message', array['sGH'], $tap$select * from public.send_message(t.id('G'), t.id('m_h'), 'ordinary')$tap$, '1');

-- ===== MA-51 to MA-53 audit and flags ============================================================
select t.xs('MA-51/TG+SG+PG: audit_log is refused', array['tG','sG','pG'], $tap$select * from public.audit_log$tap$, '0');
select t.xs('MA-52/AD+LD: update audit_log is refused', array['coord','lead'], $tap$update public.audit_log set reason = 'x'$tap$, 'E:42501');
select t.xs('MA-52/AD+LD: delete from audit_log is refused', array['coord','lead'], $tap$delete from public.audit_log$tap$, 'E:42501');
select t.xsl('MA-52/SV: the secret key can''t update audit_log', array['service'], $tap$update public.audit_log set reason = 'x'$tap$, 'E:%');
select t.xsl('MA-52/SV: nor delete from it', array['service'], $tap$delete from public.audit_log$tap$, 'E:%');
select t.xsl('MA-53/s2: the sender of a flagged message reads no message_flags row', array['s2'], $tap$select * from public.message_flags$tap$, '%');
select t.xs('MA-53/s2: group_messages has no flag column or value', array['s2'], $tap$select * from (select to_jsonb(q)::text as j from public.group_messages(t.id('G')) q) w where j ~ '(flag|reasons)'$tap$, '0');

-- ===== MA-63 to MA-67 profiles, members, people ==================================================
select t.xs('MA-63/TG: their own profile row: zero rows', array['tG'], $tap$select * from public.profiles where id = t.id('tG')$tap$, 'E:42501');
select t.xs('MA-63/TG: another person''s profile row: zero rows', array['tG'], $tap$select * from public.profiles where id <> t.id('tG')$tap$, 'E:42501');
select t.xs('MA-63/SG: their own profile row: zero rows', array['sG'], $tap$select * from public.profiles where id = t.id('sG')$tap$, 'E:42501');
select t.xs('MA-63/SG: another person''s profile row: zero rows', array['sG'], $tap$select * from public.profiles where id <> t.id('sG')$tap$, 'E:42501');
select t.xs('MA-63/PG: their own profile row: zero rows', array['pG'], $tap$select * from public.profiles where id = t.id('pG')$tap$, 'E:42501');
select t.xs('MA-63/PG: another person''s profile row: zero rows', array['pG'], $tap$select * from public.profiles where id <> t.id('pG')$tap$, 'E:42501');
select t.xs('MA-63/OG: their own profile row: zero rows', array['oS'], $tap$select * from public.profiles where id = t.id('oS')$tap$, 'E:42501');
select t.xs('MA-63/OG: another person''s profile row: zero rows', array['oS'], $tap$select * from public.profiles where id <> t.id('oS')$tap$, 'E:42501');
select t.xs('MA-63/RM: their own profile row: zero rows', array['rmS'], $tap$select * from public.profiles where id = t.id('rmS')$tap$, 'E:42501');
select t.xs('MA-63/RM: another person''s profile row: zero rows', array['rmS'], $tap$select * from public.profiles where id <> t.id('rmS')$tap$, 'E:42501');
select t.xs('MA-63/AR: their own profile row: zero rows', array['arS'], $tap$select * from public.profiles where id = t.id('arS')$tap$, 'E:42501');
select t.xs('MA-63/AR: another person''s profile row: zero rows', array['arS'], $tap$select * from public.profiles where id <> t.id('arS')$tap$, 'E:42501');
select t.xv('MA-64/SG: a removed member''s name shows on their earlier messages', 'sG', $tap$(select sender_name from public.group_messages(t.id('G')) where id = t.id('m_rm'))$tap$, 'Leo F.');
select t.xv('MA-64/SG: neither a removed member nor an admin is in group_people', 'sG', $tap$(select count(*) from public.group_people(t.id('G')) where person_id in (t.id('rmS'), t.id('coord')))$tap$, '0');
select t.xv('MA-65/SG: group_members shows only their own current row', 'sG', $tap$(select count(*) from public.group_members where group_id = t.id('G'))$tap$, '1');
select t.xs('MA-66/AD: a deactivated person is not_allowed', array['coord'], $tap$select * from public.add_members(t.id('G'), array[t.id('deact_free')])$tap$, 'E:P0001:not_allowed');
select t.xs('MA-66/AD: a random id is not_found', array['coord'], $tap$select * from public.add_members(t.id('G'), array[gen_random_uuid()])$tap$, 'E:P0001:not_found');

-- ===== MA-67 and MA-71 direct deletes and writes =================================================
select t.xs('MA-67/AD+LD: delete from groups directly is refused', array['coord','lead'], $tap$delete from public.groups$tap$, 'E:42501');
select t.xs('MA-67/AD+LD: delete from group_members directly is refused', array['coord','lead'], $tap$delete from public.group_members$tap$, 'E:42501');
select t.xs('MA-67/AD+LD: delete from profiles directly is refused', array['coord','lead'], $tap$delete from public.profiles$tap$, 'E:42501');
select t.xs('MA-67/AD+LD: delete from person_contacts directly is refused', array['coord','lead'], $tap$delete from public.person_contacts$tap$, 'E:42501');
select t.xs('MA-67/AD+LD: delete from parent_links directly is refused', array['coord','lead'], $tap$delete from public.parent_links$tap$, 'E:42501');
select t.xs('MA-67/SV: the secret key deleting member rows gets no_delete', array['service'], $tap$delete from public.group_members$tap$, 'E:42501');
select t.xs('MA-71/AD+LD: update groups directly is refused', array['coord','lead'], $tap$update public.groups set name = 'x'$tap$, 'E:42501');
select t.xs('MA-71/AD+LD: insert into parent_links is refused', array['coord','lead'], $tap$insert into public.parent_links (parent_id, student_id) values (t.id('fpar'), t.id('fs1'))$tap$, 'E:42501');

-- ===== MA-72 link_parent =========================================================================
select t.xs('MA-72/AD: a teacher as the parent is not_allowed', array['coord'], $tap$select public.link_parent(t.id('tG'), t.id('sG'))$tap$, 'E:P0001:not_allowed');
select t.xs('MA-72/AD: a student as the parent is not_allowed', array['coord'], $tap$select public.link_parent(t.id('s2'), t.id('sG'))$tap$, 'E:P0001:not_allowed');
select t.xs('MA-72/AD: a teacher as the student is not_allowed', array['coord'], $tap$select public.link_parent(t.id('fpar'), t.id('tG'))$tap$, 'E:P0001:not_allowed');
select t.xs('MA-72/AD: a good link works', array['coord'], $tap$select public.link_parent(t.id('fpar'), t.id('fs1'))$tap$, '1');

-- ===== MA-74 to MA-76 ============================================================================
select t.xv('MA-74/AD: push_health carries no email, phone or endpoint', 'coord', $tap$(public.push_health(7)::text !~ '(@|4477009|https://)')$tap$, 'true');
select t.xs('MA-74/TG+SG+PG: push_health is not_found', array['tG','sG','pG'], $tap$select public.push_health(7)$tap$, 'E:P0001:not_found');
select t.xs('MA-75/sGH: mark_read with a message from another group is not_found', array['sGH'], $tap$select public.mark_read(t.id('G'), t.id('m_h'))$tap$, 'E:P0001:not_found');
select t.seq('MA-75/sG: mark_read with an older message does not move the read point back', 'true', $tap$_sG$tap$, $tap$select public.mark_read(t.id('G'), t.id('m_adm'))$tap$, $tap$_sG$tap$, $tap$select public.mark_read(t.id('G'), t.id('m_old'))$tap$, $tap$val:su$tap$, $tap$(select (m.last_read_at >= (select created_at from public.messages where id = t.id('m_adm')))::text from public.group_members m where m.group_id = t.id('G') and m.person_id = t.id('sG') and m.removed_at is null)$tap$);
select t.xs('MA-76/AD+LD: mark_read is not_found', array['coord','lead'], $tap$select public.mark_read(t.id('G'), t.id('m_norm'))$tap$, 'E:P0001:not_found');
select t.xs('MA-76/AD+LD: my_groups is an empty list', array['coord','lead'], $tap$select * from public.my_groups()$tap$, '0');

select * from finish();
rollback;
