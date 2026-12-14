-- docs/rls-matrix.md section 4: auth.users and every other table in the auth schema (M-auth-01 to 10),
-- plus M-approved_email_changes-06 (an approval works once, for one user and one address, until it expires).
-- M-auth-05 (accounts change only through the server, with the secret key) and M-auth-06 (a user sees her own login email in
-- her session, which is not a table read) cannot be seen from SQL; the lead tests them in tests/api.
-- Some tests run as the table owner ('su') in several statements; the triggers apply to every role, the owner included.
begin;
\ir helpers.sqlinc
select * from no_plan();

-- s2 has a login email that is currently marked undeliverable, so that "email_deliverable becomes true" means something
update public.profiles set email_deliverable = false where id = t.id('s2');


select t.x('M-auth-01/AD: select on auth.users is refused', 'adm', $$select 1 from auth.users where id::text like '7a700000%'$$, 'E:42501');
select t.x('M-auth-01/AT: select on auth.users is refused', 'tA', $$select 1 from auth.users where id::text like '7a700000%'$$, 'E:42501');
select t.x('M-auth-01/OT: select on auth.users is refused', 'tB', $$select 1 from auth.users where id::text like '7a700000%'$$, 'E:42501');
select t.x('M-auth-01/OS: select on auth.users is refused', 's1', $$select 1 from auth.users where id::text like '7a700000%'$$, 'E:42501');
select t.x('M-auth-01/XS: select on auth.users is refused', 's2', $$select 1 from auth.users where id::text like '7a700000%'$$, 'E:42501');
select t.xs('M-auth-01/SU: select on auth.users is refused', t.grp('SU'), $$select 1 from auth.users where id::text like '7a700000%'$$, 'E:42501');
select t.x('M-auth-01/AN: select on auth.users is refused', 'anon', $$select 1 from auth.users where id::text like '7a700000%'$$, 'E:42501');

select t.x('M-auth-02/AD: insert on auth.users is refused', 'adm', $$insert into auth.users (id, email) values (gen_random_uuid(), 'tap-new@example.com')$$, 'E:42501');
select t.x('M-auth-02/AT: insert on auth.users is refused', 'tA', $$insert into auth.users (id, email) values (gen_random_uuid(), 'tap-new@example.com')$$, 'E:42501');
select t.x('M-auth-02/OT: insert on auth.users is refused', 'tB', $$insert into auth.users (id, email) values (gen_random_uuid(), 'tap-new@example.com')$$, 'E:42501');
select t.x('M-auth-02/OS: insert on auth.users is refused', 's1', $$insert into auth.users (id, email) values (gen_random_uuid(), 'tap-new@example.com')$$, 'E:42501');
select t.x('M-auth-02/XS: insert on auth.users is refused', 's2', $$insert into auth.users (id, email) values (gen_random_uuid(), 'tap-new@example.com')$$, 'E:42501');
select t.xs('M-auth-02/SU: insert on auth.users is refused', t.grp('SU'), $$insert into auth.users (id, email) values (gen_random_uuid(), 'tap-new@example.com')$$, 'E:42501');
select t.x('M-auth-02/AN: insert on auth.users is refused', 'anon', $$insert into auth.users (id, email) values (gen_random_uuid(), 'tap-new@example.com')$$, 'E:42501');

select t.x('M-auth-03/AD: update on auth.users is refused', 'adm', $$update auth.users set email = 'tap-changed@example.com' where id = t.id('s1')$$, 'E:42501');
select t.x('M-auth-03/AT: update on auth.users is refused', 'tA', $$update auth.users set email = 'tap-changed@example.com' where id = t.id('s1')$$, 'E:42501');
select t.x('M-auth-03/OT: update on auth.users is refused', 'tB', $$update auth.users set email = 'tap-changed@example.com' where id = t.id('s1')$$, 'E:42501');
select t.x('M-auth-03/OS: update on auth.users is refused', 's1', $$update auth.users set email = 'tap-changed@example.com' where id = t.id('s1')$$, 'E:42501');
select t.x('M-auth-03/XS: update on auth.users is refused', 's2', $$update auth.users set email = 'tap-changed@example.com' where id = t.id('s1')$$, 'E:42501');
select t.xs('M-auth-03/SU: update on auth.users is refused', t.grp('SU'), $$update auth.users set email = 'tap-changed@example.com' where id = t.id('s1')$$, 'E:42501');
select t.x('M-auth-03/AN: update on auth.users is refused', 'anon', $$update auth.users set email = 'tap-changed@example.com' where id = t.id('s1')$$, 'E:42501');

