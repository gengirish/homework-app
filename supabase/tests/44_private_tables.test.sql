-- docs/rls-matrix.md section 4: private.rate_events and private.approved_email_changes
-- Nobody with a token has any grant: every operation is refused with 42501 for every role, admin included.
-- (M-approved_email_changes-06, the approval being used once, is in 45_auth.test.sql.)
begin;
\ir helpers.sqlinc
select * from no_plan();

select t.x('M-rate_events-01/AD: select is refused, no grant', 'adm', $$select 1 from private.rate_events$$, 'E:42501');
select t.x('M-rate_events-01/AT: select is refused, no grant', 'tA', $$select 1 from private.rate_events$$, 'E:42501');
select t.x('M-rate_events-01/OT: select is refused, no grant', 'tB', $$select 1 from private.rate_events$$, 'E:42501');
select t.x('M-rate_events-01/OS: select is refused, no grant', 's1', $$select 1 from private.rate_events$$, 'E:42501');
select t.x('M-rate_events-01/XS: select is refused, no grant', 's2', $$select 1 from private.rate_events$$, 'E:42501');
select t.xs('M-rate_events-01/SU: select is refused, no grant', t.grp('SU'), $$select 1 from private.rate_events$$, 'E:42501');
select t.x('M-rate_events-01/AN: select is refused, no grant', 'anon', $$select 1 from private.rate_events$$, 'E:42501');
select t.x('M-rate_events-02/AD: insert is refused, no grant', 'adm', $$insert into private.rate_events (user_id, kind) values (%me%, 'tap')$$, 'E:42501');
select t.x('M-rate_events-02/AT: insert is refused, no grant', 'tA', $$insert into private.rate_events (user_id, kind) values (%me%, 'tap')$$, 'E:42501');
select t.x('M-rate_events-02/OT: insert is refused, no grant', 'tB', $$insert into private.rate_events (user_id, kind) values (%me%, 'tap')$$, 'E:42501');
select t.x('M-rate_events-02/OS: insert is refused, no grant', 's1', $$insert into private.rate_events (user_id, kind) values (%me%, 'tap')$$, 'E:42501');
select t.x('M-rate_events-02/XS: insert is refused, no grant', 's2', $$insert into private.rate_events (user_id, kind) values (%me%, 'tap')$$, 'E:42501');
select t.xs('M-rate_events-02/SU: insert is refused, no grant', t.grp('SU'), $$insert into private.rate_events (user_id, kind) values (%me%, 'tap')$$, 'E:42501');
select t.x('M-rate_events-02/AN: insert is refused, no grant', 'anon', $$insert into private.rate_events (user_id, kind) values (%me%, 'tap')$$, 'E:42501');
select t.x('M-rate_events-03/AD: update is refused, no grant', 'adm', $$update private.rate_events set kind = 'x'$$, 'E:42501');
select t.x('M-rate_events-03/AT: update is refused, no grant', 'tA', $$update private.rate_events set kind = 'x'$$, 'E:42501');
select t.x('M-rate_events-03/OT: update is refused, no grant', 'tB', $$update private.rate_events set kind = 'x'$$, 'E:42501');
select t.x('M-rate_events-03/OS: update is refused, no grant', 's1', $$update private.rate_events set kind = 'x'$$, 'E:42501');
select t.x('M-rate_events-03/XS: update is refused, no grant', 's2', $$update private.rate_events set kind = 'x'$$, 'E:42501');
select t.xs('M-rate_events-03/SU: update is refused, no grant', t.grp('SU'), $$update private.rate_events set kind = 'x'$$, 'E:42501');
select t.x('M-rate_events-03/AN: update is refused, no grant', 'anon', $$update private.rate_events set kind = 'x'$$, 'E:42501');
select t.x('M-rate_events-04/AD: delete is refused, no grant', 'adm', $$delete from private.rate_events$$, 'E:42501');
select t.x('M-rate_events-04/AT: delete is refused, no grant', 'tA', $$delete from private.rate_events$$, 'E:42501');
select t.x('M-rate_events-04/OT: delete is refused, no grant', 'tB', $$delete from private.rate_events$$, 'E:42501');
select t.x('M-rate_events-04/OS: delete is refused, no grant', 's1', $$delete from private.rate_events$$, 'E:42501');
select t.x('M-rate_events-04/XS: delete is refused, no grant', 's2', $$delete from private.rate_events$$, 'E:42501');
select t.xs('M-rate_events-04/SU: delete is refused, no grant', t.grp('SU'), $$delete from private.rate_events$$, 'E:42501');
select t.x('M-rate_events-04/AN: delete is refused, no grant', 'anon', $$delete from private.rate_events$$, 'E:42501');

select ok(not has_table_privilege('authenticated', 'private.rate_events', 'select, insert, update, delete, truncate, references, trigger'), 'M-rate_events-05/AD: authenticated holds no privilege on private.rate_events');
select ok(not has_table_privilege('anon', 'private.rate_events', 'select, insert, update, delete, truncate, references, trigger'), 'M-rate_events-05/AN: anon holds no privilege on private.rate_events');
select ok(not exists (select 1 from information_schema.role_table_grants where table_schema = 'private' and table_name = 'rate_events' and grantee in ('anon','authenticated','public')), 'M-rate_events-05/AT: no grant row for anon, authenticated or public');

