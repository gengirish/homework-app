-- docs/rls-matrix.md section 5: functions a teacher calls on homework and marking (M-function-10, 13, 14, 15).
-- Written from the matrix only. Roles: AD adm | AT tA | OT tB tSci tNone | OS s1 | XS s2 s3 | SU the nine | AN anon.
-- Fixture reminders: tA is the author of hw_draft (a draft with 4 targets: the class section SA, s1 and s6 by name, group g_tA) and
-- is responsible for s1 and s2 on hw_pub; sub_s1_v2 is submitted (marks saved, not published), sub_s2 evaluated (8 A, published),
-- sub_s1_v1 returned (resubmit), sub_s1_d a draft. hw_pub has max_marks 10.
begin;
\ir helpers.sqlinc
select * from no_plan();

-- ===== M-function-10 publish_homework ===========================================================
-- The fixture draft names s6 (whom tA no longer teaches), so as it stands it can't be published.
select t.x('M-function-10/AT: the fixture draft has no PDF: incomplete', 'tA', $$select public.publish_homework(t.id('hw_draft'))$$, 'E:P0001:incomplete:pdf');
select t.setup($$update public.homework set pdf_path = t.id('hw_draft') || '/' || t.id('pdf_draft') || '.pdf', pdf_size = 500 where id = t.id('hw_draft')$$);
select t.x('M-function-10/AT: target_not_assigned when a target names a student she no longer teaches (s6), without saying which one', 'tA',
  $$select public.publish_homework(t.id('hw_draft'))$$, 'E:P0001:target_not_assigned');
select t.xe('M-function-10/AT: ... and then nothing is published (M-transfer-10, M-function-44)', 'tA',
  $q$do $d$ begin perform public.publish_homework(t.id('hw_draft')); exception when others then null; end $d$$q$,
  null, $$select (select status::text from public.homework where id = t.id('hw_draft')) || '/' || (select count(*) from public.homework_recipients where homework_id = t.id('hw_draft')) || '/' ||
           (select count(*) from public.notifications where payload->>'homework_id' = t.id('hw_draft')::text) || '/' || (select count(*) from public.whatsapp_log where homework_id = t.id('hw_draft'))$$, '0|same');
select t.setup($$delete from public.homework_targets where id = t.id('tg_d_s6')$$);

select t.x('M-function-10/AT: returns only the number of recipients: the section SA students she teaches who are active (s1, s2, st_temp), once each', 'tA',
  $$select 1 where public.publish_homework(t.id('hw_draft')) = 3$$, '1');
select t.xe('M-function-10/AT: sets published and published_at (database time)', 'tA', $$select public.publish_homework(t.id('hw_draft'))$$,
  $$select status::text || ',' || (published_at = now())::text from public.homework where id = t.id('hw_draft')$$, null, '1|published,true');
select t.xe('M-function-10/AT: one recipient row for each of the three, with her as the responsible teacher and the deadline as due_at', 'tA', $$select public.publish_homework(t.id('hw_draft'))$$,
  $$select count(*)::text || '/' || count(*) filter (where teacher_id = t.id('tA'))::text || '/' || count(*) filter (where due_at = (select deadline from public.homework where id = t.id('hw_draft')))::text
    from public.homework_recipients where homework_id = t.id('hw_draft')$$, null, '1|3/3/3');
select t.xe('M-function-10/AT: the recipients are s1, s2 and the student on a temporary password', 'tA', $$select public.publish_homework(t.id('hw_draft'))$$,
  $$select count(*)::text from public.homework_recipients where homework_id = t.id('hw_draft') and student_id in (t.id('s1'), t.id('s2'), t.id('st_temp'))$$, null, '1|3');
select t.xe('M-function-10/AT: no recipient row for a suspended student, a deactivated one, s6 (taught by tNew), or s3 (in another section)', 'tA', $$select public.publish_homework(t.id('hw_draft'))$$,
  $$select count(*)::text from public.homework_recipients where homework_id = t.id('hw_draft') and student_id in (t.id('st_susp'), t.id('st_deact'), t.id('s6'), t.id('s3'))$$, null, '1|0');