select t.x('M-auth-04/AD: delete on auth.users is refused', 'adm', $$delete from auth.users where id = t.id('s1')$$, 'E:42501');
select t.x('M-auth-04/AT: delete on auth.users is refused', 'tA', $$delete from auth.users where id = t.id('s1')$$, 'E:42501');
select t.x('M-auth-04/OT: delete on auth.users is refused', 'tB', $$delete from auth.users where id = t.id('s1')$$, 'E:42501');
select t.x('M-auth-04/OS: delete on auth.users is refused', 's1', $$delete from auth.users where id = t.id('s1')$$, 'E:42501');
select t.x('M-auth-04/XS: delete on auth.users is refused', 's2', $$delete from auth.users where id = t.id('s1')$$, 'E:42501');
select t.xs('M-auth-04/SU: delete on auth.users is refused', t.grp('SU'), $$delete from auth.users where id = t.id('s1')$$, 'E:42501');
select t.x('M-auth-04/AN: delete on auth.users is refused', 'anon', $$delete from auth.users where id = t.id('s1')$$, 'E:42501');

-- every table in the auth schema: no grant for anon, authenticated or public
select is((select count(*) from information_schema.role_table_grants where table_schema = 'auth' and grantee in ('anon', 'authenticated', 'PUBLIC')), 0::bigint,
  'M-auth-01/AD: no table in the auth schema has any grant for anon, authenticated or PUBLIC');
select is((select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace
           where n.nspname = 'auth' and c.relkind in ('r', 'v', 'm', 'p') and (has_table_privilege('authenticated', c.oid, 'select, insert, update, delete, truncate') or has_table_privilege('anon', c.oid, 'select, insert, update, delete, truncate'))), 0::bigint,
  'M-auth-02/AN: no table or view in the auth schema is readable or writable by authenticated or anon');
select t.x('M-auth-01/AD: other auth tables (sessions) are refused too', 'adm', $$select 1 from auth.sessions$$, 'E:42501');
select t.x('M-auth-01/AT: identities', 'tA', $$select 1 from auth.identities$$, 'E:42501');
select t.x('M-auth-01/OT: refresh_tokens', 'tB', $$select 1 from auth.refresh_tokens$$, 'E:42501');
select t.x('M-auth-01/OS: mfa_factors', 's1', $$select 1 from auth.mfa_factors$$, 'E:42501');
select t.x('M-auth-01/XS: sessions, a student cannot even see her own', 's2', $$select 1 from auth.sessions$$, 'E:42501');
select t.xs('M-auth-01/SU: sessions', t.grp('SU'), $$select 1 from auth.sessions$$, 'E:42501');
select t.x('M-auth-01/AN: identities', 'anon', $$select 1 from auth.identities$$, 'E:42501');
select t.x('M-auth-04/AD: an admin cannot delete a session', 'adm', $$delete from auth.sessions where user_id = t.id('s1')$$, 'E:42501');
select t.x('M-auth-03/AT: nor a teacher end a student''s session', 'tA', $$update auth.sessions set not_after = now() where user_id = t.id('s1')$$, 'E:42501');

-- 07 no view or function in public hands out an email from auth
select is((select count(*) from pg_views where schemaname = 'public' and definition ~* 'auth\.(users|identities)'), 0::bigint,
  'M-auth-07/AD: no public view reads auth.users or auth.identities');
select is((select count(*) from pg_matviews where schemaname = 'public' and definition ~* 'auth\.(users|identities)'), 0::bigint,
  'M-auth-07/AT: no public materialised view does');
select is((select count(*) from pg_proc p where p.pronamespace = 'public'::regnamespace and has_function_privilege('authenticated', p.oid, 'execute') and p.prosrc ~* 'auth\.(users|identities)'), 0::bigint,
  'M-auth-07/OT: no public function that authenticated can run refers to auth.users or auth.identities');
select is((select count(*) from pg_proc p where p.pronamespace = 'public'::regnamespace and has_function_privilege('anon', p.oid, 'execute')), 0::bigint,
  'M-auth-07/AN: anon can run no public function');
