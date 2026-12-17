-- docs/rls-matrix.md section 7: create_group, update_group, add_members, remove_member, archive_group, restore_group, hide_message, review_flag, export_group, erase_content (G-fn-12 to 20, 25). Written from the matrix only; the policies and function bodies were not read.
-- Codes: AD coordinator, LD lead, TG/SG/PG in the group, OG other group, RM removed, AR archived group, SU can't act (nine kinds), AN signed out, SV secret key.
begin;
\ir helpers.sqlinc
select plan(99);

-- ===== G-fn-12 create_group ======================================================================
select t.xs('G-fn-12/AD+LD: create_group: admins only', t.codes('AD') || t.codes('LD'), $tap$select public.create_group('Tap New Group', t.id('sub_phys'), t.id('cl_y10'))$tap$, '1');
select t.xs('G-fn-12/TG+SG+PG+OG+RM+AR+SU: create_group: admins only', t.codes('TG') || t.codes('SG') || t.codes('PG') || t.codes('OG') || t.codes('RM') || t.codes('AR') || t.codes('SU'), $tap$select public.create_group('Tap New Group', t.id('sub_phys'), t.id('cl_y10'))$tap$, 'E:P0001:not_found');
select t.xs('G-fn-12/AN: create_group: admins only', t.codes('AN'), $tap$select public.create_group('Tap New Group', t.id('sub_phys'), t.id('cl_y10'))$tap$, 'E:42501');
select t.xse('G-fn-12/AD: created_by is the caller, no members yet', array['coord'], $tap$select public.create_group('Tap New Group', t.id('sub_phys'), t.id('cl_y10'))$tap$, $tap$select count(*)::text from public.group_members where group_id = (select id from public.groups where name = 'Tap New Group')$tap$, null, '1|0');
select t.xact('G-fn-12/AD: audited as group.created', 'coord', $tap$select public.create_group('Tap New Group', t.id('sub_phys'), t.id('cl_y10'))$tap$, 'group.created', '1|1');
select t.xs('G-fn-12/AD: an empty name is invalid_value', array['coord'], $tap$select public.create_group(' ', t.id('sub_phys'), t.id('cl_y10'))$tap$, 'E:P0001:invalid_value');
select t.xs('G-fn-12/AD: a name of 61 characters is invalid_value', array['coord'], $tap$select public.create_group(repeat('x', 61), t.id('sub_phys'), t.id('cl_y10'))$tap$, 'E:P0001:invalid_value');
select t.xs('G-fn-12/AD: an archived subject is invalid_value', array['coord'], $tap$select public.create_group('Tap Other', t.id('sub_old'), t.id('cl_y10'))$tap$, 'E:P0001:invalid_value');
select t.xs('G-fn-12/AD: an archived class is invalid_value', array['coord'], $tap$select public.create_group('Tap Other', t.id('sub_phys'), t.id('cl_old'))$tap$, 'E:P0001:invalid_value');
select t.xs('G-fn-12/AD: a name an active group has is name_taken', array['coord'], $tap$select public.create_group('Tap Physics', t.id('sub_phys'), t.id('cl_y10'))$tap$, 'E:P0001:name_taken');
select t.xs('G-fn-12/AD: ... ignoring case and spaces', array['coord'], $tap$select public.create_group(' TAP physics ', t.id('sub_phys'), t.id('cl_y10'))$tap$, 'E:P0001:name_taken');
select t.xs('G-fn-12/AD: an archived group''s name can be reused', array['coord'], $tap$select public.create_group('Tap Biology', t.id('sub_phys'), t.id('cl_y10'))$tap$, '1');

