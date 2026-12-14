-- docs/rls-matrix.md section 8: leak checks that the database can answer (M-leak-04 to 12, 14, 15, 17, 23, 24, 28, 32, 33, 37, 38).
-- M-leak-06 and 07 (security-definer functions with an empty search_path, grants to anon and authenticated) are in 74_function_rules.test.sql.
-- API only (listed, not tested here): M-leak-01, 02, 03, 13, 16, 18, 20, 21, 22, 25, 26, 27, 29, 30, 31, 34, 35, 36, 39.
-- The API halves of M-leak-11, 12 and 15 and the file-name part of M-leak-17 that sits in Storage are not covered here either.
begin;
\ir helpers.sqlinc
select * from no_plan();

-- the whole text of an error: 'sqlstate | message | detail | hint', so a test can look for values that must not be in it
create function t.err(who text, q text) returns text language plpgsql as $$
declare v_q text := replace(q, '%me%', t.uid_of(who)); v_st text; v_msg text; v_det text; v_hnt text;
begin
  begin
    perform t.act(who);
    execute v_q;
    perform t.back();
    raise exception 'TAP-NO-ERROR' using errcode = 'TP002';
  exception
    when sqlstate 'TP002' then v_st := 'none'; v_msg := ''; v_det := ''; v_hnt := '';
    when others then
      get stacked diagnostics v_st = returned_sqlstate, v_msg = message_text, v_det = pg_exception_detail, v_hnt = pg_exception_hint;
  end;
  perform t.back();
  return coalesce(v_st, '') || ' | ' || coalesce(v_msg, '') || ' | ' || coalesce(v_det, '') || ' | ' || coalesce(v_hnt, '');
end $$;
grant execute on all functions in schema t to public;

-- ===== M-leak-04 profile flags ======================================================================
select * from t.deny('M-leak-04', $$select must_change_password from public.profiles$$, 'AD AT OT OS XS SU AN', 'E:42501');
select * from t.deny('M-leak-04', $$select email_deliverable from public.profiles$$, 'AD AT OT OS XS SU AN', 'E:42501');
select * from t.deny('M-leak-04', $$select * from public.profiles$$, 'AD AT OT OS XS SU AN', 'E:42501');
select t.x('M-leak-04/AD: ... while the granted columns work (id, role, status)', 'adm', $$select id, role, status from public.profiles where id = %me%$$, '1');
select t.x('M-leak-04/AD: ... and a filter on the flag also gives 42501 (it can''t be used to find out who has a temporary password)', 'adm', $$select 1 from public.profiles where must_change_password$$, 'E:42501');
select t.x('M-leak-04/AT: ... a teacher''s filter on email_deliverable: 42501', 'tA', $$select id from public.profiles where email_deliverable$$, 'E:42501');

-- ===== M-leak-05 views ==============================================================================
select is((select count(*)::int from pg_class c join pg_namespace n on n.oid = c.relnamespace
           where n.nspname = 'public' and c.relkind in ('v', 'm')
             and not (coalesce(c.reloptions, '{}') && array['security_invoker=true', 'security_invoker=on', 'security_invoker=1'])), 0,
  'M-leak-05: every view or materialised view in public has security_invoker = true (none is planned)');
select is((select count(*)::int from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'public' and c.relkind = 'm'), 0,
  'M-leak-05: no materialised view in public (it can''t have security_invoker)');