select t.x('M-auth-07/AD: my_account answers about the admin without an email (no key and no value that looks like one)', 'adm', $$select 1 from public.my_account() a where to_jsonb(a)::text ~* '(mail|@)'$$, '0');
select t.x('M-auth-07/AT: ... for a teacher', 'tA', $$select 1 from public.my_account() a where to_jsonb(a)::text ~* '(mail|@)'$$, '0');
select t.x('M-auth-07/OT: ... for another teacher', 'tB', $$select 1 from public.my_account() a where to_jsonb(a)::text ~* '(mail|@)'$$, '0');
select t.x('M-auth-07/OS: ... for a student', 's1', $$select 1 from public.my_account() a where to_jsonb(a)::text ~* '(mail|@)'$$, '0');
select t.x('M-auth-07/XS: ... for another student', 's2', $$select 1 from public.my_account() a where to_jsonb(a)::text ~* '(mail|@)'$$, '0');
select t.xs('M-auth-07/SU: ... for people who can''t act, who still get their own answer', t.grp('SU'), $$select 1 from public.my_account() a where to_jsonb(a)::text ~* '(mail|@)'$$, '0');
select t.x('M-auth-07/AN: signed out gets 42501', 'anon', $$select 1 from public.my_account()$$, 'E:42501');
select is((select count(*) from information_schema.columns where table_schema = 'public' and table_name = 'profiles' and column_name ~* 'mail' and column_name <> 'email_deliverable'), 0::bigint, 'M-auth-07/AD: profiles has no column that holds an email');
select is((select count(*) from information_schema.columns where table_schema = 'public' and table_schema <> 'student_contacts' and table_name in ('classes','sections','subjects','class_members','teacher_assignments','groups','group_members','homework','homework_targets','homework_recipients','submissions','submission_files','evaluations','conversations','messages','message_flags','notifications','whatsapp_log','settings') and column_name ~* '(mail|phone|address)'), 0::bigint, 'M-auth-07/AT: no other public table has an email, phone or address column');

-- 08 a user can edit her own user_metadata, so nothing may rely on it: a token that claims to be admin in its metadata gains nothing


