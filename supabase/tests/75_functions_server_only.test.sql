-- docs/rls-matrix.md section 5, "Server-only functions": M-function-30 to 34, 46 to 48, and M-links-06 to 10, 12, 13, 16.
-- Written from the matrix only. Everybody with a user token (AD AT OT OS XS SU) and the signed-out role get 42501 from every one of
-- these. The server (who = 'service', role service_role) runs them, and they check the rights of the person they act for.
-- Not built yet, not tested: M-function-35 claim_alert, 36 record_alert_result, 37 apply_alert_status, 38 stuck_alerts,
-- 39 create_deadline_reminders is in 84.
-- Fixture reminders: hw_draft is tA's draft with no PDF linked, its object hw_draft/pdf_draft.pdf exists (500 bytes);
-- sub_s1_d is s1's draft with two linked files (the PNG has no object until a test stores one); c_open is the chat of tA and s1.
begin;
\ir helpers.sqlinc
select * from no_plan();

-- 42501 for everybody with a token, with otherwise valid arguments --------------------------------------------------
select * from t.deny('M-function-30', $$select public.create_user_records(t.id('adm'), gen_random_uuid(), 'teacher', 'Tap Refused', 'Refused', null, true, false)$$, 'AD AT OT OS XS SU AN', 'E:42501');
select * from t.deny('M-function-31', $$select public.clear_must_change_password(t.id('st_temp'))$$, 'AD AT OT OS XS SU AN', 'E:42501');
select * from t.deny('M-function-32', $$select public.attach_homework_pdf(t.id('tA'), t.id('hw_draft'), t.id('hw_draft') || '/' || t.id('pdf_draft') || '.pdf', t.obj(t.id('hw_draft') || '/' || t.id('pdf_draft') || '.pdf'), 500)$$, 'AD AT OT OS XS SU AN', 'E:42501');
select * from t.deny('M-function-33', $$select public.attach_submission_file(t.id('s1'), t.id('sub_s1_d'), t.id('hw_pub2') || '/' || t.id('s1') || '/1/' || t.id('o_d1') || '.pdf', t.obj(t.id('hw_pub2') || '/' || t.id('s1') || '/1/' || t.id('o_d1') || '.pdf'), 'application/pdf', 500)$$, 'AD AT OT OS XS SU AN', 'E:42501');
select * from t.deny('M-function-34', $$select public.send_attachment(t.id('tA'), t.id('c_open'), gen_random_uuid(), 'see file', t.id('c_open') || '/' || t.id('o_orphan') || '.pdf', t.obj(t.id('c_open') || '/' || t.id('o_orphan') || '.pdf'), 'application/pdf', 500)$$, 'AD AT OT OS XS SU AN', 'E:42501');
select * from t.deny('M-function-46', $$select public.require_password_change(t.id('adm'), t.id('s1'), true)$$, 'AD AT OT OS XS SU AN', 'E:42501');
select * from t.deny('M-function-47', $$select public.approve_email_change(t.id('adm'), t.id('s1'), 'tap-new@example.com')$$, 'AD AT OT OS XS SU AN', 'E:42501');
select * from t.deny('M-function-48', $$select * from public.unlinked_files(10)$$, 'AD AT OT OS XS SU AN', 'E:42501');
select t.x('M-function-30/AN: the refused calls above wrote no profile', 'su', $$select 1 from public.profiles where full_name = 'Tap Refused'$$, '0');

-- ===== M-function-30 create_user_records ========================================================
create function t.newlogin(k text) returns void language plpgsql as $$
begin
  insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
    confirmation_token, recovery_token, email_change, email_change_token_new, email_change_token_current, reauthentication_token, phone_change, phone_change_token)
  values ('00000000-0000-0000-0000-000000000000', t.id(k), 'authenticated', 'authenticated', 'tap-' || k || '@example.com', 'x', now(), '{"provider":"email","providers":["email"]}', '{}', now(), now(),
    '', '', '', '', '', '', '', '');
end $$;
grant execute on function t.newlogin(text) to public;
select t.newlogin('n_stu'); select t.newlogin('n_tea'); select t.newlogin('n_adm'); select t.newlogin('n_tmp'); select t.newlogin('n_bad');

select t.xe('M-function-30/service: creates the profile of a student', 'service',
  $$select public.create_user_records(t.id('adm'), t.id('n_stu'), 'student', 'Tap New Student', 'New', '{"phone":"+919800000001","address":"Example Road, Pune","guardian_name":"Guardian of New","guardian_phone":"+919800000002"}', true, false)$$,
  $$select role::text || '/' || full_name || '/' || first_name || '/' || status::text || '/' || must_change_password::text || '/' || email_deliverable::text from public.profiles where id = t.id('n_stu')$$, null, '1|student/Tap New Student/New/active/false/true');
select t.xe('M-function-30/service: ... and the contacts of a student', 'service',
  $$select public.create_user_records(t.id('adm'), t.id('n_stu'), 'student', 'Tap New Student', 'New', '{"phone":"+919800000001","address":"Example Road, Pune","guardian_name":"Guardian of New","guardian_phone":"+919800000002"}', true, false)$$,
  $$select phone || '/' || address || '/' || guardian_name || '/' || guardian_phone from public.student_contacts where student_id = t.id('n_stu')$$, null, '1|+919800000001/Example Road, Pune/Guardian of New/+919800000002');
select t.xe('M-function-30/service: a teacher gets a profile and no contacts row', 'service',
  $$select public.create_user_records(t.id('adm'), t.id('n_tea'), 'teacher', 'Tap New Teacher', 'New', null, true, false)$$,
  $$select (select count(*) from public.profiles where id = t.id('n_tea'))::text || '/' || (select count(*) from public.student_contacts where student_id = t.id('n_tea'))::text$$, null, '1|1/0');
select t.xe('M-function-30/service: an admin gets a profile and no contacts row', 'service',
  $$select public.create_user_records(t.id('adm'), t.id('n_adm'), 'admin', 'Tap New Admin', 'New', null, true, false)$$,
  $$select (select role::text from public.profiles where id = t.id('n_adm')) || '/' || (select count(*) from public.student_contacts where student_id = t.id('n_adm'))::text$$, null, '1|admin/0');
select t.xe('M-function-30/service: must_change_password and email_deliverable are stored as given (true, false)', 'service',
  $$select public.create_user_records(t.id('adm'), t.id('n_tmp'), 'teacher', 'Tap New Temp', 'New', null, false, true)$$,
  $$select must_change_password::text || '/' || email_deliverable::text from public.profiles where id = t.id('n_tmp')$$, null, '1|true/false');
select t.xe('M-function-30/service: the new person with a temporary password can''t act, so my_account gives status active and the flag true (checked by themselves in 84)', 'service',
  $$select public.create_user_records(t.id('adm'), t.id('n_tmp'), 'teacher', 'Tap New Temp', 'New', null, false, true)$$,
  $$select status::text from public.profiles where id = t.id('n_tmp')$$, null, '1|active');
