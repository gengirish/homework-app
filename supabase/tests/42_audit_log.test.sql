-- docs/rls-matrix.md section 4: audit_log (M-audit_log-01 to 10; the email-change entry, 10, is also in 45_auth.test.sql)
-- 2 fixture rows with action 'tap.fixture': one by adm, one by the system (actor null).
begin;
\ir helpers.sqlinc
select * from no_plan();

-- 01 select: admins only ---------------------------------------------------------------------------------------
select t.x('M-audit_log-01/AD: admin reads both fixture rows, the one by the system too', 'adm', $$select 1 from public.audit_log where action = 'tap.fixture'$$, '2');
select t.x('M-audit_log-01/AT: the assigned teacher reads none, not even the entry about her own homework', 'tA', $$select 1 from public.audit_log where action = 'tap.fixture'$$, '0');
select t.x('M-audit_log-01/AT: not even by entity', 'tA', $$select 1 from public.audit_log where entity = 'homework'$$, '0');
select t.x('M-audit_log-01/OT: another teacher reads none', 'tB', $$select 1 from public.audit_log$$, '0');
select t.x('M-audit_log-01/OS: a student reads none', 's1', $$select 1 from public.audit_log$$, '0');
select t.x('M-audit_log-01/XS: another student reads none', 's2', $$select 1 from public.audit_log$$, '0');
select t.xs('M-audit_log-01/SU: people who can''t act read none, admins among them', t.grp('SU'), $$select 1 from public.audit_log$$, '0');
select t.x('M-audit_log-01/AN: refused', 'anon', $$select 1 from public.audit_log$$, 'E:42501');

-- 02 insert, 03 update, 04 delete: nobody -------------------------------------------------------------------------
select t.x('M-audit_log-02/AD: no insert, an admin cannot write her own entries', 'adm', $$insert into public.audit_log (action, entity) values ('x', 'y')$$, 'E:42501');
select t.x('M-audit_log-02/AT: no insert', 'tA', $$insert into public.audit_log (action, entity) values ('x', 'y')$$, 'E:42501');
select t.x('M-audit_log-02/OT: no insert', 'tB', $$insert into public.audit_log (action, entity) values ('x', 'y')$$, 'E:42501');
select t.x('M-audit_log-02/OS: no insert', 's1', $$insert into public.audit_log (action, entity) values ('x', 'y')$$, 'E:42501');
select t.x('M-audit_log-02/XS: no insert', 's2', $$insert into public.audit_log (action, entity) values ('x', 'y')$$, 'E:42501');
select t.xs('M-audit_log-02/SU: no insert', t.grp('SU'), $$insert into public.audit_log (action, entity) values ('x', 'y')$$, 'E:42501');
select t.x('M-audit_log-02/AN: no insert', 'anon', $$insert into public.audit_log (action, entity) values ('x', 'y')$$, 'E:42501');
select t.x('M-audit_log-03/AD: an admin cannot rewrite history', 'adm', $$update public.audit_log set reason = 'edited' where action = 'tap.fixture'$$, 'E:42501');
select t.x('M-audit_log-03/AT: no update', 'tA', $$update public.audit_log set reason = 'edited'$$, 'E:42501');
select t.x('M-audit_log-03/OT: no update', 'tB', $$update public.audit_log set reason = 'edited'$$, 'E:42501');
select t.x('M-audit_log-03/OS: no update', 's1', $$update public.audit_log set reason = 'edited'$$, 'E:42501');
select t.x('M-audit_log-03/XS: no update', 's2', $$update public.audit_log set reason = 'edited'$$, 'E:42501');
select t.xs('M-audit_log-03/SU: no update', t.grp('SU'), $$update public.audit_log set reason = 'edited'$$, 'E:42501');
select t.x('M-audit_log-03/AN: no update', 'anon', $$update public.audit_log set reason = 'edited'$$, 'E:42501');
select t.x('M-audit_log-04/AD: an admin cannot delete an entry', 'adm', $$delete from public.audit_log where action = 'tap.fixture'$$, 'E:42501');
select t.x('M-audit_log-04/AT: no delete', 'tA', $$delete from public.audit_log$$, 'E:42501');
select t.x('M-audit_log-04/OT: no delete', 'tB', $$delete from public.audit_log$$, 'E:42501');
select t.x('M-audit_log-04/OS: no delete', 's1', $$delete from public.audit_log$$, 'E:42501');
select t.x('M-audit_log-04/XS: no delete', 's2', $$delete from public.audit_log$$, 'E:42501');
select t.xs('M-audit_log-04/SU: no delete', t.grp('SU'), $$delete from public.audit_log$$, 'E:42501');
select t.x('M-audit_log-04/AN: no delete', 'anon', $$delete from public.audit_log$$, 'E:42501');

