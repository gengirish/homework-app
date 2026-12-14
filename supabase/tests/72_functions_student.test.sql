-- docs/rls-matrix.md section 5: functions a student calls (M-function-11 start_submission, M-function-12 submit_submission).
-- Written from the matrix only. Roles: AD adm | AT tA | OT tB tSci tNone | OS s1 | XS s2 s3 | SU the nine | AN anon.
-- Fixture reminders: s1 has hw_pub (v1 returned, v2 submitted) and hw_pub2 (draft sub_s1_d with two linked files, only the PDF has a
-- stored object); s2 is a recipient of hw_other (no submission yet) and hw_pub2 (no submission).
begin;
\ir helpers.sqlinc
select * from no_plan();

-- ===== M-function-11 start_submission ===========================================================
select t.xe('M-function-11/OS: creates version 1 as a draft when there is no version (s2, hw_other)', 's2', $$select public.start_submission(t.id('hw_other'))$$,
  $$select count(*)::text || '/' || max(version)::text || '/' || max(status::text) from public.submissions where homework_id = t.id('hw_other') and student_id = t.id('s2')$$, null, '1|1/1/draft');
select t.xe('M-function-11/OS: the new draft has the recipient''s deadline', 's2', $$select public.start_submission(t.id('hw_other'))$$,
  $$select (s.due_at = r.due_at)::text from public.submissions s join public.homework_recipients r on r.homework_id = s.homework_id and r.student_id = s.student_id
    where s.homework_id = t.id('hw_other') and s.student_id = t.id('s2')$$, null, '1|true');
select t.step('s2', $$select public.start_submission(t.id('hw_pub2'))$$);
select t.x('M-function-11/OS: a first call by s3-like student on a fresh homework creates version 1 (s2, hw_pub2)', 's2', $$select public.start_submission(t.id('hw_pub2'))$$, '1');
select t.x('M-function-11/OS: the id it returns is the id of the version it created (second call, same id, one row)', 's2',
  $$select 1 where public.start_submission(t.id('hw_pub2')) = (select id from public.submissions where homework_id = t.id('hw_pub2') and student_id = t.id('s2'))$$, '1');
select t.xe('M-function-11/OS: called twice, it changes nothing the second time and returns the same id', 's2',
  $$select 1 where public.start_submission(t.id('hw_other')) = public.start_submission(t.id('hw_other'))$$,
  $$select count(*)::text from public.submissions where homework_id = t.id('hw_other') and student_id = t.id('s2')$$, null, '1|1');
select t.xe('M-function-11/OS: when a draft exists it returns that draft (s1, hw_pub2) and creates nothing', 's1',
  $$select 1 where public.start_submission(t.id('hw_pub2')) = t.id('sub_s1_d')$$,
  null, t.snap('public.submissions'), '1|same');
select t.xe('M-function-11/OS: when the latest version is submitted it returns that version and creates nothing (s1, hw_pub)', 's1',
  $$select 1 where public.start_submission(t.id('hw_pub')) = t.id('sub_s1_v2')$$,
  null, t.snap('public.submissions'), '1|same');
select t.xe('M-function-11/OS: when the latest version is evaluated it returns it (s2, hw_pub)', 's2',
  $$select 1 where public.start_submission(t.id('hw_pub')) = t.id('sub_s2')$$,
  null, t.snap('public.submissions'), '1|same');
select t.setup($$update public.homework set deadline = now() - interval '2 days' where id = t.id('hw_other')$$);
select t.setup($$update public.homework_recipients set due_at = now() - interval '2 days' where homework_id = t.id('hw_other')$$);
select t.xe('M-function-11/OS: works after the deadline (C4, C5)', 's2', $$select public.start_submission(t.id('hw_other'))$$,
  $$select count(*)::text from public.submissions where homework_id = t.id('hw_other') and student_id = t.id('s2')$$, null, '1|1');
select t.setup($$update public.teacher_assignments set ended_at = now() - interval '1 minute' where id = t.id('a_tB')$$);
select t.xe('M-function-11/OS: works when no teacher is assigned any more (tB teaches nobody now)', 's2', $$select public.start_submission(t.id('hw_other'))$$,
  $$select count(*)::text from public.submissions where homework_id = t.id('hw_other') and student_id = t.id('s2')$$, null, '1|1');