select t.xe('M-function-10/AT: a notification for each recipient, with an id in the payload', 'tA', $$select public.publish_homework(t.id('hw_draft'))$$,
  $$select count(*)::text from public.notifications where payload->>'homework_id' = t.id('hw_draft')::text and type = 'new_homework' and user_id in (t.id('s1'), t.id('s2'), t.id('st_temp'))$$, null, '1|3');
select t.xe('M-function-10/AT: no notification for somebody who isn''t a recipient', 'tA', $$select public.publish_homework(t.id('hw_draft'))$$,
  $$select count(*)::text from public.notifications where payload->>'homework_id' = t.id('hw_draft')::text and user_id not in (t.id('s1'), t.id('s2'), t.id('st_temp'))$$, null, '1|0');
select t.xaud('M-function-10/AT: writes an audit entry about the homework', 'tA', $$select public.publish_homework(t.id('hw_draft'))$$, t.id('hw_draft')::text, '1|true');
-- alerts: with the channel on and a recorded consent for s1, an alert is queued for s1 and for nobody who isn't a recipient
select t.setup($$update public.settings set alert_channel = 'whatsapp'$$);
select t.setup($$update public.student_contacts set whatsapp_opt_in = true, guardian_consent_at = now() - interval '1 day', consent_method = 'in_person', consent_language = 'en', consent_recorded_by = t.id('adm') where student_id in (t.id('s1'), t.id('s6'), t.id('st_susp'))$$);
select t.xe('M-function-10/AT: a queued alert for the recipient who has consent (s1)', 'tA', $$select public.publish_homework(t.id('hw_draft'))$$,
  $$select count(*)::text from public.whatsapp_log where homework_id = t.id('hw_draft') and student_id = t.id('s1') and status = 'queued'$$, null, '1|1');
select t.xe('M-function-10/AT: no alert for students who aren''t recipients (s6, st_susp), although they have consent', 'tA', $$select public.publish_homework(t.id('hw_draft'))$$,
  $$select count(*)::text from public.whatsapp_log where homework_id = t.id('hw_draft') and student_id in (t.id('s6'), t.id('st_susp'))$$, null, '1|0');
select t.setup($$update public.settings set alert_channel = 'off'$$);

select t.x('M-function-10/AT: already_published for homework that is published (hw_pub)', 'tA', $$select public.publish_homework(t.id('hw_pub'))$$, 'E:P0001:already_published');
select t.xnoaud('M-function-10/AT: a refused call (already_published) writes no audit entry', 'tA', $$select public.publish_homework(t.id('hw_pub'))$$, 'E:P0001:already_published');
-- incomplete: field names in the message
select t.setup($$update public.homework set deadline = null where id = t.id('hw_draft')$$);
select t.xl('M-function-10/AT: incomplete, naming the field, when the deadline is missing', 'tA', $$select public.publish_homework(t.id('hw_draft'))$$, 'E:P0001:incomplete%deadline%');
select t.setup($$update public.homework set deadline = now() - interval '1 hour' where id = t.id('hw_draft')$$);
select t.x('M-function-10/AT: deadline_past when the deadline has passed', 'tA', $$select public.publish_homework(t.id('hw_draft'))$$, 'E:P0001:deadline_past');
select t.setup($$update public.homework set deadline = now() + interval '7 days', pdf_path = null, pdf_size = null where id = t.id('hw_draft')$$);
select t.xl('M-function-10/AT: incomplete, naming the field, when the PDF is missing', 'tA', $$select public.publish_homework(t.id('hw_draft'))$$, 'E:P0001:incomplete%pdf%');
select t.setup($$update public.homework set pdf_path = t.id('hw_draft') || '/' || t.id('pdf_draft') || '.pdf', pdf_size = 500 where id = t.id('hw_draft')$$);
-- no_recipients: only a suspended student is targeted (M-seen-suspended-06), or a section nobody she teaches is in
select t.setup($$delete from public.homework_targets where homework_id = t.id('hw_draft')$$);
select t.setup($$insert into public.homework_targets (homework_id, student_id) values (t.id('hw_draft'), t.id('st_susp'))$$);
select t.x('M-function-10/AT: no_recipients when the only target is a suspended student', 'tA', $$select public.publish_homework(t.id('hw_draft'))$$, 'E:P0001:no_recipients');
select t.setup($$delete from public.homework_targets where homework_id = t.id('hw_draft')$$);
select t.setup($$insert into public.homework_targets (homework_id, class_id, section_id) values (t.id('hw_draft'), t.id('class'), t.id('sa'))$$);
select t.setup($$update public.profiles set status = 'suspended' where id in (t.id('s1'), t.id('s2'), t.id('s6'), t.id('st_temp'))$$);
select t.x('M-function-10/AT: no_recipients when every student of the target is suspended or deactivated', 'tA', $$select public.publish_homework(t.id('hw_draft'))$$, 'E:P0001:no_recipients');
select t.setup($$update public.profiles set status = 'active' where id in (t.id('s1'), t.id('s2'), t.id('s6'), t.id('st_temp'))$$);