-- 05 who writes rows: the database clock, uid() -------------------------------------------------------------------
select t.xe('M-audit_log-05/AD: log_admin_event writes one entry, by the calling admin, stamped with the database time', 'adm',
  $$select public.log_admin_event(p_action => 'user.invite_sent', p_target_user => t.id('s1'))$$,
  $$select count(*)::text from public.audit_log where action = 'user.invite_sent' and actor_id = t.id('adm') and at = now() and entity_id = t.id('s1')::text$$, null, '1|1');
select t.x('M-audit_log-05/AT: a teacher cannot add one', 'tA', $$select public.log_admin_event(p_action => 'user.invite_sent', p_target_user => t.id('s1'))$$, 'E:P0001:not_found');
select t.x('M-audit_log-05/OT: another teacher cannot', 'tB', $$select public.log_admin_event(p_action => 'report.exported', p_details => '{"report":"x"}')$$, 'E:P0001:not_found');
select t.x('M-audit_log-05/OS: a student cannot', 's1', $$select public.log_admin_event(p_action => 'user.invite_sent', p_target_user => t.id('s1'))$$, 'E:P0001:not_found');
select t.x('M-audit_log-05/XS: another student cannot', 's2', $$select public.log_admin_event(p_action => 'user.invite_sent', p_target_user => t.id('s1'))$$, 'E:P0001:not_found');
select t.xs('M-audit_log-05/SU: people who can''t act cannot, admins among them', t.grp('SU'), $$select public.log_admin_event(p_action => 'user.invite_sent', p_target_user => t.id('s1'))$$, 'E:P0001:not_found');
select t.x('M-audit_log-05/AN: signed out is refused at the grant', 'anon', $$select public.log_admin_event(p_action => 'user.invite_sent', p_target_user => t.id('s1'))$$, 'E:42501');
select t.x('M-audit_log-05/AD: (table owner) a row without an actor means a job and is allowed', 'su', $$insert into public.audit_log (actor_id, action, entity) values (null, 'tap.job', 'x')$$, '1');

-- 06 no UPDATE, DELETE, TRUNCATE for any role, service_role included ---------------------------------------------
select ok(not has_table_privilege('authenticated', 'public.audit_log', 'insert, update, delete, truncate'), 'M-audit_log-06/AD: authenticated holds select only');
select ok(not has_table_privilege('anon', 'public.audit_log', 'select, insert, update, delete, truncate'), 'M-audit_log-06/AN: anon holds nothing');
select ok(not has_table_privilege('service_role', 'public.audit_log', 'update, delete, truncate'), 'M-audit_log-06/AT: service_role holds no update, delete or truncate');
select t.x('M-audit_log-06/OT: service_role update gives 42501', 'service', $$update public.audit_log set reason = 'x'$$, 'E:42501');
select t.x('M-audit_log-06/OS: service_role delete gives 42501', 'service', $$delete from public.audit_log$$, 'E:42501');
select t.x('M-audit_log-06/XS: service_role truncate gives 42501', 'service', $$truncate public.audit_log$$, 'E:42501');
select t.x('M-audit_log-06/SU: authenticated truncate gives 42501 too', 'adm', $$truncate public.audit_log$$, 'E:42501');
select t.x('M-audit_log-06/AN: anon truncate gives 42501', 'anon', $$truncate public.audit_log$$, 'E:42501');
select ok(t.run('su', $$update public.audit_log set reason = 'x' where action = 'tap.fixture'$$) like 'E:%', 'M-audit_log-06/AD: a trigger refuses an update even by the table owner');
select ok(t.run('su', $$delete from public.audit_log where action = 'tap.fixture'$$) like 'E:%', 'M-audit_log-06/AT: a trigger refuses a delete even by the table owner');
select ok(t.run('su', $$truncate public.audit_log$$) like 'E:%', 'M-audit_log-06/OT: a trigger refuses a truncate even by the table owner');


-- 07 hide_message keeps the original ----------------------------------------------------------------------------
select t.xe('M-audit_log-07/AD: hiding a message writes its original text and its sender to audit_log', 'adm',
  $$select public.hide_message(t.id('m1'), 'tap reason')$$,
  $$select count(*)::text from public.audit_log a, public.messages m where m.id = t.id('m1') and a.entity_id = m.id::text and a.before::text like '%' || m.body || '%' and a.before::text like '%' || m.sender_id::text || '%'$$,
  null, '1|1');