-- ===== G-fn-25 update_group ======================================================================
select t.xs('G-fn-25/AD+LD: update_group: admins only', t.codes('AD') || t.codes('LD'), $tap$select public.update_group(t.id('G'), 'Tap Physics Renamed', t.id('sub_phys'), t.id('cl_y10'))$tap$, '1');
select t.xs('G-fn-25/TG+SG+PG+OG+RM+AR+SU: update_group: admins only', t.codes('TG') || t.codes('SG') || t.codes('PG') || t.codes('OG') || t.codes('RM') || t.codes('AR') || t.codes('SU'), $tap$select public.update_group(t.id('G'), 'Tap Physics Renamed', t.id('sub_phys'), t.id('cl_y10'))$tap$, 'E:P0001:not_found');
select t.xs('G-fn-25/AN: update_group: admins only', t.codes('AN'), $tap$select public.update_group(t.id('G'), 'Tap Physics Renamed', t.id('sub_phys'), t.id('cl_y10'))$tap$, 'E:42501');
select t.xact('G-fn-25/AD: audited as group.updated', 'coord', $tap$select public.update_group(t.id('G'), 'Tap Physics Renamed', t.id('sub_phys'), t.id('cl_y10'))$tap$, 'group.updated', '1|1');
select t.xs('G-fn-25/AD: an archived group can be renamed', array['coord'], $tap$select public.update_group(t.id('A'), 'Tap Biology Renamed', t.id('sub_bio'), t.id('cl_y11'))$tap$, '1');
select t.xnoaud('G-fn-25/AD: no change writes nothing', 'coord', $tap$select public.update_group(t.id('G'), 'Tap Physics', t.id('sub_phys'), t.id('cl_y10'))$tap$, '1|0');
select t.xs('G-fn-25/AD: a taken name is name_taken', array['coord'], $tap$select public.update_group(t.id('G'), 'Tap Chemistry', t.id('sub_phys'), t.id('cl_y10'))$tap$, 'E:P0001:name_taken');
select t.xs('G-fn-25/AD: a blank name is invalid_value', array['coord'], $tap$select public.update_group(t.id('G'), ' ', t.id('sub_phys'), t.id('cl_y10'))$tap$, 'E:P0001:invalid_value');
select t.xs('G-fn-25/AD: an archived class is invalid_value', array['coord'], $tap$select public.update_group(t.id('G'), 'Tap Physics', t.id('sub_phys'), t.id('cl_old'))$tap$, 'E:P0001:invalid_value');

-- ===== G-fn-13 add_members =======================================================================
select t.xs('G-fn-13/AD+LD: add_members: admins only', t.codes('AD') || t.codes('LD'), $tap$select * from public.add_members(t.id('G'), array[t.id('fs1')]::uuid[])$tap$, '1');
select t.xs('G-fn-13/TG+SG+PG+OG+RM+AR+SU: add_members: admins only', t.codes('TG') || t.codes('SG') || t.codes('PG') || t.codes('OG') || t.codes('RM') || t.codes('AR') || t.codes('SU'), $tap$select * from public.add_members(t.id('G'), array[t.id('fs1')]::uuid[])$tap$, 'E:P0001:not_found');
select t.xs('G-fn-13/AN: add_members: admins only', t.codes('AN'), $tap$select * from public.add_members(t.id('G'), array[t.id('fs1')]::uuid[])$tap$, 'E:42501');
select t.xse('G-fn-13/AD: the new member row has added_by the caller and last_read_at now', array['coord'], $tap$select * from public.add_members(t.id('G'), array[t.id('fs1')]::uuid[])$tap$, $tap$select (added_by = t.id('coord') and last_read_at = added_at and removed_at is null)::text from public.group_members where group_id = t.id('G') and person_id = t.id('fs1')$tap$, null, '1|true');
select t.xact('G-fn-13/AD: audited as member.added', 'coord', $tap$select * from public.add_members(t.id('G'), array[t.id('fs1')]::uuid[])$tap$, 'member.added', '1|1');
select t.xv('G-fn-13/AD: someone already a member comes back with added = false', 'coord', $tap$(select added::text from public.add_members(t.id('G'), array[t.id('tG')]::uuid[]))$tap$, 'false');
select t.xv('G-fn-13/AD: a suspended person may be added', 'coord', $tap$(select added::text from public.add_members(t.id('G'), array[t.id('susp_free')]::uuid[]))$tap$, 'true');
select t.xs('MA-07/AD: an archived group gets group_archived', array['coord'], $tap$select * from public.add_members(t.id('A'), array[t.id('fs1')]::uuid[])$tap$, 'E:P0001:group_archived');
select t.xs('MA-66/AD: an admin is not_allowed', array['coord'], $tap$select * from public.add_members(t.id('G'), array[t.id('coord2')]::uuid[])$tap$, 'E:P0001:not_allowed');
select t.xs('MA-66/AD: a deactivated person is not_allowed', array['coord'], $tap$select * from public.add_members(t.id('G'), array[t.id('deact_free')]::uuid[])$tap$, 'E:P0001:not_allowed');
select t.xs('MA-66/AD: a parent linked to nobody in the call or the group is not_allowed', array['coord'], $tap$select * from public.add_members(t.id('G'), array[t.id('fs1')]::uuid[], array[t.id('fpar')]::uuid[])$tap$, 'E:P0001:not_allowed');
select t.xs('MA-66/AD (C.6): a parent named among the people is added directly, linked or not (decisions: admins add parents)', array['coord'], $tap$select * from public.add_members(t.id('G'), array[t.id('fpar')]::uuid[])$tap$, '1');
select t.xs('MA-66/AD: a random id is not_found', array['coord'], $tap$select * from public.add_members(t.id('G'), array[gen_random_uuid()])$tap$, 'E:P0001:not_found');
select t.xs('MA-66/AD: nobody is added when one id is wrong', array['coord'], $tap$select * from public.add_members(t.id('G'), array[t.id('fs1'), t.id('coord2')]::uuid[])$tap$, 'E:P0001:not_allowed');
select t.seq('G-fn-43: ... and the valid person of that call was not added', 'E:P0001:not_allowed|0', $tap$coord$tap$, $tap$select * from public.add_members(t.id('G'), array[t.id('fs1'), t.id('coord2')]::uuid[])$tap$, $tap$val:su$tap$, $tap$(select count(*) from public.group_members where group_id = t.id('G') and person_id = t.id('fs1'))$tap$);
select t.xs('G-fn-13/AD: a parent linked to a student in the call may be added with them', array['coord'], $tap$select * from public.add_members(t.id('G'), array[t.id('fs1'), t.id('pX')]::uuid[])$tap$, '2');
select t.seq('G-group_members-09: more than 200 current members is group_full', 'E:P0001:group_full', $tap$setup$tap$, $tap$select t.mkbulk(200)$tap$, $tap$coord$tap$, $tap$select * from public.add_members(t.id('gfull'), array[t.id('fs1')]::uuid[])$tap$);