-- ===== M-leak-08 foreign-key errors =================================================================
select t.x('M-leak-08/AT: a group member with a real but forbidden student (s3, another section): 42501', 'tA', $$insert into public.group_members (group_id, student_id) values (t.id('g_tA2'), t.id('s3'))$$, 'E:42501');
select t.x('M-leak-08/AT: ... a made-up student id: the same 42501', 'tA', $$insert into public.group_members (group_id, student_id) values (t.id('g_tA2'), gen_random_uuid())$$, 'E:42501');
select t.x('M-leak-08/AT: ... a target with a real but forbidden student: 42501', 'tA', $$insert into public.homework_targets (homework_id, student_id) values (t.id('hw_draft'), t.id('s3'))$$, 'E:42501');
select t.x('M-leak-08/AT: ... a target with a made-up student: 42501', 'tA', $$insert into public.homework_targets (homework_id, student_id) values (t.id('hw_draft'), gen_random_uuid())$$, 'E:42501');
select t.x('M-leak-08/AT: ... a target with a real but forbidden group (g_tB of tB): 42501', 'tA', $$insert into public.homework_targets (homework_id, group_id) values (t.id('hw_draft'), t.id('g_tB'))$$, 'E:42501');
select t.x('M-leak-08/AT: ... a target with a made-up group: 42501', 'tA', $$insert into public.homework_targets (homework_id, group_id) values (t.id('hw_draft'), gen_random_uuid())$$, 'E:42501');
select t.x('M-leak-08/AT: ... a group member in another teacher''s group (real), then a made-up group: 42501 both times (real)', 'tA', $$insert into public.group_members (group_id, student_id) values (t.id('g_tB'), t.id('s1'))$$, 'E:42501');
select t.x('M-leak-08/AT: ... (made-up group)', 'tA', $$insert into public.group_members (group_id, student_id) values (gen_random_uuid(), t.id('s1'))$$, 'E:42501');

-- ===== M-leak-09 unique errors ======================================================================
select t.x('M-leak-09/OS: a message that reuses the id of a message in another chat (m_s2): 23505', 's1', $$insert into public.messages (id, conversation_id, body) values (t.id('m_s2'), t.id('c_open'), 'x')$$, 'E:23505');
select ok(t.err('s1', $$insert into public.messages (id, conversation_id, body) values (t.id('m_s2'), t.id('c_open'), 'x')$$) !~* 'hi from s2|c_s2|example\.com',
  'M-leak-09/OS: ... and the error quotes no text of that chat or any contact');
select ok(t.err('s1', $$insert into public.messages (id, conversation_id, body) values (t.id('m_s2'), t.id('c_open'), 'x')$$) !~ (t.id('s2')::text),
  'M-leak-09/OS: ... and not the id of the other student');
select t.x('M-leak-09/AT: a group with a name that another teacher''s group has: allowed (names are per teacher)', 'tA', $$insert into public.groups (teacher_id, subject_id, name) values (%me%, t.id('math'), 'Tap group B')$$, '1');
select t.x('M-leak-09/AT: a conversation that the other pair already has (tA, s2) inserted directly: 42501 (function only)', 'tA', $$insert into public.conversations (teacher_id, student_id) values (%me%, t.id('s2'))$$, 'E:42501');

-- ===== M-leak-10 check and trigger errors ===========================================================
select t.xl('M-leak-10: a 23514 from the table (assignment with both class and student) holds no contact', 'adm', $$insert into public.teacher_assignments (teacher_id, subject_id, class_id, student_id) values (t.id('tA'), t.id('math'), t.id('class'), t.id('s1'))$$, 'E:23514%');
select ok(t.err('adm', $$insert into public.teacher_assignments (teacher_id, subject_id, class_id, student_id) values (t.id('tA'), t.id('math'), t.id('class'), t.id('s1'))$$) !~* '@|example\.com|\+?[0-9]{9,}',
  'M-leak-10/AD: ... its message, detail and hint contain no phone, email or address');
select ok(t.err('adm', $$update public.student_contacts set guardian_phone = 'bad' where student_id = t.id('s1')$$) !~* '@|example\.com|Example Road|\+?[0-9]{9,}',
  'M-leak-10/AD: a check error on a contact row (bad phone) quotes no phone, email or address (the DETAIL of a check error lists the whole failing row)');
select ok(t.err('adm', $$select public.set_guardian_consent(t.id('s1'), true, 'bad-method', 'en', true)$$) !~* '@|example\.com|Example Road|\+?[0-9]{9,}',
  'M-leak-10/AD: a function error on contacts quotes no phone, email or address');
select ok(t.err('tA', $$select public.return_submission(t.id('sub_s2'), 'redo', now() + interval '3 days')$$) !~* '@|\+?[0-9]{9,}',
  'M-leak-10/AT: a P0001 from a function (wrong_state) holds a code only');
select ok(t.err('tA', $$select public.return_submission(t.id('sub_s2'), 'redo', now() + interval '3 days')$$) ~ '^P0001 \| wrong_state \| +\| *$',
  'M-leak-10/AT: ... exactly: code wrong_state, no detail, no hint');
