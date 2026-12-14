-- docs/rls-matrix.md section 7: "Homework before and after publishing" (M-publish-01 to 10), "Submission" (M-submit-01 to 10) and
-- "Evaluation before and after publishing" (M-result-01 to 11).
-- API only (listed, not tested here): M-publish-09 (upload with an old link: the Storage call), the file-opening part of M-publish-04,
-- the Storage part of M-submit-01 and M-submit-10.
begin;
\ir helpers.sqlinc
select * from no_plan();

-- the draft homework gets what it needs to be published (a PDF, and no target that tNew teaches)
create function t.ready_draft() returns text language sql as $$
  select $f$update public.homework set pdf_path = t.id('hw_draft') || '/' || t.id('pdf_draft') || '.pdf', pdf_size = 500 where id = t.id('hw_draft');
            delete from public.homework_targets where id = t.id('tg_d_s6')$f$ $$;
grant execute on all functions in schema t to public;

-- ===== Homework before and after publishing =========================================================
select t.x('M-publish-01/OS: before publishing, the targeted student (s1) selects the homework: zero rows', 's1', $$select 1 from public.homework where id = t.id('hw_draft')$$, '0');
select t.x('M-publish-01/OS: ... its recipients (none exist)', 's1', $$select 1 from public.homework_recipients where homework_id = t.id('hw_draft')$$, '0');
select t.x('M-publish-01/OS: ... and its targets', 's1', $$select 1 from public.homework_targets where homework_id = t.id('hw_draft')$$, '0');
select t.x('M-publish-01/OS: ... and asks for a PDF upload or link for it: not_found', 's1', $$select * from public.prepare_upload('homework_pdf', t.id('hw_draft'), 'application/pdf', 1000)$$, 'E:P0001:not_found');
select t.xe('M-publish-02/AT: the author edits her draft', 'tA', $$update public.homework set title = 'edited' where id = t.id('hw_draft')$$, $$select title from public.homework where id = t.id('hw_draft')$$, null, '1|edited');
select t.xe('M-publish-02/AT: ... changes its targets (removes one)', 'tA', $$delete from public.homework_targets where id = t.id('tg_d_grp')$$, $$select count(*)::text from public.homework_targets where homework_id = t.id('hw_draft')$$, null, '1|3');
select t.x('M-publish-02/AT: ... adds a target for one of her own students (s2)', 'tA', $$insert into public.homework_targets (homework_id, student_id) values (t.id('hw_draft'), t.id('s2'))$$, '1');
select t.x('M-publish-02/AT: ... asks for the upload of a new PDF', 'tA', $$select * from public.prepare_upload('homework_pdf', t.id('hw_draft'), 'application/pdf', 1000)$$, '1');
select t.xe('M-publish-02/AT: ... and deletes the draft', 'tA', $$delete from public.homework where id = t.id('hw_draft')$$, $$select count(*)::text from public.homework where id = t.id('hw_draft')$$, null, '1|0');
select t.x('M-publish-03/OT: another teacher of the same class and subject (tB), responsible for no recipient: the draft, zero rows', 'tB', $$select 1 from public.homework where id = t.id('hw_draft')$$, '0');
select t.x('M-publish-03/OT: ... and the published homework (hw_pub), zero rows', 'tB', $$select 1 from public.homework where id = t.id('hw_pub')$$, '0');
select t.x('M-publish-03/OT: ... its recipients', 'tB', $$select 1 from public.homework_recipients where homework_id = t.id('hw_pub')$$, '0');
select t.x('M-publish-04/OS: a recipient selects the published homework', 's1', $$select 1 from public.homework where id = t.id('hw_pub')$$, '1');
select t.x('M-publish-04/OS: ... and her own recipient row (and no classmate''s)', 's1', $$select 1 from public.homework_recipients where homework_id = t.id('hw_pub')$$, '1');
select t.x('M-publish-05/XS: a student who isn''t a recipient (s3, another section) selects it: zero rows', 's3', $$select 1 from public.homework where id = t.id('hw_pub')$$, '0');
select t.x('M-publish-05/XS: ... and the homework of her own teacher that she doesn''t get (hw_other, recipient s2 only)', 's3', $$select 1 from public.homework where id = t.id('hw_other')$$, '0');
select t.x('M-publish-05/XS: ... a PDF link request gives not_found', 's3', $$select * from public.prepare_upload('homework_pdf', t.id('hw_pub'), 'application/pdf', 1000)$$, 'E:P0001:not_found');

