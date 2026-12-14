-- docs/rls-matrix.md section 5: functions an admin calls (M-function-01 to 09, 19, 20, 23, 24).
-- Written from the matrix only. Roles: AD adm | AT tA | OT tB tSci tNone | OS s1 | XS s2 s3 | SU the nine | AN anon.
-- Every refusal test passes otherwise valid arguments, so the only thing wrong is the caller.
-- Not built yet, not tested here: M-function-21 (erase_content) and M-function-25 to 29 (the report_ functions).
begin;
\ir helpers.sqlinc
select * from no_plan();

-- ===== M-function-01 my_account ================================================================
select t.xs('M-function-01/AD+AT+OT+OS+XS: each of them gets exactly one row, their own', array['adm','tA','tB','tSci','tNone','s1','s2','s3'],
  $$select 1 from public.my_account()$$, '1');
select t.x('M-function-01/AD: the row is the admin''s own', 'adm', $$select 1 from public.my_account() where id = %me% and role = 'admin' and status = 'active' and not must_change_password$$, '1');
select t.x('M-function-01/AT: the row is the teacher''s own', 'tA', $$select 1 from public.my_account() where id = %me% and role = 'teacher' and full_name = 'Tap Teacher A'$$, '1');
select t.x('M-function-01/OS: the row is the student''s own', 's1', $$select 1 from public.my_account() where id = %me% and role = 'student' and full_name = 'Tap Student One'$$, '1');
select t.x('M-function-01/AD: only role, names, status and the password flag come back (no phone, email or address)', 'adm',
  $$select 1 from (select jsonb_object_keys(to_jsonb(a)) k from public.my_account() a) z where k not in ('id','role','full_name','first_name','status','must_change_password')$$, '0');
select t.x('M-function-01/SU: a suspended admin still gets her own row, status suspended', 'adm_susp', $$select 1 from public.my_account() where id = %me% and status = 'suspended'$$, '1');
select t.x('M-function-01/SU: a deactivated admin, status deactivated', 'adm_deact', $$select 1 from public.my_account() where id = %me% and status = 'deactivated'$$, '1');
select t.x('M-function-01/SU: an admin on a temporary password, status active and the flag true', 'adm_temp', $$select 1 from public.my_account() where id = %me% and status = 'active' and must_change_password$$, '1');
select t.x('M-function-01/SU: a suspended teacher', 't_susp', $$select 1 from public.my_account() where id = %me% and status = 'suspended' and role = 'teacher'$$, '1');
select t.x('M-function-01/SU: a deactivated teacher', 't_deact', $$select 1 from public.my_account() where id = %me% and status = 'deactivated'$$, '1');
select t.x('M-function-01/SU: a teacher on a temporary password', 't_temp', $$select 1 from public.my_account() where id = %me% and status = 'active' and must_change_password$$, '1');
select t.x('M-function-01/SU: a suspended student', 'st_susp', $$select 1 from public.my_account() where id = %me% and status = 'suspended' and role = 'student'$$, '1');
select t.x('M-function-01/SU: a deactivated student', 'st_deact', $$select 1 from public.my_account() where id = %me% and status = 'deactivated'$$, '1');
select t.x('M-function-01/SU: a student on a temporary password', 'st_temp', $$select 1 from public.my_account() where id = %me% and status = 'active' and must_change_password$$, '1');
select t.xs('M-function-01/SU: nobody who can''t act gets a second row', t.grp('SU'), $$select 1 from public.my_account()$$, '1');
select t.x('M-function-01/AN: signed out, 42501', 'anon', $$select 1 from public.my_account()$$, 'E:42501');

-- ===== M-function-02 admin_user_flags ===========================================================
select t.x('M-function-02/AD: one row for each of the 19 fixture people', 'adm', $$select 1 from public.admin_user_flags() where user_id::text like '7a700000%'$$, '19');
select t.x('M-function-02/AD: the password flag is true for exactly the 3 people on a temporary password', 'adm',
  $$select 1 from public.admin_user_flags() where user_id::text like '7a700000%' and must_change_password$$, '3');
select t.x('M-function-02/AD: and it is the right three', 'adm',
  $$select 1 from public.admin_user_flags() where must_change_password and user_id in (t.id('adm_temp'), t.id('t_temp'), t.id('st_temp'))$$, '3');
select t.x('M-function-02/AD: only user id and the two flags come back', 'adm',
  $$select 1 from (select jsonb_object_keys(to_jsonb(a)) k from public.admin_user_flags() a limit 1) z where k not in ('user_id','must_change_password','email_deliverable')$$, '0');
select * from t.deny('M-function-02', $$select * from public.admin_user_flags()$$, 'AT OT OS XS SU AN');

-- ===== M-function-03 set_user_status ============================================================
select t.xe('M-function-03/AD: suspends another person, the status changes', 'adm', $$select public.set_user_status(t.id('s2'), 'suspended', 'tap reason')$$,
  $$select status::text from public.profiles where id = t.id('s2')$$, null, '1|suspended');
