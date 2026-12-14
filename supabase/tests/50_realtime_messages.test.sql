-- docs/rls-matrix.md section 4: realtime.messages (M-realtime_messages-01 to 06)
-- Two fixture rows (payload tap = 1 a broadcast, 2 a presence message). The select policy looks at realtime.topic(), not at the
-- row's own topic, so each check first sets the topic (the helper copies tap.topic into realtime.topic while acting).
-- M-realtime_messages-05 (a security-definer trigger sends the messages) and -06 (the Data API doesn't expose this schema)
-- cannot be seen from SQL beyond the insert refusals below; the lead tests the API in tests/api.
begin;
\ir helpers.sqlinc
select * from no_plan();

insert into realtime.messages (topic, extension, payload, private) values ('tap:b', 'broadcast', '{"tap": 1}', true), ('tap:p', 'presence', '{"tap": 2}', true);

create function t.rt(label text, who text, topic text, expected text, what int default 1) returns text language plpgsql as $f$
declare v_topic text;
begin
  execute 'select ' || topic into v_topic;
  perform set_config('tap.topic', v_topic, true);
  return is(t.run(who, 'select 1 from realtime.messages where payload->>''tap'' = ''' || what || ''''), expected, label || ' [topic ' || coalesce(v_topic, 'null') || ']');
end $f$;
grant execute on function t.rt(text, text, text, text, int) to public;

select t.rt($$M-realtime_messages-01/AD: an admin reads a broadcast on her own user topic$$, 'adm', $$'user:' || t.id('adm')$$, '1', 1);
select t.rt($$M-realtime_messages-01/AD: not on another person's user topic$$, 'adm', $$'user:' || t.id('tA')$$, '0', 1);
select t.rt($$M-realtime_messages-01/AD: not on a conversation topic, she is in no chat$$, 'adm', $$'conversation:' || t.id('c_open')$$, '0', 1);
select t.rt($$M-realtime_messages-01/AD: not on a conversation topic of a chat of someone else$$, 'adm', $$'conversation:' || t.id('c_s2')$$, '0', 1);
select t.rt($$M-realtime_messages-01/AD: not on an unknown topic$$, 'adm', $$'tap:anything'$$, '0', 1);
select t.rt($$M-realtime_messages-01/AD: not on an empty topic$$, 'adm', $$''$$, '0', 1);
select t.rt($$M-realtime_messages-01/AD: a presence message is never readable, even on her own topic$$, 'adm', $$'user:' || t.id('adm')$$, '0', 2);
select t.rt($$M-realtime_messages-01/AT: the assigned teacher reads on her own user topic$$, 'tA', $$'user:' || t.id('tA')$$, '1', 1);
select t.rt($$M-realtime_messages-01/AT: and on the conversation with her student (in_chat)$$, 'tA', $$'conversation:' || t.id('c_open')$$, '1', 1);
select t.rt($$M-realtime_messages-01/AT: and on the conversation with another of her students$$, 'tA', $$'conversation:' || t.id('c_s2')$$, '1', 1);
select t.rt($$M-realtime_messages-01/AT: not on a closed conversation of hers$$, 'tA', $$'conversation:' || t.id('c_closed')$$, '0', 1);
select t.rt($$M-realtime_messages-01/AT: not on a conversation between a colleague and her student$$, 'tA', $$'conversation:' || t.id('c_sci')$$, '0', 1);
select t.rt($$M-realtime_messages-01/AT: not on her student's user topic$$, 'tA', $$'user:' || t.id('s1')$$, '0', 1);
select t.rt($$M-realtime_messages-01/AT: not on a made-up conversation id$$, 'tA', $$'conversation:' || gen_random_uuid()$$, '0', 1);
select t.rt($$M-realtime_messages-01/AT: a malformed conversation id gives zero rows, not an error$$, 'tA', $$'conversation:not-a-uuid'$$, '0', 1);
select t.rt($$M-realtime_messages-01/AT: a conversation topic with trailing text$$, 'tA', $$'conversation:' || t.id('c_open') || 'x'$$, '0', 1);
select t.rt($$M-realtime_messages-01/AT: presence on a conversation she is in is not readable$$, 'tA', $$'conversation:' || t.id('c_open')$$, '0', 2);
select t.rt($$M-realtime_messages-01/OT: another teacher reads on her own user topic$$, 'tB', $$'user:' || t.id('tB')$$, '1', 1);
select t.rt($$M-realtime_messages-01/OT: not on a conversation of a colleague$$, 'tB', $$'conversation:' || t.id('c_open')$$, '0', 1);
select t.rt($$M-realtime_messages-01/OT: not on a user topic of a colleague$$, 'tB', $$'user:' || t.id('tA')$$, '0', 1);
select t.rt($$M-realtime_messages-01/OT: the teacher of another subject is not in tA's chat either$$, 'tSci', $$'conversation:' || t.id('c_open')$$, '0', 1);
select t.rt($$M-realtime_messages-01/OT: ... but is in her own chat with s1$$, 'tSci', $$'conversation:' || t.id('c_sci')$$, '1', 1);
select t.rt($$M-realtime_messages-01/OS: the owner student reads on her own user topic$$, 's1', $$'user:' || t.id('s1')$$, '1', 1);
select t.rt($$M-realtime_messages-01/OS: and on her conversation with tA$$, 's1', $$'conversation:' || t.id('c_open')$$, '1', 1);
select t.rt($$M-realtime_messages-01/OS: and on her conversation with the science teacher$$, 's1', $$'conversation:' || t.id('c_sci')$$, '1', 1);
select t.rt($$M-realtime_messages-01/OS: not on the closed conversation$$, 's1', $$'conversation:' || t.id('c_closed')$$, '0', 1);
select t.rt($$M-realtime_messages-01/OS: not on a classmate's conversation$$, 's1', $$'conversation:' || t.id('c_s2')$$, '0', 1);
select t.rt($$M-realtime_messages-01/OS: not on a classmate's user topic$$, 's1', $$'user:' || t.id('s2')$$, '0', 1);
select t.rt($$M-realtime_messages-01/OS: not on the teacher's user topic$$, 's1', $$'user:' || t.id('tA')$$, '0', 1);
select t.rt($$M-realtime_messages-01/OS: presence is not readable$$, 's1', $$'user:' || t.id('s1')$$, '0', 2);
select t.rt($$M-realtime_messages-01/XS: another student reads on her own user topic$$, 's2', $$'user:' || t.id('s2')$$, '1', 1);
select t.rt($$M-realtime_messages-01/XS: not on s1's conversation$$, 's2', $$'conversation:' || t.id('c_open')$$, '0', 1);
select t.rt($$M-realtime_messages-01/XS: not on s1's user topic$$, 's2', $$'user:' || t.id('s1')$$, '0', 1);
select t.rt($$M-realtime_messages-01/XS: but on her own conversation$$, 's2', $$'conversation:' || t.id('c_s2')$$, '1', 1);
select t.rt($$M-realtime_messages-01/XS: a transferred student whose teacher changed reads on her own conversation with the NEW teacher only: not on the old chat$$, 's6', $$'conversation:' || t.id('c_open')$$, '0', 1);
select t.rt($$M-realtime_messages-01/XS: ... her own user topic works$$, 's6', $$'user:' || t.id('s6')$$, '1', 1);
select t.rt($$M-realtime_messages-01/SU: adm_susp can't act and reads nothing on the own user topic$$, 'adm_susp', $$'user:' || t.id('adm_susp')$$, '0', 1);
select t.rt($$M-realtime_messages-01/SU: adm_susp reads nothing on a conversation topic of an existing chat of hers or of the open chat$$, 'adm_susp', $$'conversation:' || coalesce((select id::text from public.conversations where id::text like '7a700000%' and (teacher_id = t.id('adm_susp') or student_id = t.id('adm_susp')) limit 1), t.id('c_open')::text)$$, '0', 1);
select t.rt($$M-realtime_messages-01/SU: adm_deact can't act and reads nothing on the own user topic$$, 'adm_deact', $$'user:' || t.id('adm_deact')$$, '0', 1);
select t.rt($$M-realtime_messages-01/SU: adm_deact reads nothing on a conversation topic of an existing chat of hers or of the open chat$$, 'adm_deact', $$'conversation:' || coalesce((select id::text from public.conversations where id::text like '7a700000%' and (teacher_id = t.id('adm_deact') or student_id = t.id('adm_deact')) limit 1), t.id('c_open')::text)$$, '0', 1);
select t.rt($$M-realtime_messages-01/SU: adm_temp can't act and reads nothing on the own user topic$$, 'adm_temp', $$'user:' || t.id('adm_temp')$$, '0', 1);
select t.rt($$M-realtime_messages-01/SU: adm_temp reads nothing on a conversation topic of an existing chat of hers or of the open chat$$, 'adm_temp', $$'conversation:' || coalesce((select id::text from public.conversations where id::text like '7a700000%' and (teacher_id = t.id('adm_temp') or student_id = t.id('adm_temp')) limit 1), t.id('c_open')::text)$$, '0', 1);
select t.rt($$M-realtime_messages-01/SU: t_susp can't act and reads nothing on the own user topic$$, 't_susp', $$'user:' || t.id('t_susp')$$, '0', 1);
select t.rt($$M-realtime_messages-01/SU: t_susp reads nothing on a conversation topic of an existing chat of hers or of the open chat$$, 't_susp', $$'conversation:' || coalesce((select id::text from public.conversations where id::text like '7a700000%' and (teacher_id = t.id('t_susp') or student_id = t.id('t_susp')) limit 1), t.id('c_open')::text)$$, '0', 1);
select t.rt($$M-realtime_messages-01/SU: t_deact can't act and reads nothing on the own user topic$$, 't_deact', $$'user:' || t.id('t_deact')$$, '0', 1);
select t.rt($$M-realtime_messages-01/SU: t_deact reads nothing on a conversation topic of an existing chat of hers or of the open chat$$, 't_deact', $$'conversation:' || coalesce((select id::text from public.conversations where id::text like '7a700000%' and (teacher_id = t.id('t_deact') or student_id = t.id('t_deact')) limit 1), t.id('c_open')::text)$$, '0', 1);
select t.rt($$M-realtime_messages-01/SU: t_temp can't act and reads nothing on the own user topic$$, 't_temp', $$'user:' || t.id('t_temp')$$, '0', 1);
select t.rt($$M-realtime_messages-01/SU: t_temp reads nothing on a conversation topic of an existing chat of hers or of the open chat$$, 't_temp', $$'conversation:' || coalesce((select id::text from public.conversations where id::text like '7a700000%' and (teacher_id = t.id('t_temp') or student_id = t.id('t_temp')) limit 1), t.id('c_open')::text)$$, '0', 1);
select t.rt($$M-realtime_messages-01/SU: st_susp can't act and reads nothing on the own user topic$$, 'st_susp', $$'user:' || t.id('st_susp')$$, '0', 1);
select t.rt($$M-realtime_messages-01/SU: st_susp reads nothing on a conversation topic of an existing chat of hers or of the open chat$$, 'st_susp', $$'conversation:' || coalesce((select id::text from public.conversations where id::text like '7a700000%' and (teacher_id = t.id('st_susp') or student_id = t.id('st_susp')) limit 1), t.id('c_open')::text)$$, '0', 1);
select t.rt($$M-realtime_messages-01/SU: st_deact can't act and reads nothing on the own user topic$$, 'st_deact', $$'user:' || t.id('st_deact')$$, '0', 1);
select t.rt($$M-realtime_messages-01/SU: st_deact reads nothing on a conversation topic of an existing chat of hers or of the open chat$$, 'st_deact', $$'conversation:' || coalesce((select id::text from public.conversations where id::text like '7a700000%' and (teacher_id = t.id('st_deact') or student_id = t.id('st_deact')) limit 1), t.id('c_open')::text)$$, '0', 1);
select t.rt($$M-realtime_messages-01/SU: st_temp can't act and reads nothing on the own user topic$$, 'st_temp', $$'user:' || t.id('st_temp')$$, '0', 1);
select t.rt($$M-realtime_messages-01/SU: st_temp reads nothing on a conversation topic of an existing chat of hers or of the open chat$$, 'st_temp', $$'conversation:' || coalesce((select id::text from public.conversations where id::text like '7a700000%' and (teacher_id = t.id('st_temp') or student_id = t.id('st_temp')) limit 1), t.id('c_open')::text)$$, '0', 1);
select t.rt($$M-realtime_messages-01/AN: signed out reads nothing, on any topic$$, 'anon', $$'user:' || t.id('s1')$$, '0', 1);
select t.rt($$M-realtime_messages-01/AN: not on a conversation$$, 'anon', $$'conversation:' || t.id('c_open')$$, '0', 1);
select t.rt($$M-realtime_messages-01/AN: not on the topic of nobody$$, 'anon', $$'user:' || '00000000-0000-0000-0000-000000000000'$$, '0', 1);
select t.rt($$M-realtime_messages-01/SU: a token whose session has ended reads nothing (ghost session, admin)$$, 'ghost:adm', $$'user:' || t.id('adm')$$, '0', 1);
select t.rt($$M-realtime_messages-01/SU: ... a student with a dead session$$, 'ghost:s1', $$'user:' || t.id('s1')$$, '0', 1);
select t.rt($$M-realtime_messages-01/SU: ... and in her chat$$, 'ghost:s1', $$'conversation:' || t.id('c_open')$$, '0', 1);
select t.rt($$M-realtime_messages-01/SU: ... a token without a session id$$, 'nosid:s1', $$'user:' || t.id('s1')$$, '0', 1);
select t.rt($$M-realtime_messages-01/SU: ... a token with somebody else's session$$, 'wrongsid:s1', $$'user:' || t.id('s1')$$, '0', 1);
select t.rt($$M-realtime_messages-01/AD: a token that claims admin in its metadata reads nothing on a student's topic$$, 'meta:s1', $$'user:' || t.id('s2')$$, '0', 1);
select t.rt($$M-realtime_messages-01/OS: ... but still its own user topic$$, 'meta:s1', $$'user:' || t.id('s1')$$, '1', 1);

select set_config('tap.topic', 'user:' || t.id('adm'), true);
select t.x('M-realtime_messages-02/AD: insert is refused', 'adm', $$insert into realtime.messages (topic, extension, payload, private) values ('user:x', 'broadcast', '{"tap": 9}', true)$$, 'E:42501');
select t.x('M-realtime_messages-02/AT: insert is refused', 'tA', $$insert into realtime.messages (topic, extension, payload, private) values ('user:x', 'broadcast', '{"tap": 9}', true)$$, 'E:42501');
select t.x('M-realtime_messages-02/OT: insert is refused', 'tB', $$insert into realtime.messages (topic, extension, payload, private) values ('user:x', 'broadcast', '{"tap": 9}', true)$$, 'E:42501');
select t.x('M-realtime_messages-02/OS: insert is refused', 's1', $$insert into realtime.messages (topic, extension, payload, private) values ('user:x', 'broadcast', '{"tap": 9}', true)$$, 'E:42501');
select t.x('M-realtime_messages-02/XS: insert is refused', 's2', $$insert into realtime.messages (topic, extension, payload, private) values ('user:x', 'broadcast', '{"tap": 9}', true)$$, 'E:42501');
select t.x('M-realtime_messages-02/AN: insert is refused', 'anon', $$insert into realtime.messages (topic, extension, payload, private) values ('user:x', 'broadcast', '{"tap": 9}', true)$$, 'E:42501');
select t.xs('M-realtime_messages-02/SU: insert is refused', t.grp('SU'), $$insert into realtime.messages (topic, extension, payload, private) values ('user:x', 'broadcast', '{"tap": 9}', true)$$, 'E:42501');

select set_config('tap.topic', 'user:' || t.id('adm'), true);
select t.xe('M-realtime_messages-03/AD: update changes no row and the rows are unchanged', 'adm', $$update realtime.messages set payload = '{"tap": 7}' where payload->>'tap' = '1'$$, null, t.snap('realtime.messages'), '0|same');
select t.xe('M-realtime_messages-03/AT: update changes no row and the rows are unchanged', 'tA', $$update realtime.messages set payload = '{"tap": 7}' where payload->>'tap' = '1'$$, null, t.snap('realtime.messages'), '0|same');
select t.xe('M-realtime_messages-03/OT: update changes no row and the rows are unchanged', 'tB', $$update realtime.messages set payload = '{"tap": 7}' where payload->>'tap' = '1'$$, null, t.snap('realtime.messages'), '0|same');
select t.xe('M-realtime_messages-03/OS: update changes no row and the rows are unchanged', 's1', $$update realtime.messages set payload = '{"tap": 7}' where payload->>'tap' = '1'$$, null, t.snap('realtime.messages'), '0|same');
select t.xe('M-realtime_messages-03/XS: update changes no row and the rows are unchanged', 's2', $$update realtime.messages set payload = '{"tap": 7}' where payload->>'tap' = '1'$$, null, t.snap('realtime.messages'), '0|same');
select t.xe('M-realtime_messages-03/AN: update changes no row and the rows are unchanged', 'anon', $$update realtime.messages set payload = '{"tap": 7}' where payload->>'tap' = '1'$$, null, t.snap('realtime.messages'), '0|same');
select t.xse('M-realtime_messages-03/SU: update changes no row', t.grp('SU'), $$update realtime.messages set payload = '{"tap": 7}' where payload->>'tap' = '1'$$, null, t.snap('realtime.messages'), '0|same');

select set_config('tap.topic', 'user:' || t.id('adm'), true);
select t.xin('M-realtime_messages-04/AD: delete removes no row (the matrix gives no exact answer: zero rows or 42501)', 'adm', $$delete from realtime.messages where payload->>'tap' in ('1', '2')$$, array['0', 'E:42501']);
select t.xin('M-realtime_messages-04/AT: delete removes no row (the matrix gives no exact answer: zero rows or 42501)', 'tA', $$delete from realtime.messages where payload->>'tap' in ('1', '2')$$, array['0', 'E:42501']);
select t.xin('M-realtime_messages-04/OT: delete removes no row (the matrix gives no exact answer: zero rows or 42501)', 'tB', $$delete from realtime.messages where payload->>'tap' in ('1', '2')$$, array['0', 'E:42501']);
select t.xin('M-realtime_messages-04/OS: delete removes no row (the matrix gives no exact answer: zero rows or 42501)', 's1', $$delete from realtime.messages where payload->>'tap' in ('1', '2')$$, array['0', 'E:42501']);
select t.xin('M-realtime_messages-04/XS: delete removes no row (the matrix gives no exact answer: zero rows or 42501)', 's2', $$delete from realtime.messages where payload->>'tap' in ('1', '2')$$, array['0', 'E:42501']);
select t.xin('M-realtime_messages-04/AN: delete removes no row (the matrix gives no exact answer: zero rows or 42501)', 'anon', $$delete from realtime.messages where payload->>'tap' in ('1', '2')$$, array['0', 'E:42501']);
select ok(t.sweep(t.grp('SU'), $$delete from realtime.messages where payload->>'tap' in ('1', '2')$$) in ('0', 'E:42501'), 'M-realtime_messages-04/SU: the attempt removes no row');
select is((select count(*) from realtime.messages where payload->>'tap' in ('1', '2')), 2::bigint, 'M-realtime_messages-04/AD: after all the attempts both fixture rows are still there');

-- 05 the only sender is a trigger: nobody with a token can create a broadcast row, so a user cannot send on a private channel
select is((select count(*) from pg_policies where schemaname = 'realtime' and tablename = 'messages' and cmd in ('INSERT', 'ALL') and roles && array['authenticated', 'anon']::name[]), 0::bigint,
  'M-realtime_messages-05/AT: there is no INSERT policy for authenticated or anon');
select is((select count(*) from pg_policies where schemaname = 'realtime' and tablename = 'messages' and roles && array['anon', 'public']::name[]), 0::bigint,
  'M-realtime_messages-05/AN: no policy applies to anon');
-- 06 (the Data API doesn't expose the realtime schema) cannot be seen from SQL: tests/api.

select * from finish();
rollback;