select t.x('M-function-11/XS: not_found for homework she isn''t a recipient of (s3, hw_pub2)', 's3', $$select public.start_submission(t.id('hw_pub2'))$$, 'E:P0001:not_found');
select t.x('M-function-11/XS: not_found for a draft homework (s1 is only a target of hw_draft)', 's1', $$select public.start_submission(t.id('hw_draft'))$$, 'E:P0001:not_found');
select t.x('M-function-11/XS: not_found for homework that doesn''t exist', 's1', $$select public.start_submission(gen_random_uuid())$$, 'E:P0001:not_found');
select t.x('M-function-11/XS: s2 can''t start work on homework only s1 was given... (hw_sci is given to both, hw_draft to neither)', 's2', $$select public.start_submission(t.id('hw_draft'))$$, 'E:P0001:not_found');
select * from t.deny('M-function-11', $$select public.start_submission(t.id('hw_pub2'))$$, 'AD AT OT SU AN');
select t.x('M-function-11/XS: a student who is not a recipient (s3) gets the same answer as for a missing homework', 's3', $$select public.start_submission(t.id('hw_pub'))$$, 'E:P0001:not_found');
select t.x('M-function-11/SU: a suspended student can''t start the work she was given', 'st_susp', $$select public.start_submission(t.id('hw_pub'))$$, 'E:P0001:not_found');
select t.x('M-function-11/SU: a deactivated student can''t', 'st_deact', $$select public.start_submission(t.id('hw_pub'))$$, 'E:P0001:not_found');
select t.x('M-function-11/SU: a student on a temporary password can''t', 'st_temp', $$select public.start_submission(t.id('hw_pub'))$$, 'E:P0001:not_found');

-- ===== M-function-12 submit_submission ==========================================================
-- the second linked file of sub_s1_d has no stored object: put one there, with the recorded size
select t.x('M-function-12/OS: file_missing when a linked file has no stored object (sub_s1_d, the PNG)', 's1', $$select * from public.submit_submission(t.id('sub_s1_d'))$$, 'E:P0001:file_missing');
select t.setup($$insert into storage.objects (id, bucket_id, name, metadata) values (t.id('obj:o_d2'), 'submission-files', t.id('hw_pub2') || '/' || t.id('s1') || '/1/' || t.id('o_d2') || '.png', '{"size": 999}')$$);
select t.x('M-function-12/OS: file_missing when the stored object has another size than the recorded one (999 against 500)', 's1', $$select * from public.submit_submission(t.id('sub_s1_d'))$$, 'E:P0001:file_missing');
select t.setup($$update storage.objects set metadata = '{"size": 500}' where id = t.id('obj:o_d2')$$);
select t.xe('M-function-12/OS: submits, with the database time; the status becomes submitted', 's1', $$select * from public.submit_submission(t.id('sub_s1_d'))$$,
  $$select status::text || ',' || (submitted_at = now())::text || ',' || is_late::text from public.submissions where id = t.id('sub_s1_d')$$, null, '1|submitted,true,false');
select t.x('M-function-12/OS: returns submitted_at (database time) and is_late', 's1', $$select 1 from public.submit_submission(t.id('sub_s1_d')) r where r.submitted_at = now() and not r.is_late$$, '1');
select t.xe('M-function-12/OS: notifies the responsible teacher, who still teaches the student', 's1', $$select * from public.submit_submission(t.id('sub_s1_d'))$$,
  $$select count(*)::text from public.notifications where user_id = t.id('tA') and type = 'submission_received' and payload->>'submission_id' = t.id('sub_s1_d')::text$$, null, '1|1');
select t.xaud('M-function-12/OS: writes an audit entry about the submission', 's1', $$select * from public.submit_submission(t.id('sub_s1_d'))$$, t.id('sub_s1_d')::text, '1|true');
select t.setup($$update public.submissions set due_at = now() - interval '1 hour' where id = t.id('sub_s1_d')$$);
select t.setup($$update public.homework_recipients set due_at = now() - interval '1 hour' where homework_id = t.id('hw_pub2')$$);
select t.xe('M-function-12/OS: submitting after due_at is accepted, with is_late true', 's1', $$select * from public.submit_submission(t.id('sub_s1_d'))$$,
  $$select status::text || ',' || is_late::text from public.submissions where id = t.id('sub_s1_d')$$, null, '1|submitted,true');