-- M-publish-06: a student who joins the class after publishing
select t.mkuser('s_late', 'student', 'active', false);
select t.setup($$insert into public.class_members (student_id, class_id, section_id, roll_number, created_by) values (t.id('s_late'), t.id('class'), t.id('sa'), 97, t.id('adm'))$$);
select t.x('M-publish-06/XS: a student who joined the class after publishing: the homework, zero rows (C8)', 's_late', $$select 1 from public.homework where id = t.id('hw_pub')$$, '0');
select t.x('M-publish-06/XS: ... no recipient row', 's_late', $$select 1 from public.homework_recipients where homework_id = t.id('hw_pub')$$, '0');
select t.x('M-publish-06/XS: ... no PDF link', 's_late', $$select * from public.prepare_upload('homework_pdf', t.id('hw_pub'), 'application/pdf', 1000)$$, 'E:P0001:not_found');

-- M-publish-07: suspended when published, active again afterwards
select t.afters('M-publish-07/OS: published while st_susp was suspended and she is active again: she reads no homework (zero rows)',
  t.ready_draft() || $$; update public.homework_targets set homework_id = homework_id where false$$,
  t.steps('tA', $$select public.publish_homework(t.id('hw_draft'))$$, 'setup', $$update public.profiles set status = 'active' where id = t.id('st_susp')$$),
  t.cat(t.R('st_susp', $$select 1 from public.homework where id = t.id('hw_draft')$$), t.R('st_susp', $$select 1 from public.homework_recipients where homework_id = t.id('hw_draft')$$)), '0|0');
select t.afters('M-publish-07/OS: ... and no recipient row exists for her (superuser view)', t.ready_draft(),
  t.steps('tA', $$select public.publish_homework(t.id('hw_draft'))$$, 'setup', $$update public.profiles set status = 'active' where id = t.id('st_susp')$$),
  $$select count(*)::text from public.homework_recipients where homework_id = t.id('hw_draft') and student_id = t.id('st_susp')$$, '0');

-- M-publish-08: after publishing, the author changes things
select t.z('M-publish-08/AT: the author updates published homework: zero rows changed', 'tA', $$update public.homework set title = 'late edit' where id = t.id('hw_pub')$$, t.snap('public.homework'));
select t.z('M-publish-08/AT: ... deletes it: zero rows', 'tA', $$delete from public.homework where id = t.id('hw_pub')$$, t.snap('public.homework'));
select t.x('M-publish-08/AT: ... adds a target: 42501 (C9)', 'tA', $$insert into public.homework_targets (homework_id, student_id) values (t.id('hw_pub'), t.id('s2'))$$, 'E:42501');
select t.z('M-publish-08/AT: ... removes a target: zero rows', 'tA', $$delete from public.homework_targets where homework_id = t.id('hw_pub')$$, t.snap('public.homework_targets'));
select t.xin('M-publish-08/AT: ... changes a target: zero rows or 42501 (no update grant)', 'tA', $$update public.homework_targets set class_id = class_id where homework_id = t.id('hw_pub')$$, array['E:42501', '0']);

-- M-publish-10: publishing twice
select t.afters('M-publish-10/AT: the second publish_homework gives already_published; the 4 recipients (s1, s2, st_temp and the late joiner) and 4 new_homework notifications stay',
  t.ready_draft(), t.steps('tA', $$select public.publish_homework(t.id('hw_draft'))$$),
  t.cat(t.R('tA', $$select public.publish_homework(t.id('hw_draft'))$$),
        $$(select count(*)::text from public.homework_recipients where homework_id = t.id('hw_draft'))$$,
        $$(select count(*)::text from public.notifications where type = 'new_homework' and payload->>'homework_id' = t.id('hw_draft')::text)$$),
  'E:P0001:already_published|4|4');
select t.afters('M-publish-10/AT: ... and no extra alert row: no alert rows appear (no guardian consent in this fixture for the late joiner)',
  t.ready_draft(), t.steps('tA', $$select public.publish_homework(t.id('hw_draft'))$$),
  t.cat($$(select count(*)::text from public.whatsapp_log where homework_id = t.id('hw_draft'))$$,
        t.R('tA', $$select public.publish_homework(t.id('hw_draft'))$$),
        $$(select count(*)::text from public.whatsapp_log where homework_id = t.id('hw_draft'))$$),
  '0|E:P0001:already_published|0');

