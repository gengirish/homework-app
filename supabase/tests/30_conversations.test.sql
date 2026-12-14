-- docs/rls-matrix.md section 4: conversations (M-conversations-01 to 11; 06 is retired)
-- 11 fixture rows. Open: c_open (tA,s1) c_s2 (tA,s2) c_sci (tSci,s1) c_s6 (tNew,s6) c_su_tsusp/c_su_tdeact/c_su_ttemp
-- (a can't-act teacher with s2) c_su_stsusp/c_su_stdeact/c_su_sttemp (tA with a can't-act student). Closed: c_closed (tA,s1).
begin;
\ir helpers.sqlinc
select * from no_plan();

-- 01 select -------------------------------------------------------------------------------------------
select t.x('M-conversations-01/AD: admin reads all eleven, closed and not-a-pair ones too (M-conversations-07)', 'adm',
  $$select 1 from public.conversations where id::text like '7a700000%'$$, '11');
select t.x('M-conversations-01/AT: tA reads her open chats with s1, s2 and the suspended and temp-password students, not the deactivated one, not the closed one', 'tA',
  $$select 1 from public.conversations where id::text like '7a700000%'$$, '4');
select t.x('M-conversations-01/AT: tSci reads hers', 'tSci', $$select 1 from public.conversations where id::text like '7a700000%'$$, '1');
select t.x('M-conversations-01/AT: the new teacher reads hers with s6', 'tNew', $$select 1 from public.conversations where id::text like '7a700000%'$$, '1');
select t.x('M-conversations-01/OT: tA does not read her CLOSED chat with s1', 'tA', $$select 1 from public.conversations where id = t.id('c_closed')$$, '0');
select t.x('M-conversations-01/OT: tA does not read another teacher''s chat with her own student', 'tA', $$select 1 from public.conversations where id = t.id('c_sci')$$, '0');
select t.x('M-conversations-01/OT: the old teacher of s6 does not read s6''s chat with the new teacher', 'tA', $$select 1 from public.conversations where id = t.id('c_s6')$$, '0');
select t.xs('M-conversations-01/OT: tB and tNone read none', array['tB','tNone'], $$select 1 from public.conversations where id::text like '7a700000%'$$, '0');
select t.x('M-conversations-01/OS: s1 reads the two open chats, not the closed one', 's1', $$select 1 from public.conversations where id::text like '7a700000%'$$, '2');
select t.x('M-conversations-01/OS: s2 reads her chat with tA and the one with the temp-password teacher, not the paused teachers'' (M-seen-teacher-02)', 's2',
  $$select 1 from public.conversations where id::text like '7a700000%'$$, '2');
select t.x('M-conversations-01/OS: ... the chats with the suspended and deactivated teachers are hidden from her', 's2',
  $$select 1 from public.conversations where id in (t.id('c_su_tsusp'), t.id('c_su_tdeact'))$$, '0');
select t.x('M-conversations-01/XS: s2 does not read s1''s chats', 's2', $$select 1 from public.conversations where id in (t.id('c_open'), t.id('c_sci'))$$, '0');
select t.x('M-conversations-01/XS: s3 reads none', 's3', $$select 1 from public.conversations where id::text like '7a700000%'$$, '0');
select t.xs('M-conversations-01/SU: people who can''t act read none, even the chats they are in', t.grp('SU'),
  $$select 1 from public.conversations where id::text like '7a700000%'$$, '0');
select t.x('M-conversations-01/AN: refused', 'anon', $$select 1 from public.conversations$$, 'E:42501');

-- 02 to 04: select is the only grant --------------------------------------------------------------------
select t.x('M-conversations-02/AD: no insert', 'adm', $$insert into public.conversations (teacher_id, student_id) values (t.id('tNone'), t.id('s3'))$$, 'E:42501');
select t.x('M-conversations-02/AT: the teacher cannot insert (open_conversation does)', 'tA',
  $$insert into public.conversations (teacher_id, student_id) values (%me%, t.id('s2'))$$, 'E:42501');