select is(t.run('meta:s1', $$select 1 from public.audit_log$$), t.run('s1', $$select 1 from public.audit_log$$), 'M-auth-08/OS: a token claiming admin in user_metadata and app_metadata reads exactly what the honest token reads from audit_log');
select is(t.run('meta:s1', $$select 1 from public.student_contacts$$), t.run('s1', $$select 1 from public.student_contacts$$), 'M-auth-08/OS: a token claiming admin in user_metadata and app_metadata reads exactly what the honest token reads from student_contacts');
select is(t.run('meta:s1', $$select 1 from public.settings$$), t.run('s1', $$select 1 from public.settings$$), 'M-auth-08/OS: a token claiming admin in user_metadata and app_metadata reads exactly what the honest token reads from settings');
select is(t.run('meta:s1', $$select 1 from public.whatsapp_log$$), t.run('s1', $$select 1 from public.whatsapp_log$$), 'M-auth-08/OS: a token claiming admin in user_metadata and app_metadata reads exactly what the honest token reads from whatsapp_log');
select is(t.run('meta:s1', $$select id from public.profiles$$), t.run('s1', $$select id from public.profiles$$), 'M-auth-08/OS: a token claiming admin in user_metadata and app_metadata reads exactly what the honest token reads from profiles (same rows as without the claim)');
select is(t.run('meta:s1', $$select 1 from public.homework$$), t.run('s1', $$select 1 from public.homework$$), 'M-auth-08/OS: a token claiming admin in user_metadata and app_metadata reads exactly what the honest token reads from homework');
select is(t.run('meta:s1', $$select 1 from public.submissions$$), t.run('s1', $$select 1 from public.submissions$$), 'M-auth-08/OS: a token claiming admin in user_metadata and app_metadata reads exactly what the honest token reads from submissions');
select is(t.run('meta:s1', $$select 1 from public.messages$$), t.run('s1', $$select 1 from public.messages$$), 'M-auth-08/OS: a token claiming admin in user_metadata and app_metadata reads exactly what the honest token reads from messages');
select is(t.run('meta:s1', $$select 1 from public.notifications$$), t.run('s1', $$select 1 from public.notifications$$), 'M-auth-08/OS: a token claiming admin in user_metadata and app_metadata reads exactly what the honest token reads from notifications');
select t.x('M-auth-08/OS: ... and cannot hide a message', 'meta:s1', $$select public.hide_message(t.id('m1'), 'x')$$, 'E:P0001:not_found');
select t.x('M-auth-08/OS: ... or write an audit entry', 'meta:s1', $$select public.log_admin_event(p_action => 'user.invite_sent', p_target_user => t.id('s1'))$$, 'E:P0001:not_found');
select t.z('M-auth-08/OS: ... or change the settings', 'meta:s1', $$update public.settings set school_name = 'Hacked'$$, t.snap('public.settings'));
select is(t.run('meta:s2', $$select 1 from public.audit_log$$), t.run('s2', $$select 1 from public.audit_log$$), 'M-auth-08/XS: a token claiming admin in user_metadata and app_metadata reads exactly what the honest token reads from audit_log');
select is(t.run('meta:s2', $$select 1 from public.student_contacts$$), t.run('s2', $$select 1 from public.student_contacts$$), 'M-auth-08/XS: a token claiming admin in user_metadata and app_metadata reads exactly what the honest token reads from student_contacts');
select is(t.run('meta:s2', $$select 1 from public.settings$$), t.run('s2', $$select 1 from public.settings$$), 'M-auth-08/XS: a token claiming admin in user_metadata and app_metadata reads exactly what the honest token reads from settings');
select is(t.run('meta:s2', $$select 1 from public.whatsapp_log$$), t.run('s2', $$select 1 from public.whatsapp_log$$), 'M-auth-08/XS: a token claiming admin in user_metadata and app_metadata reads exactly what the honest token reads from whatsapp_log');
select is(t.run('meta:s2', $$select id from public.profiles$$), t.run('s2', $$select id from public.profiles$$), 'M-auth-08/XS: a token claiming admin in user_metadata and app_metadata reads exactly what the honest token reads from profiles (same rows as without the claim)');
select is(t.run('meta:s2', $$select 1 from public.homework$$), t.run('s2', $$select 1 from public.homework$$), 'M-auth-08/XS: a token claiming admin in user_metadata and app_metadata reads exactly what the honest token reads from homework');
select is(t.run('meta:s2', $$select 1 from public.submissions$$), t.run('s2', $$select 1 from public.submissions$$), 'M-auth-08/XS: a token claiming admin in user_metadata and app_metadata reads exactly what the honest token reads from submissions');
select is(t.run('meta:s2', $$select 1 from public.messages$$), t.run('s2', $$select 1 from public.messages$$), 'M-auth-08/XS: a token claiming admin in user_metadata and app_metadata reads exactly what the honest token reads from messages');
select is(t.run('meta:s2', $$select 1 from public.notifications$$), t.run('s2', $$select 1 from public.notifications$$), 'M-auth-08/XS: a token claiming admin in user_metadata and app_metadata reads exactly what the honest token reads from notifications');
select t.x('M-auth-08/XS: ... and cannot hide a message', 'meta:s2', $$select public.hide_message(t.id('m1'), 'x')$$, 'E:P0001:not_found');
select t.x('M-auth-08/XS: ... or write an audit entry', 'meta:s2', $$select public.log_admin_event(p_action => 'user.invite_sent', p_target_user => t.id('s1'))$$, 'E:P0001:not_found');
select t.z('M-auth-08/XS: ... or change the settings', 'meta:s2', $$update public.settings set school_name = 'Hacked'$$, t.snap('public.settings'));
select is(t.run('meta:tA', $$select 1 from public.audit_log$$), t.run('tA', $$select 1 from public.audit_log$$), 'M-auth-08/AT: a token claiming admin in user_metadata and app_metadata reads exactly what the honest token reads from audit_log');
select is(t.run('meta:tA', $$select 1 from public.student_contacts$$), t.run('tA', $$select 1 from public.student_contacts$$), 'M-auth-08/AT: a token claiming admin in user_metadata and app_metadata reads exactly what the honest token reads from student_contacts');
select is(t.run('meta:tA', $$select 1 from public.settings$$), t.run('tA', $$select 1 from public.settings$$), 'M-auth-08/AT: a token claiming admin in user_metadata and app_metadata reads exactly what the honest token reads from settings');
select is(t.run('meta:tA', $$select 1 from public.whatsapp_log$$), t.run('tA', $$select 1 from public.whatsapp_log$$), 'M-auth-08/AT: a token claiming admin in user_metadata and app_metadata reads exactly what the honest token reads from whatsapp_log');
select is(t.run('meta:tA', $$select id from public.profiles$$), t.run('tA', $$select id from public.profiles$$), 'M-auth-08/AT: a token claiming admin in user_metadata and app_metadata reads exactly what the honest token reads from profiles (same rows as without the claim)');
select is(t.run('meta:tA', $$select 1 from public.homework$$), t.run('tA', $$select 1 from public.homework$$), 'M-auth-08/AT: a token claiming admin in user_metadata and app_metadata reads exactly what the honest token reads from homework');
select is(t.run('meta:tA', $$select 1 from public.submissions$$), t.run('tA', $$select 1 from public.submissions$$), 'M-auth-08/AT: a token claiming admin in user_metadata and app_metadata reads exactly what the honest token reads from submissions');
select is(t.run('meta:tA', $$select 1 from public.messages$$), t.run('tA', $$select 1 from public.messages$$), 'M-auth-08/AT: a token claiming admin in user_metadata and app_metadata reads exactly what the honest token reads from messages');
select is(t.run('meta:tA', $$select 1 from public.notifications$$), t.run('tA', $$select 1 from public.notifications$$), 'M-auth-08/AT: a token claiming admin in user_metadata and app_metadata reads exactly what the honest token reads from notifications');
select t.x('M-auth-08/AT: ... and cannot hide a message', 'meta:tA', $$select public.hide_message(t.id('m1'), 'x')$$, 'E:P0001:not_found');
select t.x('M-auth-08/AT: ... or write an audit entry', 'meta:tA', $$select public.log_admin_event(p_action => 'user.invite_sent', p_target_user => t.id('s1'))$$, 'E:P0001:not_found');
select t.z('M-auth-08/AT: ... or change the settings', 'meta:tA', $$update public.settings set school_name = 'Hacked'$$, t.snap('public.settings'));
select is(t.run('meta:tB', $$select 1 from public.audit_log$$), t.run('tB', $$select 1 from public.audit_log$$), 'M-auth-08/OT: a token claiming admin in user_metadata and app_metadata reads exactly what the honest token reads from audit_log');
select is(t.run('meta:tB', $$select 1 from public.student_contacts$$), t.run('tB', $$select 1 from public.student_contacts$$), 'M-auth-08/OT: a token claiming admin in user_metadata and app_metadata reads exactly what the honest token reads from student_contacts');
select is(t.run('meta:tB', $$select 1 from public.settings$$), t.run('tB', $$select 1 from public.settings$$), 'M-auth-08/OT: a token claiming admin in user_metadata and app_metadata reads exactly what the honest token reads from settings');
select is(t.run('meta:tB', $$select 1 from public.whatsapp_log$$), t.run('tB', $$select 1 from public.whatsapp_log$$), 'M-auth-08/OT: a token claiming admin in user_metadata and app_metadata reads exactly what the honest token reads from whatsapp_log');
select is(t.run('meta:tB', $$select id from public.profiles$$), t.run('tB', $$select id from public.profiles$$), 'M-auth-08/OT: a token claiming admin in user_metadata and app_metadata reads exactly what the honest token reads from profiles (same rows as without the claim)');
select is(t.run('meta:tB', $$select 1 from public.homework$$), t.run('tB', $$select 1 from public.homework$$), 'M-auth-08/OT: a token claiming admin in user_metadata and app_metadata reads exactly what the honest token reads from homework');
select is(t.run('meta:tB', $$select 1 from public.submissions$$), t.run('tB', $$select 1 from public.submissions$$), 'M-auth-08/OT: a token claiming admin in user_metadata and app_metadata reads exactly what the honest token reads from submissions');
select is(t.run('meta:tB', $$select 1 from public.messages$$), t.run('tB', $$select 1 from public.messages$$), 'M-auth-08/OT: a token claiming admin in user_metadata and app_metadata reads exactly what the honest token reads from messages');
select is(t.run('meta:tB', $$select 1 from public.notifications$$), t.run('tB', $$select 1 from public.notifications$$), 'M-auth-08/OT: a token claiming admin in user_metadata and app_metadata reads exactly what the honest token reads from notifications');
select t.x('M-auth-08/OT: ... and cannot hide a message', 'meta:tB', $$select public.hide_message(t.id('m1'), 'x')$$, 'E:P0001:not_found');
select t.x('M-auth-08/OT: ... or write an audit entry', 'meta:tB', $$select public.log_admin_event(p_action => 'user.invite_sent', p_target_user => t.id('s1'))$$, 'E:P0001:not_found');
select t.z('M-auth-08/OT: ... or change the settings', 'meta:tB', $$update public.settings set school_name = 'Hacked'$$, t.snap('public.settings'));
select t.x('M-auth-08/AD: an admin with a plain token is still an admin (the claims do not matter, the profile does)', 'adm', $$select 1 from public.settings$$, '1');
select t.x('M-auth-08/SU: a suspended admin whose metadata says admin reads nothing', 'meta:adm_susp', $$select 1 from public.audit_log$$, '0');
select t.x('M-auth-08/AN: an anon token that claims admin in metadata is still refused', 'anon', $$select 1 from public.audit_log$$, 'E:42501');


