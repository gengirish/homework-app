-- docs/rls-matrix.md section 9: the settings the matrix depends on (M-config-01 to 10), and the check that every table has RLS on.
-- What cannot be seen from SQL is listed in the comment at the end of this file, with the reason, and goes to tests/api.
begin;
\ir helpers.sqlinc
select * from no_plan();

-- M-config-09 row-level security is on for every table in public and private -------------------------------------
select is((select string_agg(c.relname::text, ', ' order by c.relname) from pg_class c join pg_namespace n on n.oid = c.relnamespace
           where n.nspname in ('public', 'private') and c.relkind in ('r', 'p') and not c.relrowsecurity), null::text,
  'M-config-09/AD: every table in public and private has row-level security on (names listed if not)');
select cmp_ok((select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'public' and c.relkind in ('r', 'p')), '>=', 20::bigint,
  'M-config-09/AT: the check above looked at the whole schema (at least 20 tables in public)');
select is((select string_agg(c.relname::text, ', ') from pg_class c join pg_namespace n on n.oid = c.relnamespace
           where n.nspname = 'public' and c.relkind = 'v'), null::text, 'M-config-09/OT: there is no view in public at all (a view runs with its owner''s rights and skips RLS)');
-- a new table with RLS on and no policy gives nobody a row
create table public.tap_new_table (id int);
alter table public.tap_new_table enable row level security;
insert into public.tap_new_table values (1);
select t.x('M-config-03/AD: a table created after the migrations has no grant for the admin: 42501, not the data', 'adm', $$select 1 from public.tap_new_table$$, 'E:42501');
select t.x('M-config-03/AT: no grant for a teacher', 'tA', $$select 1 from public.tap_new_table$$, 'E:42501');
select t.x('M-config-03/OT: no grant for another teacher', 'tB', $$select 1 from public.tap_new_table$$, 'E:42501');
select t.x('M-config-03/OS: no grant for a student', 's1', $$select 1 from public.tap_new_table$$, 'E:42501');
select t.x('M-config-03/XS: no grant for another student', 's2', $$select 1 from public.tap_new_table$$, 'E:42501');
select t.xs('M-config-03/SU: no grant for people who can''t act', t.grp('SU'), $$select 1 from public.tap_new_table$$, 'E:42501');
select t.x('M-config-03/AN: no grant for anon', 'anon', $$select 1 from public.tap_new_table$$, 'E:42501');
select t.x('M-config-03/AD: nor may she write to it', 'adm', $$insert into public.tap_new_table values (2)$$, 'E:42501');
-- even when someone grants select by mistake, row-level security with no policy shows nothing
grant select on public.tap_new_table to anon, authenticated;
select t.x('M-config-09/AD: RLS on and no policy: an admin reads zero rows', 'adm', $$select 1 from public.tap_new_table$$, '0');
select t.x('M-config-09/AT: a teacher reads zero rows', 'tA', $$select 1 from public.tap_new_table$$, '0');
select t.x('M-config-09/OT: another teacher reads zero rows', 'tB', $$select 1 from public.tap_new_table$$, '0');
select t.x('M-config-09/OS: a student reads zero rows', 's1', $$select 1 from public.tap_new_table$$, '0');
select t.x('M-config-09/XS: another student reads zero rows', 's2', $$select 1 from public.tap_new_table$$, '0');
select t.xs('M-config-09/SU: people who can''t act read zero rows', t.grp('SU'), $$select 1 from public.tap_new_table$$, '0');
select t.x('M-config-09/AN: anon reads zero rows', 'anon', $$select 1 from public.tap_new_table$$, '0');
-- a function created after the migrations cannot be run by anon or authenticated
create function public.tap_new_function() returns int language sql as 'select 1';
select t.x('M-config-03/AD: a function created after the migrations cannot be run by an admin token: 42501', 'adm', $$select public.tap_new_function()$$, 'E:42501');
select t.x('M-config-03/AT: ... nor a teacher', 'tA', $$select public.tap_new_function()$$, 'E:42501');
select t.x('M-config-03/OT: ... nor another teacher', 'tB', $$select public.tap_new_function()$$, 'E:42501');
select t.x('M-config-03/OS: ... nor a student', 's1', $$select public.tap_new_function()$$, 'E:42501');
select t.x('M-config-03/XS: ... nor another student', 's2', $$select public.tap_new_function()$$, 'E:42501');
select t.xs('M-config-03/SU: ... nor people who can''t act', t.grp('SU'), $$select public.tap_new_function()$$, 'E:42501');
select t.x('M-config-03/AN: ... nor anon', 'anon', $$select public.tap_new_function()$$, 'E:42501');
create sequence public.tap_new_seq;
select t.x('M-config-03/AD: a sequence created after the migrations cannot be used by an admin token', 'adm', $$select nextval('public.tap_new_seq')$$, 'E:42501');
select t.x('M-config-03/AN: ... nor by anon', 'anon', $$select nextval('public.tap_new_seq')$$, 'E:42501');
-- the default privileges themselves
select is((select count(*) from pg_default_acl d cross join lateral aclexplode(d.defaclacl) a
           where d.defaclrole = (select oid from pg_roles where rolname = 'postgres')
             and d.defaclnamespace in ('public'::regnamespace, 0)
             and a.grantee in (select oid from pg_roles where rolname in ('anon', 'authenticated'))), 0::bigint,
  'M-config-03/AD: the default privileges of the migration role (postgres) in public grant nothing to anon or authenticated, on tables, sequences or functions');
