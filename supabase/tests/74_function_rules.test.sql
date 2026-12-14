-- docs/rls-matrix.md section 5, rules for all functions: M-function-40 to 45, and the grants M-refusal-07 asks for.
-- Written from the matrix only (function names come from the matrix; nothing is read from any function body).
-- M-function-42 and M-function-43 talk about two transactions at the same time. One pgTAP file has one transaction, so these two
-- are tested in order, one call after the other: the second one must see what the first one did.
-- Not built yet, so not in the lists below: erase_content, claim_alert, record_alert_result, apply_alert_status, stuck_alerts,
-- the five report_ functions. When they are built, add them to the lists and the test fails until then.
begin;
\ir helpers.sqlinc
select * from no_plan();

-- ===== M-function-40 the grants on public ======================================================
select is((select string_agg(p.proname, ',' order by p.proname)
           from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where n.nspname = 'public' and has_function_privilege('authenticated', p.oid, 'execute')
             and not exists (select 1 from pg_depend d where d.objid = p.oid and d.deptype = 'e')),
  'admin_user_flags,count_file_check,count_homework_audience,get_upload_limits,hide_message,log_admin_event,move_student,my_account,my_flagged_messages,my_homework_counts,my_students,needs_teacher,open_conversation,prepare_upload,publish_evaluation,publish_homework,reassign_homework,removed_messages,replace_teacher,return_submission,review_flag,save_evaluation,save_homework,set_guardian_consent,set_user_status,start_submission,submit_submission,transfer_student',
  'M-function-40: the functions in public that authenticated can execute are exactly the "functions people call" of section 5');
select is((select string_agg(p.proname, ',' order by p.proname)
           from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where n.nspname = 'public' and has_function_privilege('anon', p.oid, 'execute')
             and not exists (select 1 from pg_depend d where d.objid = p.oid and d.deptype = 'e')), null,
  'M-function-40/AN: anon can execute no function in public');
select is((select string_agg(p.proname, ',' order by p.proname)
           from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where n.nspname = 'public' and has_function_privilege('service_role', p.oid, 'execute')
             and not exists (select 1 from pg_depend d where d.objid = p.oid and d.deptype = 'e')
             and p.proname in ('create_user_records','clear_must_change_password','attach_homework_pdf','attach_submission_file','send_attachment','require_password_change','approve_email_change','unlinked_files','create_deadline_reminders')),
  'approve_email_change,attach_homework_pdf,attach_submission_file,clear_must_change_password,create_deadline_reminders,create_user_records,require_password_change,send_attachment,unlinked_files',
  'M-function-40: service_role can execute every built server-only function');
select is((select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where n.nspname = 'public' and has_function_privilege('public', p.oid, 'execute') and not exists (select 1 from pg_depend d where d.objid = p.oid and d.deptype = 'e')), 0::bigint,
  'M-function-40: EXECUTE is revoked from public on every function in public');
select is((select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where n.nspname = 'public' and has_function_privilege('authenticated', p.oid, 'execute')
             and p.proname in ('create_user_records','clear_must_change_password','attach_homework_pdf','attach_submission_file','send_attachment','require_password_change','approve_email_change','unlinked_files','create_deadline_reminders')), 0::bigint,
  'M-leak-07 / M-function-40: authenticated can execute none of the server-only functions');
-- and by calling: M-refusal-07, a function the caller has no EXECUTE grant for gives 42501 (checked per function in 70 to 75)
select t.x('M-refusal-07/AN: signed out, a function nobody but the server may run gives 42501', 'anon', $$select * from public.unlinked_files(1)$$, 'E:42501');
select t.x('M-refusal-07/AT: signed in, the same', 'tA', $$select * from public.unlinked_files(1)$$, 'E:42501');
select t.x('M-refusal-07/AD: even an admin', 'adm', $$select * from public.unlinked_files(1)$$, 'E:42501');