-- 09 the trigger on auth.users (run as the test connection, the table owner: the CLI's test user is not a superuser and cannot become supabase_auth_admin)
select t.x('M-auth-09/AD: a new email without approval is refused (the trigger applies to every role; the test connection is the table owner, not the Auth role)', 'su', $$update auth.users set email = 'tap-new-s1@example.com' where id = t.id('s1')$$, 'E:P0001:email_change_refused');
select t.x('M-auth-09/AT: a new email_change value without approval is refused (the trigger applies to every role; the test connection is the table owner, not the Auth role)', 'su', $$update auth.users set email_change = 'tap-new-s1@example.com' where id = t.id('s1')$$, 'E:P0001:email_change_refused');
select t.x('M-auth-09/OT: ... for a teacher''s login too', 'su', $$update auth.users set email = 'tap-new-tb@example.com' where id = t.id('tB')$$, 'E:P0001:email_change_refused');
select t.x('M-auth-09/AD: ... for an admin''s login too', 'su', $$update auth.users set email = 'tap-new-adm@example.com' where id = t.id('adm')$$, 'E:P0001:email_change_refused');
select t.x('M-auth-09/XS: the table owner cannot get around it either', 'su', $$update auth.users set email = 'tap-new-s2@example.com' where id = t.id('s2')$$, 'E:P0001:email_change_refused');
select t.x('M-auth-09/OS: and the case of the address does not matter (upper case is a new value)', 'su', $$update auth.users set email = 'TAP-S1@EXAMPLE.COM' where id = t.id('s1')$$, 'E:P0001:email_change_refused');
select t.x('M-auth-09/AD: clearing a pending change is always allowed', 'su', $$update auth.users set email_change = '', email_change_token_new = '' where id = t.id('s1')$$, '1');
select t.x('M-auth-09/AT: a new password without approval is refused', 'su', $$update auth.users set encrypted_password = 'x2' where id = t.id('s1')$$, 'E:P0001:password_change_refused');
select t.x('M-auth-09/AT: with an approval it is allowed, once', 'su',
  $$with ok as (select public.approve_password_change(t.id('s1'))) update auth.users set last_sign_in_at = now() from ok where id = t.id('s1')$$, '1');
select public.approve_password_change(t.id('s1'));
select is((select count(*) from auth.sessions where user_id = t.id('s1')), 0::bigint, 'M-approved_password_changes-01/AT: the approval ends every session first');
update auth.users set encrypted_password = 'x3' where id = t.id('s1');
select is((select encrypted_password::text from auth.users where id = t.id('s1')), 'x3', 'M-approved_password_changes-01/AT: the approved change is saved');
select t.x('M-approved_password_changes-01/AT: a second change with the same approval is refused', 'su', $$update auth.users set encrypted_password = 'x4' where id = t.id('s1')$$, 'E:P0001:password_change_refused');
select public.approve_password_change(t.id('s1'));
update private.approved_password_changes set expires_at = now() - interval '1 second';
select t.x('M-approved_password_changes-01/AT: so is one with an approval that has expired', 'su', $$update auth.users set encrypted_password = 'x4' where id = t.id('s1')$$, 'E:P0001:password_change_refused');
select public.approve_password_change(t.id('s2'));
select t.x('M-approved_password_changes-01/AT: and one with an approval for someone else', 'su', $$update auth.users set encrypted_password = 'x4' where id = t.id('s1')$$, 'E:P0001:password_change_refused');
select t.xs('M-approved_password_changes-01/AD: nobody with a token can approve', array['adm', 'tA', 's1', 'anon'], $$select public.approve_password_change(t.id('s1'))$$, 'E:42501');
select t.xs('M-approved_password_changes-01/AD: or read or write the table', array['adm', 'tA', 's1', 'anon', 'service'], $$insert into private.approved_password_changes (user_id) values (t.id('s2'))$$, 'E:42501');
select t.x('M-auth-09/OT: so is recording a sign-in', 'su', $$update auth.users set last_sign_in_at = now() where id = t.id('s1')$$, '1');
select t.x('M-auth-09/OS: writing the same email back is not a change', 'su', $$update auth.users set email = email where id = t.id('s1')$$, '1');
select t.x('M-auth-09/XS: creating an account is not affected', 'su',
  $$insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at, confirmation_token, recovery_token, email_change, email_change_token_new, email_change_token_current, reauthentication_token, phone_change, phone_change_token)
    values ('00000000-0000-0000-0000-000000000000', gen_random_uuid(), 'authenticated', 'authenticated', 'tap-brand-new@example.com', 'x', now(), '{}', '{}', now(), now(), '', '', '', '', '', '', '', '')$$, '1');