select * from t.deny('M-function-10', $$select public.publish_homework(t.id('hw_draft'))$$, 'AD OT OS XS SU AN');
select t.x('M-function-10/OT: a teacher responsible for work of the homework but not its author gets not_found (tNew, hw_pub)', 'tNew', $$select public.publish_homework(t.id('hw_pub'))$$, 'E:P0001:not_found');
select t.x('M-function-10/SU: a suspended teacher can''t publish her own draft', 't_susp', $$select public.publish_homework(t.id('hw_susp'))$$, 'E:P0001:not_found');
select t.x('M-function-10/SU: a deactivated teacher can''t publish her own draft', 't_deact', $$select public.publish_homework(t.id('hw_deact'))$$, 'E:P0001:not_found');
select t.x('M-function-10/SU: a teacher on a temporary password can''t publish her own draft', 't_temp', $$select public.publish_homework(t.id('hw_temp'))$$, 'E:P0001:not_found');
select t.x('M-function-10/AT: a homework that doesn''t exist gives not_found', 'tA', $$select public.publish_homework(gen_random_uuid())$$, 'E:P0001:not_found');

-- ===== M-function-13 save_evaluation =============================================================
select t.xe('M-function-13/AT: saves marks, grade and feedback on submitted work', 'tA', $$select public.save_evaluation(t.id('sub_s1_v2'), 6.5, 'B+', 'tidy up')$$,
  $$select marks::text || '/' || grade || '/' || feedback || '/' || (published_at is null)::text from public.evaluations where submission_id = t.id('sub_s1_v2')$$, null, '1|6.50/B+/tidy up/true');
select t.xe('M-function-13/AT: can be saved more than once, the last values stay', 'tA',
  $$select public.save_evaluation(t.id('sub_s1_v2'), 5, 'C', 'first'), public.save_evaluation(t.id('sub_s1_v2'), 9, 'A', 'second')$$,
  $$select marks::text || '/' || grade || '/' || feedback from public.evaluations where submission_id = t.id('sub_s1_v2')$$, null, '1|9.00/A/second');
select t.xe('M-function-13/AT: the status stays submitted: the student sees no change', 'tA', $$select public.save_evaluation(t.id('sub_s1_v2'), 6.5, 'B+', 'tidy up')$$,
  $$select status::text from public.submissions where id = t.id('sub_s1_v2')$$, null, '1|submitted');
select t.setup($$update public.submissions set status = 'submitted', submitted_at = now() - interval '1 hour' where id = t.id('sub_temp')$$);
select t.xe('M-function-13/AT: work with no evaluation yet gets one (st_temp''s, which tA still teaches)', 'tA', $$select public.save_evaluation(t.id('sub_temp'), 4, 'D', 'weak')$$,
  $$select count(*)::text from public.evaluations where submission_id = t.id('sub_temp')$$, null, '1|1');