-- ===== M-function-41 helper and trigger functions are in private ===============================
select is((select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where n.nspname = 'public' and p.proname in ('may_act','has_live_session','is_active','is_admin','assigned_as','teaches_as','teaches','is_pair','is_allocated_pair','is_responsible','in_chat')), 0::bigint,
  'M-function-41: none of the helpers of section 3 is in public');
select is((select count(distinct p.proname) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where n.nspname = 'private' and p.proname in ('may_act','has_live_session','is_active','is_admin','assigned_as','teaches_as','teaches','is_pair','is_allocated_pair','is_responsible','in_chat')), 11::bigint,
  'M-function-41: all eleven helpers of section 3 are in private');
select is((select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where n.nspname = 'private' and p.proname in ('may_act','has_live_session','is_active','is_admin','assigned_as','teaches_as','teaches','is_pair','is_allocated_pair','is_responsible','in_chat')
             and not has_function_privilege('authenticated', p.oid, 'execute')), 0::bigint,
  'M-function-41: authenticated can execute every helper, so that policies work');
select is((select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where n.nspname = 'private' and p.proname in ('may_act','has_live_session','is_active','is_admin','assigned_as','teaches_as','teaches','is_pair','is_allocated_pair','is_responsible','in_chat')
             and p.prorettype <> 'boolean'::regtype), 0::bigint,
  'M-function-41: the helpers return only true or false');
select is((select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where n.nspname in ('public', 'private') and p.prosecdef and not coalesce(array_to_string(p.proconfig, ',') ~ 'search_path=("")?(,|$)', false)), 0::bigint,
  'M-function-41 / M-leak-06: every security-definer function in public and private has an empty search_path');
select is((select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where n.nspname = 'public' and p.prorettype = 'trigger'::regtype), 0::bigint,
  'M-function-41: no trigger function is in public');
select is((select count(*) from pg_namespace where nspname = 'private' and has_schema_privilege('anon', oid, 'usage')), 0::bigint,
  'M-function-41: anon has no USAGE on the private schema');

-- ===== M-function-45 nobody passes the caller's identity ========================================
select is((select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where n.nspname = 'public' and has_function_privilege('authenticated', p.oid, 'execute')
             and exists (select 1 from unnest(coalesce(p.proargnames, '{}')) a where a in ('p_actor', 'p_caller', 'p_me', 'p_self', 'p_uid', 'p_current_user'))), 0::bigint,
  'M-function-45: no function people call has an argument for the caller''s own id (p_actor, p_caller, p_me, p_uid ...)');
select is((select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where n.nspname = 'public' and p.proname in ('my_account','admin_user_flags','needs_teacher','get_upload_limits') and p.pronargs <> 0), 0::bigint,
  'M-function-45: my_account, admin_user_flags, needs_teacher and get_upload_limits take no argument at all');
select t.xe('M-function-45/AD: the admin recorded on a hidden message is the caller (hidden_by)', 'adm', $$select public.hide_message(t.id('m1'), 'tap')$$,
  $$select hidden_by::text from public.messages where id = t.id('m1')$$, null, '1|' || t.id('adm'));
select t.xe('M-function-45/AD: the admin recorded on a consent is the caller', 'adm', $$select public.set_guardian_consent(t.id('s1'), true, 'in_person', 'en', true)$$,
  $$select consent_recorded_by::text from public.student_contacts where student_id = t.id('s1')$$, null, '1|' || t.id('adm'));
select t.xe('M-function-45/AD: the actor of an audit entry written by log_admin_event is the caller', 'adm', $$select public.log_admin_event('user.invite_sent', t.id('s1'), null)$$,
  $$select actor_id::text from public.audit_log where action = 'user.invite_sent' and entity_id = t.id('s1')::text order by id desc limit 1$$, null, '1|' || t.id('adm'));