-- ===== Submission ==================================================================================
select t.xe('M-submit-01/OS: draft: asks to add a file (prepare_upload)', 's1', $$select * from public.prepare_upload('submission_file', t.id('sub_s1_d'), 'application/pdf', 1000)$$, null, null, '1');
select t.xe('M-submit-01/OS: draft: reorders a file (position)', 's1', $$update public.submission_files set position = 5 where id = t.id('f_d2')$$, $$select position::text from public.submission_files where id = t.id('f_d2')$$, null, '1|5');
select t.xe('M-submit-01/OS: draft: removes a file', 's1', $$delete from public.submission_files where id = t.id('f_d1')$$, $$select count(*)::text from public.submission_files where submission_id = t.id('sub_s1_d')$$, null, '1|1');
select t.x('M-submit-02/AT: the responsible teacher selects the draft: zero rows', 'tA', $$select 1 from public.submissions where id = t.id('sub_s1_d')$$, '0');
select t.x('M-submit-02/AT: ... its files: zero rows', 'tA', $$select 1 from public.submission_files where submission_id = t.id('sub_s1_d')$$, '0');
select t.x('M-submit-02/AT: ... and the drafts of the three students who can''t act: zero rows', 'tA', $$select 1 from public.submissions where status = 'draft'$$, '0');

-- M-submit-06 first (the second file has no stored object yet)
select t.xe('M-submit-06/OS: submits with a linked file whose object is missing: file_missing, still a draft (the statement is undone)', 's1', $$select * from public.submit_submission(t.id('sub_s1_d'))$$, $$select status::text from public.submissions where id = t.id('sub_s1_d')$$, null, 'E:P0001:file_missing');
select t.setup($$delete from public.submission_files where submission_id = t.id('sub_s1_d')$$);
select t.xe('M-submit-06/OS: submits with no files: no_files, still a draft (the statement is undone)', 's1', $$select * from public.submit_submission(t.id('sub_s1_d'))$$, $$select status::text from public.submissions where id = t.id('sub_s1_d')$$, null, 'E:P0001:no_files');
select t.setup($$insert into public.submission_files (id, submission_id, position, path, mime, size) values (t.id('f_d1'), t.id('sub_s1_d'), 1, t.id('hw_pub2') || '/' || t.id('s1') || '/1/' || t.id('o_d1') || '.pdf', 'application/pdf', 500)$$);

-- M-submit-05: submits twice
select t.afters('M-submit-05/OS: the second submit gives already_submitted, and the time of the first one stays',
  null,
  t.steps('s1', $$select * from public.submit_submission(t.id('sub_s1_d'))$$, 'setup', $$update public.submissions set submitted_at = now() - interval '2 hours' where id = t.id('sub_s1_d')$$),
  t.cat(t.R('s1', $$select * from public.submit_submission(t.id('sub_s1_d'))$$), $$(select (submitted_at = now() - interval '2 hours')::text from public.submissions where id = t.id('sub_s1_d'))$$),
  'E:P0001:already_submitted|true');

-- M-submit-03, 04, 08, 09 on a submitted version (sub_s1_v2) and a returned one (sub_s1_v1)
select t.x('M-submit-03/OS: after submit, asks to add a file: wrong_state', 's1', $$select * from public.prepare_upload('submission_file', t.id('sub_s1_v2'), 'application/pdf', 1000)$$, 'E:P0001:wrong_state');
select t.x('M-submit-03/OS: ... attach_submission_file (server) gives wrong_state', 'service',
  $$select * from public.attach_submission_file(t.id('s1'), t.id('sub_s1_v2'), t.id('hw_pub') || '/' || t.id('s1') || '/2/' || t.id('o_orphan') || '.pdf', t.id('o_orphan'), 'application/pdf', 500)$$, 'E:P0001:wrong_state');