select t.x('M-auth-09/SU: (no token is involved: a trigger works the same for the account of a suspended person)', 'su', $$update auth.users set email = 'tap-new-susp@example.com' where id = t.id('st_susp')$$, 'E:P0001:email_change_refused');
select t.x('M-auth-09/AN: signed out cannot reach the table at all', 'anon', $$update auth.users set email = 'tap-new-s1@example.com' where id = t.id('s1')$$, 'E:42501');

-- M-approved_email_changes-06 and M-auth-10: an approval is used once, for one user and one address, until it expires
select t.xe('M-approved_email_changes-06/AD: the server (service_role) records an approval made by an admin', 'service',
  $$select public.approve_email_change(t.id('adm'), t.id('s2'), 'tap-new-s2@example.com')$$,
  $$select count(*)::text || '|' || (select approved_by = t.id('adm') from private.approved_email_changes where user_id = t.id('s2'))::text || '|' || (select (expires_at > now() and expires_at <= now() + interval '5 minutes')::text from private.approved_email_changes where user_id = t.id('s2'))$$, null, '1|1|true|true');
select t.x('M-approved_email_changes-06/AT: a teacher cannot call approve_email_change (server-only)', 'tA', $$select public.approve_email_change(t.id('adm'), t.id('s2'), 'tap-new-s2@example.com')$$, 'E:42501');
select t.x('M-approved_email_changes-06/OT: nor can another teacher', 'tB', $$select public.approve_email_change(t.id('adm'), t.id('s2'), 'tap-new-s2@example.com')$$, 'E:42501');
select t.x('M-approved_email_changes-06/OS: nor a student for herself', 's1', $$select public.approve_email_change(t.id('s1'), t.id('s1'), 'tap-new-s1@example.com')$$, 'E:42501');
select t.x('M-approved_email_changes-06/XS: nor another student', 's2', $$select public.approve_email_change(t.id('s2'), t.id('s2'), 'tap-new-s2@example.com')$$, 'E:42501');
select t.xs('M-approved_email_changes-06/SU: nor people who can''t act', t.grp('SU'), $$select public.approve_email_change(%me%, t.id('s2'), 'tap-new-s2@example.com')$$, 'E:42501');
select t.x('M-approved_email_changes-06/AN: nor anyone signed out', 'anon', $$select public.approve_email_change(t.id('adm'), t.id('s2'), 'tap-new-s2@example.com')$$, 'E:42501');
select t.x('M-approved_email_changes-06/AD: even an admin''s own token is refused: it is server-only', 'adm', $$select public.approve_email_change(t.id('adm'), t.id('s2'), 'tap-new-s2@example.com')$$, 'E:42501');
select t.x('M-approved_email_changes-06/AD: the server names an actor who is not an admin: not_found', 'service', $$select public.approve_email_change(t.id('tA'), t.id('s2'), 'tap-new-s2@example.com')$$, 'E:P0001:not_found');
select t.x('M-approved_email_changes-06/AT: ... a student as actor', 'service', $$select public.approve_email_change(t.id('s1'), t.id('s2'), 'tap-new-s2@example.com')$$, 'E:P0001:not_found');
select t.xs('M-approved_email_changes-06/SU: ... an admin who can''t act as actor', array['service'], $$select public.approve_email_change(t.id('adm_susp'), t.id('s2'), 'tap-new-s2@example.com')$$, 'E:P0001:not_found');
select t.x('M-approved_email_changes-06/SU: ... a deactivated admin', 'service', $$select public.approve_email_change(t.id('adm_deact'), t.id('s2'), 'tap-new-s2@example.com')$$, 'E:P0001:not_found');
select t.x('M-approved_email_changes-06/SU: ... an admin on a temporary password', 'service', $$select public.approve_email_change(t.id('adm_temp'), t.id('s2'), 'tap-new-s2@example.com')$$, 'E:P0001:not_found');


