-- docs/rls-matrix.md section 7: "Hidden message" (M-hidden-01 to 08), "Suspended or deactivated: what they can do" (M-suspended-01 to 13)
-- and "A temporary password" (M-temp-password-01 to 14).
-- Not built yet: M-hidden-08 (erase_content, M-function-21).
-- API only (listed, not tested here): M-hidden-03 (the link: Storage), 04, 05; M-suspended-06, 08, 11; M-temp-password-03, 05, 14 and the live parts of 01, 09, 10, 13.
begin;
\ir helpers.sqlinc
select * from no_plan();

-- tables of section 4 that a person could read (the ones with no grant at all answer 42501)
create function t.all_tables() returns text[] language sql immutable as $$
  select array['profiles','student_contacts','classes','sections','subjects','class_members','teacher_assignments','groups','group_members',
    'homework','homework_targets','homework_recipients','submissions','submission_files','evaluations','conversations','messages',
    'message_flags','notifications','whatsapp_log','audit_log','settings','private.rate_events','private.approved_email_changes','auth.users'] $$;

-- one assertion per person and table: zero rows or 42501
create function t.sees_nothing(id text, whos text[], suffix text default '') returns setof text language plpgsql as $$
declare w text; tb text;
begin
  foreach w in array whos loop
    foreach tb in array t.all_tables() loop
      return next ok(t.run(w || suffix, 'select 1 from ' || tb) in ('0', 'E:42501'), id || '/SU: ' || w || suffix || ' selects ' || tb || ': zero rows or 42501 (got ' || t.run(w || suffix, 'select 1 from ' || tb) || ')');
    end loop;
  end loop;
end $$;

-- writes each kind of person could do before (their own things); expected 0 rows or 42501
create function t.writes_of(w text) returns text[] language sql immutable as $$
  select case
    when w like 'adm%' then array[
      $q$update public.classes set name = name$q$, $q$insert into public.subjects (name) values ('Tap new')$q$,
      $q$delete from public.subjects where id = t.id('free')$q$, $q$update public.settings set school_name = school_name$q$]
    when w like 't\_%' then array[
      format($q$update public.homework set title = 'x' where id = t.id('hw_%s')$q$, substr(w, 3)),
      format($q$insert into public.groups (teacher_id, subject_id, name) values (t.id(%L), t.id('math'), 'x')$q$, w),
      format($q$delete from public.homework where id = t.id('hw_%s')$q$, substr(w, 3))]
    else array[
      format($q$update public.submission_files set position = 7 where id = t.id('f_%s')$q$, substr(w, 4)),
      format($q$delete from public.submission_files where id = t.id('f_%s')$q$, substr(w, 4)),
      format($q$update public.notifications set read_at = now() where user_id = t.id(%L)$q$, w)] end $$;

create function t.cant_write(id text, whos text[]) returns setof text language plpgsql as $$
declare w text; q text;
begin
  foreach w in array whos loop
    foreach q in array t.writes_of(w) loop
      return next ok(t.run(w, q) in ('0', 'E:42501'), id || '/SU: ' || w || ' can''t write: ' || left(q, 60) || ' (got ' || t.run(w, q) || ')');
    end loop;
  end loop;
end $$;

-- functions people call, with valid arguments for each person: not_found
create function t.calls_of(w text) returns text[] language sql immutable as $$
  select case
    when w like 'adm%' then array[$q$select * from public.admin_user_flags()$q$, $q$select * from public.needs_teacher()$q$,
      $q$select public.hide_message(t.id('m1'), 'x')$q$, $q$select public.set_user_status(t.id('s2'), 'suspended', 'x')$q$]
    when w like 't\_%' then array[
      format($q$select public.publish_homework(t.id('hw_%s'))$q$, substr(w, 3)),
      format($q$select * from public.removed_messages(t.id('c_su_t%s'))$q$, substr(w, 3)),
      format($q$select public.open_conversation(t.id('s2'))$q$)]
    else array[
      format($q$select public.start_submission(t.id('hw_pub'))$q$),
      format($q$select * from public.removed_messages(t.id('c_su_st%s'))$q$, substr(w, 4)),
      format($q$select public.open_conversation(t.id('tA'))$q$)] end $$;

