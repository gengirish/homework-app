-- docs/rls-matrix.md section 4: messages (M-messages-01 to 09)
-- 10 fixture rows. In c_open (tA,s1): m1 (s1) m2 (tA) m_flag (s1, holds a phone number) m_att (s1, attachment) are visible;
-- m_hidden and m_hatt (hidden by an admin) and m_erased (tA, erased) are not. m_closed is in the closed chat,
-- m_s2 in c_s2 (tA,s2), m_sci in c_sci (tSci,s1).
begin;
\ir helpers.sqlinc
select * from no_plan();

-- 01 select -------------------------------------------------------------------------------------------
select t.x('M-messages-01/AD: admin reads all ten, hidden, erased and closed-chat ones included', 'adm',
  $$select 1 from public.messages where id::text like '7a700000%'$$, '10');
select t.x('M-messages-01/AT: tA reads four of the seven messages in her open chat with s1', 'tA',
  $$select 1 from public.messages where conversation_id = t.id('c_open')$$, '4');
select t.x('M-messages-01/AT: tA reads, over all her chats, those four plus the one with s2', 'tA',
  $$select 1 from public.messages where id::text like '7a700000%'$$, '5');
select t.x('M-messages-01/AT: she does not read a hidden message, even one she was told of (M-hidden-01)', 'tA',
  $$select 1 from public.messages where id in (t.id('m_hidden'), t.id('m_hatt'))$$, '0');
select t.x('M-messages-01/AT: nor an erased one, though she sent it', 'tA', $$select 1 from public.messages where id = t.id('m_erased')$$, '0');
select t.x('M-messages-01/AT: nor one in the closed chat', 'tA', $$select 1 from public.messages where id = t.id('m_closed')$$, '0');
select t.x('M-messages-01/AT: nor by a text filter on the hidden body', 'tA', $$select 1 from public.messages where body like '%secret%'$$, '0');
select t.x('M-messages-01/AT: tSci reads her chat''s message', 'tSci', $$select 1 from public.messages where id::text like '7a700000%'$$, '1');
select t.xs('M-messages-01/OT: other teachers read none', array['tB','tNone'], $$select 1 from public.messages where id::text like '7a700000%'$$, '0');
select t.x('M-messages-01/OT: tA does not read the message in tSci''s chat with her own student', 'tA', $$select 1 from public.messages where id = t.id('m_sci')$$, '0');
select t.x('M-messages-01/OT: the new teacher reads nothing of the old teacher''s chats', 'tNew', $$select 1 from public.messages where id::text like '7a700000%'$$, '0');
select t.x('M-messages-01/OS: s1 reads the same four in c_open', 's1', $$select 1 from public.messages where conversation_id = t.id('c_open')$$, '4');
select t.x('M-messages-01/OS: ... and the one in tSci''s chat, five in all', 's1', $$select 1 from public.messages where id::text like '7a700000%'$$, '5');
select t.x('M-messages-01/OS: the sender of a hidden message does not read it either (M-hidden-01)', 's1', $$select 1 from public.messages where id in (t.id('m_hidden'), t.id('m_hatt'))$$, '0');
select t.x('M-messages-01/OS: ... nor by filtering on its body', 's1', $$select 1 from public.messages where body like '%hidden%'$$, '0');
select t.x('M-messages-01/OS: nor her messages in the closed chat', 's1', $$select 1 from public.messages where id = t.id('m_closed')$$, '0');
select t.x('M-messages-01/XS: s2 reads only the one message of her own chat', 's2', $$select 1 from public.messages where id::text like '7a700000%'$$, '1');
select t.x('M-messages-01/XS: s2 does not read s1''s chat', 's2', $$select 1 from public.messages where conversation_id = t.id('c_open')$$, '0');
select t.x('M-messages-01/XS: s3 reads none', 's3', $$select 1 from public.messages where id::text like '7a700000%'$$, '0');
select t.xs('M-messages-01/SU: people who can''t act read none', t.grp('SU'), $$select 1 from public.messages where id::text like '7a700000%'$$, '0');
select t.x('M-messages-01/AN: refused', 'anon', $$select 1 from public.messages$$, 'E:42501');

-- 02 insert -------------------------------------------------------------------------------------------
select t.xe('M-messages-02/AT: the teacher writes in her open chat', 'tA',
  $$insert into public.messages (id, conversation_id, body) values (gen_random_uuid(), t.id('c_open'), 'tap-written')$$,
  $$select (sender_id = t.id('tA'))::text from public.messages where body = 'tap-written'$$, null, '1|true');