-- the approved change itself (multi-statement, run as the table owner so that one test can approve and change)
select t.xe('M-approved_email_changes-06/AD: an approval for this user and this exact address lets the change through', 'su',
  $$insert into private.approved_email_changes (user_id, new_email, approved_by) values (t.id('s2'), 'tap-new-s2@example.com', t.id('adm'));
    update auth.users set email = 'tap-new-s2@example.com' where id = t.id('s2')$$,
  $$select (select email from auth.users where id = t.id('s2')) || '|' || (select email from public.student_contacts where student_id = t.id('s2')) || '|' || (select email_deliverable::text from public.profiles where id = t.id('s2')) || '|' || (select count(*)::text from private.approved_email_changes where user_id = t.id('s2'))$$,
  null, '1|tap-new-s2@example.com|tap-new-s2@example.com|true|0');
select t.xe('M-auth-10/AD: the audit entry names the admin who approved it, and holds no address', 'su',
  $$insert into private.approved_email_changes (user_id, new_email, approved_by) values (t.id('s2'), 'tap-new-s2@example.com', t.id('adm'));
    update auth.users set email = 'tap-new-s2@example.com' where id = t.id('s2')$$,
  $$select (select count(*) > 0 from public.audit_log where actor_id = t.id('adm') and at = now() and action <> 'tap.fixture' and action <> 'user.invite_sent')::text || '|' ||
           (select count(*)::text from public.audit_log where (coalesce(before::text, '') || coalesce(after::text, '') || coalesce(reason, '') || coalesce(entity_id, '') || action) ~* '(tap-new-s2@|tap-s2@)')$$,
  null, '1|true|0');