select t.xe('M-function-30/service: writes an audit entry with the actor and the role', 'service',
  $$select public.create_user_records(t.id('adm'), t.id('n_stu'), 'student', 'Tap New Student', 'New', '{"phone":"+919800000001","address":"Example Road, Pune","guardian_name":"Guardian of New","guardian_phone":"+919800000002"}', true, false)$$,
  $$select count(*)::text from public.audit_log where actor_id = t.id('adm') and (entity_id = t.id('n_stu')::text or after::text like '%' || t.id('n_stu')::text || '%') and after::text like '%student%'$$, null, '1|1');
select t.xe('M-function-30/service: the audit entry holds no phone number or address', 'service',
  $$select public.create_user_records(t.id('adm'), t.id('n_stu'), 'student', 'Tap New Student', 'New', '{"phone":"+919800000001","address":"Example Road, Pune","guardian_name":"Guardian of New","guardian_phone":"+919800000002"}', true, false)$$,
  $$select count(*)::text from public.audit_log where (before::text || after::text) ~ '9800000001|9800000002|Example Road'$$, null, '1|0');
select t.x('M-function-30/service: not_found when the actor is a teacher', 'service', $$select public.create_user_records(t.id('tA'), t.id('n_bad'), 'teacher', 'Tap Refused', 'Refused', null, true, false)$$, 'E:P0001:not_found');
select t.x('M-function-30/service: not_found when the actor is a student', 'service', $$select public.create_user_records(t.id('s1'), t.id('n_bad'), 'teacher', 'Tap Refused', 'Refused', null, true, false)$$, 'E:P0001:not_found');
select t.x('M-function-30/service: not_found when the actor is a suspended admin', 'service', $$select public.create_user_records(t.id('adm_susp'), t.id('n_bad'), 'teacher', 'Tap Refused', 'Refused', null, true, false)$$, 'E:P0001:not_found');
select t.x('M-function-30/service: not_found when the actor is a deactivated admin', 'service', $$select public.create_user_records(t.id('adm_deact'), t.id('n_bad'), 'teacher', 'Tap Refused', 'Refused', null, true, false)$$, 'E:P0001:not_found');
select t.x('M-function-30/service: not_found when the actor is an admin on a temporary password (M-temp-password-08)', 'service', $$select public.create_user_records(t.id('adm_temp'), t.id('n_bad'), 'teacher', 'Tap Refused', 'Refused', null, true, false)$$, 'E:P0001:not_found');
select t.x('M-function-30/service: not_found when the actor doesn''t exist', 'service', $$select public.create_user_records(gen_random_uuid(), t.id('n_bad'), 'teacher', 'Tap Refused', 'Refused', null, true, false)$$, 'E:P0001:not_found');
select t.xe('M-function-30/service: a refused call (teacher as actor) wrote nothing', 'service',
  $q$do $d$ begin perform public.create_user_records(t.id('tA'), t.id('n_bad'), 'teacher', 'Tap Refused', 'Refused', null, true, false); exception when others then null; end $d$$q$, null,
  $$select (select count(*) from public.profiles where id = t.id('n_bad'))::text || (select count(*) from public.audit_log where entity_id = t.id('n_bad')::text)::text$$, '0|same');

-- ===== M-function-31 clear_must_change_password =================================================
select t.xe('M-function-31/service: clears the flag of a person on a temporary password (st_temp)', 'service', $$select public.clear_must_change_password(t.id('st_temp'))$$,
  $$select must_change_password::text from public.profiles where id = t.id('st_temp')$$, null, '1|false');
select t.xe('M-function-31/service: ... and changes nothing else (status, role)', 'service', $$select public.clear_must_change_password(t.id('st_temp'))$$,
  $$select status::text || '/' || role::text from public.profiles where id = t.id('st_temp')$$, null, '1|active/student');
select t.xe('M-function-31/service: for somebody whose flag is already off it changes nothing', 'service', $$select public.clear_must_change_password(t.id('s1'))$$,
  null, t.snap('public.profiles'), '1|same');

-- ===== M-function-46 require_password_change ====================================================
select t.xe('M-function-46/service: sets must_change_password for the person (s1)', 'service', $$select public.require_password_change(t.id('adm'), t.id('s1'), true)$$,
  $$select must_change_password::text from public.profiles where id = t.id('s1')$$, null, '1|true');
select t.xe('M-function-46/service: stores email_deliverable as given (false)', 'service', $$select public.require_password_change(t.id('adm'), t.id('s1'), false)$$,
  $$select email_deliverable::text from public.profiles where id = t.id('s1')$$, null, '1|false');
select t.xe('M-function-46/service: writes an audit entry naming the admin', 'service', $$select public.require_password_change(t.id('adm'), t.id('s1'), true)$$,
  $$select count(*)::text from public.audit_log where actor_id = t.id('adm') and (entity_id = t.id('s1')::text or after::text like '%' || t.id('s1')::text || '%') and at = now() and action <> 'tap.fixture'$$, null, '1|1');
select t.x('M-function-46/service: not_found when the actor is a teacher', 'service', $$select public.require_password_change(t.id('tA'), t.id('s1'), true)$$, 'E:P0001:not_found');
select t.x('M-function-46/service: not_found when the actor is a suspended admin', 'service', $$select public.require_password_change(t.id('adm_susp'), t.id('s1'), true)$$, 'E:P0001:not_found');
select t.x('M-function-46/service: not_found when the actor is a deactivated admin', 'service', $$select public.require_password_change(t.id('adm_deact'), t.id('s1'), true)$$, 'E:P0001:not_found');
select t.x('M-function-46/service: not_found when the actor is an admin on a temporary password (M-temp-password-08)', 'service', $$select public.require_password_change(t.id('adm_temp'), t.id('s1'), true)$$, 'E:P0001:not_found');
select t.x('M-function-46/service: not_found when the actor doesn''t exist', 'service', $$select public.require_password_change(gen_random_uuid(), t.id('s1'), true)$$, 'E:P0001:not_found');
select t.xe('M-function-46/service: a refused call changes nothing', 'service', $q$do $d$ begin perform public.require_password_change(t.id('tA'), t.id('s1'), true); exception when others then null; end $d$$q$,
  null, t.snap('public.profiles'), '0|same');
select t.x('M-function-46/service: a person who doesn''t exist gives not_found', 'service', $$select public.require_password_change(t.id('adm'), gen_random_uuid(), true)$$, 'E:P0001:not_found');

-- ===== M-function-47 approve_email_change =======================================================
select t.xe('M-function-47/service: writes one approval for this user and exactly this address, approved by the admin', 'service',
  $$select public.approve_email_change(t.id('adm'), t.id('s1'), 'tap-new@example.com')$$,
  $$select count(*)::text || '/' || max(new_email) || '/' || (max(approved_by::text) = t.id('adm')::text)::text from private.approved_email_changes where user_id = t.id('s1')$$, null, '1|1/tap-new@example.com/true');
select t.xe('M-function-47/service: the approval lasts 5 minutes from the database time', 'service',
  $$select public.approve_email_change(t.id('adm'), t.id('s1'), 'tap-new@example.com')$$,
  $$select (expires_at = now() + interval '5 minutes')::text from private.approved_email_changes where user_id = t.id('s1')$$, null, '1|true');