select t.xe('M-messages-02/OS: the student writes in hers', 's1',
  $$insert into public.messages (id, conversation_id, body) values (gen_random_uuid(), t.id('c_open'), 'tap-written')$$,
  $$select (sender_id = t.id('s1'))::text from public.messages where body = 'tap-written'$$, null, '1|true');
select t.x('M-messages-02/AT: not in a chat of someone else''s student (c_sci)', 'tA',
  $$insert into public.messages (id, conversation_id, body) values (gen_random_uuid(), t.id('c_sci'), 'x')$$, 'E:42501');
select t.x('M-messages-02/AT: not in the closed chat', 'tA',
  $$insert into public.messages (id, conversation_id, body) values (gen_random_uuid(), t.id('c_closed'), 'x')$$, 'E:42501');
select t.x('M-messages-02/AT: not in a chat with a deactivated student', 'tA',
  $$insert into public.messages (id, conversation_id, body) values (gen_random_uuid(), t.id('c_su_stdeact'), 'x')$$, 'E:42501');
select t.x('M-messages-02/AT: allowed with a suspended student (M-seen-suspended-04)', 'tA',
  $$insert into public.messages (id, conversation_id, body) values (gen_random_uuid(), t.id('c_su_stsusp'), 'x')$$, '1');
select t.x('M-messages-02/AT: allowed with a temp-password student (M-temp-password-09)', 'tA',
  $$insert into public.messages (id, conversation_id, body) values (gen_random_uuid(), t.id('c_su_sttemp'), 'x')$$, '1');
select t.x('M-messages-02/AT: as someone else (sender_id) is refused', 'tA',
  $$insert into public.messages (id, conversation_id, body, sender_id) values (gen_random_uuid(), t.id('c_open'), 'x', t.id('s1'))$$, 'E:42501');
select t.x('M-messages-02/AT: an attachment path is refused (send_attachment does that)', 'tA',
  $$insert into public.messages (id, conversation_id, body, attachment_path, attachment_mime, attachment_size) values (gen_random_uuid(), t.id('c_open'), 'x', 'a/b.pdf', 'application/pdf', 5)$$, 'E:42501');
select t.x('M-messages-02/AT: a hidden_at is refused', 'tA',
  $$insert into public.messages (id, conversation_id, body, hidden_at) values (gen_random_uuid(), t.id('c_open'), 'x', now())$$, 'E:42501');
select t.x('M-messages-02/AT: a body over 2000 characters breaks the check: 23514 (M-refusal-12)', 'tA',
  $$insert into public.messages (id, conversation_id, body) values (gen_random_uuid(), t.id('c_open'), repeat('x', 2001))$$, 'E:23514');
select t.x('M-messages-02/AD: an admin cannot write in a chat', 'adm',
  $$insert into public.messages (id, conversation_id, body) values (gen_random_uuid(), t.id('c_open'), 'x')$$, 'E:42501');
select t.x('M-messages-02/OT: tB cannot write in tA''s chat', 'tB',
  $$insert into public.messages (id, conversation_id, body) values (gen_random_uuid(), t.id('c_open'), 'x')$$, 'E:42501');
select t.x('M-messages-02/OT: tNone cannot', 'tNone',
  $$insert into public.messages (id, conversation_id, body) values (gen_random_uuid(), t.id('c_open'), 'x')$$, 'E:42501');
select t.x('M-messages-02/OT: the old teacher cannot write in the new teacher''s chat with s6', 'tA',
  $$insert into public.messages (id, conversation_id, body) values (gen_random_uuid(), t.id('c_s6'), 'x')$$, 'E:42501');
select t.x('M-messages-02/OS: the student cannot write in the closed chat', 's1',
  $$insert into public.messages (id, conversation_id, body) values (gen_random_uuid(), t.id('c_closed'), 'x')$$, 'E:42501');
select t.x('M-messages-02/XS: another student cannot write in s1''s chat', 's2',
  $$insert into public.messages (id, conversation_id, body) values (gen_random_uuid(), t.id('c_open'), 'x')$$, 'E:42501');