select t.z('M-submit-03/OS: ... reorders a file: zero rows changed', 's1', $$update public.submission_files set position = 9 where submission_id = t.id('sub_s1_v2')$$, t.snap('public.submission_files'));
select t.z('M-submit-03/OS: ... removes a file: zero rows deleted', 's1', $$delete from public.submission_files where submission_id = t.id('sub_s1_v2')$$, t.snap('public.submission_files'));
select t.x('M-submit-04/OS: after submit, updates any column of submissions: 42501', 's1', $$update public.submissions set status = 'draft' where id = t.id('sub_s1_v2')$$, 'E:42501');
select t.x('M-submit-04/OS: ... another column (submitted_at): 42501', 's1', $$update public.submissions set submitted_at = now() where id = t.id('sub_s1_v2')$$, 'E:42501');
select t.xe('M-submit-04/OS: ... and nothing changed', 's1', $$update public.submissions set is_late = true where id = t.id('sub_s1_v2')$$, null, t.snap('public.submissions'), 'E:42501');
select t.xin('M-submit-08/AD: the admin updates a submitted submission: 42501 or zero rows', 'adm', $$update public.submissions set status = 'draft' where id = t.id('sub_s1_v2')$$, array['E:42501', '0']);
select t.xin('M-submit-08/AD: ... deletes it', 'adm', $$delete from public.submissions where id = t.id('sub_s1_v2')$$, array['E:42501', '0']);
select t.xin('M-submit-08/AD: ... updates one of its files', 'adm', $$update public.submission_files set mime = 'text/plain' where id = t.id('f_s1_v2')$$, array['E:42501', '0']);
select t.xin('M-submit-08/AD: ... deletes one of its files', 'adm', $$delete from public.submission_files where id = t.id('f_s1_v2')$$, array['E:42501', '0']);
select t.x('M-submit-09/OS: after a return, adds a file to version 1: wrong_state', 's1', $$select * from public.prepare_upload('submission_file', t.id('sub_s1_v1'), 'application/pdf', 1000)$$, 'E:P0001:wrong_state');
select t.z('M-submit-09/OS: ... removes the file of version 1: zero rows', 's1', $$delete from public.submission_files where submission_id = t.id('sub_s1_v1')$$, t.snap('public.submission_files'));
select t.xe('M-submit-09/OS: ... changes version 1: refused, and it keeps its time, lateness and file', 's1', $$update public.submissions set status = 'draft' where id = t.id('sub_s1_v1')$$,
  $$select count(*)::text from public.submission_files where submission_id = t.id('sub_s1_v1')$$, t.snap('public.submissions'), 'E:42501');

-- M-submit-07: late, and still late after the evaluation or the return
select t.putobj('submission-files', t.id('hw_pub2') || '/' || t.id('s1') || '/1/' || t.id('o_d9') || '.pdf', 500, 0);
select t.afters('M-submit-07/OS: submitted after due_at: accepted, is_late true',
  $$update public.submissions set due_at = now() - interval '1 hour' where id = t.id('sub_s1_d'); update public.homework_recipients set due_at = now() - interval '1 hour' where homework_id = t.id('hw_pub2') and student_id = t.id('s1');
    insert into public.submission_files (id, submission_id, position, path, mime, size) values (t.id('f_d9'), t.id('sub_s1_d'), 9, t.id('hw_pub2') || '/' || t.id('s1') || '/1/' || t.id('o_d9') || '.pdf', 'application/pdf', 500);
    delete from public.submission_files where id = t.id('f_d2')$$,
  t.steps('s1', $$select * from public.submit_submission(t.id('sub_s1_d'))$$),
  $$select status::text || ',' || is_late::text from public.submissions where id = t.id('sub_s1_d')$$, 'submitted,true');
select t.afters('M-submit-07/OS: ... still true after it is evaluated (published)',
  $$update public.submissions set due_at = now() - interval '1 hour' where id = t.id('sub_s1_d'); update public.homework_recipients set due_at = now() - interval '1 hour' where homework_id = t.id('hw_pub2') and student_id = t.id('s1');
    insert into public.submission_files (id, submission_id, position, path, mime, size) values (t.id('f_d9'), t.id('sub_s1_d'), 9, t.id('hw_pub2') || '/' || t.id('s1') || '/1/' || t.id('o_d9') || '.pdf', 'application/pdf', 500);
    delete from public.submission_files where id = t.id('f_d2')$$,
  t.steps('s1', $$select * from public.submit_submission(t.id('sub_s1_d'))$$, 'tA', $$select public.publish_evaluation(t.id('sub_s1_d'), 6, 'B', 'ok')$$),
  $$select status::text || ',' || is_late::text from public.submissions where id = t.id('sub_s1_d')$$, 'evaluated,true');