-- Supabase's own role supabase_admin keeps wide defaults that a migration may not change. So check that nothing
-- in our schemas was made by it, or by any role but the migration role.
select is((select string_agg(c.relname::text, ', ') from pg_class c
           where c.relnamespace in ('public'::regnamespace, 'private'::regnamespace) and c.relowner <> 'postgres'::regrole), null::text,
  'M-config-03/AT: the migration role owns every table, view and sequence in public and private');
select is((select string_agg(p.proname::text, ', ') from pg_proc p
           where p.pronamespace in ('public'::regnamespace, 'private'::regnamespace) and p.proowner <> 'postgres'::regrole), null::text,
  'M-config-03/AT: and every function');
select is((select count(*) from pg_default_acl d cross join lateral aclexplode(d.defaclacl) a
           where d.defaclrole = (select oid from pg_roles where rolname = 'postgres') and d.defaclobjtype = 'f' and a.grantee = 0), 0::bigint,
  'M-config-03/AT: and no default EXECUTE for PUBLIC on functions');
select is((select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace
           where n.nspname = 'public' and c.relkind in ('r', 'p', 'v', 'm') and c.relname <> 'tap_new_table'
             and (has_table_privilege('anon', c.oid, 'select, insert, update, delete, truncate, references, trigger'))), 0::bigint,
  'M-config-03/OT: anon holds no privilege on any table in public (M-refusal-01)');
select is((select string_agg(c.relname::text, ', ') from pg_class c join pg_namespace n on n.oid = c.relnamespace
           where n.nspname = 'public' and c.relkind in ('r', 'p') and c.relname <> 'tap_new_table'
             and has_table_privilege('authenticated', c.oid, 'truncate, references, trigger')), null::text,
  'M-config-03/OS: authenticated holds no truncate, references or trigger privilege on any table');
select is((select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace
           where n.nspname = 'public' and c.relkind = 'S' and c.relname <> 'tap_new_seq'
             and (has_sequence_privilege('anon', c.oid, 'usage, select, update') or has_sequence_privilege('authenticated', c.oid, 'usage, select, update'))), 0::bigint,
  'M-config-03/XS: no sequence in public is usable by anon or authenticated');
select is((select count(*) from pg_proc p where p.pronamespace in ('public'::regnamespace, 'private'::regnamespace) and p.proname <> 'tap_new_function'
             and exists (select 1 from aclexplode(coalesce(p.proacl, acldefault('f', p.proowner))) a where a.grantee = 0 and a.privilege_type = 'EXECUTE')), 0::bigint,
  'M-config-03/SU: no function in public or private can be run by PUBLIC');

-- M-config-05 Realtime "Allow public access" is off ------------------------------------------------------------
-- The local stack has no way to set this. Check it on the hosted project (docs/progress.md).
select skip('M-config-05/AD: "Allow public access" can only be checked on the hosted project', 1);

-- M-config-06 no app table is in the Realtime publication ----------------------------------------------------------
select is((select string_agg(schemaname || '.' || tablename, ', ') from pg_publication_tables where pubname = 'supabase_realtime' and schemaname in ('public', 'private')), null::text,
  'M-config-06/AD: no table of this app is in the supabase_realtime publication (names listed if there are)');
select is((select count(*) from pg_publication where pubname = 'supabase_realtime' and puballtables), 0::bigint,
  'M-config-06/AT: the publication is not FOR ALL TABLES');
select is((select count(*) from pg_publication where puballtables and pubname not in ('supabase_realtime_messages_publication')), 0::bigint,
  'M-config-06/OT: no publication at all covers all tables');

-- M-config-07 the three buckets are private with limits (the detail is in 60_storage_common.test.sql) ---------------------
select is((select count(*) from storage.buckets where id in ('homework-pdfs', 'submission-files', 'chat-attachments') and not coalesce(public, false) and file_size_limit is not null and allowed_mime_types is not null), 3::bigint,
  'M-config-07/AD: all three buckets are private and have a size limit and a list of types');
select is((select count(*) from storage.buckets where coalesce(public, false)), 0::bigint, 'M-config-07/AN: and no bucket is public');

