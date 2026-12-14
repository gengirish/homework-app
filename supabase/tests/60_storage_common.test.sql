-- docs/rls-matrix.md section 4: storage rules shared by all buckets (M-storage-01, 07) and the three buckets' settings (M-config-07)
-- Fixture objects: three per bucket or fewer, ids like 7a700000..., one object per linked file and an orphan that nothing links to.
-- M-storage-02 to 04, 06, 08 to 15 are about the Storage API and the server, not SQL: the lead tests them in tests/api (see 99 list in 00_settings).
begin;
\ir helpers.sqlinc
select * from no_plan();

select is((select count(*) from storage.objects where id::text like '7a700000%'), 10::bigint, 'M-storage-01/AD: the fixture holds ten objects in total (so the zero rows below mean something)');
select t.x('M-storage-01/AD: no policy: select over all three buckets returns zero rows', 'adm', $$select 1 from storage.objects where id::text like '7a700000%'$$, '0');
select t.x('M-storage-01/AT: no policy: select over all three buckets returns zero rows', 'tA', $$select 1 from storage.objects where id::text like '7a700000%'$$, '0');
select t.x('M-storage-01/OT: no policy: select over all three buckets returns zero rows', 'tB', $$select 1 from storage.objects where id::text like '7a700000%'$$, '0');
select t.x('M-storage-01/OS: no policy: select over all three buckets returns zero rows', 's1', $$select 1 from storage.objects where id::text like '7a700000%'$$, '0');
select t.x('M-storage-01/XS: no policy: select over all three buckets returns zero rows', 's2', $$select 1 from storage.objects where id::text like '7a700000%'$$, '0');
select t.xs('M-storage-01/SU: no policy: select over all three buckets returns zero rows', t.grp('SU'), $$select 1 from storage.objects where id::text like '7a700000%'$$, '0');
select t.x('M-storage-01/AN: no policy: select over all three buckets returns zero rows', 'anon', $$select 1 from storage.objects where id::text like '7a700000%'$$, '0');
select t.x('M-storage-01/AD: insert is refused', 'adm', $$insert into storage.objects (bucket_id, name) values ('homework-pdfs', 'tap/x.pdf'), ('submission-files', 'tap/x.pdf'), ('chat-attachments', 'tap/x.pdf')$$, 'E:42501');
select t.x('M-storage-01/AT: insert is refused', 'tA', $$insert into storage.objects (bucket_id, name) values ('homework-pdfs', 'tap/x.pdf'), ('submission-files', 'tap/x.pdf'), ('chat-attachments', 'tap/x.pdf')$$, 'E:42501');
select t.x('M-storage-01/OT: insert is refused', 'tB', $$insert into storage.objects (bucket_id, name) values ('homework-pdfs', 'tap/x.pdf'), ('submission-files', 'tap/x.pdf'), ('chat-attachments', 'tap/x.pdf')$$, 'E:42501');
select t.x('M-storage-01/OS: insert is refused', 's1', $$insert into storage.objects (bucket_id, name) values ('homework-pdfs', 'tap/x.pdf'), ('submission-files', 'tap/x.pdf'), ('chat-attachments', 'tap/x.pdf')$$, 'E:42501');
select t.x('M-storage-01/XS: insert is refused', 's2', $$insert into storage.objects (bucket_id, name) values ('homework-pdfs', 'tap/x.pdf'), ('submission-files', 'tap/x.pdf'), ('chat-attachments', 'tap/x.pdf')$$, 'E:42501');
select t.xs('M-storage-01/SU: insert is refused', t.grp('SU'), $$insert into storage.objects (bucket_id, name) values ('homework-pdfs', 'tap/x.pdf'), ('submission-files', 'tap/x.pdf'), ('chat-attachments', 'tap/x.pdf')$$, 'E:42501');
select t.x('M-storage-01/AN: insert is refused', 'anon', $$insert into storage.objects (bucket_id, name) values ('homework-pdfs', 'tap/x.pdf'), ('submission-files', 'tap/x.pdf'), ('chat-attachments', 'tap/x.pdf')$$, 'E:42501');
select t.x('M-storage-01/AD: a bucket that does not exist is refused the same way', 'adm', $$insert into storage.objects (bucket_id, name) values ('tap-bucket', 'x')$$, 'E:42501');
select t.x('M-storage-01/AT: reading objects by name does not work either', 'tA', $$select 1 from storage.objects where name like '%.pdf'$$, '0');
select t.x('M-storage-01/OS: nor by owner', 's1', $$select 1 from storage.objects where owner_id = %me%::text or owner = %me%$$, '0');
select t.x('M-storage-01/AD: a signed-in token that lost its session reads nothing either', 'ghost:adm', $$select 1 from storage.objects$$, '0');
select t.x('M-storage-01/OS: a token with no session id', 'nosid:s1', $$select 1 from storage.objects$$, '0');
select t.x('M-storage-01/AD: a token claiming admin in its metadata', 'meta:s1', $$select 1 from storage.objects$$, '0');
select t.x('M-storage-01/AD: service_role is the server; it may read (the server checks access first, M-storage-03)', 'service', $$select 1 from storage.objects where id::text like '7a700000%'$$, '10');
select t.x('M-storage-07/AD: the three buckets are not readable through a user token', 'adm', $$select 1 from storage.buckets where id in ('homework-pdfs', 'submission-files', 'chat-attachments')$$, '0');
select t.x('M-storage-07/AT: the three buckets are not readable through a user token', 'tA', $$select 1 from storage.buckets where id in ('homework-pdfs', 'submission-files', 'chat-attachments')$$, '0');
select t.x('M-storage-07/OT: the three buckets are not readable through a user token', 'tB', $$select 1 from storage.buckets where id in ('homework-pdfs', 'submission-files', 'chat-attachments')$$, '0');
select t.x('M-storage-07/OS: the three buckets are not readable through a user token', 's1', $$select 1 from storage.buckets where id in ('homework-pdfs', 'submission-files', 'chat-attachments')$$, '0');
select t.x('M-storage-07/XS: the three buckets are not readable through a user token', 's2', $$select 1 from storage.buckets where id in ('homework-pdfs', 'submission-files', 'chat-attachments')$$, '0');
select t.xs('M-storage-07/SU: the three buckets are not readable through a user token', t.grp('SU'), $$select 1 from storage.buckets where id in ('homework-pdfs', 'submission-files', 'chat-attachments')$$, '0');
select t.x('M-storage-07/AN: the three buckets are not readable through a user token', 'anon', $$select 1 from storage.buckets where id in ('homework-pdfs', 'submission-files', 'chat-attachments')$$, '0');
select t.x('M-storage-07/AD: creating a bucket is refused', 'adm', $$insert into storage.buckets (id, name, public) values ('tap-new', 'tap-new', true)$$, 'E:42501');
select t.x('M-storage-07/AT: creating a bucket is refused', 'tA', $$insert into storage.buckets (id, name, public) values ('tap-new', 'tap-new', true)$$, 'E:42501');
select t.x('M-storage-07/OT: creating a bucket is refused', 'tB', $$insert into storage.buckets (id, name, public) values ('tap-new', 'tap-new', true)$$, 'E:42501');
select t.x('M-storage-07/OS: creating a bucket is refused', 's1', $$insert into storage.buckets (id, name, public) values ('tap-new', 'tap-new', true)$$, 'E:42501');
select t.x('M-storage-07/XS: creating a bucket is refused', 's2', $$insert into storage.buckets (id, name, public) values ('tap-new', 'tap-new', true)$$, 'E:42501');
select t.xs('M-storage-07/SU: creating a bucket is refused', t.grp('SU'), $$insert into storage.buckets (id, name, public) values ('tap-new', 'tap-new', true)$$, 'E:42501');
select t.x('M-storage-07/AN: creating a bucket is refused', 'anon', $$insert into storage.buckets (id, name, public) values ('tap-new', 'tap-new', true)$$, 'E:42501');
select t.xe('M-storage-07/AD: update changes no bucket and they are unchanged', 'adm', $$update storage.buckets set public = true where id in ('homework-pdfs', 'submission-files', 'chat-attachments')$$, null, t.snap('storage.buckets'), '0|same');
select t.xe('M-storage-07/AT: update changes no bucket and they are unchanged', 'tA', $$update storage.buckets set public = true where id in ('homework-pdfs', 'submission-files', 'chat-attachments')$$, null, t.snap('storage.buckets'), '0|same');
select t.xe('M-storage-07/OT: update changes no bucket and they are unchanged', 'tB', $$update storage.buckets set public = true where id in ('homework-pdfs', 'submission-files', 'chat-attachments')$$, null, t.snap('storage.buckets'), '0|same');
select t.xe('M-storage-07/OS: update changes no bucket and they are unchanged', 's1', $$update storage.buckets set public = true where id in ('homework-pdfs', 'submission-files', 'chat-attachments')$$, null, t.snap('storage.buckets'), '0|same');
select t.xe('M-storage-07/XS: update changes no bucket and they are unchanged', 's2', $$update storage.buckets set public = true where id in ('homework-pdfs', 'submission-files', 'chat-attachments')$$, null, t.snap('storage.buckets'), '0|same');
select t.xse('M-storage-07/SU: update changes no bucket', t.grp('SU'), $$update storage.buckets set public = true where id in ('homework-pdfs', 'submission-files', 'chat-attachments')$$, null, t.snap('storage.buckets'), '0|same');
select t.xe('M-storage-07/AN: update changes no bucket and they are unchanged', 'anon', $$update storage.buckets set public = true where id in ('homework-pdfs', 'submission-files', 'chat-attachments')$$, null, t.snap('storage.buckets'), '0|same');
select t.xin('M-storage-07/AD: delete removes no bucket', 'adm', $$delete from storage.buckets where id in ('homework-pdfs', 'submission-files', 'chat-attachments')$$, array['0', 'E:42501']);
select t.xin('M-storage-07/AT: delete removes no bucket', 'tA', $$delete from storage.buckets where id in ('homework-pdfs', 'submission-files', 'chat-attachments')$$, array['0', 'E:42501']);
select t.xin('M-storage-07/OT: delete removes no bucket', 'tB', $$delete from storage.buckets where id in ('homework-pdfs', 'submission-files', 'chat-attachments')$$, array['0', 'E:42501']);
select t.xin('M-storage-07/OS: delete removes no bucket', 's1', $$delete from storage.buckets where id in ('homework-pdfs', 'submission-files', 'chat-attachments')$$, array['0', 'E:42501']);
select t.xin('M-storage-07/XS: delete removes no bucket', 's2', $$delete from storage.buckets where id in ('homework-pdfs', 'submission-files', 'chat-attachments')$$, array['0', 'E:42501']);
select ok(t.sweep(t.grp('SU'), $$delete from storage.buckets where id in ('homework-pdfs', 'submission-files', 'chat-attachments')$$) in ('0', 'E:42501'), 'M-storage-07/SU: delete removes no bucket');
select t.xin('M-storage-07/AN: delete removes no bucket', 'anon', $$delete from storage.buckets where id in ('homework-pdfs', 'submission-files', 'chat-attachments')$$, array['0', 'E:42501']);
select is((select count(*) from storage.buckets where id in ('homework-pdfs', 'submission-files', 'chat-attachments')), 3::bigint, 'M-storage-07/AD: the three buckets exist');
select is((select count(*) from storage.buckets where id in ('homework-pdfs', 'submission-files', 'chat-attachments') and public is not true), 3::bigint, 'M-storage-07/AT: all three are private');
select is((select count(*) from storage.buckets where public), 0::bigint, 'M-storage-07/OT: no bucket at all is public');
select is((select count(*) from storage.buckets where id in ('homework-pdfs', 'submission-files', 'chat-attachments') and file_size_limit = 20971520), 3::bigint, 'M-storage-07/OS: all three have a size limit of 20 MB');
select is((select allowed_mime_types from storage.buckets where id = 'homework-pdfs'), array['application/pdf']::text[], 'M-storage-07/XS: homework-pdfs allows PDF only (M-homework-pdfs-09)');
select is((select array_agg(m order by m) from storage.buckets b, unnest(b.allowed_mime_types) m where b.id = 'submission-files'), array['application/pdf', 'image/jpeg', 'image/png']::text[], 'M-storage-07/SU: submission-files allows PDF, JPG and PNG');
select is((select array_agg(m order by m) from storage.buckets b, unnest(b.allowed_mime_types) m where b.id = 'chat-attachments'), array['application/pdf', 'image/jpeg', 'image/png']::text[], 'M-storage-07/AN: chat-attachments allows PDF, JPG and PNG');
select is((select count(*) from pg_policies where schemaname = 'storage' and tablename = 'objects' and (roles && array['authenticated', 'anon', 'public']::name[])), 0::bigint, 'M-storage-01/AT: storage.objects has no policy for authenticated, anon or public');
select is((select count(*) from pg_policies where schemaname = 'storage' and tablename = 'buckets' and (roles && array['authenticated', 'anon', 'public']::name[])), 0::bigint, 'M-storage-07/AT: storage.buckets has no policy for authenticated, anon or public');

select * from finish();
rollback;