create function t.cant_call(id text, whos text[]) returns setof text language plpgsql as $$
declare w text; q text;
begin
  foreach w in array whos loop
    foreach q in array t.calls_of(w) loop
      return next is(t.run(w, q), 'E:P0001:not_found', id || '/SU: ' || w || ' calls ' || left(q, 60));
    end loop;
  end loop;
end $$;
create function t.ready_hw() returns text language sql as $$
  select $f$update public.homework set pdf_path = t.id('hw_draft') || '/' || t.id('pdf_draft') || '.pdf', pdf_size = 500 where id = t.id('hw_draft'); delete from public.homework_targets where id = t.id('tg_d_s6')$f$ $$;
grant execute on all functions in schema t to public;

-- ===== Hidden message ===============================================================================
select t.x('M-hidden-01/OS: the sender selects the hidden message by id: zero rows', 's1', $$select 1 from public.messages where id = t.id('m_hidden')$$, '0');
select t.x('M-hidden-01/AT: the other person, by id: zero rows', 'tA', $$select 1 from public.messages where id = t.id('m_hidden')$$, '0');
select t.x('M-hidden-01/OS: in a list of the conversation, the hidden ones (m_hidden, m_hatt) are not there', 's1', $$select 1 from public.messages where conversation_id = t.id('c_open') and id in (t.id('m_hidden'), t.id('m_hatt'))$$, '0');
select t.x('M-hidden-01/AT: with a text filter on body: zero rows', 'tA', $$select 1 from public.messages where body ilike '%secret hidden%'$$, '0');
select t.x('M-hidden-01/OS: ... also for the sender', 's1', $$select 1 from public.messages where body ilike '%secret hidden%'$$, '0');
select t.after('M-hidden-01/OS: a message hidden by the admin now (m1): the sender no longer selects it', null, t.steps('adm', $$select public.hide_message(t.id('m1'), 'rude')$$), 's1', $$select 1 from public.messages where id = t.id('m1')$$, '0');
select t.after('M-hidden-01/AT: ... nor the other person', null, t.steps('adm', $$select public.hide_message(t.id('m1'), 'rude')$$), 'tA', $$select 1 from public.messages where id = t.id('m1')$$, '0');
select t.x('M-hidden-02/OS: removed_messages lists the hidden message by id', 's1', $$select 1 from public.removed_messages(t.id('c_open')) where id = t.id('m_hidden')$$, '1');
select t.x('M-hidden-02/AT: ... for the other person too', 'tA', $$select 1 from public.removed_messages(t.id('c_open')) where id = t.id('m_hidden')$$, '1');
select t.x('M-hidden-02/OS: ... and it names the sender and the time', 's1', $$select 1 from public.removed_messages(t.id('c_open')) where id = t.id('m_hidden') and sender_id = t.id('s1') and created_at is not null$$, '1');
select t.x('M-hidden-06/AD: the admin selects the hidden message with its text', 'adm', $$select 1 from public.messages where id = t.id('m_hidden') and body = 'secret hidden words'$$, '1');
select t.afters('M-hidden-06/AD: audit_log holds the original text of a message hidden now', null, t.steps('adm', $$select public.hide_message(t.id('m1'), 'rude')$$),
  $$select (count(*) > 0)::text from public.audit_log where to_jsonb(audit_log)::text like '%hello teacher%'$$, 'true');
select t.xnoaud('M-hidden-07/AD: hiding it again: no change and no second audit entry', 'adm', $$select public.hide_message(t.id('m_hidden'), 'again')$$, '1|0');

