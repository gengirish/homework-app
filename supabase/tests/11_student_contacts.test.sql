-- docs/rls-matrix.md section 4: student_contacts (M-student_contacts-01 to 09)
begin;
\ir helpers.sqlinc
select * from no_plan();

-- 01 select: admin only ----------------------------------------------------------------------------
select t.x('M-student_contacts-01/AD: admin reads every student''s contacts', 'adm',
  $$select 1 from public.student_contacts where student_id::text like '7a700000%'$$, '7');
select t.x('M-student_contacts-01/AT: the assigned teacher reads no contact row', 'tA',
  $$select 1 from public.student_contacts where student_id::text like '7a700000%'$$, '0');
select t.x('M-student_contacts-01/AT: ... not even of her own student s1, by id', 'tA',
  $$select phone, guardian_phone from public.student_contacts where student_id = t.id('s1')$$, '0');
select t.xs('M-student_contacts-01/OT: other teachers read nothing', array['tNone','tB','tSci'],
  $$select 1 from public.student_contacts$$, '0');
select t.x('M-student_contacts-01/OT: the old teacher after the transfer reads nothing', 'tA',
  $$select 1 from public.student_contacts where student_id = t.id('s6')$$, '0');
select t.x('M-student_contacts-01/OS: the owner cannot read her own row (M-student_contacts-07)', 's1',
  $$select 1 from public.student_contacts where student_id = %me%$$, '0');
select t.x('M-student_contacts-01/XS: another student reads nothing', 's2',
  $$select 1 from public.student_contacts$$, '0');
select t.xs('M-student_contacts-01/SU: people who can''t act read nothing, the three admins too', t.grp('SU'),
  $$select 1 from public.student_contacts$$, '0');
select t.x('M-student_contacts-01/AN: signed out refused', 'anon', $$select 1 from public.student_contacts$$, 'E:42501');

-- 02 insert --------------------------------------------------------------------------------------------
select t.x('M-student_contacts-02/AD: an admin cannot insert directly (function only)', 'adm',
  $$insert into public.student_contacts (student_id, email) values (t.id('tA'), 'x@example.com')$$, 'E:42501');
select t.x('M-student_contacts-02/AT: refused', 'tA',
  $$insert into public.student_contacts (student_id, email) values (t.id('s1'), 'x@example.com')$$, 'E:42501');
select t.x('M-student_contacts-02/OT: refused', 'tNone',
  $$insert into public.student_contacts (student_id, email) values (t.id('s1'), 'x@example.com')$$, 'E:42501');
select t.x('M-student_contacts-02/OS: refused', 's1',
  $$insert into public.student_contacts (student_id, email) values (%me%, 'x@example.com')$$, 'E:42501');
select t.x('M-student_contacts-02/XS: refused', 's2',
  $$insert into public.student_contacts (student_id, email) values (t.id('s1'), 'x@example.com')$$, 'E:42501');
select t.xs('M-student_contacts-02/SU: refused', t.grp('SU'),
  $$insert into public.student_contacts (student_id, email) values (t.id('s1'), 'x@example.com')$$, 'E:42501');
select t.x('M-student_contacts-02/AN: refused', 'anon',
  $$insert into public.student_contacts (student_id, email) values (t.id('s1'), 'x@example.com')$$, 'E:42501');

-- 03 update: admin, four columns only --------------------------------------------------------------------
select t.xe('M-student_contacts-03/AD: admin changes phone', 'adm',
  $$update public.student_contacts set phone = '+919876500001' where student_id = t.id('s1')$$,
  $$select phone from public.student_contacts where student_id = t.id('s1')$$, null, '1|+919876500001');
select t.xe('M-student_contacts-03/AD: admin changes address, guardian_name and guardian_phone', 'adm',
  $$update public.student_contacts set address = 'New Road', guardian_name = 'New G', guardian_phone = '+919876500002' where student_id = t.id('s2')$$,
  $$select address || '/' || guardian_name || '/' || guardian_phone from public.student_contacts where student_id = t.id('s2')$$, null,
  '1|New Road/New G/+919876500002');
select t.x('M-student_contacts-03/AD: a bad phone breaks the check, 23514 (M-refusal-12)', 'adm',
  $$update public.student_contacts set phone = '12345' where student_id = t.id('s1')$$, 'E:23514');
select t.z('M-student_contacts-03/AT: the assigned teacher changes nothing: zero rows, unchanged', 'tA',
  $$update public.student_contacts set phone = '+919876500003' where student_id = t.id('s1')$$, t.snap('public.student_contacts'));