select t.xe('M-function-47/service: an audit entry, if one is written, holds no address (M-audit_log-10)', 'service',
  $$select public.approve_email_change(t.id('adm'), t.id('s1'), 'tap-new@example.com')$$,
  $$select count(*)::text from public.audit_log where (coalesce(before::text, '') || coalesce(after::text, '')) like '%tap-new@example.com%'$$, null, '1|0');
select t.x('M-function-47/service: not_found when the actor is a teacher, and no row is written', 'service', $$select public.approve_email_change(t.id('tA'), t.id('s1'), 'tap-new@example.com')$$, 'E:P0001:not_found');
select t.x('M-function-47/service: not_found when the actor is a suspended admin', 'service', $$select public.approve_email_change(t.id('adm_susp'), t.id('s1'), 'tap-new@example.com')$$, 'E:P0001:not_found');
select t.x('M-function-47/service: not_found when the actor is a deactivated admin', 'service', $$select public.approve_email_change(t.id('adm_deact'), t.id('s1'), 'tap-new@example.com')$$, 'E:P0001:not_found');
select t.x('M-function-47/service: not_found when the actor is an admin on a temporary password', 'service', $$select public.approve_email_change(t.id('adm_temp'), t.id('s1'), 'tap-new@example.com')$$, 'E:P0001:not_found');
select t.xe('M-email-07/service: after a refusal no approval row exists for the user', 'service', $q$do $d$ begin perform public.approve_email_change(t.id('tA'), t.id('s1'), 'tap-new@example.com'); exception when others then null; end $d$$q$,
  null, $$select count(*)::text from private.approved_email_changes where user_id = t.id('s1')$$, '0|same');
select t.xe('M-email-07/service: ... and no audit entry', 'service', $q$do $d$ begin perform public.approve_email_change(t.id('adm_temp'), t.id('s1'), 'tap-new@example.com'); exception when others then null; end $d$$q$,
  null, $$select count(*)::text from public.audit_log$$, '0|same');

-- ===== M-function-32 attach_homework_pdf ========================================================
select t.putobj('homework-pdfs', t.id('hw_draft') || '/' || t.id('pdf_new') || '.pdf', 500, 0);
select t.putobj('homework-pdfs', t.id('hw_draft') || '/' || t.id('pdf_old13') || '.pdf', 500, 13);
select t.putobj('homework-pdfs', t.id('hw_draft') || '/' || t.id('pdf_old11') || '.pdf', 500, 11);
select t.putobj('homework-pdfs', t.id('hw_susp') || '/' || t.id('pdf_susp') || '.pdf', 500, 0);
select t.putobj('homework-pdfs', t.id('hw_deact') || '/' || t.id('pdf_deact') || '.pdf', 500, 0);
select t.putobj('homework-pdfs', t.id('hw_temp') || '/' || t.id('pdf_temp') || '.pdf', 500, 0);
select t.xe('M-function-32/service: links the PDF for the author of the draft', 'service',
  $$select public.attach_homework_pdf(t.id('tA'), t.id('hw_draft'), t.id('hw_draft') || '/' || t.id('pdf_draft') || '.pdf', t.obj(t.id('hw_draft') || '/' || t.id('pdf_draft') || '.pdf'), 500)$$,
  $$select (pdf_path = t.id('hw_draft') || '/' || t.id('pdf_draft') || '.pdf')::text || '/' || pdf_size::text from public.homework where id = t.id('hw_draft')$$, null, '1|true/500');
select t.xe('M-function-32/service: an object up to 11 hours old is accepted (M-links-08)', 'service',
  $$select public.attach_homework_pdf(t.id('tA'), t.id('hw_draft'), t.id('hw_draft') || '/' || t.id('pdf_old11') || '.pdf', t.obj(t.id('hw_draft') || '/' || t.id('pdf_old11') || '.pdf'), 500)$$,
  $$select (pdf_path like '%' || t.id('pdf_old11') || '.pdf')::text from public.homework where id = t.id('hw_draft')$$, null, '1|true');
select t.x('M-function-32/service: file_missing for an object more than 12 hours old (13 hours) (M-links-08)', 'service',
  $$select public.attach_homework_pdf(t.id('tA'), t.id('hw_draft'), t.id('hw_draft') || '/' || t.id('pdf_old13') || '.pdf', t.obj(t.id('hw_draft') || '/' || t.id('pdf_old13') || '.pdf'), 500)$$, 'E:P0001:file_missing');
select t.xe('M-function-32/service: ... and nothing is linked', 'service',
  $q$do $d$ begin perform public.attach_homework_pdf(t.id('tA'), t.id('hw_draft'), t.id('hw_draft') || '/' || t.id('pdf_old13') || '.pdf', t.obj(t.id('hw_draft') || '/' || t.id('pdf_old13') || '.pdf'), 500); exception when others then null; end $d$$q$,
  null, t.snap('public.homework'), '0|same');
select t.x('M-function-32/service: file_missing when no object is stored at the path', 'service',
  $$select public.attach_homework_pdf(t.id('tA'), t.id('hw_draft'), t.id('hw_draft') || '/' || t.id('never_stored') || '.pdf', gen_random_uuid(), 500)$$, 'E:P0001:file_missing');
select t.x('M-function-32/service: file_changed when the object at the path has another id (swapped, M-links-07)', 'service',
  $$select public.attach_homework_pdf(t.id('tA'), t.id('hw_draft'), t.id('hw_draft') || '/' || t.id('pdf_draft') || '.pdf', gen_random_uuid(), 500)$$, 'E:P0001:file_changed');
select t.x('M-function-32/service: file_changed also when the id is that of another object', 'service',
  $$select public.attach_homework_pdf(t.id('tA'), t.id('hw_draft'), t.id('hw_draft') || '/' || t.id('pdf_draft') || '.pdf', t.obj(t.id('hw_draft') || '/' || t.id('pdf_new') || '.pdf'), 500)$$, 'E:P0001:file_changed');
select t.xe('M-function-32/service: after file_changed nothing is linked', 'service',
  $q$do $d$ begin perform public.attach_homework_pdf(t.id('tA'), t.id('hw_draft'), t.id('hw_draft') || '/' || t.id('pdf_draft') || '.pdf', gen_random_uuid(), 500); exception when others then null; end $d$$q$,
  null, t.snap('public.homework'), '0|same');
select t.x('M-function-32/service: wrong_state when the homework is published (hw_pub, M-publish-09)', 'service',
  $$select public.attach_homework_pdf(t.id('tA'), t.id('hw_pub'), t.id('hw_pub') || '/' || t.id('pdf_orphan') || '.pdf', t.obj(t.id('hw_pub') || '/' || t.id('pdf_orphan') || '.pdf'), 500)$$, 'E:P0001:wrong_state');
select t.xe('M-function-32/service: ... and pdf_path is unchanged', 'service',
  $q$do $d$ begin perform public.attach_homework_pdf(t.id('tA'), t.id('hw_pub'), t.id('hw_pub') || '/' || t.id('pdf_orphan') || '.pdf', t.obj(t.id('hw_pub') || '/' || t.id('pdf_orphan') || '.pdf'), 500); exception when others then null; end $d$$q$,
  null, t.snap('public.homework'), '0|same');