-- ===== G-fn-14 remove_member =====================================================================
select t.xs('G-fn-14/AD+LD: remove_member: admins only', t.codes('AD') || t.codes('LD'), $tap$select public.remove_member(t.id('G'), t.id('s2'))$tap$, '1');
select t.xs('G-fn-14/TG+SG+PG+OG+RM+AR+SU: remove_member: admins only', t.codes('TG') || t.codes('SG') || t.codes('PG') || t.codes('OG') || t.codes('RM') || t.codes('AR') || t.codes('SU'), $tap$select public.remove_member(t.id('G'), t.id('s2'))$tap$, 'E:P0001:not_found');
select t.xs('G-fn-14/AN: remove_member: admins only', t.codes('AN'), $tap$select public.remove_member(t.id('G'), t.id('s2'))$tap$, 'E:42501');
select t.xse('G-fn-14/AD: removed_at and removed_by are set', array['coord'], $tap$select public.remove_member(t.id('G'), t.id('s2'))$tap$, $tap$select (removed_at = now() and removed_by = t.id('coord'))::text from public.group_members where group_id = t.id('G') and person_id = t.id('s2')$tap$, null, '1|true');
select t.xact('G-fn-14/AD: audited as member.removed', 'coord', $tap$select public.remove_member(t.id('G'), t.id('s2'))$tap$, 'member.removed', '1|1');
select t.xse('G-fn-14/AD: a student and the parent who has no other child in the group go together', array['coord'], $tap$select public.remove_member(t.id('G'), t.id('sG'), array[t.id('pG')]::uuid[])$tap$, $tap$select (select count(*) from public.group_members where group_id = t.id('G') and person_id = t.id('sG') and removed_at is null)::text || '/' || (select count(*) from public.group_members where group_id = t.id('G') and person_id = t.id('pG') and removed_at is null)::text$tap$, null, '1|0/0');
select t.xs('MA-70/AD: a parent who still has another linked child in the group is not_allowed', array['coord'], $tap$select public.remove_member(t.id('G'), t.id('sG'), array[t.id('p2')]::uuid[])$tap$, 'E:P0001:not_allowed');
select t.xs('MA-70/AD: a parent not linked to the student is not_allowed', array['coord'], $tap$select public.remove_member(t.id('G'), t.id('sG'), array[t.id('pX')]::uuid[])$tap$, 'E:P0001:not_allowed');
select t.seq('MA-70/AD: ... and nobody is removed', 'E:P0001:not_allowed|1', $tap$coord$tap$, $tap$select public.remove_member(t.id('G'), t.id('sG'), array[t.id('p2')]::uuid[])$tap$, $tap$val:su$tap$, $tap$(select count(*) from public.group_members where group_id = t.id('G') and person_id = t.id('sG') and removed_at is null)$tap$);
select t.xs('G-fn-14/AD: someone who isn''t a current member is not_found', array['coord'], $tap$select public.remove_member(t.id('G'), t.id('oT'))$tap$, 'E:P0001:not_found');
select t.xs('MO-20/AD: removing from an archived group is allowed', array['coord'], $tap$select public.remove_member(t.id('A'), t.id('arS'))$tap$, '1');
select t.seq('MA-03: a removed member loses the group at once, with the same token (own messages included)', '1|E:P0001:not_found|E:P0001:not_found|0', $tap$coord$tap$, $tap$select public.remove_member(t.id('G'), t.id('sG'))$tap$, $tap$sG$tap$, $tap$select * from public.group_people(t.id('G'))$tap$, $tap$sG$tap$, $tap$select * from public.group_messages(t.id('G'))$tap$, $tap$val:sG$tap$, $tap$(select count(*) from public.messages where group_id = t.id('G'))$tap$);
select t.seq('G-fn-42: removing the same person twice: the second is not_found', '1|E:P0001:not_found', $tap$coord$tap$, $tap$select public.remove_member(t.id('G'), t.id('s2'))$tap$, $tap$coord$tap$, $tap$select public.remove_member(t.id('G'), t.id('s2'))$tap$);

