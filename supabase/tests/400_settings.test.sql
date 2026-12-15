-- docs/rls-matrix.md section 12: the settings that live in the database (G-config-03, 06, 07, 09, 11); the others are in tests/api/config.test.ts. Written from the matrix only; the policies and function bodies were not read.
-- Codes: AD coordinator, LD lead, TG/SG/PG in the group, OG other group, RM removed, AR archived group, SU can't act (nine kinds), AN signed out, SV secret key.
begin;
\ir helpers.sqlinc
select plan(14);
select is((select count(*) from pg_default_acl d join pg_namespace n on n.oid = d.defaclnamespace where n.nspname = 'public' and d.defaclrole = 'postgres'::regrole and (d.defaclacl::text like '%anon=%' or d.defaclacl::text like '%authenticated=%'))::text, '0', 'G-config-03: no default privileges for anon or authenticated in public');
select is((select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'public' and c.relkind in ('r', 'p') and (has_table_privilege('anon', c.oid, 'select') or has_table_privilege('anon', c.oid, 'insert') or has_table_privilege('anon', c.oid, 'update') or has_table_privilege('anon', c.oid, 'delete')))::text, '0', 'G-config-03: anon has no privilege on any table in public');
select is((select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'public' and c.relkind in ('S') and (has_sequence_privilege('anon', c.oid, 'usage') or has_sequence_privilege('authenticated', c.oid, 'usage')))::text, '0', 'G-config-03: neither anon nor authenticated can use any sequence in public');
select is((select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'public' and c.relkind in ('r', 'p', 'S') and pg_get_userbyid(c.relowner) <> 'postgres')::text, '0', 'G-config-03: every table and sequence in public belongs to the migration role');
select is((select count(*) from pg_publication_tables where schemaname = 'public')::text, '0', 'G-config-06: no table of the app is in the Realtime publication');
select is((select public::text from storage.buckets where id = 'chat-attachments')::text, 'false', 'G-config-07: the bucket chat-attachments is private');
select is((select file_size_limit::text from storage.buckets where id = 'chat-attachments')::text, '10485760', 'G-config-07: the size limit is 10 MB');
select is((select (select string_agg(x, ',' order by x) from unnest(allowed_mime_types) x) from storage.buckets where id = 'chat-attachments')::text, 'application/pdf,image/jpeg,image/png', 'G-config-07: only jpeg, png and pdf');
select is((select count(*) from storage.buckets where public)::text, '0', 'G-config-07: no bucket is public');
select is((select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'public' and c.relkind in ('r', 'p') and not c.relrowsecurity)::text, '0', 'G-config-09: row-level security is on for every table in public');
select is((select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'private' and c.relkind in ('r', 'p') and not c.relrowsecurity)::text, '0', 'G-config-09: and in private');
select is((select count(*) from pg_attribute a where a.attrelid = 'public.person_contacts'::regclass and a.attname in ('phone', 'email') and a.attstattarget = 0)::text, '2', 'G-config-11: statistics are off on the phone and email columns');
select is((select count(*) from pg_attribute a where a.attrelid = 'public.messages'::regclass and a.attname = 'body' and a.attstattarget = 0)::text, '1', 'G-config-11: statistics are off on the message body');
select is((select count(*) from pg_attribute a where a.attrelid = 'public.profiles'::regclass and a.attname = 'full_name' and a.attstattarget = 0)::text, '1', 'G-config-11: statistics are off on the full name');

select * from finish();
rollback;
