-- docs/rls-matrix.md section 6: Realtime channels (M-realtime-01 to 19, as far as SQL can see them).
-- Two private topics: conversation:{id} (event message_created) and user:{user_id} (events notification_created and message_hidden).
-- The triggers that broadcast write rows into realtime.messages, so here the test looks at those rows: which events were written,
-- for which topic, with what payload, and who may read them with their own token (the policies Realtime itself evaluates).
-- Live delivery over a socket, a connection that stays open, and a broadcast that fails are tested through the real API (tests/api):
-- M-realtime-13 (broadcast fails), M-realtime-17 (permission while connected) and the "no more events arrive" lines of section 7.
begin;
\ir helpers.sqlinc
select * from no_plan();

-- the number of events written for a topic and event, optionally mentioning an id
create function t.ev(topic text, event text, mention text default null) returns text language sql as $$
  select 'select count(*)::text from realtime.messages where topic = ' || quote_literal(topic) || ' and event = ' || quote_literal(event)
         || ' and extension = ''broadcast'' and private' || case when mention is null then '' else ' and payload::text like ' || quote_literal('%' || mention || '%') end $$;
grant execute on function t.ev(text, text, text) to public;

create function t.insmsg(who text, conv text, mid text, body text default 'hello there') returns text language sql as $$
  select format($f$insert into public.messages (id, conversation_id, body) values (t.id(%L), t.id(%L), %L)$f$, mid, conv, body) $$;
grant execute on function t.insmsg(text, text, text, text) to public;

-- ===== M-realtime-10, 15: message_created ======================================================
select t.scn('M-realtime-15/AT: a message from the teacher writes one message_created event on the conversation topic', null, 'tA', t.insmsg('tA', 'c_open', 'rt_m1'),
  t.ev('conversation:' || t.id('c_open'), 'message_created', t.id('rt_m1')::text), '1');
select t.scn('M-realtime-15/OS: a message from the student does too', null, 's1', t.insmsg('s1', 'c_open', 'rt_m1'),
  t.ev('conversation:' || t.id('c_open'), 'message_created', t.id('rt_m1')::text), '1');