-- ===== G-fn-15 archive_group, G-fn-16 restore_group ==============================================
select t.xs('G-fn-15/AD+LD: archive_group: admins only', t.codes('AD') || t.codes('LD'), $tap$select public.archive_group(t.id('G'), 'tap')$tap$, '1');
select t.xs('G-fn-15/TG+SG+PG+OG+RM+AR+SU: archive_group: admins only', t.codes('TG') || t.codes('SG') || t.codes('PG') || t.codes('OG') || t.codes('RM') || t.codes('AR') || t.codes('SU'), $tap$select public.archive_group(t.id('G'), 'tap')$tap$, 'E:P0001:not_found');
select t.xs('G-fn-15/AN: archive_group: admins only', t.codes('AN'), $tap$select public.archive_group(t.id('G'), 'tap')$tap$, 'E:42501');
select t.xse('G-fn-15/AD: archived_at and archived_by are set', array['coord'], $tap$select public.archive_group(t.id('G'), 'tap')$tap$, $tap$select (archived_at = now() and archived_by = t.id('coord'))::text from public.groups where id = t.id('G')$tap$, null, '1|true');
select t.xact('G-fn-15/AD: audited as group.archived', 'coord', $tap$select public.archive_group(t.id('G'), 'tap')$tap$, 'group.archived', '1|1');
select t.xnoaud('MA-69/AD: archiving an archived group changes nothing and writes nothing', 'coord', $tap$select public.archive_group(t.id('A'), 'tap')$tap$, '1|0');
select t.seq('MA-06: after archiving, the members lose the group, its messages and its people at once', '1|0|0|E:P0001:not_found|E:P0001:not_found', $tap$coord$tap$, $tap$select public.archive_group(t.id('G'), 'tap')$tap$, $tap$val:tG$tap$, $tap$(select count(*) from public.groups where id = t.id('G'))$tap$, $tap$val:tG$tap$, $tap$(select count(*) from public.messages where group_id = t.id('G'))$tap$, $tap$tG$tap$, $tap$select * from public.group_messages(t.id('G'))$tap$, $tap$tG$tap$, $tap$select * from public.send_message(t.id('G'), gen_random_uuid(), 'late')$tap$);
select t.xs('G-fn-16/AD+LD: restore_group: admins only', t.codes('AD') || t.codes('LD'), $tap$select public.restore_group(t.id('A'))$tap$, '1');
select t.xs('G-fn-16/TG+SG+PG+OG+RM+AR+SU: restore_group: admins only', t.codes('TG') || t.codes('SG') || t.codes('PG') || t.codes('OG') || t.codes('RM') || t.codes('AR') || t.codes('SU'), $tap$select public.restore_group(t.id('A'))$tap$, 'E:P0001:not_found');
select t.xs('G-fn-16/AN: restore_group: admins only', t.codes('AN'), $tap$select public.restore_group(t.id('A'))$tap$, 'E:42501');
select t.xact('G-fn-16/AD: audited as group.restored', 'coord', $tap$select public.restore_group(t.id('A'))$tap$, 'group.restored', '1|1');
select t.xnoaud('MA-69/AD: restoring an active group changes nothing and writes nothing', 'coord', $tap$select public.restore_group(t.id('G'))$tap$, '1|0');
select t.xs('G-fn-16/AD: restoring into a taken name is name_taken (MA-68)', array['coord'], $tap$select public.restore_group(t.id('A2'))$tap$, 'E:P0001:name_taken');
select t.seq('MA-08: after a restore the members see the group and its history again; removed members still don''t', '1|1|1|true|0', $tap$coord$tap$, $tap$select public.archive_group(t.id('G'), 'tap')$tap$, $tap$coord$tap$, $tap$select public.restore_group(t.id('G'))$tap$, $tap$val:tG$tap$, $tap$(select count(*) from public.groups where id = t.id('G'))$tap$, $tap$val:tG$tap$, $tap$(select (count(*) > 0)::text from public.group_messages(t.id('G')))$tap$, $tap$val:rmS$tap$, $tap$(select count(*) from public.messages where group_id = t.id('G'))$tap$);
select t.seq('MA-68: archive, create a group of the same name, then restore the first: name_taken and nothing changes', '1|1|E:P0001:name_taken|1', $tap$coord$tap$, $tap$select public.archive_group(t.id('H'), 'tap')$tap$, $tap$coord$tap$, $tap$select public.create_group('Tap Chemistry', t.id('sub_chem'), t.id('cl_y10'))$tap$, $tap$coord$tap$, $tap$select public.restore_group(t.id('H'))$tap$, $tap$val:su$tap$, $tap$(select count(*) from public.groups where id = t.id('H') and archived_at is not null)$tap$);