select t.x('M-conversations-02/OT: no insert', 'tNone', $$insert into public.conversations (teacher_id, student_id) values (%me%, t.id('s3'))$$, 'E:42501');
select t.x('M-conversations-02/OS: the student cannot insert', 's1', $$insert into public.conversations (teacher_id, student_id) values (t.id('tA'), %me%)$$, 'E:42501');
select t.x('M-conversations-02/XS: no insert', 's3', $$insert into public.conversations (teacher_id, student_id) values (t.id('tNone'), %me%)$$, 'E:42501');
select t.xs('M-conversations-02/SU: no insert', t.grp('SU'), $$insert into public.conversations (teacher_id, student_id) values (t.id('tNone'), t.id('s3'))$$, 'E:42501');
select t.x('M-conversations-02/AN: no insert', 'anon', $$insert into public.conversations (teacher_id, student_id) values (t.id('tNone'), t.id('s3'))$$, 'E:42501');
select t.x('M-conversations-03/AD: no update', 'adm', $$update public.conversations set closed_at = now()$$, 'E:42501');
select t.x('M-conversations-03/AT: no update', 'tA', $$update public.conversations set closed_at = now() where id = t.id('c_open')$$, 'E:42501');
select t.x('M-conversations-03/OT: no update', 'tB', $$update public.conversations set closed_at = now()$$, 'E:42501');
select t.x('M-conversations-03/OS: no update', 's1', $$update public.conversations set closed_at = now() where id = t.id('c_open')$$, 'E:42501');
select t.x('M-conversations-03/XS: no update', 's2', $$update public.conversations set closed_at = now()$$, 'E:42501');
select t.xs('M-conversations-03/SU: no update', t.grp('SU'), $$update public.conversations set closed_at = now()$$, 'E:42501');
select t.x('M-conversations-03/AN: no update', 'anon', $$update public.conversations set closed_at = now()$$, 'E:42501');
select t.x('M-conversations-04/AD: no delete', 'adm', $$delete from public.conversations$$, 'E:42501');
select t.x('M-conversations-04/AT: no delete', 'tA', $$delete from public.conversations where id = t.id('c_open')$$, 'E:42501');
select t.x('M-conversations-04/OT: no delete', 'tB', $$delete from public.conversations$$, 'E:42501');
select t.x('M-conversations-04/OS: no delete', 's1', $$delete from public.conversations where id = t.id('c_open')$$, 'E:42501');
select t.x('M-conversations-04/XS: no delete', 's2', $$delete from public.conversations$$, 'E:42501');
select t.xs('M-conversations-04/SU: no delete', t.grp('SU'), $$delete from public.conversations$$, 'E:42501');
select t.x('M-conversations-04/AN: no delete', 'anon', $$delete from public.conversations$$, 'E:42501');

-- 05 last_message_at only by a trigger ---------------------------------------------------------------------
select t.x('M-conversations-05/AD: no direct write of last_message_at', 'adm', $$update public.conversations set last_message_at = now()$$, 'E:42501');
select t.x('M-conversations-05/AT: no', 'tA', $$update public.conversations set last_message_at = now() where id = t.id('c_open')$$, 'E:42501');
select t.x('M-conversations-05/OT: no', 'tB', $$update public.conversations set last_message_at = now()$$, 'E:42501');
select t.x('M-conversations-05/OS: no', 's1', $$update public.conversations set last_message_at = now() where id = t.id('c_open')$$, 'E:42501');
select t.x('M-conversations-05/XS: no', 's2', $$update public.conversations set last_message_at = now()$$, 'E:42501');
select t.xs('M-conversations-05/SU: no', t.grp('SU'), $$update public.conversations set last_message_at = now()$$, 'E:42501');
select t.x('M-conversations-05/AN: no', 'anon', $$update public.conversations set last_message_at = now()$$, 'E:42501');
select t.xe('M-conversations-05/AT: a new message moves last_message_at (the trigger)', 'tA',
  $$insert into public.messages (id, conversation_id, body) values (gen_random_uuid(), t.id('c_open'), 'bump')$$,
  $$select (last_message_at >= now())::text from public.conversations where id = t.id('c_open')$$, null, '1|true');