select t.x('M-function-32/service: not_found for a path in another homework''s folder (M-links-06)', 'service',
  $$select public.attach_homework_pdf(t.id('tA'), t.id('hw_draft'), t.id('hw_pub') || '/' || t.id('pdf_orphan') || '.pdf', t.obj(t.id('hw_pub') || '/' || t.id('pdf_orphan') || '.pdf'), 500)$$, 'E:P0001:not_found');
select t.x('M-function-32/service: not_found for another teacher (tB)', 'service',
  $$select public.attach_homework_pdf(t.id('tB'), t.id('hw_draft'), t.id('hw_draft') || '/' || t.id('pdf_draft') || '.pdf', t.obj(t.id('hw_draft') || '/' || t.id('pdf_draft') || '.pdf'), 500)$$, 'E:P0001:not_found');
select t.x('M-function-32/service: not_found for an admin', 'service',
  $$select public.attach_homework_pdf(t.id('adm'), t.id('hw_draft'), t.id('hw_draft') || '/' || t.id('pdf_draft') || '.pdf', t.obj(t.id('hw_draft') || '/' || t.id('pdf_draft') || '.pdf'), 500)$$, 'E:P0001:not_found');
select t.x('M-function-32/service: not_found for a student', 'service',
  $$select public.attach_homework_pdf(t.id('s1'), t.id('hw_draft'), t.id('hw_draft') || '/' || t.id('pdf_draft') || '.pdf', t.obj(t.id('hw_draft') || '/' || t.id('pdf_draft') || '.pdf'), 500)$$, 'E:P0001:not_found');
select t.x('M-function-32/service: not_found for a homework that doesn''t exist', 'service',
  $$select public.attach_homework_pdf(t.id('tA'), gen_random_uuid(), gen_random_uuid() || '/x.pdf', gen_random_uuid(), 500)$$, 'E:P0001:not_found');
select t.x('M-function-32/service: not_found for a suspended author (M-links-05)', 'service',
  $$select public.attach_homework_pdf(t.id('t_susp'), t.id('hw_susp'), t.id('hw_susp') || '/' || t.id('pdf_susp') || '.pdf', t.obj(t.id('hw_susp') || '/' || t.id('pdf_susp') || '.pdf'), 500)$$, 'E:P0001:not_found');
select t.x('M-function-32/service: not_found for a deactivated author', 'service',
  $$select public.attach_homework_pdf(t.id('t_deact'), t.id('hw_deact'), t.id('hw_deact') || '/' || t.id('pdf_deact') || '.pdf', t.obj(t.id('hw_deact') || '/' || t.id('pdf_deact') || '.pdf'), 500)$$, 'E:P0001:not_found');
select t.x('M-function-32/service: not_found for an author on a temporary password', 'service',
  $$select public.attach_homework_pdf(t.id('t_temp'), t.id('hw_temp'), t.id('hw_temp') || '/' || t.id('pdf_temp') || '.pdf', t.obj(t.id('hw_temp') || '/' || t.id('pdf_temp') || '.pdf'), 500)$$, 'E:P0001:not_found');
-- M-links-09: the same path sent twice reports success and changes nothing, whatever the object's age
select t.step('service', $$select public.attach_homework_pdf(t.id('tA'), t.id('hw_draft'), t.id('hw_draft') || '/' || t.id('pdf_draft') || '.pdf', t.obj(t.id('hw_draft') || '/' || t.id('pdf_draft') || '.pdf'), 500)$$);
select t.age(t.id('hw_draft') || '/' || t.id('pdf_draft') || '.pdf', 30);
select t.xe('M-links-09/service: the same path sent again for the same draft reports success, and changes nothing, although the object is now 30 hours old', 'service',
  $$select public.attach_homework_pdf(t.id('tA'), t.id('hw_draft'), t.id('hw_draft') || '/' || t.id('pdf_draft') || '.pdf', t.obj(t.id('hw_draft') || '/' || t.id('pdf_draft') || '.pdf'), 500)$$,
  null, t.snap('public.homework'), '1|same');

-- ===== M-function-33 attach_submission_file =====================================================
-- s1's draft sub_s1_d, in hw_pub2: folder {hw}/{student}/{version}/
select t.putobj('submission-files', t.id('hw_pub2') || '/' || t.id('s1') || '/1/' || t.id('f_new') || '.pdf', 700, 0);
select t.putobj('submission-files', t.id('hw_pub2') || '/' || t.id('s1') || '/1/' || t.id('f_old13') || '.pdf', 500, 13);
select t.putobj('submission-files', t.id('hw_pub2') || '/' || t.id('s1') || '/1/' || t.id('f_old11') || '.pdf', 500, 11);
select t.putobj('submission-files', t.id('hw_pub2') || '/' || t.id('s2') || '/1/' || t.id('f_s2') || '.pdf', 500, 0);
select t.putobj('submission-files', t.id('hw_pub') || '/' || t.id('st_susp') || '/1/' || t.id('f_susp_n') || '.pdf', 500, 0);
select t.putobj('submission-files', t.id('hw_pub') || '/' || t.id('st_deact') || '/1/' || t.id('f_deact_n') || '.pdf', 500, 0);
select t.putobj('submission-files', t.id('hw_pub') || '/' || t.id('st_temp') || '/1/' || t.id('f_temp_n') || '.pdf', 500, 0);
select t.putobj('submission-files', t.id('hw_pub') || '/' || t.id('s1') || '/2/' || t.id('f_v2_new') || '.pdf', 500, 0);
select t.xe('M-function-33/service: adds a file row for the owner of the draft, with mime and size as given', 'service',
  $$select public.attach_submission_file(t.id('s1'), t.id('sub_s1_d'), t.id('hw_pub2') || '/' || t.id('s1') || '/1/' || t.id('f_new') || '.pdf', t.obj(t.id('hw_pub2') || '/' || t.id('s1') || '/1/' || t.id('f_new') || '.pdf'), 'application/pdf', 700)$$,
  $$select count(*)::text || '/' || count(*) filter (where path like '%' || t.id('f_new') || '.pdf' and mime = 'application/pdf' and size = 700)::text from public.submission_files where submission_id = t.id('sub_s1_d')$$, null, '1|3/1');
select t.x('M-function-33/service: returns the id of the new row', 'service',
  $$select 1 where public.attach_submission_file(t.id('s1'), t.id('sub_s1_d'), t.id('hw_pub2') || '/' || t.id('s1') || '/1/' || t.id('f_new') || '.pdf', t.obj(t.id('hw_pub2') || '/' || t.id('s1') || '/1/' || t.id('f_new') || '.pdf'), 'application/pdf', 700) is not null$$, '1');
