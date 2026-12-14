-- docs/rls-matrix.md section 4: settings (M-settings-01 to 07). The single settings row is the one created by the migration.
begin;
\ir helpers.sqlinc
select * from no_plan();

-- 01 select: admins only on the table, everybody else through get_upload_limits -----------------------------------
select t.x('M-settings-01/AD: an admin reads the one row', 'adm', $$select 1 from public.settings$$, '1');
select t.x('M-settings-01/AT: a teacher reads no row of the table', 'tA', $$select 1 from public.settings$$, '0');
select t.x('M-settings-01/OT: another teacher reads none', 'tB', $$select 1 from public.settings$$, '0');
select t.x('M-settings-01/OS: a student reads none', 's1', $$select 1 from public.settings$$, '0');
select t.x('M-settings-01/XS: another student reads none', 's2', $$select 1 from public.settings$$, '0');
select t.xs('M-settings-01/SU: people who can''t act read none, admins among them', t.grp('SU'), $$select 1 from public.settings$$, '0');
select t.x('M-settings-01/AN: refused', 'anon', $$select 1 from public.settings$$, 'E:42501');
select t.x('M-settings-01/AD: get_upload_limits answers one row', 'adm', $$select 1 from public.get_upload_limits()$$, '1');
select t.x('M-settings-01/AT: ... for a teacher', 'tA', $$select 1 from public.get_upload_limits()$$, '1');
select t.x('M-settings-01/OT: ... for another teacher', 'tB', $$select 1 from public.get_upload_limits()$$, '1');
select t.x('M-settings-01/OS: ... for a student', 's1', $$select 1 from public.get_upload_limits()$$, '1');
select t.x('M-settings-01/XS: ... for another student', 's2', $$select 1 from public.get_upload_limits()$$, '1');
select t.xs('M-settings-01/SU: people who can''t act get not_found', t.grp('SU'), $$select 1 from public.get_upload_limits()$$, 'E:P0001:not_found');
select t.x('M-settings-01/AN: signed out gets 42501', 'anon', $$select 1 from public.get_upload_limits()$$, 'E:42501');
select t.x('M-settings-01/AT: the function answers three values, no other setting', 'tA', $$select jsonb_object_keys(to_jsonb(l)) from public.get_upload_limits() l$$, '3');
select ok(exists (select 1 from pg_proc where proname = 'get_upload_limits' and pronamespace = 'public'::regnamespace and pg_get_function_result(oid) ~ 'max_file_mb' and pg_get_function_result(oid) !~ 'school|whatsapp|alert|updated'), 'M-settings-01/OT: the function''s result type holds the limits and no school name, template or alert setting');

-- 02 insert: nobody --------------------------------------------------------------------------------------------
select t.x('M-settings-02/AD: no insert, there is exactly one row', 'adm', $$insert into public.settings (id) values (false)$$, 'E:42501');
select t.x('M-settings-02/AT: no insert', 'tA', $$insert into public.settings default values$$, 'E:42501');
select t.x('M-settings-02/OT: no insert', 'tB', $$insert into public.settings default values$$, 'E:42501');
select t.x('M-settings-02/OS: no insert', 's1', $$insert into public.settings default values$$, 'E:42501');
select t.x('M-settings-02/XS: no insert', 's2', $$insert into public.settings default values$$, 'E:42501');
select t.xs('M-settings-02/SU: no insert', t.grp('SU'), $$insert into public.settings default values$$, 'E:42501');
select t.x('M-settings-02/AN: no insert', 'anon', $$insert into public.settings default values$$, 'E:42501');