-- 07 admins read every conversation -------------------------------------------------------------------------
select t.x('M-conversations-07/AD: a closed one', 'adm', $$select 1 from public.conversations where id = t.id('c_closed')$$, '1');
select t.x('M-conversations-07/AD: one whose people are no longer a pair (paused teacher)', 'adm', $$select 1 from public.conversations where id = t.id('c_su_tsusp')$$, '1');
select t.x('M-conversations-07/AT: the teacher cannot read the closed one', 'tA', $$select 1 from public.conversations where id = t.id('c_closed')$$, '0');
select t.x('M-conversations-07/OT: nor another teacher', 'tB', $$select 1 from public.conversations where id = t.id('c_closed')$$, '0');
select t.x('M-conversations-07/OS: nor the student', 's1', $$select 1 from public.conversations where id = t.id('c_closed')$$, '0');
select t.x('M-conversations-07/XS: nor another student', 's2', $$select 1 from public.conversations where id = t.id('c_closed')$$, '0');
select t.xs('M-conversations-07/SU: nor an admin who can''t act', t.grp('SU'), $$select 1 from public.conversations where id = t.id('c_closed')$$, '0');
select t.x('M-conversations-07/AN: refused', 'anon', $$select 1 from public.conversations where id = t.id('c_closed')$$, 'E:42501');

-- 08 closing at commit ---------------------------------------------------------------------------------------
select t.xe('M-conversations-08/AD: ending tSci''s assignment closes her chat with s1 and writes one audit entry', 'su',
  $$update public.teacher_assignments set ended_at = now() where id = t.id('a_tSci')$$,
  $$select (select count(*) from public.conversations where id = t.id('c_sci') and closed_at is not null)::text
    || '|' || (select count(*) from public.audit_log where entity = 'conversations' and entity_id = t.id('c_sci')::text)::text$$, null, '1|1|1');
select t.x('M-conversations-08/AT: tSci cannot end her own assignment to keep the chat from closing, or force one to close', 'tSci',
  $$update public.conversations set closed_at = now() where id = t.id('c_sci')$$, 'E:42501');
select t.x('M-conversations-08/OT: nobody else can close one', 'tA', $$update public.conversations set closed_at = now() where id = t.id('c_open')$$, 'E:42501');
select t.x('M-conversations-08/OS: nor the student', 's1', $$update public.conversations set closed_at = now() where id = t.id('c_open')$$, 'E:42501');
select t.x('M-conversations-08/XS: nor another student', 's2', $$update public.conversations set closed_at = now()$$, 'E:42501');
select t.x('M-conversations-08/AD: nor an admin directly', 'adm', $$update public.conversations set closed_at = now() where id = t.id('c_open')$$, 'E:42501');
select t.xs('M-conversations-08/SU: nor people who can''t act', t.grp('SU'), $$update public.conversations set closed_at = now()$$, 'E:42501');
select t.x('M-conversations-08/AN: nor signed out', 'anon', $$update public.conversations set closed_at = now()$$, 'E:42501');

-- 09 closed_at is set once and never cleared ------------------------------------------------------------------
select t.x('M-conversations-09/AD: an admin cannot reopen a conversation', 'adm', $$update public.conversations set closed_at = null where id = t.id('c_closed')$$, 'E:42501');
select is(left(t.run('su', $$update public.conversations set closed_at = null where id = t.id('c_closed')$$), 2), 'E:',
  'M-conversations-09/AD: not even the table owner can clear closed_at (trigger)');
select t.x('M-conversations-09/AT: the teacher cannot reopen it', 'tA', $$update public.conversations set closed_at = null where id = t.id('c_closed')$$, 'E:42501');
select t.x('M-conversations-09/OT: another teacher cannot', 'tB', $$update public.conversations set closed_at = null$$, 'E:42501');
select t.x('M-conversations-09/OS: the student cannot', 's1', $$update public.conversations set closed_at = null where id = t.id('c_closed')$$, 'E:42501');
select t.x('M-conversations-09/XS: another student cannot', 's2', $$update public.conversations set closed_at = null$$, 'E:42501');
select t.xs('M-conversations-09/SU: people who can''t act cannot', t.grp('SU'), $$update public.conversations set closed_at = null$$, 'E:42501');
select t.x('M-conversations-09/AN: signed out cannot', 'anon', $$update public.conversations set closed_at = null$$, 'E:42501');