select t.xs('M-messages-02/SU: people who can''t act cannot write, in their own chats either', t.grp('SU'),
  $$insert into public.messages (id, conversation_id, body) values (gen_random_uuid(), t.id('c_su_tsusp'), 'x'), (gen_random_uuid(), t.id('c_su_stsusp'), 'x'), (gen_random_uuid(), t.id('c_su_ttemp'), 'x'), (gen_random_uuid(), t.id('c_su_sttemp'), 'x')$$, 'E:42501');
select t.x('M-messages-02/AN: refused', 'anon', $$insert into public.messages (id, conversation_id, body) values (gen_random_uuid(), t.id('c_open'), 'x')$$, 'E:42501');
select t.x('M-messages-02/XS: a reused id of a message in another chat gives 23505 with its own id only (M-leak-09)', 's2',
  $$insert into public.messages (id, conversation_id, body) values (t.id('m1'), t.id('c_s2'), 'x')$$, 'E:23505');

-- 03 update: nobody directly ---------------------------------------------------------------------------------
select t.x('M-messages-03/AD: an admin cannot update directly (hide_message and erase_content do)', 'adm', $$update public.messages set hidden_at = now() where id = t.id('m1')$$, 'E:42501');
select t.x('M-messages-03/AT: the sender cannot edit her message', 'tA', $$update public.messages set body = 'edited' where id = t.id('m2')$$, 'E:42501');
select t.x('M-messages-03/OT: no update', 'tB', $$update public.messages set body = 'edited'$$, 'E:42501');
select t.x('M-messages-03/OS: the sender cannot edit his own', 's1', $$update public.messages set body = 'edited' where id = t.id('m1')$$, 'E:42501');
select t.x('M-messages-03/XS: no update', 's2', $$update public.messages set body = 'edited'$$, 'E:42501');
select t.xs('M-messages-03/SU: no update', t.grp('SU'), $$update public.messages set body = 'edited'$$, 'E:42501');
select t.x('M-messages-03/AN: no update', 'anon', $$update public.messages set body = 'edited'$$, 'E:42501');

-- 04 delete: nobody -------------------------------------------------------------------------------------------
select t.x('M-messages-04/AD: no delete', 'adm', $$delete from public.messages where id = t.id('m_hidden')$$, 'E:42501');
select t.x('M-messages-04/AT: the sender cannot delete', 'tA', $$delete from public.messages where id = t.id('m2')$$, 'E:42501');
select t.x('M-messages-04/OT: no delete', 'tB', $$delete from public.messages$$, 'E:42501');
select t.x('M-messages-04/OS: no delete', 's1', $$delete from public.messages where id = t.id('m1')$$, 'E:42501');
select t.x('M-messages-04/XS: no delete', 's2', $$delete from public.messages$$, 'E:42501');
select t.xs('M-messages-04/SU: no delete', t.grp('SU'), $$delete from public.messages$$, 'E:42501');
select t.x('M-messages-04/AN: no delete', 'anon', $$delete from public.messages$$, 'E:42501');

-- 05 sender_id and created_at from the database; attachments only through send_attachment ------------------
select t.xe('M-messages-05/AT: created_at is the database clock', 'tA',
  $$insert into public.messages (id, conversation_id, body) values (gen_random_uuid(), t.id('c_open'), 'tap-clock')$$,
  $$select (created_at >= now() - interval '1 minute' and created_at <= clock_timestamp())::text from public.messages where body = 'tap-clock'$$, null, '1|true');
select t.x('M-messages-05/AT: created_at cannot be supplied', 'tA',
  $$insert into public.messages (id, conversation_id, body, created_at) values (gen_random_uuid(), t.id('c_open'), 'x', now() - interval '3 days')$$, 'E:42501');
select t.x('M-messages-05/OS: sender_id cannot be supplied', 's1',
  $$insert into public.messages (id, conversation_id, body, sender_id) values (gen_random_uuid(), t.id('c_open'), 'x', t.id('tA'))$$, 'E:42501');
select t.x('M-messages-05/OS: an attachment cannot be inserted directly', 's1',
  $$insert into public.messages (id, conversation_id, attachment_path, attachment_mime, attachment_size) values (gen_random_uuid(), t.id('c_open'), 'a/b.pdf', 'application/pdf', 5)$$, 'E:42501');
