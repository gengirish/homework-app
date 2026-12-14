-- docs/rls-matrix.md section 5: chat and upload functions (M-function-16 open_conversation, 17 removed_messages,
-- 18 my_flagged_messages, 22 prepare_upload).
-- Written from the matrix only. Roles: AD adm | AT tA | OT tB tSci tNone | OS s1 | XS s2 s3 | SU the nine | AN anon.
-- Fixture reminders: c_open (tA, s1) has messages m1 m2 m_flag m_att and hidden/erased ones m_hidden m_hatt m_erased; c_closed is closed;
-- c_s2 (tA, s2); c_sci (tSci, s1). m_flag and m_hidden are flagged messages of s1.
begin;
\ir helpers.sqlinc
select * from no_plan();

-- ===== M-function-16 open_conversation ==========================================================
select t.x('M-function-16/AT: returns the open conversation of the pair (tA, s1) and not the closed one', 'tA', $$select 1 where public.open_conversation(t.id('s1')) = t.id('c_open')$$, '1');
select t.x('M-function-16/OS: the student gets the same conversation', 's1', $$select 1 where public.open_conversation(t.id('tA')) = t.id('c_open')$$, '1');
select t.xe('M-function-16/AT: when there is one already, nothing is created', 'tA', $$select public.open_conversation(t.id('s1'))$$, null, t.snap('public.conversations'), '1|same');
select t.xe('M-function-16/AT: a pair with no conversation gets an empty one (tB, s1)', 'tB', $$select public.open_conversation(t.id('s1'))$$,
  $$select count(*)::text || '/' || count(*) filter (where closed_at is null)::text from public.conversations where teacher_id = t.id('tB') and student_id = t.id('s1')$$, null, '1|1/1');
select t.xe('M-function-16/OS: ... created by the student as well, the same row (s1 calls with tB)', 's1', $$select public.open_conversation(t.id('tB'))$$,
  $$select count(*)::text from public.conversations where teacher_id = t.id('tB') and student_id = t.id('s1')$$, null, '1|1');
select t.xe('M-function-16/AT: the new conversation has no messages', 'tB', $$select public.open_conversation(t.id('s1'))$$,
  $$select count(*)::text from public.messages m join public.conversations c on c.id = m.conversation_id where c.teacher_id = t.id('tB') and c.student_id = t.id('s1')$$, null, '1|0');
select t.x('M-function-16/AT: a second call returns the same id', 'tB', $$select 1 where public.open_conversation(t.id('s1')) = public.open_conversation(t.id('s1'))$$, '1');
select t.x('M-function-16/AT: a pair with a suspended student is allowed (tA, st_susp: an open chat exists)', 'tA', $$select 1 where public.open_conversation(t.id('st_susp')) = t.id('c_su_stsusp')$$, '1');
select t.xaud('M-function-16/AT: creating one is not an audit event, but the call must not fail (tB, s1)', 'tB', $$select public.open_conversation(t.id('s1'))$$, 'nothing-to-find', '1|false');
-- never reopens a closed one: tB and s2 have only a closed conversation
select t.setup($$insert into public.conversations (id, teacher_id, student_id, last_message_at, closed_at) values (t.id('c_x_closed'), t.id('tB'), t.id('s2'), now() - interval '5 days', now() - interval '1 day')$$);
select t.x('M-function-16/AT: when the only conversation is closed it returns a different, new one (never the closed one)', 'tB',
  $$select 1 where public.open_conversation(t.id('s2')) <> t.id('c_x_closed')$$, '1');
select t.xe('M-function-16/AT: ... and the closed one stays closed', 'tB', $$select public.open_conversation(t.id('s2'))$$,
  $$select (closed_at is not null)::text from public.conversations where id = t.id('c_x_closed')$$, null, '1|true');
select t.xe('M-function-16/AT: ... and exactly one open conversation exists for the pair afterwards (M-conversations-11), plus the closed one', 'tB', $$select public.open_conversation(t.id('s2'))$$,
  $$select count(*) filter (where closed_at is null)::text || '/' || count(*) filter (where closed_at is not null)::text from public.conversations where teacher_id = t.id('tB') and student_id = t.id('s2')$$, null, '1|1/1');