select t.z('M-student_contacts-03/OT: the old teacher changes nothing', 'tA',
  $$update public.student_contacts set phone = '+919876500003' where student_id = t.id('s6')$$, t.snap('public.student_contacts'));
select t.z('M-student_contacts-03/OT: the other teacher changes nothing', 'tNone',
  $$update public.student_contacts set address = 'x'$$, t.snap('public.student_contacts'));
select t.z('M-student_contacts-03/OS: the student changes nothing of her own', 's1',
  $$update public.student_contacts set phone = '+919876500003' where student_id = %me%$$, t.snap('public.student_contacts'));
select t.z('M-student_contacts-03/XS: another student changes nothing', 's2',
  $$update public.student_contacts set phone = '+919876500003' where student_id = t.id('s1')$$, t.snap('public.student_contacts'));
select t.zs('M-student_contacts-03/SU: can''t-act admins, teachers and students change nothing', t.grp('SU'),
  $$update public.student_contacts set phone = '+919876500003'$$, t.snap('public.student_contacts'));
select t.x('M-student_contacts-03/AN: signed out refused', 'anon',
  $$update public.student_contacts set phone = '+919876500003'$$, 'E:42501');

-- 04 delete ----------------------------------------------------------------------------------------------
select t.x('M-student_contacts-04/AD: delete is not granted, admin included', 'adm', $$delete from public.student_contacts where student_id = t.id('s1')$$, 'E:42501');
select t.x('M-student_contacts-04/AT: not granted', 'tA', $$delete from public.student_contacts where student_id = t.id('s1')$$, 'E:42501');
select t.x('M-student_contacts-04/OT: not granted', 'tNone', $$delete from public.student_contacts$$, 'E:42501');
select t.x('M-student_contacts-04/OS: not granted', 's1', $$delete from public.student_contacts where student_id = %me%$$, 'E:42501');
select t.x('M-student_contacts-04/XS: not granted', 's2', $$delete from public.student_contacts$$, 'E:42501');
select t.xs('M-student_contacts-04/SU: not granted', t.grp('SU'), $$delete from public.student_contacts$$, 'E:42501');
select t.x('M-student_contacts-04/AN: not granted', 'anon', $$delete from public.student_contacts$$, 'E:42501');

-- 05 consent columns and opt-in: function only -----------------------------------------------------------
select t.x('M-student_contacts-05/AD: admin cannot set whatsapp_opt_in directly', 'adm',
  $$update public.student_contacts set whatsapp_opt_in = true where student_id = t.id('s1')$$, 'E:42501');
select t.x('M-student_contacts-05/AD: admin cannot set guardian_consent_at or the method directly', 'adm',
  $$update public.student_contacts set guardian_consent_at = now(), consent_method = 'in_person' where student_id = t.id('s1')$$, 'E:42501');
select t.x('M-student_contacts-05/AD: nor consent_language, consent_recorded_by or consent_withdrawn_at', 'adm',
  $$update public.student_contacts set consent_language = 'en', consent_recorded_by = %me%, consent_withdrawn_at = now() where student_id = t.id('s1')$$, 'E:42501');
select t.x('M-student_contacts-05/AT: teacher refused', 'tA',
  $$update public.student_contacts set whatsapp_opt_in = true where student_id = t.id('s1')$$, 'E:42501');
select t.x('M-student_contacts-05/OT: teacher refused', 'tNone',
  $$update public.student_contacts set guardian_consent_at = now()$$, 'E:42501');
select t.x('M-student_contacts-05/OS: student refused (cannot grant consent for herself)', 's1',
  $$update public.student_contacts set whatsapp_opt_in = true where student_id = %me%$$, 'E:42501');
select t.x('M-student_contacts-05/XS: refused', 's2',
  $$update public.student_contacts set consent_withdrawn_at = now() where student_id = t.id('s1')$$, 'E:42501');
select t.xs('M-student_contacts-05/SU: refused', t.grp('SU'),
  $$update public.student_contacts set whatsapp_opt_in = true$$, 'E:42501');
select t.x('M-student_contacts-05/AN: refused', 'anon', $$update public.student_contacts set whatsapp_opt_in = true$$, 'E:42501');

-- 06 email: only the trigger ------------------------------------------------------------------------------
select t.x('M-student_contacts-06/AD: an admin cannot change the email directly', 'adm',
  $$update public.student_contacts set email = 'other@example.com' where student_id = t.id('s1')$$, 'E:42501');