select t.xe('M-function-33/service: an object up to 11 hours old is accepted (M-links-08)', 'service',
  $$select public.attach_submission_file(t.id('s1'), t.id('sub_s1_d'), t.id('hw_pub2') || '/' || t.id('s1') || '/1/' || t.id('f_old11') || '.pdf', t.obj(t.id('hw_pub2') || '/' || t.id('s1') || '/1/' || t.id('f_old11') || '.pdf'), 'application/pdf', 500)$$,
  $$select count(*)::text from public.submission_files where submission_id = t.id('sub_s1_d')$$, null, '1|3');
select t.x('M-function-33/service: file_missing for an object more than 12 hours old (13 hours)', 'service',
  $$select public.attach_submission_file(t.id('s1'), t.id('sub_s1_d'), t.id('hw_pub2') || '/' || t.id('s1') || '/1/' || t.id('f_old13') || '.pdf', t.obj(t.id('hw_pub2') || '/' || t.id('s1') || '/1/' || t.id('f_old13') || '.pdf'), 'application/pdf', 500)$$, 'E:P0001:file_missing');
select t.x('M-function-33/service: file_missing when no object is stored at the path', 'service',
  $$select public.attach_submission_file(t.id('s1'), t.id('sub_s1_d'), t.id('hw_pub2') || '/' || t.id('s1') || '/1/' || t.id('never_stored') || '.pdf', gen_random_uuid(), 'application/pdf', 500)$$, 'E:P0001:file_missing');
select t.x('M-function-33/service: file_changed when the object at the path has another id', 'service',
  $$select public.attach_submission_file(t.id('s1'), t.id('sub_s1_d'), t.id('hw_pub2') || '/' || t.id('s1') || '/1/' || t.id('f_new') || '.pdf', gen_random_uuid(), 'application/pdf', 700)$$, 'E:P0001:file_changed');
select t.xe('M-function-33/service: ... and nothing is linked', 'service',
  $q$do $d$ begin perform public.attach_submission_file(t.id('s1'), t.id('sub_s1_d'), t.id('hw_pub2') || '/' || t.id('s1') || '/1/' || t.id('f_new') || '.pdf', gen_random_uuid(), 'application/pdf', 700); exception when others then null; end $d$$q$,
  null, t.snap('public.submission_files'), '0|same');
select t.xe('M-links-09/service: a path that is already linked to the same draft reports success and changes nothing (f_d1, any age)', 'service',
  $$select public.attach_submission_file(t.id('s1'), t.id('sub_s1_d'), t.id('hw_pub2') || '/' || t.id('s1') || '/1/' || t.id('o_d1') || '.pdf', t.obj(t.id('hw_pub2') || '/' || t.id('s1') || '/1/' || t.id('o_d1') || '.pdf'), 'application/pdf', 500)$$,
  null, t.snap('public.submission_files'), '1|same');
select t.x('M-function-33/service: wrong_state for a new file on a submitted version (sub_s1_v2, M-submit-03)', 'service',
  $$select public.attach_submission_file(t.id('s1'), t.id('sub_s1_v2'), t.id('hw_pub') || '/' || t.id('s1') || '/2/' || t.id('f_v2_new') || '.pdf', t.obj(t.id('hw_pub') || '/' || t.id('s1') || '/2/' || t.id('f_v2_new') || '.pdf'), 'application/pdf', 500)$$, 'E:P0001:wrong_state');
select t.x('M-links-10/service: wrong_state for the path of a file that is already part of a submitted answer, sent again by its owner', 'service',
  $$select public.attach_submission_file(t.id('s1'), t.id('sub_s1_v2'), t.id('hw_pub') || '/' || t.id('s1') || '/2/' || t.id('o_s1_v2') || '.pdf', t.obj(t.id('hw_pub') || '/' || t.id('s1') || '/2/' || t.id('o_s1_v2') || '.pdf'), 'application/pdf', 500)$$, 'E:P0001:wrong_state');
select t.xe('M-links-10/service: ... the row and the object are untouched', 'service',
  $q$do $d$ begin perform public.attach_submission_file(t.id('s1'), t.id('sub_s1_v2'), t.id('hw_pub') || '/' || t.id('s1') || '/2/' || t.id('o_s1_v2') || '.pdf', t.obj(t.id('hw_pub') || '/' || t.id('s1') || '/2/' || t.id('o_s1_v2') || '.pdf'), 'application/pdf', 500); exception when others then null; end $d$$q$,
  null, t.snap('public.submission_files') || ' union all ' || t.snap('storage.objects'), '0|same');
select t.x('M-function-33/service: wrong_state for a file on a submission already evaluated (s2, sub_s2)', 'service',
  $$select public.attach_submission_file(t.id('s2'), t.id('sub_s2'), t.id('hw_pub') || '/' || t.id('s2') || '/1/' || t.id('o_s2') || '.pdf', t.obj(t.id('hw_pub') || '/' || t.id('s2') || '/1/' || t.id('o_s2') || '.pdf'), 'application/pdf', 500)$$, 'E:P0001:wrong_state');
select t.x('M-function-33/service: not_found for another student (s2) and s1''s draft', 'service',
  $$select public.attach_submission_file(t.id('s2'), t.id('sub_s1_d'), t.id('hw_pub2') || '/' || t.id('s1') || '/1/' || t.id('f_new') || '.pdf', t.obj(t.id('hw_pub2') || '/' || t.id('s1') || '/1/' || t.id('f_new') || '.pdf'), 'application/pdf', 700)$$, 'E:P0001:not_found');
select t.x('M-function-33/service: not_found for a path in another student''s folder (M-links-06)', 'service',
  $$select public.attach_submission_file(t.id('s1'), t.id('sub_s1_d'), t.id('hw_pub2') || '/' || t.id('s2') || '/1/' || t.id('f_s2') || '.pdf', t.obj(t.id('hw_pub2') || '/' || t.id('s2') || '/1/' || t.id('f_s2') || '.pdf'), 'application/pdf', 500)$$, 'E:P0001:not_found');
select t.x('M-function-33/service: not_found for a path in another version''s folder', 'service',
  $$select public.attach_submission_file(t.id('s1'), t.id('sub_s1_d'), t.id('hw_pub') || '/' || t.id('s1') || '/2/' || t.id('f_v2_new') || '.pdf', t.obj(t.id('hw_pub') || '/' || t.id('s1') || '/2/' || t.id('f_v2_new') || '.pdf'), 'application/pdf', 500)$$, 'E:P0001:not_found');
select t.x('M-function-33/service: not_found for the teacher', 'service',
  $$select public.attach_submission_file(t.id('tA'), t.id('sub_s1_d'), t.id('hw_pub2') || '/' || t.id('s1') || '/1/' || t.id('f_new') || '.pdf', t.obj(t.id('hw_pub2') || '/' || t.id('s1') || '/1/' || t.id('f_new') || '.pdf'), 'application/pdf', 700)$$, 'E:P0001:not_found');
select t.x('M-function-33/service: not_found for an admin', 'service',
  $$select public.attach_submission_file(t.id('adm'), t.id('sub_s1_d'), t.id('hw_pub2') || '/' || t.id('s1') || '/1/' || t.id('f_new') || '.pdf', t.obj(t.id('hw_pub2') || '/' || t.id('s1') || '/1/' || t.id('f_new') || '.pdf'), 'application/pdf', 700)$$, 'E:P0001:not_found');