-- ===== G-fn-17 hide_message ======================================================================
select t.xs('G-fn-17/AD+LD: hide_message: admins only', t.codes('AD') || t.codes('LD'), $tap$select public.hide_message(t.id('m_norm'), 'tap')$tap$, '1');
select t.xs('G-fn-17/TG+SG+PG+OG+RM+AR+SU: hide_message: admins only', t.codes('TG') || t.codes('SG') || t.codes('PG') || t.codes('OG') || t.codes('RM') || t.codes('AR') || t.codes('SU'), $tap$select public.hide_message(t.id('m_norm'), 'tap')$tap$, 'E:P0001:not_found');
select t.xs('G-fn-17/AN: hide_message: admins only', t.codes('AN'), $tap$select public.hide_message(t.id('m_norm'), 'tap')$tap$, 'E:42501');
select t.xse('G-fn-17/AD: hidden_by and hidden_reason are set', array['coord'], $tap$select public.hide_message(t.id('m_norm'), 'rude words')$tap$, $tap$select (hidden_by = t.id('coord') and hidden_at is not null and hidden_reason = 'rude words')::text from public.messages where id = t.id('m_norm')$tap$, null, '1|true');
select t.xse('MA-23/AD: the original text and sender are written to audit_log (message.hidden)', array['coord'], $tap$select public.hide_message(t.id('m_norm'), 'tap')$tap$, $tap$select count(*)::text from public.audit_log where action = 'message.hidden' and before::text like '%Physics homework is due Friday%' and before::text like '%' || t.id('sG') || '%'$tap$, null, '1|1');
select t.xse('G-fn-17/AD: a hidden message''s original stays readable to admins in messages', array['coord'], $tap$select public.hide_message(t.id('m_norm'), 'tap')$tap$, $tap$select count(*)::text from public.messages where id = t.id('m_norm') and body = 'Physics homework is due Friday'$tap$, null, '1|1');
select t.xs('G-fn-17/AD: the reason may not be empty', array['coord'], $tap$select public.hide_message(t.id('m_norm'), ' ')$tap$, 'E:P0001:reason_required');
select t.xnoaud('MA-24/AD: hiding a hidden message changes nothing and writes no second entry', 'coord', $tap$select public.hide_message(t.id('m_hid'), 'tap')$tap$, '1|0');
select t.xse('G-fn-17/AD: an open flag becomes hidden', array['coord'], $tap$select public.hide_message(t.id('m_flag'), 'tap')$tap$, $tap$select outcome::text from public.message_flags where message_id = t.id('m_flag')$tap$, null, '1|hidden');
select t.xs('G-fn-17/AD: works in an archived group', array['coord'], $tap$select public.hide_message(t.id('m_a'), 'tap')$tap$, '1');
select t.xs('G-fn-17/AD: a message that doesn''t exist is not_found', array['coord'], $tap$select public.hide_message(gen_random_uuid(), 'tap')$tap$, 'E:P0001:not_found');