select t.x('M-function-13/AT: marks and grade can be left out (null marks)', 'tA', $$select public.save_evaluation(t.id('sub_s1_v2'), null, null, 'only words')$$, '1');
select t.x('M-function-13/AT: marks_range for marks above max_marks (10)', 'tA', $$select public.save_evaluation(t.id('sub_s1_v2'), 10.5, 'A', 'x')$$, 'E:P0001:marks_range');
select t.x('M-function-13/AT: marks_range for negative marks', 'tA', $$select public.save_evaluation(t.id('sub_s1_v2'), -1, 'A', 'x')$$, 'E:P0001:marks_range');
select t.x('M-function-13/AT: marks equal to max_marks are fine', 'tA', $$select public.save_evaluation(t.id('sub_s1_v2'), 10, 'A', 'x')$$, '1');
select t.x('M-function-13/AT: grade_length for a grade of 11 characters', 'tA', $$select public.save_evaluation(t.id('sub_s1_v2'), 5, 'abcdefghijk', 'x')$$, 'E:P0001:grade_length');
select t.x('M-function-13/AT: a grade of 10 characters is fine', 'tA', $$select public.save_evaluation(t.id('sub_s1_v2'), 5, 'abcdefghij', 'x')$$, '1');
select t.x('M-function-13/AT: wrong_state on a draft (sub_s1_d)', 'tA', $$select public.save_evaluation(t.id('sub_s1_d'), 5, 'B', 'x')$$, 'E:P0001:wrong_state');
select t.x('M-function-13/AT: wrong_state on published work (sub_s2, evaluated)', 'tA', $$select public.save_evaluation(t.id('sub_s2'), 5, 'B', 'x')$$, 'E:P0001:wrong_state');
select t.x('M-function-13/AT: wrong_state on work that was returned (sub_s1_v1)', 'tA', $$select public.save_evaluation(t.id('sub_s1_v1'), 5, 'B', 'x')$$, 'E:P0001:wrong_state');
select t.xnoaud('M-function-13/AT: a refused call (wrong_state) writes no audit entry', 'tA', $$select public.save_evaluation(t.id('sub_s2'), 5, 'B', 'x')$$, 'E:P0001:wrong_state');
select t.xe('M-function-13/AT: the student sees nothing of it (s1 selects the evaluation of the submitted version)', 'tA', $$select public.save_evaluation(t.id('sub_s1_v2'), 6, 'B', 'x')$$,
  $$select count(*)::text from public.evaluations where submission_id = t.id('sub_s1_v2') and published_at is not null$$, null, '1|0');
select * from t.deny('M-function-13', $$select public.save_evaluation(t.id('sub_s1_v2'), 6, 'B', 'x')$$, 'AD OT OS XS SU AN');
select t.x('M-function-13/OT: tNew, responsible for s6 only, can''t save for s1', 'tNew', $$select public.save_evaluation(t.id('sub_s1_v2'), 6, 'B', 'x')$$, 'E:P0001:not_found');
select t.x('M-function-13/AT: a submission that doesn''t exist gives not_found', 'tA', $$select public.save_evaluation(gen_random_uuid(), 6, 'B', 'x')$$, 'E:P0001:not_found');

-- ===== M-function-14 publish_evaluation ==========================================================
select t.xe('M-function-14/AT: first time: publishes with the database time and sets the status evaluated', 'tA', $$select public.publish_evaluation(t.id('sub_s1_v2'), 7.5, 'B', 'good work')$$,
  $$select s.status::text || ',' || (e.published_at = now())::text || ',' || (e.corrected_at is null)::text || ',' || e.marks::text || ',' || e.grade
    from public.submissions s join public.evaluations e on e.submission_id = s.id where s.id = t.id('sub_s1_v2')$$, null, '1|evaluated,true,true,7.50,B');
select t.xe('M-function-14/AT: first time: notifies the student once, with ids only', 'tA', $$select public.publish_evaluation(t.id('sub_s1_v2'), 7.5, 'B', 'good work')$$,
  $$select count(*)::text from public.notifications where user_id = t.id('s1') and type = 'evaluated' and payload->>'submission_id' = t.id('sub_s1_v2')::text$$, null, '1|1');
select t.xe('M-function-14/AT: first time on work with no saved evaluation (st_temp''s) creates it published', 'tA',
  $$select public.publish_evaluation(t.id('sub_temp'), 4, 'D', 'weak')$$,
  $$select (published_at is not null)::text from public.evaluations where submission_id = t.id('sub_temp')$$, null, '1|true');
select t.xe('M-function-14/AT: a correction on evaluated work (sub_s2) keeps published_at and sets corrected_at', 'tA', $$select public.publish_evaluation(t.id('sub_s2'), 9, 'A+', 'better')$$,
  $$select (published_at = (select published_at from public.evaluations where id = t.id('ev_s2')))::text || ',' || (corrected_at = now())::text || ',' || marks::text || ',' || grade
    from public.evaluations where id = t.id('ev_s2')$$, null, '1|true,true,9.00,A+');