-- ===== Suspended or deactivated =====================================================================
select * from t.sees_nothing('M-suspended-01', t.grp('SU'));
select * from t.cant_write('M-suspended-02', t.grp('SU'));
select * from t.cant_call('M-suspended-03', t.grp('SU'));
select t.x('M-suspended-04/SU: my_account of the suspended student: own id, status suspended', 'st_susp', $$select 1 from public.my_account() where id = t.id('st_susp') and status = 'suspended'$$, '1');
select t.x('M-suspended-04/SU: ... deactivated student', 'st_deact', $$select 1 from public.my_account() where id = t.id('st_deact') and status = 'deactivated'$$, '1');
select t.x('M-suspended-04/SU: ... suspended admin', 'adm_susp', $$select 1 from public.my_account() where id = t.id('adm_susp') and status = 'suspended' and role = 'admin'$$, '1');
select t.x('M-suspended-04/SU: ... deactivated teacher', 't_deact', $$select 1 from public.my_account() where id = t.id('t_deact') and status = 'deactivated' and role = 'teacher'$$, '1');
select t.xs('M-suspended-04/SU: my_account returns exactly one row (their own) for everybody who can''t act', t.grp('SU'), $$select 1 from public.my_account()$$, '1');
select t.x('M-suspended-05/SU: a suspended student asks for an upload link: refused', 'st_susp', $$select * from public.prepare_upload('submission_file', t.id('sub_susp'), 'application/pdf', 1000)$$, 'E:P0001:not_found');
select t.x('M-suspended-05/SU: ... deactivated student', 'st_deact', $$select * from public.prepare_upload('submission_file', t.id('sub_deact'), 'application/pdf', 1000)$$, 'E:P0001:not_found');
select t.x('M-suspended-05/SU: ... suspended teacher for a homework PDF', 't_susp', $$select * from public.prepare_upload('homework_pdf', t.id('hw_susp'), 'application/pdf', 1000)$$, 'E:P0001:not_found');
select t.x('M-suspended-05/SU: ... deactivated teacher', 't_deact', $$select * from public.prepare_upload('homework_pdf', t.id('hw_deact'), 'application/pdf', 1000)$$, 'E:P0001:not_found');
select t.x('M-suspended-05/SU: ... a suspended student can''t read the storage objects of her own files either', 'st_susp', $$select 1 from storage.objects where bucket_id = 'submission-files'$$, '0');

-- M-suspended-09 and 10: made active again
select t.after('M-suspended-09/SU: the suspended student, made active again, still has her draft', $$update public.profiles set status = 'active' where id = t.id('st_susp')$$, t.steps('setup', 'select 1'), 'st_susp',
  $$select 1 from public.submissions where id = t.id('sub_susp') and status = 'draft'$$, '1');
select t.after('M-suspended-09/SU: ... and its file', $$update public.profiles set status = 'active' where id = t.id('st_susp')$$, t.steps('setup', 'select 1'), 'st_susp',
  $$select 1 from public.submission_files where submission_id = t.id('sub_susp')$$, '1');
select t.after('M-suspended-09/SU: ... and the deadline hasn''t moved (equal to the recipient row, 7 days from now)', $$update public.profiles set status = 'active' where id = t.id('st_susp')$$, t.steps('setup', 'select 1'), 'st_susp',
  $$select 1 from public.submissions s join public.homework_recipients r on r.homework_id = s.homework_id and r.student_id = s.student_id where s.id = t.id('sub_susp') and s.due_at = r.due_at$$, '1');
select t.after('M-suspended-10/SU: made active again: the student reads her homework again', $$update public.profiles set status = 'active' where id = t.id('st_susp')$$, t.steps('setup', 'select 1'), 'st_susp',
  $$select 1 from public.homework where id = t.id('hw_pub')$$, '1');
select t.after('M-suspended-10/SU: ... the teacher reads her own draft and her pair''s chat', $$update public.profiles set status = 'active' where id = t.id('t_susp')$$, t.steps('setup', 'select 1'), 't_susp',
  $$select 1 from public.conversations where id = t.id('c_su_tsusp')$$, '1');
select t.after('M-suspended-10/SU: ... the admin works again', $$update public.profiles set status = 'active' where id = t.id('adm_susp')$$, t.steps('setup', 'select 1'), 'adm_susp',
  $$select 1 from public.classes where id = t.id('class')$$, '1');
select t.after('M-suspended-10/SU: ... a deactivated student comes back too', $$update public.profiles set status = 'active' where id = t.id('st_deact')$$, t.steps('setup', 'select 1'), 'st_deact',
  $$select 1 from public.homework where id = t.id('hw_pub')$$, '1');

