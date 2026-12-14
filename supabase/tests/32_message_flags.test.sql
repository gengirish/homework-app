-- docs/rls-matrix.md section 4: message_flags (M-message_flags-01 to 06)
-- 2 fixture rows: m_flag (phone, not reviewed; sent by s1 to tA) and m_hidden (link, reviewed, outcome hidden; sent by s1).
begin;
\ir helpers.sqlinc
select * from no_plan();

-- 01 select: admin only, the pair through a function ----------------------------------------------------------
select t.x('M-message_flags-01/AD: admin reads both flags', 'adm', $$select 1 from public.message_flags where message_id::text like '7a700000%'$$, '2');
select t.x('M-message_flags-01/AT: the receiver reads none directly (and cannot find out the message was flagged)', 'tA',
  $$select 1 from public.message_flags where message_id::text like '7a700000%'$$, '0');
select t.x('M-message_flags-01/AT: not even by the message id', 'tA', $$select 1 from public.message_flags where message_id = t.id('m_flag')$$, '0');
select t.x('M-message_flags-01/OT: another teacher reads none', 'tB', $$select 1 from public.message_flags$$, '0');
select t.x('M-message_flags-01/OS: the sender reads none directly', 's1', $$select 1 from public.message_flags where message_id::text like '7a700000%'$$, '0');
select t.x('M-message_flags-01/XS: another student reads none', 's2', $$select 1 from public.message_flags$$, '0');
select t.xs('M-message_flags-01/SU: people who can''t act read none', t.grp('SU'), $$select 1 from public.message_flags$$, '0');
select t.x('M-message_flags-01/AN: refused', 'anon', $$select 1 from public.message_flags$$, 'E:42501');

-- 02 to 04: select is the only grant -----------------------------------------------------------------------------
select t.x('M-message_flags-02/AD: no insert', 'adm', $$insert into public.message_flags (message_id, reasons) values (t.id('m1'), array['phone'])$$, 'E:42501');
select t.x('M-message_flags-02/AT: no insert', 'tA', $$insert into public.message_flags (message_id, reasons) values (t.id('m1'), array['phone'])$$, 'E:42501');
select t.x('M-message_flags-02/OT: no insert', 'tB', $$insert into public.message_flags (message_id, reasons) values (t.id('m1'), array['phone'])$$, 'E:42501');
select t.x('M-message_flags-02/OS: no insert', 's1', $$insert into public.message_flags (message_id, reasons) values (t.id('m1'), array['phone'])$$, 'E:42501');
select t.x('M-message_flags-02/XS: no insert', 's2', $$insert into public.message_flags (message_id, reasons) values (t.id('m_s2'), array['phone'])$$, 'E:42501');
select t.xs('M-message_flags-02/SU: no insert', t.grp('SU'), $$insert into public.message_flags (message_id, reasons) values (t.id('m1'), array['phone'])$$, 'E:42501');
select t.x('M-message_flags-02/AN: no insert', 'anon', $$insert into public.message_flags (message_id, reasons) values (t.id('m1'), array['phone'])$$, 'E:42501');
select t.x('M-message_flags-03/AD: no direct update (review_flag and hide_message do it)', 'adm', $$update public.message_flags set reviewed_at = now() where message_id = t.id('m_flag')$$, 'E:42501');
select t.x('M-message_flags-03/AT: no update', 'tA', $$update public.message_flags set reviewed_at = now()$$, 'E:42501');
select t.x('M-message_flags-03/OT: no update', 'tB', $$update public.message_flags set reviewed_at = now()$$, 'E:42501');
select t.x('M-message_flags-03/OS: the sender cannot clear her own flag', 's1', $$update public.message_flags set outcome = 'cleared' where message_id = t.id('m_flag')$$, 'E:42501');
select t.x('M-message_flags-03/XS: no update', 's2', $$update public.message_flags set reviewed_at = now()$$, 'E:42501');
select t.xs('M-message_flags-03/SU: no update', t.grp('SU'), $$update public.message_flags set reviewed_at = now()$$, 'E:42501');
select t.x('M-message_flags-03/AN: no update', 'anon', $$update public.message_flags set reviewed_at = now()$$, 'E:42501');
select t.x('M-message_flags-04/AD: no delete', 'adm', $$delete from public.message_flags$$, 'E:42501');
select t.x('M-message_flags-04/AT: no delete', 'tA', $$delete from public.message_flags$$, 'E:42501');
select t.x('M-message_flags-04/OT: no delete', 'tB', $$delete from public.message_flags$$, 'E:42501');
select t.x('M-message_flags-04/OS: no delete', 's1', $$delete from public.message_flags where message_id = t.id('m_flag')$$, 'E:42501');
select t.x('M-message_flags-04/XS: no delete', 's2', $$delete from public.message_flags$$, 'E:42501');
select t.xs('M-message_flags-04/SU: no delete', t.grp('SU'), $$delete from public.message_flags$$, 'E:42501');
select t.x('M-message_flags-04/AN: no delete', 'anon', $$delete from public.message_flags$$, 'E:42501');