select t.xe('M-audit_log-07/AD: and the message really is hidden', 'adm',
  $$select public.hide_message(t.id('m1'), 'tap reason')$$,
  $$select (hidden_at is not null)::text from public.messages where id = t.id('m1')$$, null, '1|true');
select t.x('M-audit_log-07/AT: the receiving teacher cannot hide it', 'tA', $$select public.hide_message(t.id('m1'), 'tap reason')$$, 'E:P0001:not_found');
select t.x('M-audit_log-07/OT: another teacher cannot', 'tB', $$select public.hide_message(t.id('m1'), 'tap reason')$$, 'E:P0001:not_found');
select t.x('M-audit_log-07/OS: the sender cannot hide her own message', 's1', $$select public.hide_message(t.id('m1'), 'tap reason')$$, 'E:P0001:not_found');
select t.x('M-audit_log-07/XS: another student cannot', 's2', $$select public.hide_message(t.id('m1'), 'tap reason')$$, 'E:P0001:not_found');
select t.xs('M-audit_log-07/SU: people who can''t act cannot', t.grp('SU'), $$select public.hide_message(t.id('m1'), 'tap reason')$$, 'E:P0001:not_found');
select t.x('M-audit_log-07/AN: signed out is refused at the grant', 'anon', $$select public.hide_message(t.id('m1'), 'tap reason')$$, 'E:42501');


-- 08 contact changes are logged by field name, never with the values ----------------------------------------------
select t.xe('M-audit_log-08/AD: changing a phone number adds an entry that names the field', 'adm',
  $$update public.student_contacts set phone = '+918765400001' where student_id = t.id('s1')$$,
  $$select (count(*) > 0)::text from public.audit_log where action <> 'tap.fixture' and at = now() and (coalesce(before::text,'') || coalesce(after::text,'') || coalesce(reason,'') || action) like '%phone%'$$, null, '1|true');
select t.xe('M-audit_log-08/AD: ... but the new number is in no audit row at all', 'adm',
  $$update public.student_contacts set phone = '+918765400001', address = 'tap secret street 99', guardian_name = 'Tap Guardian', guardian_phone = '+918765400002' where student_id = t.id('s1')$$,
  $$select count(*)::text from public.audit_log where (coalesce(before::text,'') || coalesce(after::text,'') || coalesce(reason,'') || coalesce(entity_id,'')) ~ '(918765400001|918765400002|tap secret street|Tap Guardian)'$$, null, '1|0');
select t.z('M-audit_log-08/AT: a teacher cannot change a contact', 'tA', $$update public.student_contacts set phone = '+918765400003' where student_id = t.id('s1')$$, t.snap('public.student_contacts'));
select t.z('M-audit_log-08/OT: another teacher the same', 'tB', $$update public.student_contacts set phone = '+918765400003' where student_id = t.id('s1')$$, t.snap('public.student_contacts'));
select t.z('M-audit_log-08/OS: a student the same', 's1', $$update public.student_contacts set phone = '+918765400003' where student_id = t.id('s1')$$, t.snap('public.student_contacts'));
select t.z('M-audit_log-08/XS: another student the same', 's2', $$update public.student_contacts set phone = '+918765400003' where student_id = t.id('s1')$$, t.snap('public.student_contacts'));
select t.zs('M-audit_log-08/SU: people who can''t act the same', t.grp('SU'), $$update public.student_contacts set phone = '+918765400003' where student_id = t.id('s1')$$, t.snap('public.student_contacts'));
select t.x('M-audit_log-08/AN: signed out the same', 'anon', $$update public.student_contacts set phone = '+918765400003' where student_id = t.id('s1')$$, 'E:42501');
select is((select count(*) from public.audit_log a join public.student_contacts c on true
           where coalesce(a.before::text,'') || coalesce(a.after::text,'') || coalesce(a.reason,'') like '%' || c.email || '%'
              or coalesce(a.before::text,'') || coalesce(a.after::text,'') || coalesce(a.reason,'') like '%' || coalesce(nullif(c.phone,''),'~~~') || '%'
              or coalesce(a.before::text,'') || coalesce(a.after::text,'') || coalesce(a.reason,'') like '%' || coalesce(nullif(c.guardian_phone,''),'~~~') || '%'),
         0::bigint, 'M-audit_log-08/AD: no existing audit row holds any student''s email or phone numbers');

