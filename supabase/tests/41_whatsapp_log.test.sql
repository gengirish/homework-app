-- docs/rls-matrix.md section 4: whatsapp_log (M-whatsapp_log-01 to 07). Fixture rows: w_s1 (queued), w_s2 (sent), both on hw_pub.
begin;
\ir helpers.sqlinc
select * from no_plan();

select t.x('M-whatsapp_log-01/AD: reads both rows', 'adm', $$select 1 from public.whatsapp_log where id::text like '7a700000%'$$, '2');
select t.x('M-whatsapp_log-01/AT: reads nothing', 'tA', $$select 1 from public.whatsapp_log where id::text like '7a700000%'$$, '0');
select t.x('M-whatsapp_log-01/OT: reads nothing', 'tB', $$select 1 from public.whatsapp_log where id::text like '7a700000%'$$, '0');
select t.x('M-whatsapp_log-01/OS: reads nothing', 's1', $$select 1 from public.whatsapp_log where id::text like '7a700000%'$$, '0');
select t.x('M-whatsapp_log-01/XS: reads nothing', 's2', $$select 1 from public.whatsapp_log where id::text like '7a700000%'$$, '0');
select t.xs('M-whatsapp_log-01/SU: reads nothing', t.grp('SU'), $$select 1 from public.whatsapp_log where id::text like '7a700000%'$$, '0');
select t.x('M-whatsapp_log-01/AN: reads is refused', 'anon', $$select 1 from public.whatsapp_log where id::text like '7a700000%'$$, 'E:42501');
select t.x('M-whatsapp_log-02/AD: insert is refused', 'adm', $$insert into public.whatsapp_log (homework_id, student_id, template) values (t.id('hw_pub2'), t.id('s2'), 'tap2')$$, 'E:42501');
select t.x('M-whatsapp_log-02/AT: insert is refused', 'tA', $$insert into public.whatsapp_log (homework_id, student_id, template) values (t.id('hw_pub2'), t.id('s2'), 'tap2')$$, 'E:42501');
select t.x('M-whatsapp_log-02/OT: insert is refused', 'tB', $$insert into public.whatsapp_log (homework_id, student_id, template) values (t.id('hw_pub2'), t.id('s2'), 'tap2')$$, 'E:42501');
select t.x('M-whatsapp_log-02/OS: insert is refused', 's1', $$insert into public.whatsapp_log (homework_id, student_id, template) values (t.id('hw_pub2'), t.id('s2'), 'tap2')$$, 'E:42501');
select t.x('M-whatsapp_log-02/XS: insert is refused', 's2', $$insert into public.whatsapp_log (homework_id, student_id, template) values (t.id('hw_pub2'), t.id('s2'), 'tap2')$$, 'E:42501');
select t.xs('M-whatsapp_log-02/SU: insert is refused', t.grp('SU'), $$insert into public.whatsapp_log (homework_id, student_id, template) values (t.id('hw_pub2'), t.id('s2'), 'tap2')$$, 'E:42501');
select t.x('M-whatsapp_log-02/AN: insert is refused', 'anon', $$insert into public.whatsapp_log (homework_id, student_id, template) values (t.id('hw_pub2'), t.id('s2'), 'tap2')$$, 'E:42501');
select t.x('M-whatsapp_log-03/AD: update is refused', 'adm', $$update public.whatsapp_log set status = 'sent' where id = t.id('w_s1')$$, 'E:42501');
select t.x('M-whatsapp_log-03/AT: update is refused', 'tA', $$update public.whatsapp_log set status = 'sent' where id = t.id('w_s1')$$, 'E:42501');
select t.x('M-whatsapp_log-03/OT: update is refused', 'tB', $$update public.whatsapp_log set status = 'sent' where id = t.id('w_s1')$$, 'E:42501');
select t.x('M-whatsapp_log-03/OS: update is refused', 's1', $$update public.whatsapp_log set status = 'sent' where id = t.id('w_s1')$$, 'E:42501');
select t.x('M-whatsapp_log-03/XS: update is refused', 's2', $$update public.whatsapp_log set status = 'sent' where id = t.id('w_s1')$$, 'E:42501');
select t.xs('M-whatsapp_log-03/SU: update is refused', t.grp('SU'), $$update public.whatsapp_log set status = 'sent' where id = t.id('w_s1')$$, 'E:42501');
select t.x('M-whatsapp_log-03/AN: update is refused', 'anon', $$update public.whatsapp_log set status = 'sent' where id = t.id('w_s1')$$, 'E:42501');
select t.x('M-whatsapp_log-04/AD: delete is refused', 'adm', $$delete from public.whatsapp_log where id = t.id('w_s1')$$, 'E:42501');
select t.x('M-whatsapp_log-04/AT: delete is refused', 'tA', $$delete from public.whatsapp_log where id = t.id('w_s1')$$, 'E:42501');
select t.x('M-whatsapp_log-04/OT: delete is refused', 'tB', $$delete from public.whatsapp_log where id = t.id('w_s1')$$, 'E:42501');
select t.x('M-whatsapp_log-04/OS: delete is refused', 's1', $$delete from public.whatsapp_log where id = t.id('w_s1')$$, 'E:42501');
select t.x('M-whatsapp_log-04/XS: delete is refused', 's2', $$delete from public.whatsapp_log where id = t.id('w_s1')$$, 'E:42501');
select t.xs('M-whatsapp_log-04/SU: delete is refused', t.grp('SU'), $$delete from public.whatsapp_log where id = t.id('w_s1')$$, 'E:42501');
select t.x('M-whatsapp_log-04/AN: delete is refused', 'anon', $$delete from public.whatsapp_log where id = t.id('w_s1')$$, 'E:42501');