select ok(t.err('s1', $$select * from public.prepare_upload('submission_file', t.id('sub_s1_v2'), 'application/pdf', 1000)$$) ~ '^P0001 \| wrong_state \| +\| *$',
  'M-leak-10/OS: prepare_upload on a submitted version: code only');

-- ===== M-leak-11 missing compared with forbidden ====================================================
create function t.same_answer(id text, who text, q_missing text, q_forbidden text) returns text language sql as $$
  select ok(t.err(who, q_missing) = t.err(who, q_forbidden), id || ': ' || who || ' gets the same status, code and text for a missing id as for a forbidden one (' || t.err(who, q_missing) || ')') $$;
grant execute on all functions in schema t to public;
select t.same_answer('M-leak-11/OT', 'tB', $$select public.publish_homework(gen_random_uuid())$$, $$select public.publish_homework(t.id('hw_draft'))$$);
select t.same_answer('M-leak-11/OT', 'tB', $$select public.save_evaluation(gen_random_uuid(), 5, 'A', 'x')$$, $$select public.save_evaluation(t.id('sub_s1_v2'), 5, 'A', 'x')$$);
select t.same_answer('M-leak-11/OT', 'tB', $$select public.publish_evaluation(gen_random_uuid(), 5, 'A', 'x')$$, $$select public.publish_evaluation(t.id('sub_s1_v2'), 5, 'A', 'x')$$);
select t.same_answer('M-leak-11/OT', 'tB', $$select public.return_submission(gen_random_uuid(), 'x', now() + interval '3 days')$$, $$select public.return_submission(t.id('sub_s1_v2'), 'x', now() + interval '3 days')$$);
select t.same_answer('M-leak-11/OT', 'tB', $$select * from public.removed_messages(gen_random_uuid())$$, $$select * from public.removed_messages(t.id('c_open'))$$);
select t.same_answer('M-leak-11/OT', 'tNone', $$select public.open_conversation(gen_random_uuid())$$, $$select public.open_conversation(t.id('s1'))$$);
select t.same_answer('M-leak-11/OT', 'tB', $$select * from public.prepare_upload('homework_pdf', gen_random_uuid(), 'application/pdf', 1000)$$, $$select * from public.prepare_upload('homework_pdf', t.id('hw_pub'), 'application/pdf', 1000)$$);
select t.same_answer('M-leak-11/XS', 's3', $$select public.start_submission(gen_random_uuid())$$, $$select public.start_submission(t.id('hw_pub'))$$);
select t.same_answer('M-leak-11/XS', 's2', $$select * from public.submit_submission(gen_random_uuid())$$, $$select * from public.submit_submission(t.id('sub_s1_d'))$$);
select t.same_answer('M-leak-11/XS', 's2', $$select * from public.removed_messages(gen_random_uuid())$$, $$select * from public.removed_messages(t.id('c_open'))$$);
select t.same_answer('M-leak-11/XS', 's2', $$select * from public.prepare_upload('submission_file', gen_random_uuid(), 'application/pdf', 1000)$$, $$select * from public.prepare_upload('submission_file', t.id('sub_s1_d'), 'application/pdf', 1000)$$);
select t.same_answer('M-leak-11/AT', 'tA', $$select public.hide_message(gen_random_uuid(), 'x')$$, $$select public.hide_message(t.id('m1'), 'x')$$);
select t.same_answer('M-leak-11/OS', 's1', $$select public.hide_message(gen_random_uuid(), 'x')$$, $$select public.hide_message(t.id('m1'), 'x')$$);
select t.same_answer('M-leak-11/AD', 'adm', $$select public.move_student(gen_random_uuid(), t.id('sb'), 1, false)$$, $$select public.move_student(t.id('tA'), t.id('sb'), 1, false)$$);