select t.x('M-function-16/AT: the new one is empty and a second call returns it again', 'tB',
  $$select 1 where public.open_conversation(t.id('s2')) = public.open_conversation(t.id('s2'))$$, '1');
-- the pair must exist
select t.x('M-function-16/AT: not_found for a student she doesn''t teach (s3 is in SB)', 'tA', $$select public.open_conversation(t.id('s3'))$$, 'E:P0001:not_found');
select t.x('M-function-16/AT: not_found for a student who is deactivated', 'tA', $$select public.open_conversation(t.id('st_deact'))$$, 'E:P0001:not_found');
select t.x('M-function-16/AT: not_found for another teacher', 'tA', $$select public.open_conversation(t.id('tB'))$$, 'E:P0001:not_found');
select t.x('M-function-16/AT: not_found for an admin', 'tA', $$select public.open_conversation(t.id('adm'))$$, 'E:P0001:not_found');
select t.x('M-function-16/AT: not_found for herself', 'tA', $$select public.open_conversation(t.id('tA'))$$, 'E:P0001:not_found');
select t.x('M-function-16/AT: not_found for someone who doesn''t exist', 'tA', $$select public.open_conversation(gen_random_uuid())$$, 'E:P0001:not_found');
select t.x('M-function-16/OS: not_found for a teacher who doesn''t teach her (tNone)', 's1', $$select public.open_conversation(t.id('tNone'))$$, 'E:P0001:not_found');
select t.x('M-function-16/OS: not_found for a teacher who is suspended (t_susp teaches s2 but is not active)', 's2', $$select public.open_conversation(t.id('t_susp'))$$, 'E:P0001:not_found');
select t.x('M-function-16/XS: not_found for another student', 's1', $$select public.open_conversation(t.id('s2'))$$, 'E:P0001:not_found');
select t.x('M-function-16/OS: not_found for an admin', 's1', $$select public.open_conversation(t.id('adm'))$$, 'E:P0001:not_found');
select t.x('M-function-16/OS: not_found for the teacher of a student who moved to another teacher (s6 and tA)', 's6', $$select public.open_conversation(t.id('tA'))$$, 'E:P0001:not_found');
select t.x('M-function-16/AD: the admin can''t open a conversation with a student', 'adm', $$select public.open_conversation(t.id('s1'))$$, 'E:P0001:not_found');
select t.x('M-function-16/AD: ... nor with a teacher', 'adm', $$select public.open_conversation(t.id('tA'))$$, 'E:P0001:not_found');
select t.x('M-function-16/OT: tB, who teaches no one in SB, can''t open one with s3', 'tB', $$select public.open_conversation(t.id('s3'))$$, 'E:P0001:not_found');
select t.x('M-function-16/OT: tSci can''t open one with s3', 'tSci', $$select public.open_conversation(t.id('s3'))$$, 'E:P0001:not_found');
select t.x('M-function-16/OT: tNone, who teaches only SB, can''t open one with s1', 'tNone', $$select public.open_conversation(t.id('s1'))$$, 'E:P0001:not_found');
select t.xs('M-function-16/XS: students who aren''t taught by tNew can''t open one with her', array['s2','s3'], $$select public.open_conversation(t.id('tNew'))$$, 'E:P0001:not_found');
select t.xs('M-function-16/SU: administrators who can''t act', t.grp('SU_adm'), $$select public.open_conversation(t.id('s1'))$$, 'E:P0001:not_found');
select t.xs('M-function-16/SU: teachers who can''t act, with a student they have assigned', t.grp('SU_t'), $$select public.open_conversation(t.id('s2'))$$, 'E:P0001:not_found');
select t.xs('M-function-16/SU: students who can''t act, with a teacher who teaches them', t.grp('SU_st'), $$select public.open_conversation(t.id('tA'))$$, 'E:P0001:not_found');
select t.x('M-function-16/AN: signed out gets 42501', 'anon', $$select public.open_conversation(t.id('s1'))$$, 'E:42501');

-- ===== M-function-17 removed_messages ===========================================================
select t.x('M-function-17/AT: gives the three hidden or erased messages of the chat (m_hidden, m_hatt, m_erased)', 'tA', $$select * from public.removed_messages(t.id('c_open'))$$, '3');
select t.x('M-function-17/OS: the student gets the same three', 's1', $$select * from public.removed_messages(t.id('c_open'))$$, '3');
select t.x('M-function-17/OS: they are exactly those three', 's1',
  $$select 1 from public.removed_messages(t.id('c_open')) r where r.id in (t.id('m_hidden'), t.id('m_hatt'), t.id('m_erased'))$$, '3');