select t.xe('M-function-03/AD: deactivates a teacher', 'adm', $$select public.set_user_status(t.id('tB'), 'deactivated', 'left the school')$$,
  $$select status::text from public.profiles where id = t.id('tB')$$, null, '1|deactivated');
select t.xe('M-function-03/AD: makes a suspended person active again', 'adm', $$select public.set_user_status(t.id('st_susp'), 'active', 'back')$$,
  $$select status::text from public.profiles where id = t.id('st_susp')$$, null, '1|active');
select t.xe('M-function-03/AD: makes a deactivated person active again', 'adm', $$select public.set_user_status(t.id('st_deact'), 'active', 'back')$$,
  $$select status::text from public.profiles where id = t.id('st_deact')$$, null, '1|active');
select t.xe('M-function-03/AD: changes nothing but the status (role and name stay)', 'adm', $$select public.set_user_status(t.id('s2'), 'suspended', 'tap reason')$$,
  $$select role::text || '/' || full_name from public.profiles where id = t.id('s2')$$, null, '1|student/Tap Student Two');
select t.xaud('M-function-03/AD: writes an audit entry about the person', 'adm', $$select public.set_user_status(t.id('s2'), 'suspended', 'tap reason')$$, t.id('s2')::text, '1|true');
select t.x('M-function-03/AD: not_allowed for herself (suspend)', 'adm', $$select public.set_user_status(t.id('adm'), 'suspended', 'tap reason')$$, 'E:P0001:not_allowed');
select t.x('M-function-03/AD: not_allowed for herself (deactivate)', 'adm', $$select public.set_user_status(t.id('adm'), 'deactivated', 'tap reason')$$, 'E:P0001:not_allowed');
select t.x('M-function-03/AD: a target that doesn''t exist gives not_found', 'adm', $$select public.set_user_status(gen_random_uuid(), 'suspended', 'tap reason')$$, 'E:P0001:not_found');
select t.xaud('M-function-03/AD: a refused call writes no audit entry', 'adm', $$select public.set_user_status(t.id('adm'), 'suspended', 'tap reason')$$, t.id('adm')::text, 'E:P0001:not_allowed');
select * from t.deny('M-function-03', $$select public.set_user_status(t.id('s2'), 'suspended', 'tap reason')$$, 'AT OT OS XS SU AN');
-- "not the last admin who can act" can't be reached: the caller is an admin who can act, and the target is someone else, so a
-- second admin who can act always exists. Reported as unclear in the task report.

-- ===== M-function-04 set_guardian_consent =======================================================
-- the allowed values of method and language are not in the matrix: 'in_person' and 'en' are accepted by the database
select t.xe('M-function-04/AD: records consent with the database time and her own id, opt-in on', 'adm',
  $$select public.set_guardian_consent(t.id('s1'), true, 'in_person', 'en', true)$$,
  $$select (guardian_consent_at = now())::text || ',' || (consent_recorded_by = t.id('adm'))::text || ',' || whatsapp_opt_in::text || ',' || (consent_withdrawn_at is null)::text
    from public.student_contacts where student_id = t.id('s1')$$, null, '1|true,true,true,true');
select t.xe('M-function-04/AD: records the method and the language', 'adm',
  $$select public.set_guardian_consent(t.id('s1'), true, 'in_person', 'en', true)$$,
  $$select consent_method || '/' || consent_language from public.student_contacts where student_id = t.id('s1')$$, null, '1|in_person/en');
select t.xe('M-function-04/AD: given with opt_in false keeps opt-in off', 'adm',
  $$select public.set_guardian_consent(t.id('s1'), true, 'in_person', 'en', false)$$,
  $$select whatsapp_opt_in::text from public.student_contacts where student_id = t.id('s1')$$, null, '1|false');
select t.xe('M-function-04/AD: withdrawing after consent turns opt-in off (even when opt_in is passed as true) and stamps the withdrawal with the database time', 'adm',
  $$select public.set_guardian_consent(t.id('s1'), true, 'in_person', 'en', true), public.set_guardian_consent(t.id('s1'), false, 'in_person', 'en', true)$$,
  $$select whatsapp_opt_in::text || ',' || (consent_withdrawn_at = now())::text from public.student_contacts where student_id = t.id('s1')$$, null, '1|false,true');
select t.xaud('M-function-04/AD: writes an audit entry about the student', 'adm', $$select public.set_guardian_consent(t.id('s1'), true, 'in_person', 'en', true)$$, t.id('s1')::text, '1|true');
select t.xe('M-function-04/AD: the audit entries hold no phone number (M-student_contacts-08)', 'adm',
  $$select public.set_guardian_consent(t.id('s1'), true, 'in_person', 'en', true)$$,
  $$select count(*)::text from public.audit_log where after::text ~ '\+91[0-9]{8}' or before::text ~ '\+91[0-9]{8}'$$, null, '1|0');