select t.xe('M-function-14/AT: a correction keeps the old values in audit_log', 'tA', $$select public.publish_evaluation(t.id('sub_s2'), 9, 'A+', 'better')$$,
  $$select count(*)::text from public.audit_log where before::text like '%8%' and before::text like '%"A"%' and (entity_id = t.id('ev_s2')::text or entity_id = t.id('sub_s2')::text) and at = now()$$, null, '1|1');
select t.xe('M-function-14/AT: a correction sends no second notification (the student''s notifications are the same)', 'tA', $$select public.publish_evaluation(t.id('sub_s2'), 9, 'A+', 'better')$$,
  null, $$select coalesce(string_agg(id::text, ',' order by id), '') from public.notifications where user_id = t.id('s2')$$, '1|same');
select t.xe('M-function-14/AT: the same values again change nothing: not corrected, status the same', 'tA', $$select public.publish_evaluation(t.id('sub_s2'), 8, 'A', 'Good')$$,
  $$select (corrected_at is null)::text from public.evaluations where id = t.id('ev_s2')$$, t.snap('public.evaluations'), '1|true|same');
select t.xnoaud('M-function-14/AT: the same values again write no audit entry', 'tA', $$select public.publish_evaluation(t.id('sub_s2'), 8, 'A', 'Good')$$, '1|0');
select t.x('M-function-14/AT: marks_required when marks are missing', 'tA', $$select public.publish_evaluation(t.id('sub_s1_v2'), null, 'B', 'x')$$, 'E:P0001:marks_required');
select t.x('M-function-14/AT: marks_range above max_marks', 'tA', $$select public.publish_evaluation(t.id('sub_s1_v2'), 10.5, 'B', 'x')$$, 'E:P0001:marks_range');
select t.x('M-function-14/AT: marks_range below zero', 'tA', $$select public.publish_evaluation(t.id('sub_s1_v2'), -0.5, 'B', 'x')$$, 'E:P0001:marks_range');
select t.x('M-function-14/AT: grade_length for 11 characters', 'tA', $$select public.publish_evaluation(t.id('sub_s1_v2'), 5, 'abcdefghijk', 'x')$$, 'E:P0001:grade_length');
select t.x('M-function-14/AT: wrong_state on a draft', 'tA', $$select public.publish_evaluation(t.id('sub_s1_d'), 5, 'B', 'x')$$, 'E:P0001:wrong_state');
select t.x('M-function-14/AT: wrong_state on version 1 after it was returned (sub_s1_v1)', 'tA', $$select public.publish_evaluation(t.id('sub_s1_v1'), 5, 'B', 'x')$$, 'E:P0001:wrong_state');
select t.xe('M-function-14/AT: a refused call changes nothing', 'tA', $q$do $d$ begin perform public.publish_evaluation(t.id('sub_s1_v1'), 5, 'B', 'x'); exception when others then null; end $d$$q$,
  null, t.snap('public.evaluations'), '0|same');
select * from t.deny('M-function-14', $$select public.publish_evaluation(t.id('sub_s1_v2'), 7, 'B', 'x')$$, 'AD OT OS XS SU AN');
select t.x('M-function-14/OT: tNew, responsible for s6 only, can''t publish for s1', 'tNew', $$select public.publish_evaluation(t.id('sub_s1_v2'), 7, 'B', 'x')$$, 'E:P0001:not_found');
select t.x('M-function-14/AT: a submission that doesn''t exist gives not_found', 'tA', $$select public.publish_evaluation(gen_random_uuid(), 7, 'B', 'x')$$, 'E:P0001:not_found');

-- ===== M-function-15 return_submission ===========================================================
select t.xe('M-function-15/AT: sets the status resubmit', 'tA', $$select public.return_submission(t.id('sub_s1_v2'), 'please redo question 3', now() + interval '3 days')$$,
  $$select status::text from public.submissions where id = t.id('sub_s1_v2')$$, null, '1|resubmit');