-- ===== G-fn-18 review_flag =======================================================================
select t.xs('G-fn-18/AD+LD: review_flag: admins only', t.codes('AD') || t.codes('LD'), $tap$select public.review_flag(t.id('m_flag'))$tap$, '1');
select t.xs('G-fn-18/TG+SG+PG+OG+RM+AR+SU: review_flag: admins only', t.codes('TG') || t.codes('SG') || t.codes('PG') || t.codes('OG') || t.codes('RM') || t.codes('AR') || t.codes('SU'), $tap$select public.review_flag(t.id('m_flag'))$tap$, 'E:P0001:not_found');
select t.xs('G-fn-18/AN: review_flag: admins only', t.codes('AN'), $tap$select public.review_flag(t.id('m_flag'))$tap$, 'E:42501');
select t.xse('G-fn-18/AD: marks the flag cleared with the reviewer and the database time', array['coord'], $tap$select public.review_flag(t.id('m_flag'))$tap$, $tap$select (outcome = 'cleared' and reviewed_by = t.id('coord') and reviewed_at = now())::text from public.message_flags where message_id = t.id('m_flag')$tap$, null, '1|true');
select t.xact('G-fn-18/AD: audited as flag.cleared', 'coord', $tap$select public.review_flag(t.id('m_flag'))$tap$, 'flag.cleared', '1|1');
select t.xs('G-fn-18/AD: an already reviewed flag is already_reviewed', array['coord'], $tap$select public.review_flag(t.id('m_hid'))$tap$, 'E:P0001:already_reviewed');