-- ===== M-leak-12 counts =============================================================================
select t.x('M-leak-12/XS: another student counts the work of s1: 0', 's2', $$select count(*)::int from public.submissions where student_id = t.id('s1') having count(*) = 0$$, '1');
select t.x('M-leak-12/XS: ... counts the evaluations of s1: 0', 's2', $$select count(*)::int from public.evaluations where submission_id in (t.id('sub_s1_v1'), t.id('sub_s1_v2')) having count(*) = 0$$, '1');
select t.x('M-leak-12/OS: the owner counts her unpublished result: 0', 's1', $$select count(*)::int from public.evaluations where submission_id = t.id('sub_s1_v2') having count(*) = 0$$, '1');
select t.x('M-leak-12/OT: another teacher counts the work of a student she doesn''t teach (tNone, s1): 0', 'tNone', $$select count(*)::int from public.submissions where student_id = t.id('s1') having count(*) = 0$$, '1');
select t.x('M-leak-12/OT: ... with an exact filter', 'tNone', $$select count(*)::int from public.profiles where id = t.id('s1') having count(*) = 0$$, '1');
select t.x('M-leak-12/AN: signed out counts anything: 42501', 'anon', $$select count(*) from public.submissions$$, 'E:42501');
select t.xs('M-leak-12/SU: a person who can''t act counts own submissions: 0', t.grp('SU_st'), $$select count(*)::int from public.submissions having count(*) = 0$$, '1');
select t.x('M-leak-12/OS: the count of her own submissions equals the rows she reads (3)', 's1', $$select 1 from public.submissions$$, '3');
select t.x('M-leak-12/OS: ... counted', 's1', $$select count(*) from public.submissions having count(*) = 3$$, '1');

-- ===== M-leak-14 text search ========================================================================
select t.x('M-leak-14/OS: the sender searches for text in a hidden message: zero rows', 's1', $$select 1 from public.messages where body ilike '%secret hidden%'$$, '0');
select t.x('M-leak-14/AT: the other person: zero rows', 'tA', $$select 1 from public.messages where body ilike '%secret hidden%'$$, '0');
select t.x('M-leak-14/OS: text of another chat (c_s2): zero rows', 's1', $$select 1 from public.messages where body ilike '%hi from s2%'$$, '0');
select t.x('M-leak-14/AT: text of a chat of another teacher (c_sci): zero rows', 'tA', $$select 1 from public.messages where body ilike '%science teacher%'$$, '0');
select t.x('M-leak-14/AT: ... a search on a part of the text of her own visible message works (control)', 'tA', $$select 1 from public.messages where body ilike '%hello student%'$$, '1');
select t.x('M-leak-14/XS: text-search operators on a hidden message too (similarity, regex)', 's2', $$select 1 from public.messages where body ~* 'secret|hello|hi from'$$, '1');

-- ===== M-leak-15 flags shown to the other person =====================================================
select t.x('M-leak-15/AT: the receiver selects message_flags: zero rows', 'tA', $$select 1 from public.message_flags$$, '0');
select t.x('M-leak-15/AT: ... joins it to messages: zero rows', 'tA', $$select 1 from public.messages m join public.message_flags f on f.message_id = m.id$$, '0');
select t.x('M-leak-15/AT: ... my_flagged_messages of the chat: no rows (the flagged message is the other person''s)', 'tA', $$select * from public.my_flagged_messages(t.id('c_open'))$$, '0');
select t.x('M-leak-15/OS: the sender: message_flags zero rows too', 's1', $$select 1 from public.message_flags$$, '0');
select t.x('M-leak-15/OS: ... her own flagged message through my_flagged_messages: only hers', 's1', $$select 1 from public.my_flagged_messages(t.id('c_open')) as f(id) where f.id::text = t.id('m_flag')::text$$, '1');
select t.x('M-leak-15/OT: another teacher: zero rows', 'tB', $$select 1 from public.message_flags$$, '0');