select t.xe('M-function-15/AT: clears the saved marks and grade, publishes the feedback and the new deadline', 'tA', $$select public.return_submission(t.id('sub_s1_v2'), 'please redo question 3', now() + interval '3 days')$$,
  $$select (marks is null)::text || ',' || (grade is null)::text || ',' || feedback || ',' || (revised_deadline = now() + interval '3 days')::text || ',' || (published_at = now())::text
    from public.evaluations where submission_id = t.id('sub_s1_v2')$$, null, '1|true,true,please redo question 3,true,true');
select t.xe('M-function-15/AT: moves the recipient''s due_at to the new deadline', 'tA', $$select public.return_submission(t.id('sub_s1_v2'), 'please redo question 3', now() + interval '3 days')$$,
  $$select (due_at = now() + interval '3 days')::text from public.homework_recipients where homework_id = t.id('hw_pub') and student_id = t.id('s1')$$, null, '1|true');
select t.xe('M-function-15/AT: opens the next version (3) as an empty draft with the new deadline', 'tA', $$select public.return_submission(t.id('sub_s1_v2'), 'please redo question 3', now() + interval '3 days')$$,
  $$select s.status::text || ',' || s.version::text || ',' || (s.due_at = now() + interval '3 days')::text || ',' || (select count(*) from public.submission_files f where f.submission_id = s.id)::text
    from public.submissions s where s.homework_id = t.id('hw_pub') and s.student_id = t.id('s1') and s.version = 3$$, null, '1|draft,3,true,0');
select t.xe('M-function-15/AT: notifies the student', 'tA', $$select public.return_submission(t.id('sub_s1_v2'), 'please redo question 3', now() + interval '3 days')$$,
  $$select count(*)::text from public.notifications where user_id = t.id('s1') and type = 'resubmission_requested'$$, null, '1|1');
select t.xaud('M-function-15/AT: writes an audit entry about the submission', 'tA', $$select public.return_submission(t.id('sub_s1_v2'), 'please redo question 3', now() + interval '3 days')$$, t.id('sub_s1_v2')::text, '1|true');
select t.x('M-function-15/AT: feedback_required for empty feedback', 'tA', $$select public.return_submission(t.id('sub_s1_v2'), '', now() + interval '3 days')$$, 'E:P0001:feedback_required');
select t.x('M-function-15/AT: feedback_required for no feedback', 'tA', $$select public.return_submission(t.id('sub_s1_v2'), null, now() + interval '3 days')$$, 'E:P0001:feedback_required');
select t.x('M-function-15/AT: deadline_past for a new deadline in the past', 'tA', $$select public.return_submission(t.id('sub_s1_v2'), 'redo', now() - interval '1 day')$$, 'E:P0001:deadline_past');
select t.x('M-function-15/AT: wrong_state on a draft', 'tA', $$select public.return_submission(t.id('sub_s1_d'), 'redo', now() + interval '3 days')$$, 'E:P0001:wrong_state');
select t.x('M-function-15/AT: wrong_state on published work (sub_s2)', 'tA', $$select public.return_submission(t.id('sub_s2'), 'redo', now() + interval '3 days')$$, 'E:P0001:wrong_state');
select t.x('M-function-15/AT: wrong_state on work already returned (sub_s1_v1)', 'tA', $$select public.return_submission(t.id('sub_s1_v1'), 'redo', now() + interval '3 days')$$, 'E:P0001:wrong_state');
select t.xe('M-function-15/AT: a refused call changes nothing', 'tA', $q$do $d$ begin perform public.return_submission(t.id('sub_s1_v1'), 'redo', now() + interval '3 days'); exception when others then null; end $d$$q$,
  null, t.snap('public.submissions'), '0|same');
select * from t.deny('M-function-15', $$select public.return_submission(t.id('sub_s1_v2'), 'redo', now() + interval '3 days')$$, 'AD OT OS XS SU AN');
select t.x('M-function-15/OT: tNew, responsible for s6 only, can''t return s1''s work', 'tNew', $$select public.return_submission(t.id('sub_s1_v2'), 'redo', now() + interval '3 days')$$, 'E:P0001:not_found');
select t.x('M-function-15/AT: a submission that doesn''t exist gives not_found', 'tA', $$select public.return_submission(gen_random_uuid(), 'redo', now() + interval '3 days')$$, 'E:P0001:not_found');

select * from finish();
rollback;