-- 09 log_admin_event accepts two actions only ---------------------------------------------------------------------
select t.xe('M-audit_log-09/AD: user.invite_sent with a target user and no details is accepted', 'adm',
  $$select public.log_admin_event(p_action => 'user.invite_sent', p_target_user => t.id('s2'))$$,
  $$select count(*)::text from public.audit_log where action = 'user.invite_sent' and actor_id = t.id('adm')$$, null, '1|1');
select t.xe('M-audit_log-09/AD: report.exported with the allowed keys and no target is accepted', 'adm',
  $$select public.log_admin_event(p_action => 'report.exported', p_details => jsonb_build_object('report', 'homework_status', 'from', '2026-01-01', 'to', '2026-03-31', 'class_id', t.id('class'), 'subject_id', t.id('math'), 'teacher_id', t.id('tA')))$$,
  $$select count(*)::text from public.audit_log where action = 'report.exported' and actor_id = t.id('adm')$$, null, '1|1');
select t.xe('M-audit_log-09/AD: report.exported with a subset of the keys is accepted', 'adm',
  $$select public.log_admin_event(p_action => 'report.exported', p_details => '{"report":"homework_status"}')$$,
  $$select count(*)::text from public.audit_log where action = 'report.exported' and actor_id = t.id('adm')$$, null, '1|1');
select t.x('M-audit_log-09/AD: any other action gives bad_action', 'adm', $$select public.log_admin_event(p_action => 'user.deleted', p_target_user => t.id('s1'))$$, 'E:P0001:bad_action');
select t.x('M-audit_log-09/AD: an action the system writes itself is refused too', 'adm', $$select public.log_admin_event(p_action => 'message.hidden', p_target_user => t.id('s1'))$$, 'E:P0001:bad_action');
select t.x('M-audit_log-09/AD: an extra key in report.exported gives bad_action', 'adm',
  $$select public.log_admin_event(p_action => 'report.exported', p_details => '{"report":"homework_status","phone":"+918765400001"}')$$, 'E:P0001:bad_action');
select t.x('M-audit_log-09/AD: so does a nested value', 'adm',
  $$select public.log_admin_event(p_action => 'report.exported', p_details => '{"report":{"a":1}}')$$, 'E:P0001:bad_action');
select t.x('M-audit_log-09/AD: so does a class_id that is not an id', 'adm',
  $$select public.log_admin_event(p_action => 'report.exported', p_details => '{"report":"homework_status","class_id":"Maths 9A"}')$$, 'E:P0001:bad_action');
select t.x('M-audit_log-09/AD: user.invite_sent with details gives bad_action', 'adm',
  $$select public.log_admin_event(p_action => 'user.invite_sent', p_target_user => t.id('s1'), p_details => '{"report":"x"}')$$, 'E:P0001:bad_action');
select t.x('M-audit_log-09/AD: user.invite_sent without a target gives bad_action', 'adm',
  $$select public.log_admin_event(p_action => 'user.invite_sent')$$, 'E:P0001:bad_action');
select t.x('M-audit_log-09/AD: report.exported with a target gives bad_action', 'adm',
  $$select public.log_admin_event(p_action => 'report.exported', p_target_user => t.id('s1'), p_details => '{"report":"homework_status"}')$$, 'E:P0001:bad_action');
select t.x('M-audit_log-09/AD: a report that does not exist gives bad_action', 'adm',
  $$select public.log_admin_event(p_action => 'report.exported', p_details => '{"report":"x"}')$$, 'E:P0001:bad_action');
select t.x('M-audit_log-09/AT: a teacher gets not_found whatever she asks', 'tA', $$select public.log_admin_event(p_action => 'user.deleted')$$, 'E:P0001:not_found');
select t.x('M-audit_log-09/OT: another teacher the same', 'tB', $$select public.log_admin_event(p_action => 'user.deleted')$$, 'E:P0001:not_found');
select t.x('M-audit_log-09/OS: a student the same', 's1', $$select public.log_admin_event(p_action => 'user.deleted')$$, 'E:P0001:not_found');
select t.x('M-audit_log-09/XS: another student the same', 's2', $$select public.log_admin_event(p_action => 'user.deleted')$$, 'E:P0001:not_found');
select t.xs('M-audit_log-09/SU: people who can''t act the same', t.grp('SU'), $$select public.log_admin_event(p_action => 'user.deleted')$$, 'E:P0001:not_found');
select t.x('M-audit_log-09/AN: signed out gets 42501', 'anon', $$select public.log_admin_event(p_action => 'user.deleted')$$, 'E:42501');

-- 10 the entry for a changed login email: see 45_auth.test.sql (M-audit_log-10 / M-auth-10)

select * from finish();
rollback;