select t.afters('M-submit-07/OS: ... and after it is returned',
  $$update public.submissions set due_at = now() - interval '1 hour' where id = t.id('sub_s1_d'); update public.homework_recipients set due_at = now() - interval '1 hour' where homework_id = t.id('hw_pub2') and student_id = t.id('s1');
    insert into public.submission_files (id, submission_id, position, path, mime, size) values (t.id('f_d9'), t.id('sub_s1_d'), 9, t.id('hw_pub2') || '/' || t.id('s1') || '/1/' || t.id('o_d9') || '.pdf', 'application/pdf', 500);
    delete from public.submission_files where id = t.id('f_d2')$$,
  t.steps('s1', $$select * from public.submit_submission(t.id('sub_s1_d'))$$, 'tA', $$select public.return_submission(t.id('sub_s1_d'), 'redo', now() + interval '3 days')$$),
  $$select status::text || ',' || is_late::text from public.submissions where id = t.id('sub_s1_d') and version = 1$$, 'resubmit,true');

-- M-submit-10: after a return, adds files to the new version
select t.after('M-submit-10/OS: after a return, asks to add files to the new draft version: allowed', null,
  t.steps('tA', $$select public.return_submission(t.id('sub_s1_v2'), 'redo', now() + interval '3 days')$$),
  's1', $$select * from public.prepare_upload('submission_file', (select id from public.submissions where homework_id = t.id('hw_pub') and student_id = t.id('s1') and status = 'draft'), 'application/pdf', 1000)$$, '1');

-- ===== Evaluation before and after publishing ======================================================
select t.x('M-result-01/OS: before: selects the evaluation of her submitted work: zero rows', 's1', $$select 1 from public.evaluations where submission_id = t.id('sub_s1_v2')$$, '0');
select t.x('M-result-01/OS: ... counts it: 0', 's1', $$select count(*)::int as c from public.evaluations where submission_id = t.id('sub_s1_v2') having count(*) = 0$$, '1');
select t.x('M-result-01/OS: ... and the status still says submitted', 's1', $$select 1 from public.submissions where id = t.id('sub_s1_v2') and status = 'submitted'$$, '1');
select t.xe('M-result-02/AT: saves the evaluation', 'tA', $$select public.save_evaluation(t.id('sub_s1_v2'), 6, 'B', 'x')$$, $$select marks::text from public.evaluations where submission_id = t.id('sub_s1_v2')$$, null, '1|6.00');
select t.afters('M-result-02/AT: ... and again (the last values stay)', null,
  t.steps('tA', $$select public.save_evaluation(t.id('sub_s1_v2'), 6, 'B', 'x')$$, 'tA', $$select public.save_evaluation(t.id('sub_s1_v2'), 9, 'A', 'y')$$),
  $$select marks::text || grade || feedback from public.evaluations where submission_id = t.id('sub_s1_v2')$$, '9.00Ay');

-- publish once, then look from every side
create function t.pub1() returns text language sql as $$
  select t.steps('tA', $f$select public.publish_evaluation(t.id('sub_s1_v2'), 6, 'B', 'old-feedback-tap')$f$) $$;
create function t.pub2() returns text language sql as $$
  select t.steps('tA', $f$select public.publish_evaluation(t.id('sub_s1_v2'), 6, 'B', 'old-feedback-tap')$f$,
                 'setup', $f$update public.evaluations set published_at = now() - interval '1 hour' where submission_id = t.id('sub_s1_v2')$f$,
                 'tA', $f$select public.publish_evaluation(t.id('sub_s1_v2'), 8, 'A', 'new-feedback-tap')$f$) $$;
grant execute on all functions in schema t to public;

select t.after('M-result-03/OS: after publishing, the owner selects the evaluation: one row', null, t.pub1(), 's1', $$select 1 from public.evaluations where submission_id = t.id('sub_s1_v2')$$, '1');
select t.after('M-result-04/XS: after publishing, another student (s2) selects it: zero rows', null, t.pub1(), 's2', $$select 1 from public.evaluations where submission_id = t.id('sub_s1_v2')$$, '0');
select t.after('M-result-04/XS: ... and s3', null, t.pub1(), 's3', $$select 1 from public.evaluations where submission_id = t.id('sub_s1_v2')$$, '0');
select t.afters('M-result-05/AT: a correction keeps published_at, sets corrected_at (database time) and doesn''t notify again', null, t.pub2(),
  t.cat($$(select (published_at = now() - interval '1 hour')::text from public.evaluations where submission_id = t.id('sub_s1_v2'))$$,
        $$(select (corrected_at = now())::text from public.evaluations where submission_id = t.id('sub_s1_v2'))$$,
        $$(select count(*)::text from public.notifications where user_id = t.id('s1') and type = 'evaluated' and payload->>'submission_id' = t.id('sub_s1_v2')::text)$$), 'true|true|1');