-- 03 update: admins only, every column but id, updated_at, updated_by -------------------------------------------
select t.xe('M-settings-03/AD: school_name', 'adm', $$update public.settings set school_name = 'Tap School'$$, $$select school_name from public.settings$$, null, '1|Tap School');
select t.xe('M-settings-03/AD: max_file_mb', 'adm', $$update public.settings set max_file_mb = 5$$, $$select max_file_mb::text from public.settings$$, null, '1|5');
select t.xe('M-settings-03/AD: max_files_per_version', 'adm', $$update public.settings set max_files_per_version = 4$$, $$select max_files_per_version::text from public.settings$$, null, '1|4');
select t.xe('M-settings-03/AD: allowed_mime', 'adm', $$update public.settings set allowed_mime = array['application/pdf']$$, $$select allowed_mime::text from public.settings$$, null, '1|{application/pdf}');
select t.xe('M-settings-03/AD: whatsapp_template', 'adm', $$update public.settings set whatsapp_template = 'tap_tpl'$$, $$select whatsapp_template from public.settings$$, null, '1|tap_tpl');
select t.xe('M-settings-03/AD: whatsapp_template_language', 'adm', $$update public.settings set whatsapp_template_language = 'hi'$$, $$select whatsapp_template_language from public.settings$$, null, '1|hi');
select t.xe('M-settings-03/AD: alert_channel (to the value it already has, so nothing here depends on the list of channels)', 'adm', $$update public.settings set alert_channel = alert_channel$$, $$select 1::text$$, null, '1|1');
select t.x('M-settings-03/AD: id is not granted', 'adm', $$update public.settings set id = true$$, 'E:42501');
select t.x('M-settings-03/AD: updated_at is not granted', 'adm', $$update public.settings set updated_at = now()$$, 'E:42501');
select t.x('M-settings-03/AD: updated_by is not granted', 'adm', $$update public.settings set updated_by = t.id('tA')$$, 'E:42501');
select t.x('M-settings-03/AD: created_at is not granted either', 'adm', $$update public.settings set created_at = now()$$, 'E:42501');
select t.z('M-settings-03/AT: a teacher changes no row', 'tA', $$update public.settings set school_name = 'Hacked'$$, t.snap('public.settings'));
select t.z('M-settings-03/OT: another teacher changes none', 'tB', $$update public.settings set max_file_mb = 20$$, t.snap('public.settings'));
select t.z('M-settings-03/OS: a student changes none', 's1', $$update public.settings set max_files_per_version = 20$$, t.snap('public.settings'));
select t.z('M-settings-03/XS: another student changes none', 's2', $$update public.settings set school_name = 'Hacked'$$, t.snap('public.settings'));
select t.zs('M-settings-03/SU: people who can''t act change none, admins among them', t.grp('SU'), $$update public.settings set school_name = 'Hacked'$$, t.snap('public.settings'));
select t.x('M-settings-03/AN: signed out is refused', 'anon', $$update public.settings set school_name = 'Hacked'$$, 'E:42501');
select t.x('M-settings-03/AT: a column that no one may write is refused before the rows are looked at', 'tA', $$update public.settings set updated_by = %me%$$, 'E:42501');

-- 04 delete: nobody --------------------------------------------------------------------------------------------
select t.x('M-settings-04/AD: no delete', 'adm', $$delete from public.settings$$, 'E:42501');
select t.x('M-settings-04/AT: no delete', 'tA', $$delete from public.settings$$, 'E:42501');
select t.x('M-settings-04/OT: no delete', 'tB', $$delete from public.settings$$, 'E:42501');
select t.x('M-settings-04/OS: no delete', 's1', $$delete from public.settings$$, 'E:42501');
select t.x('M-settings-04/XS: no delete', 's2', $$delete from public.settings$$, 'E:42501');
select t.xs('M-settings-04/SU: no delete', t.grp('SU'), $$delete from public.settings$$, 'E:42501');
select t.x('M-settings-04/AN: no delete', 'anon', $$delete from public.settings$$, 'E:42501');

-- 05 exactly one row; a trigger sets updated_at and updated_by --------------------------------------------------
select is((select count(*) from public.settings), 1::bigint, 'M-settings-05/AD: exactly one settings row exists');
select t.x('M-settings-05/AD: (table owner) a second row is refused (23505)', 'su', $$insert into public.settings (id) values (true)$$, 'E:23505');
select t.x('M-settings-05/AT: (table owner) a row with id false breaks the check (23514)', 'su', $$insert into public.settings (id) values (false)$$, 'E:23514');
select t.xe('M-settings-05/AD: an update stamps updated_by with the admin', 'adm', $$update public.settings set school_name = 'Tap School 2'$$,
  $$select (updated_by = t.id('adm'))::text from public.settings$$, null, '1|true');
select t.xe('M-settings-05/AD: ... and updated_at with the database time', 'adm', $$update public.settings set school_name = 'Tap School 3'$$,
  $$select (updated_at = now())::text from public.settings$$, null, '1|true');
select t.xe('M-settings-05/AT: a refused update by a teacher leaves updated_by alone', 'tA', $$update public.settings set school_name = 'Hacked'$$,
  $$select (updated_by is distinct from t.id('tA'))::text from public.settings$$, null, '0|true');
select t.xe('M-settings-05/OT: same for another teacher', 'tB', $$update public.settings set school_name = 'Hacked'$$, $$select (updated_by is distinct from t.id('tB'))::text from public.settings$$, null, '0|true');
select t.xe('M-settings-05/OS: same for a student', 's1', $$update public.settings set school_name = 'Hacked'$$, $$select (updated_by is distinct from t.id('s1'))::text from public.settings$$, null, '0|true');
select t.xe('M-settings-05/XS: same for another student', 's2', $$update public.settings set school_name = 'Hacked'$$, $$select (updated_by is distinct from t.id('s2'))::text from public.settings$$, null, '0|true');