select t.x('M-student_contacts-06/AT: refused', 'tA',
  $$update public.student_contacts set email = 'other@example.com' where student_id = t.id('s1')$$, 'E:42501');
select t.x('M-student_contacts-06/OT: refused', 'tNone', $$update public.student_contacts set email = 'other@example.com'$$, 'E:42501');
select t.x('M-student_contacts-06/OS: a student cannot change her own contact email', 's1',
  $$update public.student_contacts set email = 'other@example.com' where student_id = %me%$$, 'E:42501');
select t.x('M-student_contacts-06/XS: refused', 's2', $$update public.student_contacts set email = 'other@example.com'$$, 'E:42501');
select t.xs('M-student_contacts-06/SU: refused', t.grp('SU'), $$update public.student_contacts set email = 'other@example.com'$$, 'E:42501');
select t.x('M-student_contacts-06/AN: refused', 'anon', $$update public.student_contacts set email = 'other@example.com'$$, 'E:42501');

-- 07 the owner cannot read their own row -----------------------------------------------------------------
select t.x('M-student_contacts-07/OS: not even with select *', 's1', $$select * from public.student_contacts where student_id = %me%$$, '0');
select t.x('M-student_contacts-07/AD: the admin reads one student''s row (the way the app reads it)', 'adm',
  $$select 1 from public.student_contacts where student_id = t.id('s1')$$, '1');
select t.x('M-student_contacts-07/AT: a teacher gets no contact value even by filtering on it', 'tA',
  $$select 1 from public.student_contacts where guardian_phone like '+9191%'$$, '0');
select t.x('M-student_contacts-07/OT: same for other teachers', 'tNone',
  $$select 1 from public.student_contacts where phone like '+9190%'$$, '0');
select t.x('M-student_contacts-07/XS: same for other students', 's2',
  $$select 1 from public.student_contacts where phone like '+9190%'$$, '0');
select t.xs('M-student_contacts-07/SU: same for people who can''t act', t.grp('SU'),
  $$select 1 from public.student_contacts where phone like '+9190%'$$, '0');
select t.x('M-student_contacts-07/AN: signed out', 'anon', $$select 1 from public.student_contacts where phone like '+9190%'$$, 'E:42501');

-- 08 audit: by field name only ---------------------------------------------------------------------------
select t.xe('M-student_contacts-08/AD: a phone change is audited and the number is in no audit row', 'adm',
  $$update public.student_contacts set phone = '+919876599999' where student_id = t.id('s1')$$,
  $$select (select count(*) from public.audit_log where (coalesce(before::text, '') || coalesce(after::text, '') || coalesce(reason, '') || action || coalesce(entity_id, '')) like '%9876599999%')::text
    || '|' || (select count(*) > 0 from public.audit_log where entity = 'student_contacts')::text$$, null, '1|0|true');
select t.z('M-student_contacts-08/AT: a refused change leaves no audit entry either', 'tA',
  $$update public.student_contacts set phone = '+919876599999' where student_id = t.id('s1')$$,
  $$select count(*)::text from public.audit_log$$);
select t.z('M-student_contacts-08/OT+OS+XS: refused changes by others leave no audit entry', 's2',
  $$update public.student_contacts set phone = '+919876599999' where student_id = t.id('s1')$$,
  $$select count(*)::text from public.audit_log$$);
select t.zs('M-student_contacts-08/SU: ... nor by people who can''t act', t.grp('SU'),
  $$update public.student_contacts set phone = '+919876599999'$$, $$select count(*)::text from public.audit_log$$);
select t.x('M-student_contacts-08/AN: signed out', 'anon', $$update public.student_contacts set phone = '+919876599999'$$, 'E:42501');

-- 09 no unique constraint on a contact value --------------------------------------------------------------
select is((select count(*)::int from pg_indexes
           where schemaname = 'public' and tablename = 'student_contacts' and indexdef ilike '%unique%'
             and indexname <> 'student_contacts_pkey'),
  0, 'M-student_contacts-09/AD+AT+OT+OS+XS+SU+AN: only the primary key is unique, so no violation can quote a phone or email');
select is((select count(*)::int from pg_constraint where conrelid = 'public.student_contacts'::regclass and contype in ('u','x')),
  0, 'M-student_contacts-09/AD: no unique or exclusion constraint on the table');
select t.x('M-student_contacts-09/AD: two students may hold the same phone number', 'adm',
  $$update public.student_contacts set phone = (select phone from public.student_contacts where student_id = t.id('s1')) where student_id = t.id('s2')$$, '1');

select * from finish();
rollback;