select t.afters('M-result-05/AT: ... and the old values are in audit_log', null, t.pub2(),
  $$select (count(*) > 0)::text from public.audit_log where to_jsonb(audit_log)::text like '%old-feedback-tap%'$$, 'true');
select t.after('M-result-09/OS: after a correction the student reads the new values and corrected_at, not the old ones', null, t.pub2(), 's1',
  $$select 1 from public.evaluations where submission_id = t.id('sub_s1_v2') and marks = 8 and grade = 'A' and feedback = 'new-feedback-tap' and corrected_at is not null$$, '1');
select t.after('M-result-09/OS: ... no old value is left in what she reads', null, t.pub2(), 's1',
  $$select 1 from public.evaluations where submission_id = t.id('sub_s1_v2') and (to_jsonb(evaluations)::text like '%old-feedback-tap%')$$, '0');
select t.afters('M-result-10/AT: publishing the same values again changes nothing: corrected_at and audit_log are as before', null, t.pub2(),
  $q$select t.exec('tA', $$select public.publish_evaluation(t.id('sub_s1_v2'), 8, 'A', 'new-feedback-tap')$$, null,
     $$select (select md5(string_agg(to_jsonb(e)::text, ',')) from public.evaluations e where submission_id = t.id('sub_s1_v2')) || (select count(*)::text from public.audit_log) || (select count(*)::text from public.notifications)$$)$q$, '1|same');
select t.after('M-result-11/OS: published once and never corrected: corrected_at is null', null, t.pub1(), 's1',
  $$select 1 from public.evaluations where submission_id = t.id('sub_s1_v2') and corrected_at is null$$, '1');
select t.x('M-result-11/OS: ... and for a returned version (the fixture) too', 's1', $$select 1 from public.evaluations where submission_id = t.id('sub_s1_v1') and corrected_at is null$$, '1');
select t.x('M-result-11/AT: ... as the responsible teacher reads it, after a return', 'tA', $$select 1 from public.evaluations where submission_id = t.id('sub_s1_v1') and corrected_at is null$$, '1');
select t.x('M-result-11/AD: ... and the admin', 'adm', $$select 1 from public.evaluations where submission_id = t.id('sub_s2') and corrected_at is null$$, '1');
select t.x('M-result-08/OS: after a return, the student selects the evaluation of version 1: feedback and a new deadline', 's1', $$select 1 from public.evaluations where submission_id = t.id('sub_s1_v1') and feedback = 'Please redo' and revised_deadline is not null$$, '1');
select t.x('M-result-08/OS: ... marks and grade are null', 's1', $$select 1 from public.evaluations where submission_id = t.id('sub_s1_v1') and marks is null and grade is null$$, '1');

-- M-result-06 and 07 on sub_s2 (already evaluated, published)
select t.x('M-result-06/AT: after publishing, updates the evaluation directly: 42501', 'tA', $$update public.evaluations set marks = 1 where submission_id = t.id('sub_s2')$$, 'E:42501');
select t.x('M-result-06/AT: ... save_evaluation: wrong_state', 'tA', $$select public.save_evaluation(t.id('sub_s2'), 3, 'C', 'z')$$, 'E:P0001:wrong_state');
select t.x('M-result-06/AT: ... return_submission: wrong_state', 'tA', $$select public.return_submission(t.id('sub_s2'), 'redo', now() + interval '3 days')$$, 'E:P0001:wrong_state');
select t.x('M-result-07/AT: evaluates a draft (sub_s1_d): wrong_state', 'tA', $$select public.save_evaluation(t.id('sub_s1_d'), 3, 'C', 'z')$$, 'E:P0001:wrong_state');
select t.x('M-result-07/AT: ... publishes an evaluation for a draft: wrong_state', 'tA', $$select public.publish_evaluation(t.id('sub_s1_d'), 3, 'C', 'z')$$, 'E:P0001:wrong_state');
select t.x('M-result-07/AT: ... evaluates version 1 after returning it (sub_s1_v1): wrong_state', 'tA', $$select public.save_evaluation(t.id('sub_s1_v1'), 3, 'C', 'z')$$, 'E:P0001:wrong_state');

select * from finish();
rollback;