-- 06 ranges give 23514 ---------------------------------------------------------------------------------------
select t.x('M-settings-06/AD: file size 0 MB', 'adm', $$update public.settings set max_file_mb = 0$$, 'E:23514');
select t.x('M-settings-06/AD: file size 21 MB', 'adm', $$update public.settings set max_file_mb = 21$$, 'E:23514');
select t.x('M-settings-06/AD: file size 1 MB is the lowest allowed', 'adm', $$update public.settings set max_file_mb = 1$$, '1');
select t.x('M-settings-06/AD: file size 20 MB is the highest allowed', 'adm', $$update public.settings set max_file_mb = 20$$, '1');
select t.x('M-settings-06/AD: 0 files', 'adm', $$update public.settings set max_files_per_version = 0$$, 'E:23514');
select t.x('M-settings-06/AD: 21 files', 'adm', $$update public.settings set max_files_per_version = 21$$, 'E:23514');
select t.x('M-settings-06/AD: 1 file is allowed', 'adm', $$update public.settings set max_files_per_version = 1$$, '1');
select t.x('M-settings-06/AD: 20 files are allowed', 'adm', $$update public.settings set max_files_per_version = 20$$, '1');
select t.x('M-settings-06/AD: an empty list of types', 'adm', $$update public.settings set allowed_mime = '{}'$$, 'E:23514');
select t.x('M-settings-06/AD: a type that is not PDF, JPG or PNG (gif)', 'adm', $$update public.settings set allowed_mime = array['image/gif']$$, 'E:23514');
select t.x('M-settings-06/AD: one good and one bad type', 'adm', $$update public.settings set allowed_mime = array['application/pdf', 'text/html']$$, 'E:23514');
select t.x('M-settings-06/AD: a Word file', 'adm', $$update public.settings set allowed_mime = array['application/msword']$$, 'E:23514');
select t.x('M-settings-06/AD: all three allowed types are fine', 'adm', $$update public.settings set allowed_mime = array['application/pdf', 'image/jpeg', 'image/png']$$, '1');
select t.x('M-settings-06/AD: images only (homework files are always PDF, student work may be images) is fine', 'adm', $$update public.settings set allowed_mime = array['image/jpeg', 'image/png']$$, '1');
select t.x('M-settings-06/AD: null types', 'adm', $$update public.settings set allowed_mime = null$$, 'E:23502');
select t.x('M-settings-06/AD: an empty school name', 'adm', $$update public.settings set school_name = ''$$, 'E:23514');
select t.x('M-settings-06/AT: a bad value from a teacher changes nothing and is not an error: zero rows', 'tA', $$update public.settings set max_file_mb = 99$$, '0');
select t.x('M-settings-06/OT: same for another teacher', 'tB', $$update public.settings set max_file_mb = 99$$, '0');
select t.x('M-settings-06/OS: same for a student', 's1', $$update public.settings set max_file_mb = 99$$, '0');
select t.x('M-settings-06/XS: same for another student', 's2', $$update public.settings set max_file_mb = 99$$, '0');
select t.xs('M-settings-06/SU: same for people who can''t act', t.grp('SU'), $$update public.settings set max_file_mb = 99$$, '0');
select t.x('M-settings-06/AN: signed out is refused', 'anon', $$update public.settings set max_file_mb = 99$$, 'E:42501');

-- 07 no secret, token or key ------------------------------------------------------------------------------------
select is((select array_agg(column_name::text order by ordinal_position) from information_schema.columns where table_schema = 'public' and table_name = 'settings'),
  array['id','school_name','max_file_mb','max_files_per_version','allowed_mime','alert_channel','whatsapp_template','whatsapp_template_language','updated_by','created_at','updated_at'],
  'M-settings-07/AD: the column list is exactly the one in the matrix');
select is((select count(*) from information_schema.columns where table_schema = 'public' and table_name = 'settings' and column_name ~* '(secret|token|key|password|passwd|credential|api|bearer|auth)'), 0::bigint,
  'M-settings-07/AT: no column is named like a secret, token or key');
select is((select count(*) from public.settings where to_jsonb(settings)::text ~* '(secret|token|apikey|api_key|bearer|password|eyJ)'), 0::bigint,
  'M-settings-07/OT: the stored values hold nothing that looks like a secret');
select t.x('M-settings-07/OS: a student cannot see any setting at all', 's1', $$select school_name, whatsapp_template from public.settings$$, '0');
select t.x('M-settings-07/XS: nor can another student', 's2', $$select * from public.settings$$, '0');
select t.xs('M-settings-07/SU: nor anyone who can''t act', t.grp('SU'), $$select * from public.settings$$, '0');
select t.x('M-settings-07/AN: nor anyone signed out', 'anon', $$select * from public.settings$$, 'E:42501');
select ok(not has_table_privilege('anon', 'public.settings', 'select, insert, update, delete'), 'M-settings-07/AD: anon holds no privilege on the table');

select * from finish();
rollback;