select t.x('M-function-33/service: not_found for a submission that doesn''t exist', 'service',
  $$select public.attach_submission_file(t.id('s1'), gen_random_uuid(), gen_random_uuid() || '/x/1/y.pdf', gen_random_uuid(), 'application/pdf', 500)$$, 'E:P0001:not_found');
select t.x('M-function-33/service: not_found for a suspended student with a valid file (M-links-05)', 'service',
  $$select public.attach_submission_file(t.id('st_susp'), t.id('sub_susp'), t.id('hw_pub') || '/' || t.id('st_susp') || '/1/' || t.id('f_susp_n') || '.pdf', t.obj(t.id('hw_pub') || '/' || t.id('st_susp') || '/1/' || t.id('f_susp_n') || '.pdf'), 'application/pdf', 500)$$, 'E:P0001:not_found');
select t.x('M-function-33/service: not_found for a deactivated student', 'service',
  $$select public.attach_submission_file(t.id('st_deact'), t.id('sub_deact'), t.id('hw_pub') || '/' || t.id('st_deact') || '/1/' || t.id('f_deact_n') || '.pdf', t.obj(t.id('hw_pub') || '/' || t.id('st_deact') || '/1/' || t.id('f_deact_n') || '.pdf'), 'application/pdf', 500)$$, 'E:P0001:not_found');
select t.x('M-function-33/service: not_found for a student on a temporary password', 'service',
  $$select public.attach_submission_file(t.id('st_temp'), t.id('sub_temp'), t.id('hw_pub') || '/' || t.id('st_temp') || '/1/' || t.id('f_temp_n') || '.pdf', t.obj(t.id('hw_pub') || '/' || t.id('st_temp') || '/1/' || t.id('f_temp_n') || '.pdf'), 'application/pdf', 500)$$, 'E:P0001:not_found');
select t.setup($$update public.settings set max_files_per_version = 2$$);
select t.x('M-function-33/service: too_many_files when the draft already has as many files as the limit allows (2 of 2)', 'service',
  $$select public.attach_submission_file(t.id('s1'), t.id('sub_s1_d'), t.id('hw_pub2') || '/' || t.id('s1') || '/1/' || t.id('f_new') || '.pdf', t.obj(t.id('hw_pub2') || '/' || t.id('s1') || '/1/' || t.id('f_new') || '.pdf'), 'application/pdf', 700)$$, 'E:P0001:too_many_files');
select t.xe('M-function-33/service: ... but a path that is already linked still reports success at the limit', 'service',
  $$select public.attach_submission_file(t.id('s1'), t.id('sub_s1_d'), t.id('hw_pub2') || '/' || t.id('s1') || '/1/' || t.id('o_d1') || '.pdf', t.obj(t.id('hw_pub2') || '/' || t.id('s1') || '/1/' || t.id('o_d1') || '.pdf'), 'application/pdf', 500)$$,
  null, t.snap('public.submission_files'), '1|same');
select t.setup($$update public.settings set max_files_per_version = 10$$);

-- ===== M-function-34 send_attachment ============================================================
-- chat folder {conversation_id}/{uuid}.{ext}; c_open is tA with s1
select t.putobj('chat-attachments', t.id('c_open') || '/' || t.id('ca_new') || '.pdf', 500, 0);
select t.putobj('chat-attachments', t.id('c_open') || '/' || t.id('ca_new2') || '.png', 500, 0);
select t.putobj('chat-attachments', t.id('c_open') || '/' || t.id('ca_old13') || '.pdf', 500, 13);
select t.putobj('chat-attachments', t.id('c_open') || '/' || t.id('ca_old11') || '.pdf', 500, 11);
select t.putobj('chat-attachments', t.id('c_s2') || '/' || t.id('ca_s2') || '.pdf', 500, 0);
select t.putobj('chat-attachments', t.id('c_closed') || '/' || t.id('ca_closed') || '.pdf', 500, 0);
select t.putobj('chat-attachments', t.id('c_su_ttemp') || '/' || t.id('ca_ttemp') || '.pdf', 500, 0);
select t.putobj('chat-attachments', t.id('c_su_stsusp') || '/' || t.id('ca_stsusp') || '.pdf', 500, 0);
select t.putobj('chat-attachments', t.id('c_su_stdeact') || '/' || t.id('ca_stdeact') || '.pdf', 500, 0);
select t.putobj('chat-attachments', t.id('c_su_sttemp') || '/' || t.id('ca_sttemp') || '.pdf', 500, 0);
select t.putobj('chat-attachments', t.id('c_su_tsusp') || '/' || t.id('ca_tsusp') || '.pdf', 500, 0);
select t.xe('M-function-34/service: stores a message from the teacher with the checked file', 'service',
  $$select public.send_attachment(t.id('tA'), t.id('c_open'), t.id('msg_a1'), 'see the file', t.id('c_open') || '/' || t.id('ca_new') || '.pdf', t.obj(t.id('c_open') || '/' || t.id('ca_new') || '.pdf'), 'application/pdf', 500)$$,
  $$select sender_id::text || '/' || conversation_id::text || '/' || body || '/' || attachment_mime || '/' || attachment_size::text || '/' || (attachment_path = t.id('c_open') || '/' || t.id('ca_new') || '.pdf')::text
    from public.messages where id = t.id('msg_a1')$$, null, '1|' || t.id('tA') || '/' || t.id('c_open') || '/see the file/application/pdf/500/true');
select t.xe('M-function-34/service: the student of the pair can send one too', 'service',
  $$select public.send_attachment(t.id('s1'), t.id('c_open'), t.id('msg_a2'), 'here', t.id('c_open') || '/' || t.id('ca_new2') || '.png', t.obj(t.id('c_open') || '/' || t.id('ca_new2') || '.png'), 'image/png', 500)$$,
  $$select sender_id::text from public.messages where id = t.id('msg_a2')$$, null, '1|' || t.id('s1'));
select t.xe('M-function-34/service: an object up to 11 hours old is accepted', 'service',
  $$select public.send_attachment(t.id('tA'), t.id('c_open'), t.id('msg_a3'), 'old', t.id('c_open') || '/' || t.id('ca_old11') || '.pdf', t.obj(t.id('c_open') || '/' || t.id('ca_old11') || '.pdf'), 'application/pdf', 500)$$,
  $$select count(*)::text from public.messages where id = t.id('msg_a3')$$, null, '1|1');
select t.x('M-function-34/service: file_missing for an object more than 12 hours old (13 hours)', 'service',
  $$select public.send_attachment(t.id('tA'), t.id('c_open'), t.id('msg_a4'), 'old', t.id('c_open') || '/' || t.id('ca_old13') || '.pdf', t.obj(t.id('c_open') || '/' || t.id('ca_old13') || '.pdf'), 'application/pdf', 500)$$, 'E:P0001:file_missing');