select t.x('M-function-04/AD: a target that isn''t a student gives not_found', 'adm', $$select public.set_guardian_consent(t.id('tA'), true, 'in_person', 'en', true)$$, 'E:P0001:not_found');
select t.x('M-function-04/AD: a target that doesn''t exist gives not_found', 'adm', $$select public.set_guardian_consent(gen_random_uuid(), true, 'in_person', 'en', true)$$, 'E:P0001:not_found');
select * from t.deny('M-function-04', $$select public.set_guardian_consent(t.id('s2'), true, 'in_person', 'en', true)$$, 'AT OT OS XS SU AN');
select t.setup($$update public.student_contacts set guardian_phone = null where student_id = t.id('s1')$$);
select t.x('M-function-04/AD: phone_required when the student has no guardian phone', 'adm', $$select public.set_guardian_consent(t.id('s1'), true, 'in_person', 'en', true)$$, 'E:P0001:phone_required');

-- ===== M-function-05 move_student ===============================================================
select t.xe('M-function-05/AD: ends the current stay and starts the next: one current row, in the new section, with the roll number', 'adm',
  $$select * from public.move_student(t.id('s2'), t.id('sb'), 77, false)$$,
  $$select count(*)::text || '/' || max(roll_number)::text || '/' || max(section_id::text) from public.class_members where student_id = t.id('s2') and ended_at is null$$, null,
  '1|1/77/' || t.id('sb'));
select t.xe('M-function-05/AD: the old stay is ended with the database time', 'adm',
  $$select * from public.move_student(t.id('s2'), t.id('sb'), 77, false)$$,
  $$select (ended_at = now())::text from public.class_members where id = t.id('cm_s2')$$, null, '1|true');
select t.xe('M-function-05/AD: tA taught her only through the old section: the chat closes at commit', 'adm',
  $$select * from public.move_student(t.id('s2'), t.id('sb'), 77, false)$$,
  $$select (closed_at is not null)::text from public.conversations where id = t.id('c_s2')$$, null, '1|true');
select t.xaud('M-function-05/AD: writes an audit entry about the student', 'adm', $$select * from public.move_student(t.id('s2'), t.id('sb'), 77, false)$$, t.id('s2')::text, '1|true');
select t.x('M-function-05/AD: same_section when the student is already in that section', 'adm', $$select * from public.move_student(t.id('s2'), t.id('sa'), null, false)$$, 'E:P0001:same_section');
select t.xe('M-function-05/AD: the same section with a new roll number corrects the number, and the chat stays open', 'adm',
  $$select * from public.move_student(t.id('s2'), t.id('sa'), 77, false)$$,
  $$select (select string_agg(roll_number::text, ',') from public.class_members where student_id = t.id('s2') and ended_at is null)
    || '/' || (select (closed_at is null)::text from public.conversations where id = t.id('c_s2'))$$, null, '1|77/true');
select t.x('M-function-05/AD: roll_number_taken for a number used in the new section', 'adm', $$select * from public.move_student(t.id('s2'), t.id('sb'), 91, false)$$, 'E:P0001:roll_number_taken');
select t.x('M-function-05/AD: a student that doesn''t exist gives not_found', 'adm', $$select * from public.move_student(gen_random_uuid(), t.id('sb'), 77, false)$$, 'E:P0001:not_found');
select t.x('M-function-05/AD: a target that is a teacher gives not_found', 'adm', $$select * from public.move_student(t.id('tA'), t.id('sb'), 77, false)$$, 'E:P0001:not_found');
select t.x('M-function-05/AD: a section that doesn''t exist gives not_found', 'adm', $$select * from public.move_student(t.id('s2'), gen_random_uuid(), 77, false)$$, 'E:P0001:not_found');
select * from t.deny('M-function-05', $$select * from public.move_student(t.id('s2'), t.id('sb'), 77, false)$$, 'AT OT OS XS SU AN');
-- move_open: open homework goes to the new teacher of each subject if there is exactly one
select t.xe('M-function-05/AD: with move_open her open maths work (a draft, hw_pub2) goes to the only maths teacher of SB, tNone', 'adm',
  $$select * from public.move_student(t.id('s2'), t.id('sb'), 77, true)$$,
  $$select teacher_id::text from public.homework_recipients where homework_id = t.id('hw_pub2') and student_id = t.id('s2')$$, null, '1|' || t.id('tNone'));
select t.xe('M-function-05/AD: without move_open nothing moves', 'adm',
  $$select * from public.move_student(t.id('s2'), t.id('sb'), 77, false)$$,
  $$select teacher_id::text from public.homework_recipients where homework_id = t.id('hw_pub2') and student_id = t.id('s2')$$, null, '1|' || t.id('tA'));
select t.xe('M-function-05/AD: with move_open her science work stays, because SB has no science teacher (not exactly one)', 'adm',
  $$select * from public.move_student(t.id('s2'), t.id('sb'), 77, true)$$,
  $$select teacher_id::text from public.homework_recipients where homework_id = t.id('hw_sci') and student_id = t.id('s2')$$, null, '1|' || t.id('tSci'));