-- M-config-08 token life: has_live_session() refuses a token whose session has ended. A token with no live session does nothing:
select t.x('M-config-08/AD: an admin token whose session is gone reads nothing (ghost session)', 'ghost:adm', $$select 1 from public.settings$$, '0');
select t.x('M-config-08/AT: a teacher token whose session is gone reads nothing', 'ghost:tA', $$select 1 from public.homework$$, '0');
select t.x('M-config-08/OT: ... another teacher', 'ghost:tB', $$select 1 from public.profiles$$, '0');
select t.x('M-config-08/OS: a student token whose session is gone reads nothing', 'ghost:s1', $$select 1 from public.notifications$$, '0');
select t.x('M-config-08/XS: ... another student', 'ghost:s2', $$select 1 from public.submissions$$, '0');
select t.x('M-config-08/SU: a token with no session id at all reads nothing', 'nosid:adm', $$select 1 from public.audit_log$$, '0');
select t.x('M-config-08/SU: a token with somebody else''s session reads nothing', 'wrongsid:tA', $$select 1 from public.homework$$, '0');
select t.x('M-config-08/AN: signed out is refused', 'anon', $$select 1 from public.profiles$$, 'E:42501');
select t.x('M-config-08/AD: the token with a live session works (control)', 'adm', $$select 1 from public.settings$$, '1');
select t.x('M-config-08/AT: ... and a teacher''s (control)', 'tA', $$select 1 from public.homework where id = t.id('hw_pub')$$, '1');
select t.x('M-config-08/AT: writes by a ghost token do nothing', 'ghost:tA', $$update public.homework set title = 'x' where id = t.id('hw_draft')$$, '0');
select t.x('M-config-08/OS: ... and functions answer not_found', 'ghost:s1', $$select public.my_flagged_messages(t.id('c_open'))$$, 'E:P0001:not_found');
select t.x('M-config-08/AD: ... and an admin function too', 'ghost:adm', $$select public.hide_message(t.id('m1'), 'x')$$, 'E:P0001:not_found');
-- a session that ends while the token is still valid: the same token stops working at once
select t.x('M-config-08/OT: before the session ends, the token works', 'tB', $$select 1 from public.profiles where id = %me%$$, '1');
delete from auth.sessions where id = t.sid('tB');
select t.x('M-config-08/OT: after the session is gone the same token reads nothing', 'tB', $$select 1 from public.profiles where id = %me%$$, '0');
select t.x('M-config-08/OT: ... and cannot call a function', 'tB', $$select public.get_upload_limits()$$, 'E:P0001:not_found');

select * from finish();
rollback;

-- ===========================================================================================================
-- NOT TESTABLE FROM SQL (go to tests/api, run by the lead), with the reason
--   M-config-01  Sign-ups off (Supabase Auth). The setting lives in config.toml / the Auth service, not in the database.
--                Test: call the sign-up endpoint and expect an error and no new row in auth.users.
--   M-config-02  Anonymous, social, phone and one-time-code sign-in off. Same reason. Test: call each endpoint.
--   M-config-04  Exposed API schemas are `public` only (config.toml [api] schemas). PostgREST config, not a database fact.
--                Test: GET /rest/v1/ with another Accept-Profile (private, auth, storage, realtime) and expect an error.
--   M-config-08  Access token lifetime (config.toml jwt_expiry). Only the effect is tested above: a token without a live session is refused.
--   M-config-10  The secret key only in the four server modules of design.md section 5.3. A code search, not SQL.
--                Test: grep the repository for the secret key variable and for createClient(... service ...) outside those modules.
--   M-storage-02 The Storage API calls (list, download, sign, upload, move, copy, remove) all fail with a user token. SQL only proves
--                the table side (60 to 63: no row, no insert, no change); the API calls are tests/api.
--   M-storage-03, 04  Download and upload links. SQL proves the row condition the server relies on (the owning row is visible or not;
--                prepare_upload answers or gives not_found). The 60 second life and the signing itself are tests/api.
--   M-storage-06 The server takes the user id from the verified session, not from the body. Server code: tests/api.
--   M-storage-08 to 15  File check after upload, swapped object, old object (12 hours), leftovers, a failed upload is left alone,
--                attaching twice, cache time 0. These are steps of the server and of attach_homework_pdf, attach_submission_file,
--                send_attachment and unlinked_files, which belong to the section 5 tests and tests/api.
--   M-auth-05, M-auth-06  Accounts change only through Supabase Auth from the server; a user sees her own login email in her session.
--                Not table reads: tests/api.
--   M-realtime_messages-05 (a security-definer trigger sends) and -06 (the Data API doesn't expose the realtime schema).
--                SQL only proves there is no INSERT policy and the insert refusals; the sending triggers belong to section 6 tests.
--   M-profiles-09 "never copied from user_metadata" is tested only through the metadata token (45_auth, M-auth-08); the sign-up path
--                that could copy it is Supabase Auth and tests/api.
--   M-evaluations-07/08, M-submissions-07 and the matching function rules: the function behaviour belongs to the section 5 tests; the table
--                side is covered in 23 and 25 (including one failure kept in 25).
--   M-refusal-10 is a section 1 rule, applied in 50 and 60 to 63.
--   M-chat-attachments-07: the erased-message case is tested on the row condition (63); the admin download itself is tests/api.
-- ===========================================================================================================