select t.xe('M-auth-10/AT: for a teacher no student_contacts row exists and nothing else changes', 'su',
  $$insert into private.approved_email_changes (user_id, new_email, approved_by) values (t.id('tB'), 'tap-new-tb@example.com', t.id('adm'));
    update auth.users set email = 'tap-new-tb@example.com' where id = t.id('tB')$$,
  $$select (select email from auth.users where id = t.id('tB')) || '|' || (select count(*)::text from public.student_contacts where student_id = t.id('tB')) || '|' || (select count(*)::text from private.approved_email_changes where user_id = t.id('tB'))$$,
  null, '1|tap-new-tb@example.com|0|0');
select t.xe('M-approved_email_changes-06/OT: an approval for ANOTHER user does not let this change through', 'su',
  $$insert into private.approved_email_changes (user_id, new_email, approved_by) values (t.id('s1'), 'tap-new-s2@example.com', t.id('adm'));
    update auth.users set email = 'tap-new-s2@example.com' where id = t.id('s2')$$, null, null, 'E:P0001:email_change_refused');
select t.x('M-approved_email_changes-06/OS: an approval for ANOTHER address does not either', 'su',
  $$insert into private.approved_email_changes (user_id, new_email, approved_by) values (t.id('s2'), 'tap-other@example.com', t.id('adm'));
    update auth.users set email = 'tap-new-s2@example.com' where id = t.id('s2')$$, 'E:P0001:email_change_refused');
select t.x('M-approved_email_changes-06/XS: an expired approval does not', 'su',
  $$insert into private.approved_email_changes (user_id, new_email, approved_by, expires_at) values (t.id('s2'), 'tap-new-s2@example.com', t.id('adm'), now() - interval '1 second');
    update auth.users set email = 'tap-new-s2@example.com' where id = t.id('s2')$$, 'E:P0001:email_change_refused');
select t.x('M-approved_email_changes-06/SU: an approval does not cover email_change for a different address either', 'su',
  $$insert into private.approved_email_changes (user_id, new_email, approved_by) values (t.id('s2'), 'tap-new-s2@example.com', t.id('adm'));
    update auth.users set email_change = 'tap-different@example.com' where id = t.id('s2')$$, 'E:P0001:email_change_refused');
select t.x('M-approved_email_changes-06/AT: an approval is used up: a second change with the same approval is refused', 'su',
  $$insert into private.approved_email_changes (user_id, new_email, approved_by) values (t.id('s2'), 'tap-new-s2@example.com', t.id('adm'));
    update auth.users set email = 'tap-new-s2@example.com' where id = t.id('s2');
    update auth.users set email = 'tap-another-s2@example.com' where id = t.id('s2')$$, 'E:P0001:email_change_refused');
select t.x('M-approved_email_changes-06/AN: the same address a second time is a new change and refused too', 'su',
  $$insert into private.approved_email_changes (user_id, new_email, approved_by) values (t.id('s2'), 'tap-new-s2@example.com', t.id('adm'));
    update auth.users set email = 'tap-new-s2@example.com' where id = t.id('s2');
    update auth.users set email = 'tap-s2@example.com' where id = t.id('s2')$$, 'E:P0001:email_change_refused');
select t.x('M-approved_email_changes-06/AD: an approval can only be recorded for a real admin and user (foreign keys)', 'su',
  $$insert into private.approved_email_changes (user_id, new_email, approved_by) values (t.id('s2'), 'tap-new-s2@example.com', gen_random_uuid())$$, 'E:23503');
select t.x('M-approved_email_changes-06/AT: the stored address must be lower case (23514)', 'su',
  $$insert into private.approved_email_changes (user_id, new_email, approved_by) values (t.id('s2'), 'Tap-New@example.com', t.id('adm'))$$, 'E:23514');
select t.x('M-approved_email_changes-06/OT: one pending approval per user (a second row is 23505)', 'su',
  $$insert into private.approved_email_changes (user_id, new_email, approved_by) values (t.id('s2'), 'tap-a@example.com', t.id('adm')), (t.id('s2'), 'tap-b@example.com', t.id('adm'))$$, 'E:23505');

select * from finish();
rollback;