select t.xe('M-function-05/AD: with move_open her evaluated work (hw_pub) isn''t open and stays with its teacher', 'adm',
  $$select * from public.move_student(t.id('s2'), t.id('sb'), 77, true)$$,
  $$select teacher_id::text from public.homework_recipients where homework_id = t.id('hw_pub') and student_id = t.id('s2')$$, null, '1|' || t.id('tA'));
-- two maths teachers (tA and tB) in the new section: not exactly one, so nothing moves
select t.setup($$insert into public.homework_recipients (homework_id, student_id, teacher_id, due_at) values (t.id('hw_pub2'), t.id('s3'), t.id('tNone'), now() + interval '7 days')$$);
select t.xe('M-function-05/AD: with move_open and two maths teachers in the new section (tA, tB) the work doesn''t move', 'adm',
  $$select * from public.move_student(t.id('s3'), t.id('sa'), 77, true)$$,
  $$select teacher_id::text from public.homework_recipients where homework_id = t.id('hw_pub2') and student_id = t.id('s3')$$, null, '1|' || t.id('tNone'));
select t.setup($$update public.sections set archived_at = now() where id = t.id('sc2')$$);
select t.x('M-function-05/AD: section_archived for an archived section', 'adm', $$select * from public.move_student(t.id('s2'), t.id('sc2'), 77, false)$$, 'E:P0001:section_archived');

-- ===== M-function-06 replace_teacher ============================================================
select t.mkuser('t_x_susp', 'teacher', 'suspended');
select t.mkuser('t_x_deact', 'teacher', 'deactivated');
select t.xe('M-function-06/AD: ends the assignment and creates the same one for the new teacher, in one step', 'adm',
  $$select * from public.replace_teacher(t.id('a_tA'), t.id('tNone'), false)$$,
  $$select (select (ended_at = now())::text from public.teacher_assignments where id = t.id('a_tA')) || '/' ||
           (select count(*)::text from public.teacher_assignments where teacher_id = t.id('tNone') and subject_id = t.id('math') and section_id = t.id('sa') and ended_at is null)$$, null, '1|true/1');
select t.xaud('M-function-06/AD: writes an audit entry about the old assignment', 'adm', $$select * from public.replace_teacher(t.id('a_tA'), t.id('tNone'), false)$$, t.id('a_tA')::text, '1|true');
select t.xe('M-function-06/AD: the old teacher''s chat with a student of that section closes at commit', 'adm',
  $$select * from public.replace_teacher(t.id('a_tA'), t.id('tNone'), false)$$,
  $$select (closed_at is not null)::text from public.conversations where id = t.id('c_s2')$$, null, '1|true');
select t.x('M-function-06/AD: already_assigned when the new teacher already has this assignment (tB)', 'adm', $$select * from public.replace_teacher(t.id('a_tA'), t.id('tB'), false)$$, 'E:P0001:already_assigned');
select t.x('M-function-06/AD: teacher_inactive for a suspended teacher with no other assignment', 'adm', $$select * from public.replace_teacher(t.id('a_tA'), t.id('t_x_susp'), false)$$, 'E:P0001:teacher_inactive');
select t.x('M-function-06/AD: teacher_inactive for a deactivated teacher', 'adm', $$select * from public.replace_teacher(t.id('a_tA'), t.id('t_x_deact'), false)$$, 'E:P0001:teacher_inactive');
select t.x('M-function-06/AD: an assignment that doesn''t exist gives not_found', 'adm', $$select * from public.replace_teacher(gen_random_uuid(), t.id('tNone'), false)$$, 'E:P0001:not_found');
select t.x('M-function-06/AD: a new teacher that is a student gives not_found', 'adm', $$select * from public.replace_teacher(t.id('a_tA'), t.id('s1'), false)$$, 'E:P0001:not_found');
select * from t.deny('M-function-06', $$select * from public.replace_teacher(t.id('a_tA'), t.id('tNone'), false)$$, 'AT OT OS XS SU AN');

-- ===== M-function-07 transfer_student ===========================================================
select t.xe('M-function-07/AD: creates a current direct assignment for the new teacher', 'adm',
  $$select * from public.transfer_student(t.id('s1'), t.id('math'), t.id('tNew'), false)$$,
  $$select count(*)::text from public.teacher_assignments where teacher_id = t.id('tNew') and student_id = t.id('s1') and subject_id = t.id('math') and ended_at is null$$, null, '1|1');
select t.xe('M-function-07/AD: ends the student''s earlier direct assignment for the subject (s6, was tNew)', 'adm',
  $$select * from public.transfer_student(t.id('s6'), t.id('math'), t.id('tB'), false)$$,
  $$select (ended_at = now())::text from public.teacher_assignments where id = t.id('a_tNew')$$, null, '1|true');