select t.x('M-messages-05/AD: nor by an admin', 'adm', $$insert into public.messages (id, conversation_id, sender_id, body) values (gen_random_uuid(), t.id('c_open'), %me%, 'x')$$, 'E:42501');
select t.x('M-messages-05/OT: nor by another teacher', 'tB', $$insert into public.messages (id, conversation_id, sender_id, body) values (gen_random_uuid(), t.id('c_open'), %me%, 'x')$$, 'E:42501');
select t.x('M-messages-05/XS: nor by another student', 's2', $$insert into public.messages (id, conversation_id, sender_id, body) values (gen_random_uuid(), t.id('c_open'), %me%, 'x')$$, 'E:42501');
select t.xs('M-messages-05/SU: nor by people who can''t act', t.grp('SU'), $$insert into public.messages (id, conversation_id, sender_id, body) values (gen_random_uuid(), t.id('c_su_stsusp'), %me%, 'x')$$, 'E:42501');
select t.x('M-messages-05/AN: refused', 'anon', $$insert into public.messages (id, conversation_id, body) values (gen_random_uuid(), t.id('c_open'), 'x')$$, 'E:42501');

-- 06 hidden or erased messages return no row ------------------------------------------------------------------
select t.x('M-messages-06/AD: the admin reads the hidden message with its text', 'adm', $$select 1 from public.messages where id = t.id('m_hidden') and body = 'secret hidden words'$$, '1');
select t.x('M-messages-06/AD: ... and the erased row', 'adm', $$select 1 from public.messages where id = t.id('m_erased') and body is null$$, '1');
select t.x('M-messages-06/AT: the teacher gets no row for the hidden or the erased one', 'tA',
  $$select 1 from public.messages where id in (t.id('m_hidden'), t.id('m_hatt'), t.id('m_erased'))$$, '0');
select t.x('M-messages-06/OT: no row for another teacher either', 'tB', $$select 1 from public.messages where id in (t.id('m_hidden'), t.id('m_erased'))$$, '0');
select t.x('M-messages-06/OS: no row for the student', 's1', $$select 1 from public.messages where id in (t.id('m_hidden'), t.id('m_hatt'), t.id('m_erased'))$$, '0');
select t.x('M-messages-06/XS: no row for another student', 's2', $$select 1 from public.messages where id in (t.id('m_hidden'), t.id('m_erased'))$$, '0');
select t.xs('M-messages-06/SU: no row for people who can''t act', t.grp('SU'), $$select 1 from public.messages where id in (t.id('m_hidden'), t.id('m_erased'))$$, '0');
select t.x('M-messages-06/AN: refused', 'anon', $$select 1 from public.messages where id = t.id('m_hidden')$$, 'E:42501');

-- 07 a trigger flags contact details, whichever way the message arrives -------------------------------------------
select t.xe('M-messages-07/AT: a phone number in the teacher''s message flags it, and the message is still stored', 'tA',
  $$insert into public.messages (id, conversation_id, body) values (t.id('m_new_t'), t.id('c_open'), 'ring me on 98 76 54 32 10 please')$$,
  $$select (select count(*) from public.messages where id = t.id('m_new_t'))::text || '/' || (select count(*) from public.message_flags where message_id = t.id('m_new_t'))::text$$, null, '1|1/1');
select t.xe('M-messages-07/OS: an email address in the student''s message flags it', 's1',
  $$insert into public.messages (id, conversation_id, body) values (t.id('m_new_s'), t.id('c_open'), 'write to me at someone@example.com')$$,
  $$select (select count(*) from public.messages where id = t.id('m_new_s'))::text || '/' || (select count(*) from public.message_flags where message_id = t.id('m_new_s'))::text$$, null, '1|1/1');
select t.xe('M-messages-07/AD: a message inserted by the table owner is flagged too', 'su',
  $$insert into public.messages (id, conversation_id, sender_id, body) values (t.id('m_new_su'), t.id('c_open'), t.id('s1'), 'my number is +91 98765 43210')$$,
  $$select count(*)::text from public.message_flags where message_id = t.id('m_new_su')$$, null, '1|1');
select t.xe('M-messages-07/AT: a plain message creates no flag', 'tA',
  $$insert into public.messages (id, conversation_id, body) values (t.id('m_new_plain'), t.id('c_open'), 'please finish page 4')$$,
  $$select count(*)::text from public.message_flags where message_id = t.id('m_new_plain')$$, null, '1|0');
select t.x('M-messages-07/OT: another teacher cannot write a flagged message (nor any)', 'tB',
  $$insert into public.messages (id, conversation_id, body) values (gen_random_uuid(), t.id('c_open'), 'call 9876543210')$$, 'E:42501');