select t.x('M-function-17/AT: only id, sender and time come back (no text, attachment, reason or admin)', 'tA',
  $$select 1 from (select jsonb_object_keys(to_jsonb(r)) k from public.removed_messages(t.id('c_open')) r) z where k not in ('id','sender_id','created_at')$$, '0');
select t.x('M-function-17/AT: the sender is right (the hidden message came from s1)', 'tA',
  $$select 1 from public.removed_messages(t.id('c_open')) r where r.id = t.id('m_hidden') and r.sender_id = t.id('s1')$$, '1');
select t.x('M-function-17/AT: visible messages aren''t listed', 'tA', $$select 1 from public.removed_messages(t.id('c_open')) r where r.id in (t.id('m1'), t.id('m2'), t.id('m_flag'))$$, '0');
select t.x('M-function-17/AT: another chat of hers lists only its own removed messages (c_s2 has none)', 'tA', $$select * from public.removed_messages(t.id('c_s2'))$$, '0');
select * from t.deny('M-function-17', $$select * from public.removed_messages(t.id('c_open'))$$, 'AD OT XS SU AN');
select t.x('M-function-17/OT: a teacher of the same student in another chat (tSci) can''t use tA''s chat', 'tSci', $$select * from public.removed_messages(t.id('c_open'))$$, 'E:P0001:not_found');
select t.x('M-function-17/AT: a closed conversation gives not_found even to its own people (c_closed)', 'tA', $$select * from public.removed_messages(t.id('c_closed'))$$, 'E:P0001:not_found');
select t.x('M-function-17/OS: ... also to the student', 's1', $$select * from public.removed_messages(t.id('c_closed'))$$, 'E:P0001:not_found');
select t.x('M-function-17/AT: a conversation that doesn''t exist gives the same answer', 'tA', $$select * from public.removed_messages(gen_random_uuid())$$, 'E:P0001:not_found');
select t.x('M-function-17/SU: a suspended teacher can''t read the list of her own chat (c_su_ttemp is the temp teacher''s)', 't_temp', $$select * from public.removed_messages(t.id('c_su_ttemp'))$$, 'E:P0001:not_found');
select t.x('M-function-17/SU: nor can a suspended student (st_susp)', 'st_susp', $$select * from public.removed_messages(t.id('c_su_stsusp'))$$, 'E:P0001:not_found');

-- ===== M-function-18 my_flagged_messages ========================================================
select t.x('M-function-18/OS: the sender gets the ids of her own flagged messages (m_flag)', 's1', $$select 1 from public.my_flagged_messages(t.id('c_open')) f(id) where f.id = t.id('m_flag')$$, '1');
select t.x('M-function-18/OS: only ids come back, and only hers (her flagged messages are m_flag and m_hidden)', 's1',
  $$select 1 from public.my_flagged_messages(t.id('c_open')) f(id) where f.id not in (t.id('m_flag'), t.id('m_hidden'))$$, '0');
select t.x('M-function-18/AT: the receiver gets nothing about the other person''s flagged message (M-message_flags-06)', 'tA', $$select * from public.my_flagged_messages(t.id('c_open'))$$, '0');
select t.setup($$insert into public.messages (id, conversation_id, sender_id, body) values (t.id('m_tA_flag'), t.id('c_open'), t.id('tA'), 'ring me on 9812345678')$$);
select t.setup($$insert into public.message_flags (message_id, reasons) values (t.id('m_tA_flag'), array['phone'])$$);
select t.x('M-function-18/AT: a teacher gets the ids of her own flagged messages', 'tA', $$select 1 from public.my_flagged_messages(t.id('c_open')) f(id) where f.id = t.id('m_tA_flag')$$, '1');
select t.x('M-function-18/OS: ... and the student doesn''t see that it was flagged', 's1', $$select 1 from public.my_flagged_messages(t.id('c_open')) f(id) where f.id = t.id('m_tA_flag')$$, '0');
select * from t.deny('M-function-18', $$select * from public.my_flagged_messages(t.id('c_open'))$$, 'AD OT XS SU AN');
select t.x('M-function-18/AT: a closed conversation gives not_found (c_closed)', 'tA', $$select * from public.my_flagged_messages(t.id('c_closed'))$$, 'E:P0001:not_found');
select t.x('M-function-18/OS: ... also for the student', 's1', $$select * from public.my_flagged_messages(t.id('c_closed'))$$, 'E:P0001:not_found');
select t.x('M-function-18/AT: a conversation that doesn''t exist gives the same answer', 'tA', $$select * from public.my_flagged_messages(gen_random_uuid())$$, 'E:P0001:not_found');
select t.x('M-function-18/SU: nor a suspended student in her own chat', 'st_susp', $$select * from public.my_flagged_messages(t.id('c_su_stsusp'))$$, 'E:P0001:not_found');