select t.setup($$update public.submissions set status = 'submitted', submitted_at = now() - interval '1 hour' where id = t.id('sub_temp')$$);
select t.xe('M-function-45/AT: the teacher recorded on a saved evaluation is the caller', 'tA', $$select public.save_evaluation(t.id('sub_temp'), 4, 'D', 'weak')$$,
  $$select teacher_id::text from public.evaluations where submission_id = t.id('sub_temp')$$, null, '1|' || t.id('tA'));
select t.xe('M-function-45/AT: the teacher recorded on a conversation she opens is the caller', 'tB', $$select public.open_conversation(t.id('s1'))$$,
  $$select teacher_id::text from public.conversations where teacher_id = t.id('tB') and student_id = t.id('s1')$$, null, '1|' || t.id('tB'));

-- ===== M-function-44 an error part-way undoes everything ========================================
-- Each call below fails after it has started its work or its checks; the DO block swallows the error, so anything written before the
-- error would stay and show up in the snapshot.
select t.setup($$update public.homework set pdf_path = t.id('hw_draft') || '/' || t.id('pdf_draft') || '.pdf', pdf_size = 500 where id = t.id('hw_draft')$$);
select t.xe('M-function-44/AT: publish_homework that fails with target_not_assigned leaves no recipients, notifications, alerts or status (hw_draft names s6)', 'tA',
  $q$do $d$ begin perform public.publish_homework(t.id('hw_draft')); exception when others then null; end $d$$q$, null,
  $$select (select count(*) from public.homework_recipients where homework_id = t.id('hw_draft'))::text || (select count(*) from public.notifications where payload->>'homework_id' = t.id('hw_draft')::text)::text
          || (select count(*) from public.whatsapp_log where homework_id = t.id('hw_draft'))::text || (select status::text from public.homework where id = t.id('hw_draft'))$$, '0|same');
select t.xe('M-function-44/AD: reassign_homework that fails for one student of the list changes none (s1 is taught by tB, s6 is not)', 'adm',
  $q$do $d$ begin perform public.reassign_homework(t.id('hw_pub'), array[t.id('s1'), t.id('s6')], t.id('tB')); exception when others then null; end $d$$q$, null,
  t.snap('public.homework_recipients'), '0|same');
select t.xe('M-function-44/AD: move_student that fails with roll_number_taken changes no stay and closes no chat', 'adm',
  $q$do $d$ begin perform public.move_student(t.id('s2'), t.id('sb'), 91, true); exception when others then null; end $d$$q$, null,
  t.snap('public.class_members') , '0|same');
select t.xe('M-function-44/AD: ... nor any conversation', 'adm',
  $q$do $d$ begin perform public.move_student(t.id('s2'), t.id('sb'), 91, true); exception when others then null; end $d$$q$, null, t.snap('public.conversations'), '0|same');
select t.mkuser('t_x_susp', 'teacher', 'suspended');
select t.xe('M-function-44/AD: transfer_student that fails with teacher_inactive ends no assignment and closes no chat', 'adm',
  $q$do $d$ begin perform public.transfer_student(t.id('s1'), t.id('math'), t.id('t_x_susp'), true); exception when others then null; end $d$$q$, null,
  t.snap('public.teacher_assignments') , '0|same');
select t.xe('M-function-44/AT: return_submission that fails with deadline_past changes no status, evaluation or due date', 'tA',
  $q$do $d$ begin perform public.return_submission(t.id('sub_s1_v2'), 'redo', now() - interval '1 day'); exception when others then null; end $d$$q$, null,
  $$select (select md5(string_agg(x::text, ',' order by x::text)) from public.submissions x) || (select md5(string_agg(x::text, ',' order by x::text)) from public.evaluations x) || (select md5(string_agg(x::text, ',' order by x::text)) from public.homework_recipients x)$$, '0|same');