select t.xaud('M-function-07/AD: writes an audit entry about the student', 'adm', $$select * from public.transfer_student(t.id('s1'), t.id('math'), t.id('tNew'), false)$$, t.id('s1')::text, '1|true');
select t.xe('M-function-07/AD: the old pair share no other subject, so the chat tA-s1 closes at commit', 'adm',
  $$select * from public.transfer_student(t.id('s1'), t.id('math'), t.id('tNew'), false)$$,
  $$select (closed_at is not null)::text from public.conversations where id = t.id('c_open')$$, null, '1|true');
select t.xe('M-function-07/AD: the chat with the science teacher stays open', 'adm',
  $$select * from public.transfer_student(t.id('s1'), t.id('math'), t.id('tNew'), false)$$,
  $$select (closed_at is null)::text from public.conversations where id = t.id('c_sci')$$, null, '1|true');
select t.xe('M-function-07/AD: without move_open the homework stays with the old teacher', 'adm',
  $$select * from public.transfer_student(t.id('s1'), t.id('math'), t.id('tNew'), false)$$,
  $$select teacher_id::text from public.homework_recipients where homework_id = t.id('hw_pub') and student_id = t.id('s1')$$, null, '1|' || t.id('tA'));
select t.xe('M-function-07/AD: with move_open work whose latest version isn''t evaluated moves (submitted: hw_pub)', 'adm',
  $$select * from public.transfer_student(t.id('s1'), t.id('math'), t.id('tNew'), true)$$,
  $$select teacher_id::text from public.homework_recipients where homework_id = t.id('hw_pub') and student_id = t.id('s1')$$, null, '1|' || t.id('tNew'));
select t.xe('M-function-07/AD: with move_open a draft moves too (hw_pub2)', 'adm',
  $$select * from public.transfer_student(t.id('s1'), t.id('math'), t.id('tNew'), true)$$,
  $$select teacher_id::text from public.homework_recipients where homework_id = t.id('hw_pub2') and student_id = t.id('s1')$$, null, '1|' || t.id('tNew'));
select t.xe('M-function-07/AD: with move_open the science work isn''t in the subject, so it stays', 'adm',
  $$select * from public.transfer_student(t.id('s1'), t.id('math'), t.id('tNew'), true)$$,
  $$select teacher_id::text from public.homework_recipients where homework_id = t.id('hw_sci') and student_id = t.id('s1')$$, null, '1|' || t.id('tSci'));
select t.xe('M-function-07/AD: with move_open another student''s work isn''t touched', 'adm',
  $$select * from public.transfer_student(t.id('s1'), t.id('math'), t.id('tNew'), true)$$,
  $$select teacher_id::text from public.homework_recipients where homework_id = t.id('hw_pub2') and student_id = t.id('s2')$$, null, '1|' || t.id('tA'));
select t.xe('M-function-07/AD: with move_open work whose latest version is evaluated stays (s2 on hw_pub)', 'adm',
  $$select * from public.transfer_student(t.id('s2'), t.id('math'), t.id('tNew'), true)$$,
  $$select teacher_id::text from public.homework_recipients where homework_id = t.id('hw_pub') and student_id = t.id('s2')$$, null, '1|' || t.id('tA'));
select t.x('M-function-07/AD: already_assigned when the new teacher already has her as a direct assignment (s6, tNew)', 'adm', $$select * from public.transfer_student(t.id('s6'), t.id('math'), t.id('tNew'), false)$$, 'E:P0001:already_assigned');
select t.x('M-function-07/AD: teacher_inactive for a suspended teacher', 'adm', $$select * from public.transfer_student(t.id('s1'), t.id('math'), t.id('t_x_susp'), false)$$, 'E:P0001:teacher_inactive');
select t.x('M-function-07/AD: teacher_inactive for a deactivated teacher', 'adm', $$select * from public.transfer_student(t.id('s1'), t.id('math'), t.id('t_x_deact'), false)$$, 'E:P0001:teacher_inactive');
select t.x('M-function-07/AD: a student that doesn''t exist gives not_found', 'adm', $$select * from public.transfer_student(gen_random_uuid(), t.id('math'), t.id('tNew'), false)$$, 'E:P0001:not_found');
select t.x('M-function-07/AD: a new teacher that is a student gives not_found', 'adm', $$select * from public.transfer_student(t.id('s1'), t.id('math'), t.id('s2'), false)$$, 'E:P0001:not_found');
select * from t.deny('M-function-07', $$select * from public.transfer_student(t.id('s1'), t.id('math'), t.id('tNew'), false)$$, 'AT OT OS XS SU AN');

-- ===== M-function-08 reassign_homework ==========================================================
select t.xe('M-function-08/AD: sets the responsible teacher of the listed student (s1, hw_pub, tA to tB)', 'adm',
  $$select public.reassign_homework(t.id('hw_pub'), array[t.id('s1')], t.id('tB'))$$,
  $$select teacher_id::text from public.homework_recipients where homework_id = t.id('hw_pub') and student_id = t.id('s1')$$, null, '1|' || t.id('tB'));
select t.x('M-function-08/AD: returns the number of students changed', 'adm',
  $$select 1 where public.reassign_homework(t.id('hw_pub'), array[t.id('s1'), t.id('s2')], t.id('tB')) = 2$$, '1');