-- 11 one open conversation per pair; any number of closed ones --------------------------------------------------
select t.x('M-conversations-11/AD: (table owner) a second OPEN chat for the same pair is refused: 23505', 'su',
  $$insert into public.conversations (teacher_id, student_id) values (t.id('tA'), t.id('s1'))$$, 'E:23505');
select t.x('M-conversations-11/AD: (table owner) another CLOSED chat for the same pair is fine', 'su',
  $$insert into public.conversations (teacher_id, student_id, closed_at) values (t.id('tA'), t.id('s1'), now())$$, '1');
select t.x('M-conversations-11/AT: the teacher''s own attempt is refused by the grant, not by the index', 'tA',
  $$insert into public.conversations (teacher_id, student_id) values (%me%, t.id('s1'))$$, 'E:42501');
select t.x('M-conversations-11/OT: same', 'tNone', $$insert into public.conversations (teacher_id, student_id) values (%me%, t.id('s3'))$$, 'E:42501');
select t.x('M-conversations-11/OS: same for the student', 's1', $$insert into public.conversations (teacher_id, student_id) values (t.id('tA'), %me%)$$, 'E:42501');
select t.x('M-conversations-11/XS: same', 's2', $$insert into public.conversations (teacher_id, student_id) values (t.id('tA'), %me%)$$, 'E:42501');
select t.xs('M-conversations-11/SU: same', t.grp('SU'), $$insert into public.conversations (teacher_id, student_id) values (t.id('tA'), t.id('s1'))$$, 'E:42501');
select t.x('M-conversations-11/AN: same', 'anon', $$insert into public.conversations (teacher_id, student_id) values (t.id('tA'), t.id('s1'))$$, 'E:42501');

-- 10 suspending or deactivating never closes; it only hides ----------------------------------------------------
update public.profiles set status = 'suspended' where id = t.id('s1');
select t.x('M-conversations-10/AT: after the student is suspended her teacher still reads the open chat (M-seen-suspended-04)', 'tA',
  $$select 1 from public.conversations where id = t.id('c_open')$$, '1');
select t.x('M-conversations-10/AD: the admin reads it', 'adm', $$select 1 from public.conversations where id = t.id('c_open')$$, '1');
select t.x('M-conversations-10/OS: the suspended student reads nothing herself', 's1', $$select 1 from public.conversations$$, '0');
select t.x('M-conversations-10/OT: another teacher still reads nothing', 'tB', $$select 1 from public.conversations where id = t.id('c_open')$$, '0');
select t.x('M-conversations-10/XS: another student still reads nothing', 's2', $$select 1 from public.conversations where id = t.id('c_open')$$, '0');
select t.xs('M-conversations-10/SU: still nothing for those who can''t act', t.grp('SU'), $$select 1 from public.conversations where id = t.id('c_open')$$, '0');
select t.x('M-conversations-10/AN: refused', 'anon', $$select 1 from public.conversations where id = t.id('c_open')$$, 'E:42501');
select is((select closed_at from public.conversations where id = t.id('c_open')), null, 'M-conversations-10/AD: suspending did not set closed_at');
update public.profiles set status = 'deactivated' where id = t.id('s1');
select t.x('M-conversations-10/AT: after deactivation her teacher no longer reads the chat (M-seen-deactivated-04)', 'tA',
  $$select 1 from public.conversations where id = t.id('c_open')$$, '0');
select t.x('M-conversations-10/AD: the admin still does', 'adm', $$select 1 from public.conversations where id = t.id('c_open')$$, '1');
select is((select closed_at from public.conversations where id = t.id('c_open')), null, 'M-conversations-10/AD: deactivating did not set closed_at (M-seen-deactivated-11)');
update public.profiles set status = 'active' where id = t.id('s1');
select t.x('M-conversations-10/AT: made active again, the same chat is back (M-seen-deactivated-10)', 'tA', $$select 1 from public.conversations where id = t.id('c_open')$$, '1');
select t.x('M-conversations-10/OS: ... and for the student', 's1', $$select 1 from public.conversations where id = t.id('c_open')$$, '1');

select * from finish();
rollback;