-- ===== G-fn-19 export_group ======================================================================
select t.xs('G-fn-19/AD+LD: export_group: admins only; one row for each of the 9 messages', t.codes('AD') || t.codes('LD'), $tap$select * from public.export_group(t.id('G'), now() - interval '30 days', now() + interval '1 day', 'csv')$tap$, '9');
select t.xs('G-fn-19/TG+SG+PG+OG+RM+AR+SU: export_group: admins only; one row for each of the 9 messages', t.codes('TG') || t.codes('SG') || t.codes('PG') || t.codes('OG') || t.codes('RM') || t.codes('AR') || t.codes('SU'), $tap$select * from public.export_group(t.id('G'), now() - interval '30 days', now() + interval '1 day', 'csv')$tap$, 'E:P0001:not_found');
select t.xs('G-fn-19/AN: export_group: admins only; one row for each of the 9 messages', t.codes('AN'), $tap$select * from public.export_group(t.id('G'), now() - interval '30 days', now() + interval '1 day', 'csv')$tap$, 'E:42501');
select t.xs('G-fn-19/AD: an archived group can be exported', array['coord'], $tap$select * from public.export_group(t.id('A'), now() - interval '30 days', now() + interval '1 day', 'csv')$tap$, '1');
select t.xact('G-fn-19/AD: audited as group.exported', 'coord', $tap$select * from public.export_group(t.id('G'), now() - interval '30 days', now() + interval '1 day', 'csv')$tap$, 'group.exported', '9|1');
select t.xs('G-fn-19/AD: a bad format is invalid_value', array['coord'], $tap$select * from public.export_group(t.id('G'), now() - interval '30 days', now() + interval '1 day', 'docx')$tap$, 'E:P0001:invalid_value');
select t.xs('G-fn-19/AD: from after to is invalid_value', array['coord'], $tap$select * from public.export_group(t.id('G'), now(), now() - interval '1 day', 'csv')$tap$, 'E:P0001:invalid_value');
select t.xv('G-fn-19/AD: a hidden message exports with its original text and status hidden', 'coord', $tap$(select count(*) from public.export_group(t.id('G'), now() - interval '30 days', now() + interval '1 day', 'csv') q where q.message_id = t.id('m_hid') and q.body = 'hidden words here' and q.status = 'hidden')$tap$, '1');
select t.xs('MA-54/AD: no phone, email, login ID or storage path in any value', array['coord'], $tap$select * from public.export_group(t.id('G'), now() - interval '30 days', now() + interval '1 day', 'pdf') q where to_jsonb(q)::text like '%4477009%' or to_jsonb(q)::text like '%@%' or to_jsonb(q)::text like '%login.example%' or to_jsonb(q)::text like '%' || t.id('f_att') || '.pdf%'$tap$, '0');

-- ===== G-fn-20 erase_content (P1: built only if the legal advice requires it) ====================
select todo('erase_content is P1 and not built yet', 1);
select t.xs('G-fn-20/AD+TG+SG+PG+OG+RM+AR+SU: erase_content: a lead only; a coordinator gets not_found (MA-21)', t.codes('AD') || t.codes('TG') || t.codes('SG') || t.codes('PG') || t.codes('OG') || t.codes('RM') || t.codes('AR') || t.codes('SU'), $tap$select public.erase_content(t.id('m_norm'), 'legal')$tap$, 'E:P0001:not_found');
select todo('erase_content is P1 and not built yet', 1);
select t.xs('G-fn-20/LD: erase_content: a lead only; a coordinator gets not_found (MA-21)', t.codes('LD'), $tap$select public.erase_content(t.id('m_norm'), 'legal')$tap$, '1');
select todo('erase_content is P1 and not built yet', 1);
select t.xs('G-fn-20/AN: erase_content: a lead only; a coordinator gets not_found (MA-21)', t.codes('AN'), $tap$select public.erase_content(t.id('m_norm'), 'legal')$tap$, 'E:42501');
select todo('erase_content is P1 and not built yet', 1);
select t.xs('G-fn-20/LD: reason_required', array['lead'], $tap$select public.erase_content(t.id('m_norm'), ' ')$tap$, 'E:P0001:reason_required');
select todo('erase_content is P1 and not built yet', 1);
select t.xs('G-fn-20/LD: an already erased message is already_erased', array['lead'], $tap$select public.erase_content(t.id('m_erased'), 'legal')$tap$, 'E:P0001:already_erased');
select todo('erase_content is P1 and not built yet', 1);
select t.xse('G-fn-20/LD: the content is emptied and the message is hidden', array['lead'], $tap$select public.erase_content(t.id('m_norm'), 'legal')$tap$, $tap$select (body is null and attachment_mime is null and erased_by = t.id('lead') and hidden_at is not null)::text from public.messages where id = t.id('m_norm')$tap$, null, '1|true');
select todo('erase_content is P1 and not built yet', 1);
select t.seq('G-fn-20/LD: the content is removed from the audit entry of the hiding', '1|1|0', $tap$coord$tap$, $tap$select public.hide_message(t.id('m_norm'), 'tap')$tap$, $tap$lead$tap$, $tap$select public.erase_content(t.id('m_norm'), 'legal')$tap$, $tap$val:su$tap$, $tap$(select count(*) from public.audit_log where before::text like '%Physics homework is due Friday%' or after::text like '%Physics homework is due Friday%')$tap$);

select * from finish();
rollback;
