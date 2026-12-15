-- docs/rls-matrix.md: M-storage-16 (only a moved file can be linked), M-function-22 (the daily limit) and
-- M-function-53 count_file_check.
begin;
\ir helpers.sqlinc
select * from no_plan();

-- ===== M-storage-16 a path that an upload link can reach is never linked ========================
select t.x('M-storage-16/AT: what prepare_upload returns is a version 4 name', 'tA',
  $$select 1 from public.prepare_upload('homework_pdf', t.id('hw_draft'), 'application/pdf', 1000) p
    where p.path ~ '/[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\.pdf$'$$, '1');
-- The refusal comes from the name alone: these objects don't exist, and a kept name gives file_missing.
select t.x('M-storage-16/service: a homework PDF at an upload path is refused', 'service',
  $$select public.attach_homework_pdf(t.id('tA'), t.id('hw_draft'), t.id('hw_draft') || '/' || gen_random_uuid() || '.pdf', gen_random_uuid(), 500)$$, 'E:P0001:not_found');
select t.x('M-storage-16/service: ... and at a kept path it is looked for', 'service',
  $$select public.attach_homework_pdf(t.id('tA'), t.id('hw_draft'), t.id('hw_draft') || '/' || t.id('never_stored') || '.pdf', gen_random_uuid(), 500)$$, 'E:P0001:file_missing');
select t.x('M-storage-16/service: an answer file at an upload path is refused', 'service',
  $$select public.attach_submission_file(t.id('s1'), t.id('sub_s1_d'), t.id('hw_pub2') || '/' || t.id('s1') || '/1/' || gen_random_uuid() || '.pdf', gen_random_uuid(), 'application/pdf', 500)$$, 'E:P0001:not_found');
select t.x('M-storage-16/service: a chat file at an upload path is refused', 'service',
  $$select public.send_attachment(t.id('tA'), t.id('c_open'), t.id('msg_kept'), 'x', t.id('c_open') || '/' || gen_random_uuid() || '.pdf', gen_random_uuid(), 'application/pdf', 500)$$, 'E:P0001:not_found');

-- ===== M-function-22 the daily limit: 150 uploads in 24 hours ===================================
select t.setup($$insert into private.rate_events (user_id, kind, at)
  select t.id('tSci'), 'upload', now() - interval '3 hours' from generate_series(1, 149)$$);
select t.setup($$insert into public.homework (id, teacher_id, subject_id, title) values (t.id('hw_limit'), t.id('tSci'), t.id('sci'), 'Tap limit')$$);
select t.step('tSci', $$select public.prepare_upload('homework_pdf', t.id('hw_limit'), 'application/pdf', 1000)$$);
select t.x('M-function-22/AT: the 151st request within 24 hours gives upload_limit', 'tSci',
  $$select * from public.prepare_upload('homework_pdf', t.id('hw_limit'), 'application/pdf', 1000)$$, 'E:P0001:upload_limit');
select t.x('M-function-22/AT: the limit is per person', 'tA',
  $$select * from public.prepare_upload('homework_pdf', t.id('hw_draft'), 'application/pdf', 1000)$$, '1');
select t.setup($$update private.rate_events set at = at - interval '22 hours' where user_id = t.id('tSci')$$);
select t.x('M-function-22/AT: a day later the old requests no longer count', 'tSci',
  $$select * from public.prepare_upload('homework_pdf', t.id('hw_limit'), 'application/pdf', 1000)$$, '1');

-- ===== M-function-53 count_file_check ===========================================================
select t.x('M-function-53/AT: a teacher may ask', 'tA', $$select public.count_file_check()$$, '1');
select t.x('M-function-53/OS: a student may ask', 's1', $$select public.count_file_check()$$, '1');
select t.xs('M-function-53/SU: someone who can''t act gets not_found', t.grp('SU'), $$select public.count_file_check()$$, 'E:P0001:not_found');
select t.x('M-function-53/AN: signed out gets 42501', 'anon', $$select public.count_file_check()$$, 'E:42501');
select t.step('s1', $$select public.count_file_check() from generate_series(1, 60)$$);
select t.x('M-function-53/OS: the 61st check within 10 minutes is rate_limited', 's1', $$select public.count_file_check()$$, 'E:P0001:rate_limited');
select t.x('M-function-53/XS: the limit is per person', 's2', $$select public.count_file_check()$$, '1');
select t.x('M-function-53/OS: it doesn''t use up the limit on uploads', 's1',
  $$select * from public.prepare_upload('submission_file', t.id('sub_s1_d'), 'application/pdf', 1000)$$, '1');
select t.setup($$update private.rate_events set at = at - interval '11 minutes' where user_id = t.id('s1')$$);
select t.x('M-function-53/OS: after 11 minutes the old checks no longer count', 's1', $$select public.count_file_check()$$, '1');

select * from finish();
rollback;