-- M-suspended-12: a session that has ended
create function t.refusals(id text, who text) returns setof text language plpgsql as $$
begin
  return next is(t.run(who, $q$select 1 from public.profiles where id = %me%$q$), '0', id || ': ' || who || ' selects her own profile: zero rows');
  return next is(t.run(who, $q$select 1 from public.notifications where user_id = %me%$q$), '0', id || ': ' || who || ' selects her own notifications: zero rows');
  return next is(t.run(who, $q$select 1 from public.homework$q$), '0', id || ': ' || who || ' selects homework: zero rows');
  return next is(t.run(who, $q$select 1 from public.conversations$q$), '0', id || ': ' || who || ' selects conversations: zero rows');
  return next is(t.run(who, $q$select 1 from public.classes$q$), '0', id || ': ' || who || ' selects classes: zero rows');
  return next is(t.run(who, $q$select 1 from public.submissions$q$), '0', id || ': ' || who || ' selects submissions: zero rows');
  return next is(t.run(who, case when who like '%adm%' then $q$select public.hide_message(t.id('m1'), 'x')$q$
                                 when who like '%tA%' then $q$select public.publish_homework(t.id('hw_draft'))$q$
                                 else $q$select public.start_submission(t.id('hw_pub2'))$q$ end), 'E:P0001:not_found', id || ': ' || who || ' calls a function: not_found');
  return next is(t.run(who, $q$select 1 from public.my_account() where id = %me%$q$), '1', id || ': ' || who || ' my_account still answers with her own row');
end $$;
grant execute on all functions in schema t to public;

select t.setup($$delete from auth.sessions where id = t.sid('s1') or id = t.sid('tA') or id = t.sid('adm')$$);
select * from t.refusals('M-suspended-12/OS', 's1');
select * from t.refusals('M-suspended-12/AT', 'tA');
select * from t.refusals('M-suspended-12/AD', 'adm');
select t.x('M-suspended-12/OS: my_account of the person with the ended session says status active', 's1', $$select 1 from public.my_account() where status = 'active'$$, '1');
select t.x('M-suspended-12/OS: ... an upload link is refused', 's1', $$select * from public.prepare_upload('submission_file', t.id('sub_s1_d'), 'application/pdf', 1000)$$, 'E:P0001:not_found');
select t.x('M-suspended-12/OS: ... and no storage object is readable', 's1', $$select 1 from storage.objects where bucket_id = 'submission-files'$$, '0');
-- a token that points at no session, no session id, or another person's session
select * from t.refusals('M-suspended-13/OS ghost', 'ghost:s2');
select * from t.refusals('M-suspended-13/OS nosid', 'nosid:s2');
select * from t.refusals('M-suspended-13/OS wrongsid', 'wrongsid:s2');
select * from t.refusals('M-suspended-13/AT wrongsid', 'wrongsid:tB');
select t.setup($$insert into auth.sessions (id, user_id, created_at, updated_at) values (t.sid('s1'), t.id('s1'), now(), now()), (t.sid('tA'), t.id('tA'), now(), now()), (t.sid('adm'), t.id('adm'), now(), now())$$);
select t.x('M-suspended-13/XS: the control, the same person with a proper token reads her profile', 's2', $$select 1 from public.profiles where id = %me%$$, '1');