select t.x('M-function-34/service: file_missing when nothing is stored at the path', 'service',
  $$select public.send_attachment(t.id('tA'), t.id('c_open'), t.id('msg_a4'), 'x', t.id('c_open') || '/' || t.id('never_stored') || '.pdf', gen_random_uuid(), 'application/pdf', 500)$$, 'E:P0001:file_missing');
select t.x('M-function-34/service: file_changed when the object has another id', 'service',
  $$select public.send_attachment(t.id('tA'), t.id('c_open'), t.id('msg_a4'), 'x', t.id('c_open') || '/' || t.id('ca_new') || '.pdf', gen_random_uuid(), 'application/pdf', 500)$$, 'E:P0001:file_changed');
select t.xe('M-function-34/service: ... and no message is stored', 'service',
  $q$do $d$ begin perform public.send_attachment(t.id('tA'), t.id('c_open'), t.id('msg_a4'), 'x', t.id('c_open') || '/' || t.id('ca_new') || '.pdf', gen_random_uuid(), 'application/pdf', 500); exception when others then null; end $d$$q$,
  null, t.snap('public.messages'), '0|same');
select t.x('M-function-34/service: not_found for a path in another conversation''s folder', 'service',
  $$select public.send_attachment(t.id('tA'), t.id('c_open'), t.id('msg_a4'), 'x', t.id('c_s2') || '/' || t.id('ca_s2') || '.pdf', t.obj(t.id('c_s2') || '/' || t.id('ca_s2') || '.pdf'), 'application/pdf', 500)$$, 'E:P0001:not_found');
select t.x('M-function-34/service: not_found for another teacher (tB) in tA''s chat', 'service',
  $$select public.send_attachment(t.id('tB'), t.id('c_open'), t.id('msg_a4'), 'x', t.id('c_open') || '/' || t.id('ca_new') || '.pdf', t.obj(t.id('c_open') || '/' || t.id('ca_new') || '.pdf'), 'application/pdf', 500)$$, 'E:P0001:not_found');
select t.x('M-function-34/service: not_found for another student (s2) in s1''s chat', 'service',
  $$select public.send_attachment(t.id('s2'), t.id('c_open'), t.id('msg_a4'), 'x', t.id('c_open') || '/' || t.id('ca_new') || '.pdf', t.obj(t.id('c_open') || '/' || t.id('ca_new') || '.pdf'), 'application/pdf', 500)$$, 'E:P0001:not_found');
select t.x('M-function-34/service: not_found for an admin', 'service',
  $$select public.send_attachment(t.id('adm'), t.id('c_open'), t.id('msg_a4'), 'x', t.id('c_open') || '/' || t.id('ca_new') || '.pdf', t.obj(t.id('c_open') || '/' || t.id('ca_new') || '.pdf'), 'application/pdf', 500)$$, 'E:P0001:not_found');
select t.x('M-function-34/service: not_found for a closed conversation (c_closed), M-transfer-37', 'service',
  $$select public.send_attachment(t.id('tA'), t.id('c_closed'), t.id('msg_a4'), 'x', t.id('c_closed') || '/' || t.id('ca_closed') || '.pdf', t.obj(t.id('c_closed') || '/' || t.id('ca_closed') || '.pdf'), 'application/pdf', 500)$$, 'E:P0001:not_found');
select t.x('M-function-34/service: not_found for a conversation that doesn''t exist', 'service',
  $$select public.send_attachment(t.id('tA'), gen_random_uuid(), t.id('msg_a4'), 'x', gen_random_uuid() || '/x.pdf', gen_random_uuid(), 'application/pdf', 500)$$, 'E:P0001:not_found');
select t.x('M-function-34/service: not_found for a teacher on a temporary password in her own chat (c_su_ttemp)', 'service',
  $$select public.send_attachment(t.id('t_temp'), t.id('c_su_ttemp'), t.id('msg_a4'), 'x', t.id('c_su_ttemp') || '/' || t.id('ca_ttemp') || '.pdf', t.obj(t.id('c_su_ttemp') || '/' || t.id('ca_ttemp') || '.pdf'), 'application/pdf', 500)$$, 'E:P0001:not_found');
select t.x('M-function-34/service: not_found for a suspended teacher in her own chat (c_su_tsusp)', 'service',
  $$select public.send_attachment(t.id('t_susp'), t.id('c_su_tsusp'), t.id('msg_a4'), 'x', t.id('c_su_tsusp') || '/' || t.id('ca_tsusp') || '.pdf', t.obj(t.id('c_su_tsusp') || '/' || t.id('ca_tsusp') || '.pdf'), 'application/pdf', 500)$$, 'E:P0001:not_found');
select t.x('M-function-34/service: not_found for a suspended student in her own chat', 'service',
  $$select public.send_attachment(t.id('st_susp'), t.id('c_su_stsusp'), t.id('msg_a4'), 'x', t.id('c_su_stsusp') || '/' || t.id('ca_stsusp') || '.pdf', t.obj(t.id('c_su_stsusp') || '/' || t.id('ca_stsusp') || '.pdf'), 'application/pdf', 500)$$, 'E:P0001:not_found');
select t.x('M-function-34/service: not_found for a deactivated student in her own chat', 'service',
  $$select public.send_attachment(t.id('st_deact'), t.id('c_su_stdeact'), t.id('msg_a4'), 'x', t.id('c_su_stdeact') || '/' || t.id('ca_stdeact') || '.pdf', t.obj(t.id('c_su_stdeact') || '/' || t.id('ca_stdeact') || '.pdf'), 'application/pdf', 500)$$, 'E:P0001:not_found');
select t.x('M-function-34/service: not_found for a student on a temporary password in her own chat', 'service',
  $$select public.send_attachment(t.id('st_temp'), t.id('c_su_sttemp'), t.id('msg_a4'), 'x', t.id('c_su_sttemp') || '/' || t.id('ca_sttemp') || '.pdf', t.obj(t.id('c_su_sttemp') || '/' || t.id('ca_sttemp') || '.pdf'), 'application/pdf', 500)$$, 'E:P0001:not_found');
-- M-links-16 / O-15: the same message id, sender and conversation twice
select t.step('service', $$select public.send_attachment(t.id('tA'), t.id('c_open'), t.id('msg_dup'), 'twice', t.id('c_open') || '/' || t.id('ca_new') || '.pdf', t.obj(t.id('c_open') || '/' || t.id('ca_new') || '.pdf'), 'application/pdf', 500)$$);
select t.xe('M-links-16/service: sending the same message id from the same sender to the same conversation again reports success', 'service',
  $$select public.send_attachment(t.id('tA'), t.id('c_open'), t.id('msg_dup'), 'twice', t.id('c_open') || '/' || t.id('ca_new') || '.pdf', t.obj(t.id('c_open') || '/' || t.id('ca_new') || '.pdf'), 'application/pdf', 500)$$,
  $$select count(*)::text from public.messages where id = t.id('msg_dup')$$, null, '1|1');
select t.xe('M-links-16/service: ... and stores nothing more', 'service',
  $$select public.send_attachment(t.id('tA'), t.id('c_open'), t.id('msg_dup'), 'twice', t.id('c_open') || '/' || t.id('ca_new') || '.pdf', t.obj(t.id('c_open') || '/' || t.id('ca_new') || '.pdf'), 'application/pdf', 500)$$,
  null, t.snap('public.messages'), '1|same');