select t.x('M-approved_email_changes-01/AD: select is refused, no grant', 'adm', $$select 1 from private.approved_email_changes$$, 'E:42501');
select t.x('M-approved_email_changes-01/AT: select is refused, no grant', 'tA', $$select 1 from private.approved_email_changes$$, 'E:42501');
select t.x('M-approved_email_changes-01/OT: select is refused, no grant', 'tB', $$select 1 from private.approved_email_changes$$, 'E:42501');
select t.x('M-approved_email_changes-01/OS: select is refused, no grant', 's1', $$select 1 from private.approved_email_changes$$, 'E:42501');
select t.x('M-approved_email_changes-01/XS: select is refused, no grant', 's2', $$select 1 from private.approved_email_changes$$, 'E:42501');
select t.xs('M-approved_email_changes-01/SU: select is refused, no grant', t.grp('SU'), $$select 1 from private.approved_email_changes$$, 'E:42501');
select t.x('M-approved_email_changes-01/AN: select is refused, no grant', 'anon', $$select 1 from private.approved_email_changes$$, 'E:42501');
select t.x('M-approved_email_changes-02/AD: insert is refused, no grant', 'adm', $$insert into private.approved_email_changes (user_id, new_email, approved_by, expires_at) values (%me%, 'x@example.com', %me%, now() + interval '5 minutes')$$, 'E:42501');
select t.x('M-approved_email_changes-02/AT: insert is refused, no grant', 'tA', $$insert into private.approved_email_changes (user_id, new_email, approved_by, expires_at) values (%me%, 'x@example.com', %me%, now() + interval '5 minutes')$$, 'E:42501');
select t.x('M-approved_email_changes-02/OT: insert is refused, no grant', 'tB', $$insert into private.approved_email_changes (user_id, new_email, approved_by, expires_at) values (%me%, 'x@example.com', %me%, now() + interval '5 minutes')$$, 'E:42501');
select t.x('M-approved_email_changes-02/OS: insert is refused, no grant', 's1', $$insert into private.approved_email_changes (user_id, new_email, approved_by, expires_at) values (%me%, 'x@example.com', %me%, now() + interval '5 minutes')$$, 'E:42501');
select t.x('M-approved_email_changes-02/XS: insert is refused, no grant', 's2', $$insert into private.approved_email_changes (user_id, new_email, approved_by, expires_at) values (%me%, 'x@example.com', %me%, now() + interval '5 minutes')$$, 'E:42501');
select t.xs('M-approved_email_changes-02/SU: insert is refused, no grant', t.grp('SU'), $$insert into private.approved_email_changes (user_id, new_email, approved_by, expires_at) values (%me%, 'x@example.com', %me%, now() + interval '5 minutes')$$, 'E:42501');
select t.x('M-approved_email_changes-02/AN: insert is refused, no grant', 'anon', $$insert into private.approved_email_changes (user_id, new_email, approved_by, expires_at) values (%me%, 'x@example.com', %me%, now() + interval '5 minutes')$$, 'E:42501');
select t.x('M-approved_email_changes-03/AD: update is refused, no grant', 'adm', $$update private.approved_email_changes set new_email = 'y@example.com'$$, 'E:42501');
select t.x('M-approved_email_changes-03/AT: update is refused, no grant', 'tA', $$update private.approved_email_changes set new_email = 'y@example.com'$$, 'E:42501');
select t.x('M-approved_email_changes-03/OT: update is refused, no grant', 'tB', $$update private.approved_email_changes set new_email = 'y@example.com'$$, 'E:42501');
select t.x('M-approved_email_changes-03/OS: update is refused, no grant', 's1', $$update private.approved_email_changes set new_email = 'y@example.com'$$, 'E:42501');
select t.x('M-approved_email_changes-03/XS: update is refused, no grant', 's2', $$update private.approved_email_changes set new_email = 'y@example.com'$$, 'E:42501');
select t.xs('M-approved_email_changes-03/SU: update is refused, no grant', t.grp('SU'), $$update private.approved_email_changes set new_email = 'y@example.com'$$, 'E:42501');
select t.x('M-approved_email_changes-03/AN: update is refused, no grant', 'anon', $$update private.approved_email_changes set new_email = 'y@example.com'$$, 'E:42501');
select t.x('M-approved_email_changes-04/AD: delete is refused, no grant', 'adm', $$delete from private.approved_email_changes$$, 'E:42501');
select t.x('M-approved_email_changes-04/AT: delete is refused, no grant', 'tA', $$delete from private.approved_email_changes$$, 'E:42501');
select t.x('M-approved_email_changes-04/OT: delete is refused, no grant', 'tB', $$delete from private.approved_email_changes$$, 'E:42501');
select t.x('M-approved_email_changes-04/OS: delete is refused, no grant', 's1', $$delete from private.approved_email_changes$$, 'E:42501');
select t.x('M-approved_email_changes-04/XS: delete is refused, no grant', 's2', $$delete from private.approved_email_changes$$, 'E:42501');
select t.xs('M-approved_email_changes-04/SU: delete is refused, no grant', t.grp('SU'), $$delete from private.approved_email_changes$$, 'E:42501');
select t.x('M-approved_email_changes-04/AN: delete is refused, no grant', 'anon', $$delete from private.approved_email_changes$$, 'E:42501');

select ok(not has_table_privilege('authenticated', 'private.approved_email_changes', 'select, insert, update, delete, truncate, references, trigger'), 'M-approved_email_changes-05/AD: authenticated holds no privilege on private.approved_email_changes');
select ok(not has_table_privilege('anon', 'private.approved_email_changes', 'select, insert, update, delete, truncate, references, trigger'), 'M-approved_email_changes-05/AN: anon holds no privilege on private.approved_email_changes');
select ok(not exists (select 1 from information_schema.role_table_grants where table_schema = 'private' and table_name = 'approved_email_changes' and grantee in ('anon','authenticated','public')), 'M-approved_email_changes-05/AT: no grant row for anon, authenticated or public');

select * from finish();
rollback;