select t.xe('M-function-44/AD: set_user_status that fails with not_allowed changes no status and writes no audit entry', 'adm',
  $q$do $d$ begin perform public.set_user_status(t.id('adm'), 'suspended', 'tap'); exception when others then null; end $d$$q$, null,
  $$select (select md5(string_agg(x::text, ',' order by x::text)) from public.profiles x) || (select count(*) from public.audit_log)::text$$, '0|same');

-- ===== M-function-42 the same call twice (one after the other) =================================
select t.step('tA', $$select public.publish_evaluation(t.id('sub_s1_v2'), 7, 'B', 'ok')$$);
select t.x('M-function-42/AT: publish_evaluation twice with the same values: the second changes nothing and doesn''t fail', 'tA', $$select public.publish_evaluation(t.id('sub_s1_v2'), 7, 'B', 'ok')$$, '1');
select t.xe('M-function-42/AT: ... the evaluation is not marked corrected by the repeat', 'tA', $$select public.publish_evaluation(t.id('sub_s1_v2'), 7, 'B', 'ok')$$,
  $$select (corrected_at is null)::text from public.evaluations where submission_id = t.id('sub_s1_v2')$$, null, '1|true');
select t.x('M-function-42/AT: after an evaluation was published, return_submission on the same work gets its state error', 'tA', $$select public.return_submission(t.id('sub_s1_v2'), 'redo', now() + interval '3 days')$$, 'E:P0001:wrong_state');
select t.x('M-function-42/AT: ... and save_evaluation too', 'tA', $$select public.save_evaluation(t.id('sub_s1_v2'), 7, 'B', 'ok')$$, 'E:P0001:wrong_state');
select t.step('adm', $$select public.hide_message(t.id('m1'), 'first')$$);
select t.xaud('M-function-42/AD: hide_message twice: the second changes nothing and writes no second entry', 'adm', $$select public.hide_message(t.id('m1'), 'second')$$, t.id('m1')::text, '1|false');
select t.step('tA', $$select public.return_submission(t.id('sub_s1_v1'), 'redo', now() + interval '3 days')$$);
select t.x('M-function-42/AT: return_submission twice on the same work: the second gets wrong_state', 'tA', $$select public.return_submission(t.id('sub_s1_v1'), 'redo', now() + interval '3 days')$$, 'E:P0001:wrong_state');
select t.step('s2', $$select public.start_submission(t.id('hw_pub2'))$$);
select t.xe('M-function-42/OS: start_submission twice gives the same result and one version', 's2', $$select public.start_submission(t.id('hw_pub2'))$$,
  $$select count(*)::text from public.submissions where homework_id = t.id('hw_pub2') and student_id = t.id('s2')$$, null, '1|1');
select t.step('adm', $$select public.review_flag(t.id('m_flag'))$$);
select t.x('M-function-42/AD: review_flag twice: the second gets already_reviewed', 'adm', $$select public.review_flag(t.id('m_flag'))$$, 'E:P0001:already_reviewed');
select t.step('tA', $$select public.publish_homework(t.id('hw_pub'))$$);

-- ===== M-function-43 an evaluation after a transfer ==============================================
select t.step('adm', $$select * from public.transfer_student(t.id('s2'), t.id('math'), t.id('tNew'), false)$$);
select t.setup($$update public.submissions set status = 'submitted' where id = t.id('sub_s2')$$);
select t.x('M-function-43/AT: if the transfer is first, the evaluation gets not_found (publish_evaluation)', 'tA', $$select public.publish_evaluation(t.id('sub_s2'), 8, 'A', 'x')$$, 'E:P0001:not_found');
select t.x('M-function-43/AT: ... save_evaluation', 'tA', $$select public.save_evaluation(t.id('sub_s2'), 8, 'A', 'x')$$, 'E:P0001:not_found');
select t.x('M-function-43/AT: ... return_submission', 'tA', $$select public.return_submission(t.id('sub_s2'), 'redo', now() + interval '2 days')$$, 'E:P0001:not_found');

select * from finish();
rollback;