-- ===== M-function-22 prepare_upload =============================================================
-- hw_draft is tA's own draft; sub_s1_d is s1's own draft; c_open is the chat of tA and s1
select t.x('M-function-22/AT: a homework PDF for her own draft gives the bucket and a new path', 'tA',
  $$select 1 from public.prepare_upload('homework_pdf', t.id('hw_draft'), 'application/pdf', 1000) r where r.bucket = 'homework-pdfs'$$, '1');
select t.x('M-function-22/AT: the path is {homework_id}/{uuid}.pdf, chosen by the database', 'tA',
  $$select 1 from public.prepare_upload('homework_pdf', t.id('hw_draft'), 'application/pdf', 1000) r where r.path ~ ('^' || t.id('hw_draft') || '/[0-9a-f-]{36}\.pdf$')$$, '1');
select t.x('M-function-22/AT: two calls give two different paths', 'tA',
  $$select 1 where (select path from public.prepare_upload('homework_pdf', t.id('hw_draft'), 'application/pdf', 1000)) <> (select path from public.prepare_upload('homework_pdf', t.id('hw_draft'), 'application/pdf', 1000))$$, '1');
select t.x('M-function-22/OS: a submission file for her own draft gives the bucket and a path in the submission''s folder', 's1',
  $$select 1 from public.prepare_upload('submission_file', t.id('sub_s1_d'), 'application/pdf', 1000) r where r.bucket = 'submission-files'
      and r.path ~ ('^' || t.id('hw_pub2') || '/' || t.id('s1') || '/1/[0-9a-f-]{36}\.pdf$')$$, '1');
select t.x('M-function-22/OS: a PNG gets the extension png', 's1',
  $$select 1 from public.prepare_upload('submission_file', t.id('sub_s1_d'), 'image/png', 1000) r where r.path ~ '\.png$'$$, '1');
select t.x('M-function-22/AT: a chat attachment gives the bucket and a path in the conversation''s folder', 'tA',
  $$select 1 from public.prepare_upload('chat_attachment', t.id('c_open'), 'application/pdf', 1000) r where r.bucket = 'chat-attachments' and r.path ~ ('^' || t.id('c_open') || '/[0-9a-f-]{36}\.pdf$')$$, '1');