-- 05 only a trigger on messages creates rows ----------------------------------------------------------------------
select t.xe('M-message_flags-05/AT: the trigger creates the row when a teacher''s message holds a number', 'tA',
  $$insert into public.messages (id, conversation_id, body) values (t.id('m_f1'), t.id('c_open'), 'call 9876543210')$$,
  $$select count(*)::text from public.message_flags where message_id = t.id('m_f1')$$, null, '1|1');
select t.xe('M-message_flags-05/OS: ... and for a student''s message', 's1',
  $$insert into public.messages (id, conversation_id, body) values (t.id('m_f2'), t.id('c_open'), 'mail me: a.b@example.com')$$,
  $$select count(*)::text from public.message_flags where message_id = t.id('m_f2')$$, null, '1|1');
select t.xe('M-message_flags-05/AD: ... and for one inserted by the table owner', 'su',
  $$insert into public.messages (id, conversation_id, sender_id, body) values (t.id('m_f3'), t.id('c_open'), t.id('tA'), 'phone: +91 9876543210')$$,
  $$select count(*)::text from public.message_flags where message_id = t.id('m_f3')$$, null, '1|1');
select t.x('M-message_flags-05/OT: another teacher cannot make a flag by inserting a message', 'tB',
  $$insert into public.messages (id, conversation_id, body) values (gen_random_uuid(), t.id('c_open'), 'call 9876543210')$$, 'E:42501');
select t.x('M-message_flags-05/XS: another student cannot', 's2', $$insert into public.messages (id, conversation_id, body) values (gen_random_uuid(), t.id('c_open'), 'call 9876543210')$$, 'E:42501');
select t.xs('M-message_flags-05/SU: people who can''t act cannot', t.grp('SU'), $$insert into public.messages (id, conversation_id, body) values (gen_random_uuid(), t.id('c_su_stsusp'), 'call 9876543210')$$, 'E:42501');
select t.x('M-message_flags-05/AN: signed out cannot', 'anon', $$insert into public.message_flags (message_id, reasons) values (t.id('m1'), array['phone'])$$, 'E:42501');

-- 06 my_flagged_messages: the sender learns of her own flagged messages, the receiver learns nothing -----------------
select t.x('M-message_flags-06/OS: the sender gets the id of her own flagged message', 's1',
  $$select 1 from public.my_flagged_messages(t.id('c_open')) as f(id) where f.id = t.id('m_flag')$$, '1');
select t.x('M-message_flags-06/AT: the receiver gets no id for it', 'tA',
  $$select 1 from public.my_flagged_messages(t.id('c_open')) as f(id) where f.id = t.id('m_flag')$$, '0');
select t.x('M-message_flags-06/AT: and gets her own (none flagged) as an empty answer, not an error', 'tA',
  $$select 1 from public.my_flagged_messages(t.id('c_open')) as f(id)$$, '0');
select t.x('M-message_flags-06/AD: an admin is not in the chat: not_found', 'adm', $$select public.my_flagged_messages(t.id('c_open'))$$, 'E:P0001:not_found');
select t.x('M-message_flags-06/OT: another teacher: not_found', 'tB', $$select public.my_flagged_messages(t.id('c_open'))$$, 'E:P0001:not_found');
select t.x('M-message_flags-06/XS: another student: not_found', 's2', $$select public.my_flagged_messages(t.id('c_open'))$$, 'E:P0001:not_found');
select t.xs('M-message_flags-06/SU: people who can''t act: not_found', t.grp('SU'), $$select public.my_flagged_messages(t.id('c_open'))$$, 'E:P0001:not_found');
select t.x('M-message_flags-06/AN: signed out: 42501', 'anon', $$select public.my_flagged_messages(t.id('c_open'))$$, 'E:42501');
select t.x('M-message_flags-06/OT: a made-up conversation looks the same as a forbidden one', 'tB',
  $$select public.my_flagged_messages(gen_random_uuid())$$, 'E:P0001:not_found');

select * from finish();
rollback;