select t.xe('M-function-08/AD: works for finished work too (s2''s evaluated version)', 'adm',
  $$select public.reassign_homework(t.id('hw_pub'), array[t.id('s2')], t.id('tB'))$$,
  $$select teacher_id::text from public.homework_recipients where homework_id = t.id('hw_pub') and student_id = t.id('s2')$$, null, '1|' || t.id('tB'));
select t.xe('M-function-08/AD: a student who isn''t in the list isn''t touched', 'adm',
  $$select public.reassign_homework(t.id('hw_pub'), array[t.id('s1')], t.id('tB'))$$,
  $$select teacher_id::text from public.homework_recipients where homework_id = t.id('hw_pub') and student_id = t.id('s2')$$, null, '1|' || t.id('tA'));
select t.xaud('M-function-08/AD: writes an audit entry about the student', 'adm', $$select public.reassign_homework(t.id('hw_pub'), array[t.id('s1')], t.id('tB'))$$, t.id('s1')::text, '1|true');
select t.x('M-function-08/AD: not_assigned when the new teacher doesn''t teach the student the subject (tNew and s1)', 'adm',
  $$select public.reassign_homework(t.id('hw_pub'), array[t.id('s1')], t.id('tNew'))$$, 'E:P0001:not_assigned');
select t.x('M-function-08/AD: not_assigned when one student of the list isn''t taught by the new teacher (tB does not teach s6)', 'adm',
  $$select public.reassign_homework(t.id('hw_pub'), array[t.id('s1'), t.id('s6')], t.id('tB'))$$, 'E:P0001:not_assigned');
select t.xe('M-function-08/AD: ... and then nobody is changed (the DO block swallows the error, s1 is still with tA)', 'adm',
  $q$do $d$ begin perform public.reassign_homework(t.id('hw_pub'), array[t.id('s1'), t.id('s6')], t.id('tB')); exception when others then null; end $d$$q$,
  null, $$select string_agg(teacher_id::text, ',' order by student_id) from public.homework_recipients where homework_id = t.id('hw_pub')$$, '0|same');
select t.x('M-function-08/AD: a homework that doesn''t exist gives not_found', 'adm', $$select public.reassign_homework(gen_random_uuid(), array[t.id('s1')], t.id('tB'))$$, 'E:P0001:not_found');
select * from t.deny('M-function-08', $$select public.reassign_homework(t.id('hw_pub'), array[t.id('s1')], t.id('tB'))$$, 'AT OT OS XS SU AN');

-- ===== M-function-09 needs_teacher ==============================================================
-- fixtures: every recipient of hw_pub, hw_pub2, hw_other, hw_sci has a teacher who is active and teaches the student now
select t.x('M-function-09/AD: nothing of the fixtures is listed while every responsible teacher teaches the student', 'adm',
  $$select 1 from public.needs_teacher() where homework_id::text like '7a700000%'$$, '0');
select t.setup($$update public.profiles set status = 'suspended' where id = t.id('tSci')$$);
select t.x('M-function-09/AD: a suspended responsible teacher: her two recipients with no evaluated version are listed (hw_sci, s1 and s2)', 'adm',
  $$select 1 from public.needs_teacher() where homework_id = t.id('hw_sci')$$, '2');
select t.x('M-function-09/AD: the listed row names the student, the homework and the teacher', 'adm',
  $$select 1 from public.needs_teacher() where homework_id = t.id('hw_sci') and student_id = t.id('s1') and teacher_id = t.id('tSci')$$, '1');
select t.setup($$update public.profiles set status = 'active' where id = t.id('tSci')$$);
select t.setup($$update public.profiles set status = 'deactivated' where id = t.id('tA')$$);
select t.x('M-function-09/AD: a deactivated teacher: her recipients whose latest version isn''t evaluated are listed (hw_pub s1, st_susp, st_temp; hw_pub2 s1, s2)', 'adm',
  $$select 1 from public.needs_teacher() where homework_id::text like '7a700000%' and teacher_id = t.id('tA')$$, '5');
select t.x('M-function-09/AD: the evaluated work of s2 (hw_pub) isn''t listed', 'adm',
  $$select 1 from public.needs_teacher() where homework_id = t.id('hw_pub') and student_id = t.id('s2')$$, '0');
select t.x('M-function-09/AD: the deactivated student isn''t listed (C41)', 'adm',
  $$select 1 from public.needs_teacher() where student_id = t.id('st_deact')$$, '0');
select t.setup($$update public.profiles set status = 'active' where id = t.id('tA')$$);
select t.setup($$update public.teacher_assignments set ended_at = now() - interval '1 minute' where id = t.id('a_tA')$$);
select t.x('M-function-09/AD: a teacher who no longer teaches the students the subject (assignment ended): the same five are listed', 'adm',
  $$select 1 from public.needs_teacher() where homework_id::text like '7a700000%' and teacher_id = t.id('tA')$$, '5');