-- ===== M-leak-17 file names =========================================================================
select is((select count(*)::int from public.submission_files
           where id::text like '7a700000%' and path !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/[0-9a-f-]{36}/[0-9]+/[0-9a-f-]{36}\.[a-z]+$'), 0,
  'M-leak-17: every stored submission file path is ids, a version number and an extension only');
select is((select count(*)::int from public.homework
           where id::text like '7a700000%' and pdf_path is not null and pdf_path !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/[0-9a-f-]{36}\.pdf$'), 0,
  'M-leak-17: every stored homework PDF path is two ids and an extension');
select is((select count(*)::int from public.messages
           where id::text like '7a700000%' and attachment_path is not null and attachment_path !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/[0-9a-f-]{36}\.[a-z]+$'), 0,
  'M-leak-17: every stored chat attachment path is two ids and an extension');
select is((select count(*)::int from information_schema.columns where table_schema = 'public' and table_name in ('submission_files', 'homework', 'messages') and column_name ~* 'file_?name|original|orig_name'), 0,
  'M-leak-17: no column stores an original file name');

-- ===== M-leak-23 notifications ======================================================================
select is((select count(*)::int from public.notifications n, jsonb_each(n.payload) e
           where n.id::text like '7a700000%' and (e.key !~ '_id$' or jsonb_typeof(e.value) <> 'string' or (e.value #>> '{}') !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$')), 0,
  'M-leak-23: every fixture notification payload holds ids only');
select t.afters('M-leak-23: notifications made by publishing, submitting and returning hold ids only', null,
  t.steps('setup', $$update public.homework set pdf_path = t.id('hw_draft') || '/' || t.id('pdf_draft') || '.pdf', pdf_size = 500 where id = t.id('hw_draft'); delete from public.homework_targets where id = t.id('tg_d_s6')$$,
          'tA', $$select public.publish_homework(t.id('hw_draft'))$$,
          'tA', $$select public.return_submission(t.id('sub_s1_v2'), 'redo', now() + interval '3 days')$$,
          'tA', $$select public.publish_evaluation(t.id('sub_s6'), 5, 'C', 'x')$$),
  $$select count(*)::text from public.notifications n, jsonb_each(n.payload) e where n.created_at = now() and (e.key !~ '_id$' or (e.value #>> '{}') !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$')$$, '0');
select t.afters('M-leak-23: ... and there are such notifications (the check isn''t empty)', null,
  t.steps('setup', $$update public.homework set pdf_path = t.id('hw_draft') || '/' || t.id('pdf_draft') || '.pdf', pdf_size = 500 where id = t.id('hw_draft'); delete from public.homework_targets where id = t.id('tg_d_s6')$$,
          'tA', $$select public.publish_homework(t.id('hw_draft'))$$),
  $$select (count(*) > 0)::text from public.notifications where created_at = now()$$, 'true');

-- ===== M-leak-24 whatsapp ===========================================================================
select is((select count(*)::int from information_schema.columns where table_schema = 'public' and table_name = 'whatsapp_log' and column_name ~* 'phone|mobile|email|address|number|recipient|^to$|msisdn'), 0,
  'M-leak-24: whatsapp_log has no column for a phone, email or address');
select is((select count(*)::int from public.whatsapp_log w
           where w.id::text like '7a700000%' and regexp_replace(to_jsonb(w)::text, '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}', '', 'g') ~ '@|\+[0-9]{6,}|[0-9]{10}'), 0,
  'M-leak-24: no row of whatsapp_log holds a phone number or email');
select t.x('M-leak-24/AT: a teacher reads whatsapp_log: zero rows', 'tA', $$select 1 from public.whatsapp_log$$, '0');
select t.x('M-leak-24/OS: a student: zero rows', 's1', $$select 1 from public.whatsapp_log$$, '0');
select t.x('M-leak-24/AD: the admin reads the rows, without a phone column (select * works)', 'adm', $$select * from public.whatsapp_log where id::text like '7a700000%'$$, '2');

-- ===== M-leak-28 auth.users =========================================================================
select * from t.deny('M-leak-28', $$select 1 from auth.users$$, 'AD AT OT OS XS SU AN', 'E:42501');
select * from t.deny('M-leak-28', $$select email from auth.users where id = %me%$$, 'AD AT OT OS XS SU', 'E:42501');
select * from t.deny('M-leak-28', $$select 1 from auth.identities$$, 'AD AT OT OS XS SU AN', 'E:42501');
select * from t.deny('M-leak-28', $$select 1 from auth.sessions$$, 'AD AT OT OS XS SU AN', 'E:42501');

-- ===== M-leak-32 audit log ==========================================================================
select t.x('M-leak-32/AT: a teacher selects audit_log, filtered on her own actions: zero rows', 'tA', $$select 1 from public.audit_log where actor_id = %me%$$, '0');
select t.x('M-leak-32/AT: ... unfiltered: zero rows', 'tA', $$select 1 from public.audit_log$$, '0');
select t.x('M-leak-32/OS: a student: zero rows', 's1', $$select 1 from public.audit_log$$, '0');
select t.xe('M-leak-32/AD: the admin changes a contact: the audit entry holds the field name and no value', 'adm', $$update public.student_contacts set address = 'Changed Lane 99' where student_id = t.id('s1')$$,
  $$select count(*)::text from public.audit_log where to_jsonb(audit_log)::text like '%Changed Lane%' or to_jsonb(audit_log)::text like '%Example Road%'$$, null, '1|0');
select t.xe('M-leak-32/AD: ... and an entry for the change exists, naming the field (address)', 'adm', $$update public.student_contacts set address = 'Changed Lane 99' where student_id = t.id('s1')$$,
  $$select count(*)::text from public.audit_log where entity = 'student_contacts' and to_jsonb(audit_log)::text like '%address%' $$, null, '1|1');

-- ===== M-leak-33 group names ========================================================================
select t.x('M-leak-33/OS: a student looks for the name of a group she is in: groups, zero rows', 's1', $$select 1 from public.groups$$, '0');
select t.x('M-leak-33/OS: ... group_members: zero rows', 's1', $$select 1 from public.group_members$$, '0');
select t.x('M-leak-33/OS: ... in notifications, messages, homework, audit', 's1', $$select 1 from public.notifications where payload::text ilike '%Tap group%' union all select 1 from public.homework where title ilike '%Tap group%' or instructions ilike '%Tap group%'$$, '0');
select t.after('M-leak-33/OS: ... even after a homework was published to the group (the notification holds ids only)', null,
  t.steps('setup', $$update public.homework set pdf_path = t.id('hw_draft') || '/' || t.id('pdf_draft') || '.pdf', pdf_size = 500 where id = t.id('hw_draft'); delete from public.homework_targets where homework_id = t.id('hw_draft'); insert into public.homework_targets (homework_id, group_id) values (t.id('hw_draft'), t.id('g_tA'))$$,
          'tA', $$select public.publish_homework(t.id('hw_draft'))$$),
  's1', $$select 1 from public.notifications where payload::text ilike '%Tap group%'$$, '0');

-- ===== M-leak-37 audit details ======================================================================
select t.xnoaud('M-leak-37/AD: log_admin_event with another action: bad_action, no row written', 'adm', $$select public.log_admin_event('user.deleted', t.id('s1'), '{}'::jsonb)$$, 'E:P0001:bad_action');
select t.xnoaud('M-leak-37/AD: ... an extra key such as email in the details', 'adm', $$select public.log_admin_event('report.exported', null, '{"report":"late","email":"a@example.com"}'::jsonb)$$, 'E:P0001:bad_action');
select t.xnoaud('M-leak-37/AD: ... text in place of an id (class_id)', 'adm', $$select public.log_admin_event('report.exported', null, '{"report":"late","class_id":"call 9812345678"}'::jsonb)$$, 'E:P0001:bad_action');
select t.xnoaud('M-leak-37/AD: ... text in place of a date (from)', 'adm', $$select public.log_admin_event('report.exported', null, '{"report":"late","from":"my phone"}'::jsonb)$$, 'E:P0001:bad_action');
select t.xnoaud('M-leak-37/AD: ... a target user with report.exported', 'adm', $$select public.log_admin_event('report.exported', t.id('s1'), '{"report":"late"}'::jsonb)$$, 'E:P0001:bad_action');
select t.xnoaud('M-leak-37/AD: ... details with user.invite_sent', 'adm', $$select public.log_admin_event('user.invite_sent', t.id('s1'), '{"x":1}'::jsonb)$$, 'E:P0001:bad_action');
select t.xnoaud('M-leak-37/AD: the valid forms write one entry (control)', 'adm', $$select public.log_admin_event('user.invite_sent', t.id('s1'))$$, '1|1');

-- ===== M-leak-38 approved email changes ==============================================================
select * from t.deny('M-leak-38', $$select 1 from private.approved_email_changes$$, 'AD AT OT OS XS SU AN', 'E:42501');
select * from t.deny('M-leak-38', $$select 1 from private.rate_events$$, 'AD AT OT OS XS SU AN', 'E:42501');

select * from finish();
rollback;