select t.x('M-messages-07/XS: nor another student', 's2', $$insert into public.messages (id, conversation_id, body) values (gen_random_uuid(), t.id('c_open'), 'call 9876543210')$$, 'E:42501');
select t.xs('M-messages-07/SU: nor people who can''t act', t.grp('SU'), $$insert into public.messages (id, conversation_id, body) values (gen_random_uuid(), t.id('c_su_stsusp'), 'call 9876543210')$$, 'E:42501');
select t.x('M-messages-07/AN: refused', 'anon', $$insert into public.messages (id, conversation_id, body) values (gen_random_uuid(), t.id('c_open'), 'call 9876543210')$$, 'E:42501');

-- 08 rate limit: 20 messages a minute from one sender -----------------------------------------------------------
select t.xe('M-messages-08/AT: 20 messages in a minute are fine', 'tNew',
  $$insert into public.messages (id, conversation_id, body) select gen_random_uuid(), t.id('c_s6'), 'r' || g from generate_series(1, 20) g$$,
  $$select count(*)::text from public.messages where conversation_id = t.id('c_s6') and sender_id = t.id('tNew')$$, null, '20|20');
select t.x('M-messages-08/AT: the 21st is refused with rate_limited', 'tNew',
  $$insert into public.messages (id, conversation_id, body) select gen_random_uuid(), t.id('c_s6'), 'r' || g from generate_series(1, 21) g$$, 'E:P0001:rate_limited');
select t.x('M-messages-08/OS: the same for a student', 's6',
  $$insert into public.messages (id, conversation_id, body) select gen_random_uuid(), t.id('c_s6'), 'r' || g from generate_series(1, 21) g$$, 'E:P0001:rate_limited');
select t.x('M-messages-08/AD: (table owner) the limit applies to every way of inserting', 'su',
  $$insert into public.messages (id, conversation_id, sender_id, body) select gen_random_uuid(), t.id('c_s6'), t.id('tNew'), 'r' || g from generate_series(1, 21) g$$, 'E:P0001:rate_limited');
select t.x('M-messages-08/OT: another teacher is refused at the policy, never reaching the counter', 'tB',
  $$insert into public.messages (id, conversation_id, body) select gen_random_uuid(), t.id('c_s6'), 'r' || g from generate_series(1, 21) g$$, 'E:42501');
select t.x('M-messages-08/XS: same for another student', 's2',
  $$insert into public.messages (id, conversation_id, body) select gen_random_uuid(), t.id('c_s6'), 'r' || g from generate_series(1, 21) g$$, 'E:42501');
select t.xs('M-messages-08/SU: same for people who can''t act', t.grp('SU'),
  $$insert into public.messages (id, conversation_id, body) select gen_random_uuid(), t.id('c_su_stsusp'), 'r' || g from generate_series(1, 21) g$$, 'E:42501');
select t.x('M-messages-08/AN: refused', 'anon', $$insert into public.messages (id, conversation_id, body) values (gen_random_uuid(), t.id('c_s6'), 'x')$$, 'E:42501');

-- 09 senders cannot edit or delete ------------------------------------------------------------------------------
select t.x('M-messages-09/AT: the teacher cannot delete her own message', 'tA', $$delete from public.messages where id = t.id('m2')$$, 'E:42501');
select t.x('M-messages-09/AT: nor edit it', 'tA', $$update public.messages set body = 'x' where id = t.id('m2')$$, 'E:42501');
select t.x('M-messages-09/OS: the student cannot delete his message', 's1', $$delete from public.messages where id = t.id('m1')$$, 'E:42501');
select t.x('M-messages-09/OS: nor edit it', 's1', $$update public.messages set body = 'x' where id = t.id('m1')$$, 'E:42501');
select t.x('M-messages-09/AD: an admin cannot physically delete (erase_content empties the row)', 'adm', $$delete from public.messages where id = t.id('m1')$$, 'E:42501');
select t.x('M-messages-09/AD: nor update the body', 'adm', $$update public.messages set body = null where id = t.id('m1')$$, 'E:42501');
select t.x('M-messages-09/OT: no', 'tB', $$delete from public.messages$$, 'E:42501');
select t.x('M-messages-09/XS: no', 's2', $$delete from public.messages$$, 'E:42501');
select t.xs('M-messages-09/SU: no', t.grp('SU'), $$delete from public.messages$$, 'E:42501');
select t.x('M-messages-09/AN: no', 'anon', $$delete from public.messages$$, 'E:42501');

select * from finish();
rollback;