select t.x('M-function-09/AD: returns no phone, email or address column', 'adm',
  $$select 1 from (select jsonb_object_keys(to_jsonb(n)) k from public.needs_teacher() n limit 1) z where k in ('phone','email','address','guardian_phone')$$, '0');
select * from t.deny('M-function-09', $$select * from public.needs_teacher()$$, 'AT OT OS XS SU AN');

-- ===== M-function-19 hide_message ===============================================================
select t.xe('M-function-19/AD: hides the message', 'adm', $$select public.hide_message(t.id('m1'), 'rude words')$$,
  $$select (hidden_at is not null)::text || ',' || (hidden_by = t.id('adm'))::text from public.messages where id = t.id('m1')$$, null, '1|true,true');
select t.xe('M-function-19/AD: writes the original text, sender and time to audit_log', 'adm', $$select public.hide_message(t.id('m1'), 'rude words')$$,
  $$select (before->>'body' = 'hello teacher')::text || ',' || (before->>'sender_id' = t.id('s1')::text)::text || ',' || (before ? 'created_at')::text
    from public.audit_log where entity_id = t.id('m1')::text and before is not null order by id desc limit 1$$, null, '1|true,true,true');
select t.xe('M-function-19/AD: ... and the attachment path (a message with a file)', 'adm', $$select public.hide_message(t.id('m_att'), 'rude file')$$,
  $$select (before->>'attachment_path' = t.id('c_open') || '/' || t.id('o_att') || '.pdf')::text from public.audit_log where entity_id = t.id('m_att')::text and before is not null order by id desc limit 1$$, null, '1|true');
select t.xaud('M-function-19/AD: writes an audit entry', 'adm', $$select public.hide_message(t.id('m1'), 'rude words')$$, t.id('m1')::text, '1|true');
select t.xaud('M-function-19/AD: hiding a message that is already hidden changes nothing: no second audit entry', 'adm', $$select public.hide_message(t.id('m_hidden'), 'again')$$, t.id('m_hidden')::text, '1|false');
select t.xe('M-function-19/AD: ... and the stored reason is kept as it was', 'adm', $$select public.hide_message(t.id('m_hidden'), 'again')$$,
  $$select hidden_reason from public.messages where id = t.id('m_hidden')$$, null, '1|rude');
select t.x('M-function-19/AD: reason_required for an empty reason', 'adm', $$select public.hide_message(t.id('m1'), '')$$, 'E:P0001:reason_required');
select t.x('M-function-19/AD: reason_required for no reason', 'adm', $$select public.hide_message(t.id('m1'), null)$$, 'E:P0001:reason_required');
select t.x('M-function-19/AD: a message that doesn''t exist gives not_found', 'adm', $$select public.hide_message(gen_random_uuid(), 'x')$$, 'E:P0001:not_found');
select t.xe('M-function-19/AD: a message in a closed conversation can be hidden (M-transfer-43)', 'adm', $$select public.hide_message(t.id('m_closed'), 'old')$$,
  $$select (hidden_at is not null)::text from public.messages where id = t.id('m_closed')$$, null, '1|true');
select * from t.deny('M-function-19', $$select public.hide_message(t.id('m1'), 'rude words')$$, 'AT OT OS XS SU AN');

-- ===== M-function-20 review_flag ================================================================
select t.xe('M-function-20/AD: marks the flag as cleared', 'adm', $$select public.review_flag(t.id('m_flag'))$$,
  $$select outcome::text || ',' || (reviewed_at is not null)::text from public.message_flags where message_id = t.id('m_flag')$$, null, '1|cleared,true');
select t.xaud('M-function-20/AD: writes an audit entry', 'adm', $$select public.review_flag(t.id('m_flag'))$$, t.id('m_flag')::text, '1|true');
select t.x('M-function-20/AD: already_reviewed for a flag that was reviewed', 'adm', $$select public.review_flag(t.id('m_hidden'))$$, 'E:P0001:already_reviewed');
select t.x('M-function-20/AD: a message with no flag gives not_found', 'adm', $$select public.review_flag(t.id('m1'))$$, 'E:P0001:not_found');
select t.x('M-function-20/AD: a message that doesn''t exist gives not_found', 'adm', $$select public.review_flag(gen_random_uuid())$$, 'E:P0001:not_found');
select * from t.deny('M-function-20', $$select public.review_flag(t.id('m_flag'))$$, 'AT OT OS XS SU AN');

-- ===== M-function-23 get_upload_limits ==========================================================
select t.xs('M-function-23/AD+AT+OT+OS+XS: one row for each of them', array['adm','tA','tB','tSci','tNone','s1','s2','s3'], $$select 1 from public.get_upload_limits()$$, '1');
select t.x('M-function-23/OS: file size, file count and types only, no other setting', 's1',
  $$select 1 from (select jsonb_object_keys(to_jsonb(a)) k from public.get_upload_limits() a) z where k not in ('max_file_mb','max_files_per_version','allowed_mime')$$, '0');