-- ===== A temporary password =========================================================================
select * from t.sees_nothing('M-temp-password-01', array['adm_temp','t_temp','st_temp']);
select * from t.cant_write('M-temp-password-01', array['adm_temp','t_temp','st_temp']);
select * from t.cant_call('M-temp-password-01', array['adm_temp','t_temp','st_temp']);
select t.x('M-temp-password-01/SU: an upload link is refused (student)', 'st_temp', $$select * from public.prepare_upload('submission_file', t.id('sub_temp'), 'application/pdf', 1000)$$, 'E:P0001:not_found');
select t.x('M-temp-password-01/SU: ... a teacher', 't_temp', $$select * from public.prepare_upload('homework_pdf', t.id('hw_temp'), 'application/pdf', 1000)$$, 'E:P0001:not_found');
select t.xs('M-temp-password-02/SU: my_account: status active and must_change_password true, for all three', array['adm_temp','t_temp','st_temp'], $$select 1 from public.my_account() where id = %me% and status = 'active' and must_change_password$$, '1');
select t.x('M-temp-password-02/AD: ... with the role', 'adm_temp', $$select 1 from public.my_account() where role = 'admin'$$, '1');
select t.xs('M-temp-password-04/SU: updating must_change_password in their own profile: 42501', array['adm_temp','t_temp','st_temp'], $$update public.profiles set must_change_password = false where id = %me%$$, 'E:42501');
select t.xs('M-temp-password-04/SU: calling clear_must_change_password: 42501', array['adm_temp','t_temp','st_temp'], $$select public.clear_must_change_password(%me%)$$, 'E:42501');
select t.xe('M-temp-password-04/SU: ... and the flag is still set', 'st_temp', $$update public.profiles set must_change_password = false where id = %me%$$, $$select must_change_password::text from public.profiles where id = t.id('st_temp')$$, null, 'E:42501');
select t.after('M-temp-password-06/SU: the server clears the flag: normal access from the next statement (student)', null, t.steps('service', $$select public.clear_must_change_password(t.id('st_temp'))$$), 'st_temp', $$select 1 from public.homework where id = t.id('hw_pub')$$, '1');
select t.after('M-temp-password-06/SU: ... teacher', null, t.steps('service', $$select public.clear_must_change_password(t.id('t_temp'))$$), 't_temp', $$select 1 from public.homework where id = t.id('hw_temp')$$, '1');
select t.after('M-temp-password-06/SU: ... admin', null, t.steps('service', $$select public.clear_must_change_password(t.id('adm_temp'))$$), 'adm_temp', $$select 1 from public.classes where id = t.id('class')$$, '1');
select t.after('M-temp-password-07/OS: the server calls require_password_change for s1: she gets nothing from the next statement, with the old token', null,
  t.steps('service', $$select public.require_password_change(t.id('adm'), t.id('s1'), true)$$), 's1', $$select 1 from public.homework$$, '0');
select t.after('M-temp-password-07/AT: ... a teacher', null, t.steps('service', $$select public.require_password_change(t.id('adm'), t.id('tA'), true)$$), 'tA', $$select 1 from public.homework$$, '0');
select t.after('M-temp-password-07/AD: ... another admin (adm_susp is not usable, so the actor is adm and the target an admin made active)', $$update public.profiles set status = 'active' where id = t.id('adm_susp')$$,
  t.steps('service', $$select public.require_password_change(t.id('adm'), t.id('adm_susp'), true)$$), 'adm_susp', $$select 1 from public.classes$$, '0');
select t.xe('M-temp-password-08/AD: an admin with a temporary password as actor of require_password_change: not_found, nothing changes', 'service', $$select public.require_password_change(t.id('adm_temp'), t.id('s2'), true)$$,
  null, t.snap('public.profiles'), 'E:P0001:not_found');
select t.xe('M-temp-password-08/AD: ... create_user_records', 'service', $$select public.create_user_records(p_actor => t.id('adm_temp'), p_user_id => gen_random_uuid(), p_first_name => 'x', p_full_name => 'x y', p_role => 'student')$$,
  null, t.snap('public.profiles'), 'E:P0001:not_found');
select t.xe('M-temp-password-08/AD: ... approve_email_change', 'service', $$select public.approve_email_change(p_actor => t.id('adm_temp'), p_user_id => t.id('s2'), p_new_email => 'new@example.com')$$,
  null, t.snap('public.profiles'), 'E:P0001:not_found');
select t.x('M-temp-password-09/AT: a teacher reads the profile of her student with a temporary password', 'tA', $$select 1 from public.profiles where id = t.id('st_temp')$$, '1');
select t.x('M-temp-password-09/AT: ... the chat with her', 'tA', $$select 1 from public.conversations where id = t.id('c_su_sttemp')$$, '1');
select t.xe('M-temp-password-09/AT: ... and sends her a message, which is stored', 'tA', $$insert into public.messages (id, conversation_id, body) values (gen_random_uuid(), t.id('c_su_sttemp'), 'hello')$$,
  $$select count(*)::text from public.messages where conversation_id = t.id('c_su_sttemp') and body = 'hello'$$, null, '1|1');