select t.scn('M-realtime-10: the payload holds ids only (every value is a uuid)', null, 'tA', t.insmsg('tA', 'c_open', 'rt_m1'),
  format($$select count(*)::text from realtime.messages m where m.topic = 'conversation:%s' and m.event = 'message_created' and exists (select 1 from jsonb_each_text(m.payload) e where e.value !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$')$$, t.id('c_open')), '0');
select t.scn('M-realtime-10: the payload has neither the text nor the sender''s id', null, 'tA', t.insmsg('tA', 'c_open', 'rt_m1', 'a very private sentence'),
  format($$select count(*)::text from realtime.messages m where m.topic = 'conversation:%s' and (m.payload::text like '%%very private%%' or m.payload::text like '%%%s%%')$$, t.id('c_open'), t.id('tA')), '0');
select t.scn('M-realtime-10: the payload of a message with a flagged contact detail still has no text', null, 'tA', t.insmsg('tA', 'c_open', 'rt_m1', 'call me on 9812345678'),
  $$select count(*)::text from realtime.messages m where m.payload::text like '%9812345678%'$$, '0');
select t.scn('M-realtime-15: no event on the topic of another conversation (c_s2)', null, 'tA', t.insmsg('tA', 'c_open', 'rt_m1'),
  t.ev('conversation:' || t.id('c_s2'), 'message_created'), '0');
select t.scn('M-realtime-15: no event on a user topic for a new message', null, 'tA', t.insmsg('tA', 'c_open', 'rt_m1'),
  t.ev('user:' || t.id('s1'), 'message_created'), '0');
-- nothing is sent when the other person can't act, or the pair is no longer a pair
select t.scn('M-realtime-15: a suspended student: the teacher''s message is stored but nothing is sent on the topic (M-seen-suspended-04)', $$update public.profiles set status = 'suspended' where id = t.id('s1')$$,
  'tA', t.insmsg('tA', 'c_open', 'rt_m1'),
  $$select (select count(*) from public.messages where id = t.id('rt_m1'))::text || '/' || (select count(*) from realtime.messages where topic = 'conversation:' || t.id('c_open') and event = 'message_created')::text$$, '1/0');
select t.scn('M-realtime-15: a student on a temporary password: the message is stored, no event (M-temp-password-09)', $$update public.profiles set must_change_password = true where id = t.id('s1')$$,
  'tA', t.insmsg('tA', 'c_open', 'rt_m1'),
  $$select (select count(*) from public.messages where id = t.id('rt_m1'))::text || '/' || (select count(*) from realtime.messages where topic = 'conversation:' || t.id('c_open') and event = 'message_created')::text$$, '1/0');
select t.scn('M-realtime-15: ... and when the teacher is on a temporary password, the student''s message is stored with no event', $$update public.profiles set must_change_password = true where id = t.id('tA')$$,
  's1', t.insmsg('s1', 'c_open', 'rt_m1'),
  $$select (select count(*) from public.messages where id = t.id('rt_m1'))::text || '/' || (select count(*) from realtime.messages where topic = 'conversation:' || t.id('c_open') and event = 'message_created')::text$$, '1/0');
select t.scn('M-realtime-15: the student''s message is stored and sent while the teacher is active (control)', null, 's1', t.insmsg('s1', 'c_open', 'rt_m1'),
  $$select (select count(*) from public.messages where id = t.id('rt_m1'))::text || '/' || (select count(*) from realtime.messages where topic = 'conversation:' || t.id('c_open') and event = 'message_created')::text$$, '1/1');

-- ===== M-realtime-16 and 10: notification_created ===============================================
-- publish hw_draft, which notifies s1, s2 and st_temp (a student on a temporary password still gets the row, not the event)
select t.setup($$update public.homework set pdf_path = t.id('hw_draft') || '/' || t.id('pdf_draft') || '.pdf', pdf_size = 500 where id = t.id('hw_draft')$$);
select t.setup($$delete from public.homework_targets where id = t.id('tg_d_s6')$$);
select t.scn('M-realtime-16: publishing: an event on the user topic of an active recipient (s1)', null, 'tA', $$select public.publish_homework(t.id('hw_draft'))$$,
  t.ev('user:' || t.id('s1'), 'notification_created'), '1');
select t.scn('M-realtime-16: ... and of the other active recipient (s2)', null, 'tA', $$select public.publish_homework(t.id('hw_draft'))$$,
  t.ev('user:' || t.id('s2'), 'notification_created'), '1');
select t.scn('M-realtime-16: ... but none for the recipient on a temporary password (the notification row exists)', null, 'tA', $$select public.publish_homework(t.id('hw_draft'))$$,
  $$select (select count(*) from public.notifications where user_id = t.id('st_temp') and payload->>'homework_id' = t.id('hw_draft')::text)::text || '/' ||
           (select count(*) from realtime.messages where topic = 'user:' || t.id('st_temp') and event = 'notification_created')::text$$, '1/0');
select t.scn('M-realtime-16: ... and none for somebody who isn''t a recipient (s3)', null, 'tA', $$select public.publish_homework(t.id('hw_draft'))$$,
  t.ev('user:' || t.id('s3'), 'notification_created'), '0');
select t.scn('M-realtime-10: the notification event holds only ids', null, 'tA', $$select public.publish_homework(t.id('hw_draft'))$$,
  $$select count(*)::text from realtime.messages m where m.topic = 'user:' || t.id('s1') and m.event = 'notification_created' and exists (select 1 from jsonb_each_text(m.payload) e where e.value !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$')$$, '0');
select t.scn('M-realtime-10: ... and the id is the notification''s', null, 'tA', $$select public.publish_homework(t.id('hw_draft'))$$,
  $$select count(*)::text from realtime.messages m join public.notifications n on m.payload::text like '%' || n.id::text || '%' where m.topic = 'user:' || t.id('s1') and m.event = 'notification_created' and n.user_id = t.id('s1')$$, '1');
select t.scn('M-realtime-16: no event for a suspended student who would have been a recipient', $$update public.profiles set status = 'suspended' where id = t.id('s2')$$, 'tA', $$select public.publish_homework(t.id('hw_draft'))$$,
  t.ev('user:' || t.id('s2'), 'notification_created'), '0');
select t.scn('M-realtime-16: a notification for a teacher who is suspended gives no event (the evaluation arrives for s1 only through her own topic)', $$update public.profiles set status = 'suspended' where id = t.id('tA')$$,
  's1', $$select 1$$, t.ev('user:' || t.id('tA'), 'notification_created'), '0');

-- ===== M-realtime-18: hide_message ==================================================================
select t.scn('M-realtime-18/AD: hiding sends message_hidden to the teacher''s own user topic', null, 'adm', $$select public.hide_message(t.id('m1'), 'tap')$$,
  t.ev('user:' || t.id('tA'), 'message_hidden', t.id('m1')::text), '1');
select t.scn('M-realtime-18/AD: ... and to the student''s own user topic', null, 'adm', $$select public.hide_message(t.id('m1'), 'tap')$$,
  t.ev('user:' || t.id('s1'), 'message_hidden', t.id('m1')::text), '1');
select t.scn('M-realtime-18/AD: ... and nothing on the conversation topic', null, 'adm', $$select public.hide_message(t.id('m1'), 'tap')$$,
  $$select count(*)::text from realtime.messages where topic = 'conversation:' || t.id('c_open') and event = 'message_hidden'$$, '0');
select t.scn('M-realtime-18/AD: ... and nothing to the admin''s own topic', null, 'adm', $$select public.hide_message(t.id('m1'), 'tap')$$,
  t.ev('user:' || t.id('adm'), 'message_hidden'), '0');
select t.scn('M-realtime-10: the message_hidden payload holds ids only: no text, no reason', null, 'adm', $$select public.hide_message(t.id('m1'), 'a private reason')$$,
  $$select count(*)::text from realtime.messages m where m.event = 'message_hidden' and (m.payload::text like '%hello teacher%' or m.payload::text like '%private reason%')$$, '0');
select t.scn('M-realtime-18: hiding a message that is already hidden sends nothing more', null, 'adm', $$select public.hide_message(t.id('m_hidden'), 'again')$$,
  $$select count(*)::text from realtime.messages where event = 'message_hidden' and payload::text like '%' || t.id('m_hidden')::text || '%'$$, '0');
select t.scn('M-seen-suspended-11: with the student suspended, the teacher gets message_hidden, the student gets nothing', $$update public.profiles set status = 'suspended' where id = t.id('s1')$$,
  'adm', $$select public.hide_message(t.id('m1'), 'tap')$$,
  $$select (select count(*) from realtime.messages where topic = 'user:' || t.id('tA') and event = 'message_hidden')::text || '/' || (select count(*) from realtime.messages where topic = 'user:' || t.id('s1') and event = 'message_hidden')::text$$, '1/0');
select t.scn('M-seen-teacher-06: with the teacher suspended, the student can''t see the chat and gets nothing, nor does the teacher', $$update public.profiles set status = 'suspended' where id = t.id('tA')$$,
  'adm', $$select public.hide_message(t.id('m1'), 'tap')$$,
  $$select (select count(*) from realtime.messages where topic = 'user:' || t.id('tA') and event = 'message_hidden')::text || '/' || (select count(*) from realtime.messages where topic = 'user:' || t.id('s1') and event = 'message_hidden')::text$$, '0/0');
select t.scn('M-seen-deactivated-04: with the student deactivated, nobody is told (the teacher can''t see the chat either)', $$update public.profiles set status = 'deactivated' where id = t.id('s1')$$,
  'adm', $$select public.hide_message(t.id('m1'), 'tap')$$,
  $$select (select count(*) from realtime.messages where topic = 'user:' || t.id('tA') and event = 'message_hidden')::text || '/' || (select count(*) from realtime.messages where topic = 'user:' || t.id('s1') and event = 'message_hidden')::text$$, '0/0');
select t.scn('M-transfer-43: hiding a message in the closed conversation: nobody gets message_hidden', null, 'adm', $$select public.hide_message(t.id('m_closed'), 'old')$$,
  $$select count(*)::text from realtime.messages where event = 'message_hidden' and payload::text like '%' || t.id('m_closed')::text || '%'$$, '0');

-- ===== M-realtime-01, 02, 04, 19: who can read what ===============================================
-- an event on the conversation topic, written by a real message
select t.step('tA', t.insmsg('tA', 'c_open', 'rt_m2', 'for the readers'));
select set_config('tap.topic', 'conversation:' || t.id('c_open'), true);
select t.x('M-realtime-01/AT: the assigned teacher reads the event on the conversation topic (M-realtime-02)', 'tA', $$select 1 from realtime.messages where event = 'message_created' and payload::text like '%' || t.id('rt_m2')::text || '%'$$, '1');
select t.x('M-realtime-01/OS: the student reads it too', 's1', $$select 1 from realtime.messages where event = 'message_created' and payload::text like '%' || t.id('rt_m2')::text || '%'$$, '1');
select t.x('M-realtime-19/AD: an admin can''t join a conversation: she reads nothing', 'adm', $$select 1 from realtime.messages where event = 'message_created' and payload::text like '%' || t.id('rt_m2')::text || '%'$$, '0');
select t.xs('M-realtime-01/OT: another teacher reads nothing', array['tB','tSci','tNone','tNew'], $$select 1 from realtime.messages where event = 'message_created' and payload::text like '%' || t.id('rt_m2')::text || '%'$$, '0');
select t.xs('M-realtime-01/XS: another student reads nothing', array['s2','s3','s6'], $$select 1 from realtime.messages where event = 'message_created' and payload::text like '%' || t.id('rt_m2')::text || '%'$$, '0');
select t.xs('M-realtime-01/SU: nobody who can''t act reads anything', t.grp('SU'), $$select 1 from realtime.messages where event = 'message_created' and payload::text like '%' || t.id('rt_m2')::text || '%'$$, '0');
select t.x('M-realtime-01/AN: signed out reads nothing (M-refusal-10)', 'anon', $$select 1 from realtime.messages where event = 'message_created' and payload::text like '%' || t.id('rt_m2')::text || '%'$$, '0');
select t.setup($$update public.profiles set status = 'suspended' where id = t.id('s1')$$);
-- (whether the stored row of an older event stays readable for the teacher is not what M-realtime-02 is about: the check that matters is made when the event is
-- written, see M-realtime-15 above; section 4 gives the read policy as in_chat only)
select t.x('M-realtime-02/OS: and the suspended student receives nothing', 's1', $$select 1 from realtime.messages where event = 'message_created' and payload::text like '%' || t.id('rt_m2')::text || '%'$$, '0');
select t.setup($$update public.profiles set status = 'active' where id = t.id('s1')$$);
select t.x('M-realtime-02/AT: when the student is active again, the teacher reads the event again', 'tA', $$select 1 from realtime.messages where event = 'message_created' and payload::text like '%' || t.id('rt_m2')::text || '%'$$, '1');
select t.setup($$update public.conversations set closed_at = now() where id = t.id('c_open')$$);
select t.x('M-realtime-02/AT: once the conversation is closed the teacher receives nothing on its topic', 'tA', $$select 1 from realtime.messages where event = 'message_created' and payload::text like '%' || t.id('rt_m2')::text || '%'$$, '0');
select t.x('M-realtime-02/OS: nor the student', 's1', $$select 1 from realtime.messages where event = 'message_created' and payload::text like '%' || t.id('rt_m2')::text || '%'$$, '0');
select t.setup($$update public.conversations set closed_at = null where id = t.id('c_open')$$);

-- the user topics: an event for the student's own topic
select t.step('adm', $$select public.hide_message(t.id('m2'), 'for the readers')$$);
select set_config('tap.topic', 'user:' || t.id('s1'), true);
select t.x('M-realtime-04/OS: the student reads the events on her own user topic', 's1', $$select 1 from realtime.messages where event = 'message_hidden' and topic = current_setting('tap.topic') and payload::text like '%' || t.id('m2')::text || '%'$$, '1');
select t.xs('M-realtime-04/XS: nobody else reads another person''s user topic (AT, OT, XS, AD)', array['tA','tB','tSci','tNone','s2','s3','adm'], $$select 1 from realtime.messages where event = 'message_hidden' and topic = current_setting('tap.topic') and payload::text like '%' || t.id('m2')::text || '%'$$, '0');
select t.xs('M-realtime-04/SU: nobody who can''t act reads even a topic that carries their own id', t.grp('SU'), $$select 1 from realtime.messages where event = 'message_hidden' and topic = current_setting('tap.topic') and payload::text like '%' || t.id('m2')::text || '%'$$, '0');
select t.x('M-realtime-04/AN: signed out reads nothing', 'anon', $$select 1 from realtime.messages where event = 'message_hidden' and topic = current_setting('tap.topic') and payload::text like '%' || t.id('m2')::text || '%'$$, '0');
select set_config('tap.topic', 'user:' || t.id('tA'), true);
select t.x('M-realtime-04/AT: the teacher reads the events on her own user topic', 'tA', $$select 1 from realtime.messages where event = 'message_hidden' and topic = current_setting('tap.topic') and payload::text like '%' || t.id('m2')::text || '%'$$, '1');
select t.x('M-realtime-04/OS: the student can''t read the teacher''s', 's1', $$select 1 from realtime.messages where event = 'message_hidden' and topic = current_setting('tap.topic') and payload::text like '%' || t.id('m2')::text || '%'$$, '0');
select set_config('tap.topic', 'user:' || t.id('s1'), true);
select t.setup($$update public.profiles set status = 'suspended' where id = t.id('s1')$$);
select t.x('M-realtime-04/OS: a student who has become unable to act reads nothing on her own topic any more (M-suspended-11)', 's1', $$select 1 from realtime.messages where event = 'message_hidden' and topic = current_setting('tap.topic') and payload::text like '%' || t.id('m2')::text || '%'$$, '0');
select t.setup($$update public.profiles set status = 'active' where id = t.id('s1')$$);
select t.x('M-realtime-04/OS: ... and reads it again when she is active', 's1', $$select 1 from realtime.messages where event = 'message_hidden' and topic = current_setting('tap.topic') and payload::text like '%' || t.id('m2')::text || '%'$$, '1');

-- ===== M-realtime-03, 05: nobody can send ===================================================
select t.setup($$select 1$$);
select t.xs('M-realtime-03/AD+AT+OT+OS+XS+SU: sending on a conversation topic with realtime.send writes nothing', array['adm','tA','tB','s1','s2','adm_susp','t_temp','st_deact'],
  $$select realtime.send('{"tap_send": "c"}'::jsonb, 'message_created', 'conversation:' || t.id('c_open'), true)$$, '1');
select t.z('M-realtime-03/AT: ... checked as the superuser: no row with that payload exists', 'tA',
  $$select realtime.send('{"tap_send": "c"}'::jsonb, 'message_created', 'conversation:' || t.id('c_open'), true) where false$$, $$select count(*)::text from realtime.messages where payload->>'tap_send' is not null$$);
select t.xe('M-realtime-03/AT: sending on a conversation topic with realtime.send leaves no row', 'tA',
  $$select realtime.send('{"tap_send": "c"}'::jsonb, 'message_created', 'conversation:' || t.id('c_open'), true)$$, $$select count(*)::text from realtime.messages where payload->>'tap_send' = 'c'$$, null, '1|0');
select t.xe('M-realtime-03/OS: the student''s attempt leaves no row either', 's1',
  $$select realtime.send('{"tap_send": "c"}'::jsonb, 'message_created', 'conversation:' || t.id('c_open'), true)$$, $$select count(*)::text from realtime.messages where payload->>'tap_send' = 'c'$$, null, '1|0');
select t.xe('M-realtime-05/AD: sending on a user topic leaves no row (own topic)', 'adm',
  $$select realtime.send('{"tap_send": "u"}'::jsonb, 'notification_created', 'user:' || t.id('adm'), true)$$, $$select count(*)::text from realtime.messages where payload->>'tap_send' = 'u'$$, null, '1|0');
select t.xe('M-realtime-05/OS: ... a student sending to a teacher''s topic leaves no row', 's1',
  $$select realtime.send('{"tap_send": "u"}'::jsonb, 'message_hidden', 'user:' || t.id('tA'), true)$$, $$select count(*)::text from realtime.messages where payload->>'tap_send' = 'u'$$, null, '1|0');
select t.xs('M-realtime-03/AN+all: inserting into realtime.messages directly gives 42501 for every role', array['adm','tA','tB','s1','s2','anon','adm_susp','st_temp'],
  $$insert into realtime.messages (topic, extension, payload, event, private) values ('conversation:' || t.id('c_open'), 'broadcast', '{"tap_send": "d"}', 'message_created', true)$$, 'E:42501');
select t.xs('M-realtime-05/AN+all: ... on a user topic too', array['adm','tA','tB','s1','s2','anon','adm_susp','st_temp'],
  $$insert into realtime.messages (topic, extension, payload, event, private) values ('user:' || t.id('s1'), 'broadcast', '{"tap_send": "d"}', 'message_hidden', true)$$, 'E:42501');

-- ===== M-realtime-06, 07, 08, 09, 14: presence, other topics, publication =======================
insert into realtime.messages (topic, extension, payload, event, private) values
  ('user:' || t.id('s1'), 'presence', '{"tap_p": 1}', 'presence_state', true),
  ('conversation:' || t.id('c_open'), 'presence', '{"tap_p": 2}', 'presence_state', true),
  ('tap:other', 'broadcast', '{"tap_o": 1}', 'x', true),
  ('conversation:*', 'broadcast', '{"tap_o": 2}', 'x', true),
  ('realtime:*', 'broadcast', '{"tap_o": 3}', 'x', true),
  ('user:' || t.id('s2'), 'broadcast', '{"tap_o": 4}', 'message_hidden', false);
select set_config('tap.topic', 'user:' || t.id('s1'), true);
select t.x('M-realtime-06/OS: presence on her own topic is never readable', 's1', $$select 1 from realtime.messages where payload->>'tap_p' = '1'$$, '0');
select set_config('tap.topic', 'conversation:' || t.id('c_open'), true);
select t.xs('M-realtime-06/AT+OS: presence on a conversation she is in is never readable', array['tA', 's1'], $$select 1 from realtime.messages where payload->>'tap_p' = '2'$$, '0');
select set_config('tap.topic', 'tap:other', true);
select t.xs('M-realtime-08/AD+AT+OS+XS: any other topic, private, reads nothing', array['adm','tA','tB','s1','s2'], $$select 1 from realtime.messages where payload->>'tap_o' = '1'$$, '0');
select set_config('tap.topic', 'conversation:*', true);
select t.xs('M-realtime-08: a wildcard topic reads nothing', array['adm','tA','s1'], $$select 1 from realtime.messages where payload->>'tap_o' = '2'$$, '0');
select set_config('tap.topic', 'realtime:*', true);
select t.xs('M-realtime-08: realtime:* reads nothing (M-leak-21)', array['adm','tA','s1'], $$select 1 from realtime.messages where payload->>'tap_o' = '3'$$, '0');
select set_config('tap.topic', 'tap:other', true);
select t.x('M-realtime-07/AN: signed out reads nothing on any topic', 'anon', $$select 1 from realtime.messages where payload->>'tap_o' = '1'$$, '0');
select is((select count(*) from pg_publication_tables where pubname = 'supabase_realtime' and schemaname in ('public', 'private', 'auth', 'storage')), 0::bigint,
  'M-realtime-09 / M-realtime-14: the publication supabase_realtime contains no table of this app (so Postgres Changes sends nothing)');
select is((select count(*) from pg_publication where pubname = 'supabase_realtime' and puballtables), 0::bigint,
  'M-realtime-14: the publication is not FOR ALL TABLES');
select is((select count(*) from pg_publication_tables where schemaname = 'public'), 0::bigint,
  'M-realtime-14: no publication at all contains a table of the public schema');

select * from finish();
rollback;