select t.x('M-whatsapp_log-02/AD: the grant is select only, an admin cannot even change one column', 'adm', $$update public.whatsapp_log set error_code = 'x'$$, 'E:42501');
select ok(not has_table_privilege('authenticated', 'public.whatsapp_log', 'insert, update, delete, truncate'), 'M-whatsapp_log-05/AD: authenticated has only select; no user token can write');
select ok(has_table_privilege('authenticated', 'public.whatsapp_log', 'select'), 'M-whatsapp_log-01/AD: authenticated holds select (RLS then limits it to admins)');
select ok(not has_table_privilege('anon', 'public.whatsapp_log', 'select, insert, update, delete'), 'M-whatsapp_log-01/AN: anon holds no privilege');
select t.x('M-whatsapp_log-05/OT: nothing a teacher can send changes the log', 'tB', $$update public.whatsapp_log set status = 'failed'$$, 'E:42501');
select t.x('M-whatsapp_log-05/AT: the assigned teacher cannot see which of her students were messaged', 'tA', $$select 1 from public.whatsapp_log where homework_id = t.id('hw_pub')$$, '0');
select t.x('M-whatsapp_log-05/AD: no row exists for the draft homework (publish_homework creates rows; its behaviour belongs to the section 5 tests)', 'adm', $$select 1 from public.whatsapp_log where homework_id = t.id('hw_draft')$$, '0');

-- 06 no phone or email column
select is((select array_agg(column_name::text order by ordinal_position) from information_schema.columns where table_schema = 'public' and table_name = 'whatsapp_log'),
  array['id','homework_id','student_id','channel','template','status','attempts','claimed_until','meta_message_id','error_code','sent_at','delivered_at','read_at','failed_at','created_at'],
  'M-whatsapp_log-06/AD: the column list is exactly the one in the matrix');
select is((select count(*) from information_schema.columns where table_schema = 'public' and table_name = 'whatsapp_log' and column_name ~* '(phone|email|mail|mobile|msisdn|address|contact|number|recipient|^to$)'), 0::bigint,
  'M-whatsapp_log-06/AT: no column is named like a phone number or an email');
select is((select data_type from information_schema.columns where table_schema = 'public' and table_name = 'whatsapp_log' and column_name = 'error_code'), 'text', 'M-whatsapp_log-06/OT: error_code is a plain text code column');
select is((select count(*) from public.whatsapp_log w join public.student_contacts c on true where w.id::text like '7a700000%' and (to_jsonb(w)::text like '%' || coalesce(c.phone,'~~~~') || '%' or to_jsonb(w)::text like '%' || coalesce(c.guardian_phone,'~~~~') || '%' or to_jsonb(w)::text like '%' || c.email || '%')), 0::bigint,
  'M-whatsapp_log-06/OS: no fixture row contains any contact value of any student');
select t.x('M-whatsapp_log-06/XS: students read nothing from it', 's2', $$select channel, template, error_code from public.whatsapp_log$$, '0');
select t.xs('M-whatsapp_log-06/SU: nor do people who can''t act', t.grp('SU'), $$select error_code from public.whatsapp_log$$, '0');
select t.x('M-whatsapp_log-06/AN: nor signed out', 'anon', $$select error_code from public.whatsapp_log$$, 'E:42501');

-- 07 unique (homework, student, template), checked as the table owner because users cannot write
select t.x('M-whatsapp_log-07/AD: (table owner) the same homework, student and template twice gives 23505', 'su', $$insert into public.whatsapp_log (homework_id, student_id, template) values (t.id('hw_pub'), t.id('s1'), 'tap_template')$$, 'E:23505');
select t.x('M-whatsapp_log-07/AT: (table owner) the same homework and student with another template is fine', 'su', $$insert into public.whatsapp_log (homework_id, student_id, template) values (t.id('hw_pub'), t.id('s1'), 'other_tpl')$$, '1');
select t.x('M-whatsapp_log-07/OT: (table owner) another student, same template is fine', 'su', $$insert into public.whatsapp_log (homework_id, student_id, template) values (t.id('hw_pub'), t.id('st_susp'), 'tap_template')$$, '1');
select t.x('M-whatsapp_log-07/OS: (table owner) a row for a student who is not a recipient of the homework is refused (foreign key 23503)', 'su', $$insert into public.whatsapp_log (homework_id, student_id, template) values (t.id('hw_pub2'), t.id('s6'), 'tap_template')$$, 'E:23503');
select t.x('M-whatsapp_log-07/XS: users never reach the constraint, they are refused first', 's2', $$insert into public.whatsapp_log (homework_id, student_id, template) values (t.id('hw_pub'), t.id('s1'), 'tap_template')$$, 'E:42501');
select t.xs('M-whatsapp_log-07/SU: same for people who can''t act', t.grp('SU'), $$insert into public.whatsapp_log (homework_id, student_id, template) values (t.id('hw_pub'), t.id('s1'), 'tap_template')$$, 'E:42501');
select t.x('M-whatsapp_log-07/AN: same signed out', 'anon', $$insert into public.whatsapp_log (homework_id, student_id, template) values (t.id('hw_pub'), t.id('s1'), 'tap_template')$$, 'E:42501');

select * from finish();
rollback;