select t.x('M-function-22/OS: the student can upload to the same chat', 's1', $$select * from public.prepare_upload('chat_attachment', t.id('c_open'), 'image/jpeg', 1000)$$, '1');
-- state
select t.x('M-function-22/AT: wrong_state for a homework PDF once the homework is published', 'tA', $$select * from public.prepare_upload('homework_pdf', t.id('hw_pub'), 'application/pdf', 1000)$$, 'E:P0001:wrong_state');
select t.x('M-function-22/OS: wrong_state for a file on a submitted version (sub_s1_v2)', 's1', $$select * from public.prepare_upload('submission_file', t.id('sub_s1_v2'), 'application/pdf', 1000)$$, 'E:P0001:wrong_state');
select t.x('M-function-22/OS: wrong_state for a file on version 1 after the return (sub_s1_v1)', 's1', $$select * from public.prepare_upload('submission_file', t.id('sub_s1_v1'), 'application/pdf', 1000)$$, 'E:P0001:wrong_state');
-- type and size
select t.x('M-function-22/AT: file_type for a homework file that isn''t a PDF (PNG)', 'tA', $$select * from public.prepare_upload('homework_pdf', t.id('hw_draft'), 'image/png', 1000)$$, 'E:P0001:file_type');
select t.x('M-function-22/OS: file_type for a type that isn''t allowed (zip)', 's1', $$select * from public.prepare_upload('submission_file', t.id('sub_s1_d'), 'application/zip', 1000)$$, 'E:P0001:file_type');
select t.x('M-function-22/AT: file_type for a chat file that isn''t allowed (exe)', 'tA', $$select * from public.prepare_upload('chat_attachment', t.id('c_open'), 'application/x-msdownload', 1000)$$, 'E:P0001:file_type');
select t.x('M-function-22/OS: file_too_large above the limit in settings (10 MB; 11 MB sent)', 's1', $$select * from public.prepare_upload('submission_file', t.id('sub_s1_d'), 'application/pdf', 11534336)$$, 'E:P0001:file_too_large');
select t.x('M-function-22/AT: file_too_large for a homework PDF above the limit', 'tA', $$select * from public.prepare_upload('homework_pdf', t.id('hw_draft'), 'application/pdf', 11534336)$$, 'E:P0001:file_too_large');
select t.x('M-function-22/OS: a file of 1 MB is fine', 's1', $$select * from public.prepare_upload('submission_file', t.id('sub_s1_d'), 'application/pdf', 1048576)$$, '1');
select t.setup($$update public.settings set max_file_mb = 1$$);
select t.x('M-function-22/OS: the limit follows the settings (1 MB: 2 MB is too large)', 's1', $$select * from public.prepare_upload('submission_file', t.id('sub_s1_d'), 'application/pdf', 2097152)$$, 'E:P0001:file_too_large');
select t.setup($$update public.settings set max_file_mb = 10$$);
-- number of files
select t.setup($$update public.settings set max_files_per_version = 2$$);
select t.x('M-function-22/OS: too_many_files when the draft already has as many files as allowed (sub_s1_d has 2, limit 2)', 's1', $$select * from public.prepare_upload('submission_file', t.id('sub_s1_d'), 'application/pdf', 1000)$$, 'E:P0001:too_many_files');
select t.setup($$update public.settings set max_files_per_version = 3$$);
select t.x('M-function-22/OS: one more is allowed with limit 3', 's1', $$select * from public.prepare_upload('submission_file', t.id('sub_s1_d'), 'application/pdf', 1000)$$, '1');
select t.setup($$update public.settings set max_files_per_version = 10$$);
-- not allowed
select * from t.deny('M-function-22', $$select * from public.prepare_upload('homework_pdf', t.id('hw_draft'), 'application/pdf', 1000)$$, 'AD OT OS XS SU AN');
select t.x('M-function-22/OT: the other teacher of the same subject (tB) can''t upload to tA''s draft', 'tB', $$select * from public.prepare_upload('homework_pdf', t.id('hw_draft'), 'application/pdf', 1000)$$, 'E:P0001:not_found');
select t.x('M-function-22/OT: a responsible teacher who isn''t the author (tNew, hw_pub) gets not_found', 'tNew', $$select * from public.prepare_upload('homework_pdf', t.id('hw_pub'), 'application/pdf', 1000)$$, 'E:P0001:not_found');
select t.x('M-function-22/AT: the teacher can''t upload to a student''s submission', 'tA', $$select * from public.prepare_upload('submission_file', t.id('sub_s1_d'), 'application/pdf', 1000)$$, 'E:P0001:not_found');
select t.x('M-function-22/XS: another student can''t upload to s1''s draft', 's2', $$select * from public.prepare_upload('submission_file', t.id('sub_s1_d'), 'application/pdf', 1000)$$, 'E:P0001:not_found');
select t.x('M-function-22/OS: a student can''t upload a homework PDF', 's1', $$select * from public.prepare_upload('homework_pdf', t.id('hw_draft'), 'application/pdf', 1000)$$, 'E:P0001:not_found');
select t.x('M-function-22/AD: the admin can''t upload a submission file', 'adm', $$select * from public.prepare_upload('submission_file', t.id('sub_s1_d'), 'application/pdf', 1000)$$, 'E:P0001:not_found');
select t.x('M-function-22/AD: the admin can''t upload to a chat', 'adm', $$select * from public.prepare_upload('chat_attachment', t.id('c_open'), 'application/pdf', 1000)$$, 'E:P0001:not_found');
select t.x('M-function-22/OT: another teacher can''t upload to a chat of colleagues', 'tB', $$select * from public.prepare_upload('chat_attachment', t.id('c_open'), 'application/pdf', 1000)$$, 'E:P0001:not_found');
select t.x('M-function-22/XS: another student can''t upload to s1''s chat', 's2', $$select * from public.prepare_upload('chat_attachment', t.id('c_open'), 'application/pdf', 1000)$$, 'E:P0001:not_found');
select t.x('M-function-22/AT: not_found for a closed conversation (c_closed)', 'tA', $$select * from public.prepare_upload('chat_attachment', t.id('c_closed'), 'application/pdf', 1000)$$, 'E:P0001:not_found');
select t.x('M-function-22/OS: not_found for a closed conversation, student side', 's1', $$select * from public.prepare_upload('chat_attachment', t.id('c_closed'), 'application/pdf', 1000)$$, 'E:P0001:not_found');
select t.x('M-function-22/AT: not_found for a parent that doesn''t exist', 'tA', $$select * from public.prepare_upload('homework_pdf', gen_random_uuid(), 'application/pdf', 1000)$$, 'E:P0001:not_found');
select t.x('M-function-22/SU: a suspended teacher can''t upload to her own draft', 't_susp', $$select * from public.prepare_upload('homework_pdf', t.id('hw_susp'), 'application/pdf', 1000)$$, 'E:P0001:not_found');
select t.x('M-function-22/SU: a deactivated teacher can''t', 't_deact', $$select * from public.prepare_upload('homework_pdf', t.id('hw_deact'), 'application/pdf', 1000)$$, 'E:P0001:not_found');
select t.x('M-function-22/SU: a teacher on a temporary password can''t', 't_temp', $$select * from public.prepare_upload('homework_pdf', t.id('hw_temp'), 'application/pdf', 1000)$$, 'E:P0001:not_found');
select t.x('M-function-22/SU: a suspended student can''t upload to her own draft', 'st_susp', $$select * from public.prepare_upload('submission_file', t.id('sub_susp'), 'application/pdf', 1000)$$, 'E:P0001:not_found');
select t.x('M-function-22/SU: a deactivated student can''t', 'st_deact', $$select * from public.prepare_upload('submission_file', t.id('sub_deact'), 'application/pdf', 1000)$$, 'E:P0001:not_found');
select t.x('M-function-22/SU: a student on a temporary password can''t', 'st_temp', $$select * from public.prepare_upload('submission_file', t.id('sub_temp'), 'application/pdf', 1000)$$, 'E:P0001:not_found');
select t.x('M-function-22/AN: signed out gets 42501', 'anon', $$select * from public.prepare_upload('chat_attachment', t.id('c_open'), 'application/pdf', 1000)$$, 'E:42501');
-- rate limit: 60 in 10 minutes
select t.step('tA', $$select public.prepare_upload('chat_attachment', t.id('c_open'), 'application/pdf', 1000) from generate_series(1, 60)$$);
select t.x('M-function-22/AT: the 61st request within 10 minutes is rate_limited', 'tA', $$select * from public.prepare_upload('chat_attachment', t.id('c_open'), 'application/pdf', 1000)$$, 'E:P0001:rate_limited');
select t.x('M-function-22/AT: ... also for another kind of upload', 'tA', $$select * from public.prepare_upload('homework_pdf', t.id('hw_draft'), 'application/pdf', 1000)$$, 'E:P0001:rate_limited');
select t.x('M-function-22/OS: the limit is per person: the student of the same chat is not limited', 's1', $$select * from public.prepare_upload('chat_attachment', t.id('c_open'), 'application/pdf', 1000)$$, '1');
select t.x('M-function-22/AT: ... and for a different chat of hers', 'tA', $$select * from public.prepare_upload('chat_attachment', t.id('c_s2'), 'application/pdf', 1000)$$, 'E:P0001:rate_limited');
select t.setup($$update private.rate_events set at = at - interval '11 minutes' where user_id = t.id('tA')$$);
select t.x('M-function-22/AT: after 11 minutes the old requests no longer count', 'tA', $$select * from public.prepare_upload('chat_attachment', t.id('c_open'), 'application/pdf', 1000)$$, '1');

select * from finish();
rollback;