select t.x('M-temp-password-09/OS: the student with a temporary password reads nothing of it (she gets what a suspended person gets)', 'st_temp', $$select 1 from public.messages where conversation_id = t.id('c_su_sttemp')$$, '0');
select t.afters('M-temp-password-10/AT: publishing to a student with a temporary password gives a recipient row ...', t.ready_hw(), t.steps('tA', $$select public.publish_homework(t.id('hw_draft'))$$),
  $$select count(*)::text from public.homework_recipients where homework_id = t.id('hw_draft') and student_id = t.id('st_temp')$$, '1');
select t.afters('M-temp-password-10/AT: ... and a notification row', t.ready_hw(), t.steps('tA', $$select public.publish_homework(t.id('hw_draft'))$$),
  $$select count(*)::text from public.notifications where user_id = t.id('st_temp') and payload->>'homework_id' = t.id('hw_draft')::text$$, '1');
select t.afters('M-temp-password-11/AD: assigns a teacher with a temporary password', null, t.steps('adm', $$insert into public.teacher_assignments (teacher_id, subject_id, class_id, section_id) values (t.id('t_temp'), t.id('math'), t.id('class'), t.id('sb'))$$),
  $$select count(*)::text from public.teacher_assignments where teacher_id = t.id('t_temp') and section_id = t.id('sb')$$, '1');
select t.after('M-temp-password-11/AD: open work of a teacher with a temporary password, who still teaches her, isn''t in needs_teacher()', null,
  t.steps('setup', $$update public.homework_recipients set teacher_id = t.id('t_temp') where homework_id = t.id('hw_pub2') and student_id = t.id('s1')$$), 'adm', $$select 1 from public.needs_teacher() where homework_id = t.id('hw_pub2') and student_id = t.id('s1')$$, '0');
select t.after('M-temp-password-11/AD: ... and the same work is there once that teacher''s assignment has ended', null,
  t.steps('setup', $$update public.homework_recipients set teacher_id = t.id('t_temp') where homework_id = t.id('hw_pub2') and student_id = t.id('s1')$$, 'setup', $$update public.teacher_assignments set ended_at = now() where id = t.id('a_temp')$$), 'adm', $$select 1 from public.needs_teacher() where homework_id = t.id('hw_pub2') and student_id = t.id('s1')$$, '1');
select t.x('M-temp-password-11/AD: ... and lists no work only because of the flag (the temporary-password student)', 'adm', $$select 1 from public.needs_teacher() where student_id = t.id('st_temp')$$, '0');
select t.x('M-temp-password-12/AT: their conversations are open (nothing closed because of the flag): the pair with st_temp', 'adm', $$select 1 from public.conversations where id = t.id('c_su_sttemp') and closed_at is null$$, '1');
select t.x('M-temp-password-12/AT: ... the one of the teacher with a temporary password', 'adm', $$select 1 from public.conversations where id = t.id('c_su_ttemp') and closed_at is null$$, '1');
select t.afters('M-temp-password-12/AT: ... and after the flag is set for s1, her chat stays open', null, t.steps('service', $$select public.require_password_change(t.id('adm'), t.id('s1'), true)$$),
  $$select (closed_at is null)::text from public.conversations where id = t.id('c_open')$$, 'true');
select t.after('M-temp-password-13/OS: a token from before the temporary password: nothing after require_password_change', null,
  t.steps('service', $$select public.require_password_change(t.id('adm'), t.id('s1'), true)$$), 's1', $$select 1 from public.profiles$$, '0');
select t.after('M-temp-password-13/OS: ... and still nothing after the real user has chosen a new password (flag cleared) because that session has ended (the server ends it through Supabase Auth; here the session row is removed)', null,
  t.steps('service', $$select public.require_password_change(t.id('adm'), t.id('s1'), true)$$, 'setup', $$delete from auth.sessions where id = t.sid('s1')$$, 'service', $$select public.clear_must_change_password(t.id('s1'))$$), 's1', $$select 1 from public.profiles$$, '0');

select * from finish();
rollback;