select t.x('M-function-23/AD: the three values are the ones in the settings table', 'adm',
  $$select 1 from public.get_upload_limits() l where exists (select 1 from public.settings s where s.max_file_mb = l.max_file_mb and s.max_files_per_version = l.max_files_per_version and s.allowed_mime = l.allowed_mime)$$, '1');
select t.xs('M-function-23/SU: refused for everybody who can''t act', t.grp('SU'), $$select 1 from public.get_upload_limits()$$, 'E:P0001:not_found');
select t.x('M-function-23/AN: signed out, 42501', 'anon', $$select 1 from public.get_upload_limits()$$, 'E:42501');

-- ===== M-function-24 log_admin_event ============================================================
select t.xaud('M-function-24/AD: user.invite_sent with a target user writes an entry about that user', 'adm', $$select public.log_admin_event('user.invite_sent', t.id('s1'), null)$$, t.id('s1')::text, '1|true');
select t.xe('M-function-24/AD: the entry names the action and the admin', 'adm', $$select public.log_admin_event('user.invite_sent', t.id('s1'), null)$$,
  $$select count(*)::text from public.audit_log where action = 'user.invite_sent' and actor_id = t.id('adm') and entity_id = t.id('s1')::text and at = now()$$, null, '1|1');
select t.xnoaud('M-function-24/AD: report.exported with each of the five allowed report names writes one entry each', 'adm',
  $$select public.log_admin_event('report.exported', null, jsonb_build_object('report', r)) from unnest(array['homework_status','late','performance','teacher_evaluation','activity']) r$$, '5|5');
select t.xnoaud('M-function-24/AD: report.exported with every allowed key (report, from, to, class_id, subject_id, teacher_id)', 'adm',
  $$select public.log_admin_event('report.exported', null, jsonb_build_object('report', 'late', 'from', '2099-01-01', 'to', '2099-01-31', 'class_id', t.id('class'), 'subject_id', t.id('math'), 'teacher_id', t.id('tA')))$$, '1|1');
select t.x('M-function-24/AD: bad_action for any other action', 'adm', $$select public.log_admin_event('user.deleted', t.id('s1'), null)$$, 'E:P0001:bad_action');
select t.x('M-function-24/AD: bad_action for an unknown report name', 'adm', $$select public.log_admin_event('report.exported', null, '{"report": "everything"}')$$, 'E:P0001:bad_action');
select t.x('M-function-24/AD: bad_action for an extra key (email)', 'adm', $$select public.log_admin_event('report.exported', null, '{"report": "late", "email": "a@example.com"}')$$, 'E:P0001:bad_action');
select t.x('M-function-24/AD: bad_action for text where an id belongs (class_id)', 'adm', $$select public.log_admin_event('report.exported', null, '{"report": "late", "class_id": "Riya"}')$$, 'E:P0001:bad_action');
select t.x('M-function-24/AD: bad_action for text where a date belongs (from)', 'adm', $$select public.log_admin_event('report.exported', null, '{"report": "late", "from": "yesterday evening"}')$$, 'E:P0001:bad_action');
select t.x('M-function-24/AD: bad_action for a number where an id belongs', 'adm', $$select public.log_admin_event('report.exported', null, '{"report": "late", "teacher_id": 5}')$$, 'E:P0001:bad_action');
select t.x('M-function-24/AD: bad_action for an object as a value', 'adm', $$select public.log_admin_event('report.exported', null, '{"report": "late", "subject_id": {"a": 1}}')$$, 'E:P0001:bad_action');
select t.x('M-function-24/AD: bad_action for an array as a value', 'adm', $$select public.log_admin_event('report.exported', null, '{"report": ["late"]}')$$, 'E:P0001:bad_action');
select t.x('M-function-24/AD: bad_action for report.exported with a target user', 'adm', $$select public.log_admin_event('report.exported', t.id('s1'), '{"report": "late"}')$$, 'E:P0001:bad_action');
select t.x('M-function-24/AD: bad_action for user.invite_sent with details', 'adm', $$select public.log_admin_event('user.invite_sent', t.id('s1'), '{"note": "hello"}')$$, 'E:P0001:bad_action');
select t.x('M-function-24/AD: bad_action for user.invite_sent with no target user', 'adm', $$select public.log_admin_event('user.invite_sent', null, null)$$, 'E:P0001:bad_action');
select t.x('M-function-24/AD: bad_action for report.exported with no report', 'adm', $$select public.log_admin_event('report.exported', null, '{}')$$, 'E:P0001:bad_action');
select t.xe('M-audit_log-09/AD: after bad_action nothing is written (the DO block swallows the error, so a write would stay)', 'adm',
  $q$do $d$ begin perform public.log_admin_event('user.deleted', t.id('s1'), null); exception when others then null; end $d$$q$,
  null, $$select count(*)::text from public.audit_log where action = 'user.deleted'$$, '0|same');
select * from t.deny('M-function-24', $$select public.log_admin_event('user.invite_sent', t.id('s1'), null)$$, 'AT OT OS XS SU AN');

select * from finish();
rollback;