-- rate limit: more than 20 messages a minute from one sender. Put the fixture messages out of the way first.
select t.setup($$update public.messages set created_at = created_at - interval '1 hour' where conversation_id in (t.id('c_open'), t.id('c_s2'))$$);
select t.setup($$update public.messages set created_at = created_at - interval '1 hour' where id in (t.id('msg_a1'), t.id('msg_a3'), t.id('msg_dup'))$$);
select t.step('tA', $$insert into public.messages (id, conversation_id, body) select gen_random_uuid(), t.id('c_s2'), 'filler ' || g from generate_series(1, 20) g$$);
select t.putobj('chat-attachments', t.id('c_open') || '/' || t.id('ca_r1') || '.pdf', 500, 0);
select t.putobj('chat-attachments', t.id('c_open') || '/' || t.id('ca_r2') || '.pdf', 500, 0);
select t.x('M-function-34/service: rate_limited when the sender has sent 20 messages within a minute', 'service',
  $$select public.send_attachment(t.id('tA'), t.id('c_open'), t.id('msg_rate'), 'one too many', t.id('c_open') || '/' || t.id('ca_r1') || '.pdf', t.obj(t.id('c_open') || '/' || t.id('ca_r1') || '.pdf'), 'application/pdf', 500)$$, 'E:P0001:rate_limited');
select t.x('M-function-34/service: ... the other person of the chat isn''t limited', 'service',
  $$select public.send_attachment(t.id('s1'), t.id('c_open'), t.id('msg_rate'), 'fine', t.id('c_open') || '/' || t.id('ca_r2') || '.pdf', t.obj(t.id('c_open') || '/' || t.id('ca_r2') || '.pdf'), 'application/pdf', 500)$$, '1');

-- ===== M-function-48 unlinked_files, M-links-12, M-links-13 =====================================
-- every object of the fixtures that nothing links to: homework-pdfs pdf_orphan (hw_pub) and pdf_draft (hw_draft has no pdf_path
-- here: it was linked above, so first look at the objects that clearly have no row), submission-files o_orphan, chat-attachments o_orphan.
select t.putobj('homework-pdfs', t.id('hw_pub') || '/' || t.id('u_25') || '.pdf', 500, 25);
select t.putobj('homework-pdfs', t.id('hw_pub') || '/' || t.id('u_23') || '.pdf', 500, 23);
select t.putobj('homework-pdfs', t.id('hw_pub') || '/' || t.id('u_24p') || '.pdf', 500, 25);
select t.x('M-links-12/service: an object with no row that is 25 hours old is listed', 'service',
  $$select 1 from public.unlinked_files(1000) f where f.bucket = 'homework-pdfs' and f.path = t.id('hw_pub') || '/' || t.id('u_25') || '.pdf'$$, '1');
select t.x('M-links-12/service: one that is 23 hours old isn''t', 'service',
  $$select 1 from public.unlinked_files(1000) f where f.bucket = 'homework-pdfs' and f.path = t.id('hw_pub') || '/' || t.id('u_23') || '.pdf'$$, '0');
select t.x('M-function-48/service: returns bucket and path only', 'service',
  $$select 1 from (select jsonb_object_keys(to_jsonb(f)) k from public.unlinked_files(1000) f limit 1) z where k not in ('bucket', 'path')$$, '0');
select t.x('M-function-48/service: the limit is respected', 'service', $$select 1 from public.unlinked_files(2)$$, '2');
-- everything linked and 25 hours old is not listed
select t.setup($$update storage.objects set created_at = now() - interval '25 hours', updated_at = now() - interval '25 hours' where name like '7a700000%'$$);
select t.x('M-links-13/service: objects linked by a homework, a draft, an answer or a message are not listed, whatever their age (hw_pub PDF)', 'service',
  $$select 1 from public.unlinked_files(1000) f where f.path = t.id('hw_pub') || '/' || t.id('pdf_pub') || '.pdf'$$, '0');
select t.x('M-links-13/service: ... a draft''s file (sub_s1_d first file)', 'service',
  $$select 1 from public.unlinked_files(1000) f where f.path = t.id('hw_pub2') || '/' || t.id('s1') || '/1/' || t.id('o_d1') || '.pdf'$$, '0');
select t.x('M-links-13/service: ... an answer''s file (sub_s1_v2)', 'service',
  $$select 1 from public.unlinked_files(1000) f where f.path = t.id('hw_pub') || '/' || t.id('s1') || '/2/' || t.id('o_s1_v2') || '.pdf'$$, '0');
select t.x('M-links-13/service: ... a message''s attachment', 'service',
  $$select 1 from public.unlinked_files(1000) f where f.path = t.id('c_open') || '/' || t.id('o_att') || '.pdf'$$, '0');
select t.x('M-links-13/service: ... the PDF linked to hw_draft above', 'service',
  $$select 1 from public.unlinked_files(1000) f where f.path = t.id('hw_draft') || '/' || t.id('pdf_draft') || '.pdf'$$, '0');
select t.x('M-links-12/service: the three fixture objects nobody links to are listed (hw_pub pdf_orphan, the submission o_orphan and the chat o_orphan)', 'service',
  $$select 1 from public.unlinked_files(1000) f where f.path in (t.id('hw_pub') || '/' || t.id('pdf_orphan') || '.pdf', t.id('hw_pub') || '/' || t.id('s1') || '/1/' || t.id('o_orphan') || '.pdf', t.id('c_open') || '/' || t.id('o_orphan') || '.pdf')$$, '3');
select t.setup($$update public.messages set erased_at = now(), body = null where id = t.id('m_att')$$);
select t.x('M-links-13/service: a message''s attachment whose message was erased no longer counts as linked: it is listed', 'service',
  $$select 1 from public.unlinked_files(1000) f where f.path = t.id('c_open') || '/' || t.id('o_att') || '.pdf'$$, '1');
select t.setup($$update public.submission_files set erased_at = now() where id = t.id('f_s2')$$);
select t.x('M-links-13/service: a submission file marked as erased no longer counts as linked: it is listed', 'service',
  $$select 1 from public.unlinked_files(1000) f where f.path = t.id('hw_pub') || '/' || t.id('s2') || '/1/' || t.id('o_s2') || '.pdf'$$, '1');
select t.setup($$update public.homework set pdf_path = t.id('hw_pub') || '/' || t.id('u_24p') || '.pdf' where id = t.id('hw_pub')$$);
select t.x('M-links-14/service: a PDF that was replaced (pdf_path changed) is no longer linked: the old object is listed', 'service',
  $$select 1 from public.unlinked_files(1000) f where f.path = t.id('hw_pub') || '/' || t.id('pdf_pub') || '.pdf'$$, '1');
select t.x('M-links-14/service: ... and the new one is linked, so it is not listed', 'service',
  $$select 1 from public.unlinked_files(1000) f where f.path = t.id('hw_pub') || '/' || t.id('u_24p') || '.pdf'$$, '0');

select * from finish();
rollback;