select t.x('M-function-12/OS: ... and the result says late', 's1', $$select 1 from public.submit_submission(t.id('sub_s1_d')) r where r.is_late$$, '1');
select t.xe('M-function-12/OS: when the responsible teacher no longer teaches the student nobody is notified', 's1', $$select * from public.submit_submission(t.id('sub_s1_d'))$$,
  $$select count(*)::text from public.notifications where type = 'submission_received' and payload->>'submission_id' = t.id('sub_s1_d')::text$$, null, '1|1');
select t.setup($$update public.settings set max_files_per_version = 1$$);
select t.x('M-function-12/OS: too_many_files when the draft has more files than the limit allows (2 files, limit 1)', 's1', $$select * from public.submit_submission(t.id('sub_s1_d'))$$, 'E:P0001:too_many_files');
select t.setup($$update public.settings set max_files_per_version = 10$$);
select t.x('M-function-12/OS: already_submitted for the submitted version (sub_s1_v2)', 's1', $$select * from public.submit_submission(t.id('sub_s1_v2'))$$, 'E:P0001:already_submitted');
select t.x('M-function-12/OS: already_submitted for an evaluated one (s2, sub_s2)', 's2', $$select * from public.submit_submission(t.id('sub_s2'))$$, 'E:P0001:already_submitted');
select t.x('M-function-12/OS: already_submitted for version 1 after it was returned (sub_s1_v1)', 's1', $$select * from public.submit_submission(t.id('sub_s1_v1'))$$, 'E:P0001:already_submitted');
select t.xe('M-function-12/OS: submitting twice records one time: the second call changes nothing', 's1',
  $q$do $d$ begin perform public.submit_submission(t.id('sub_s1_v2')); exception when others then null; end $d$$q$, null, t.snap('public.submissions'), '0|same');
-- no_files: a draft with nothing linked
select t.setup($$insert into public.submissions (id, homework_id, student_id, version, status, due_at) values (t.id('sub_s2_p2'), t.id('hw_sci'), t.id('s2'), 1, 'draft', now() + interval '7 days')$$);
select t.x('M-function-12/OS: no_files when nothing is linked', 's2', $$select * from public.submit_submission(t.id('sub_s2_p2'))$$, 'E:P0001:no_files');
select t.xe('M-function-12/OS: a refused call (no_files) leaves the draft a draft', 's2',
  $q$do $d$ begin perform public.submit_submission(t.id('sub_s2_p2')); exception when others then null; end $d$$q$, null,
  $$select status::text from public.submissions where id = t.id('sub_s2_p2')$$, '0|same');
select * from t.deny('M-function-12', $$select * from public.submit_submission(t.id('sub_s1_d'))$$, 'AD AT OT XS SU AN');
select t.x('M-function-12/XS: s2 can''t submit s1''s draft (the same answer as for a missing one)', 's2', $$select * from public.submit_submission(t.id('sub_s1_d'))$$, 'E:P0001:not_found');
select t.x('M-function-12/XS: a submission that doesn''t exist gives not_found', 's1', $$select * from public.submit_submission(gen_random_uuid())$$, 'E:P0001:not_found');
select t.x('M-function-12/SU: a suspended student can''t submit her own draft', 'st_susp', $$select * from public.submit_submission(t.id('sub_susp'))$$, 'E:P0001:not_found');
select t.x('M-function-12/SU: a deactivated student can''t', 'st_deact', $$select * from public.submit_submission(t.id('sub_deact'))$$, 'E:P0001:not_found');
select t.x('M-function-12/SU: a student on a temporary password can''t', 'st_temp', $$select * from public.submit_submission(t.id('sub_temp'))$$, 'E:P0001:not_found');
select t.x('M-function-12/AT: the responsible teacher can''t submit for the student', 'tA', $$select * from public.submit_submission(t.id('sub_s2_p2'))$$, 'E:P0001:not_found');

select * from finish();
rollback;
