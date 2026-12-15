-- Local and test data only (task B.3). Every person is invented; every phone number is in the UK drama range
-- +44 7700 900xxx, and every login address is on login.example.com. Never run this against a hosted project.
-- Everyone's password is "messaging-local-1". A login ID is the phone number plus an optional letter (M2).
--
-- Matrix actors (docs/rls-matrix.md section 2). "This group" is Year 10 IGCSE Physics.
--   …01 lead         Farah Siddiqui      LD
--   …02 lead         Hamid Rahman        LD (a second lead, so either can be refused as "the last lead")
--   …03 admin        Kavya Menon         AD, coordinator
--   …11 teacher      Mr Daniel Okafor    TG  Physics
--   …12 teacher      Ms Asha Rao         OG  Chemistry; also in the archived group (AR)
--   …13 teacher      Mr Omar Haddad      SU  suspended, still a member of Physics
--   …21 student      Riya Kapoor         SG  Physics and Physics revision
--   …22 student      Kabir Kapoor        OG  Chemistry; logs in on his mother's phone with the letter b
--   …23 student      Aarav Shah          OG  Chemistry only
--   …24 student      Leo Fernandes       RM  removed from Physics, still in Chemistry
--   …25 student      Mira Iyer           SG  Physics; also in the archived group
--   …26 student      Zoe Clarke          SG  removed from Physics and added back (M5)
--   …31 parent       Sunita Kapoor       PG  parent of Riya and Kabir ("Parent of Riya" in Physics)
--   …32 parent       Grace Liu           SU  deactivated, parent of Mira, still a member of Physics
--   …33 parent       Ravi Shah           OG  parent of Aarav, Chemistry
--   …34 parent       Ellen Fernandes     PG  parent of Leo, in Physics while Leo isn't, so labelled "Parent"
--   …35 parent       Priya Iyer          AR  parent of Mira, only in the archived group

do $$
declare
  c_lead constant uuid := '00000000-0000-4000-8000-000000000001';
  c_domain constant text := 'login.example.com';
  v_person record;
  v_email text;
begin
  for v_person in
    select * from (values
      ('00000000-0000-4000-8000-000000000001'::uuid, 'admin', true, 'Farah Siddiqui', 'Farah Siddiqui', '+447700900101', null, 'farah@example.com'),
      ('00000000-0000-4000-8000-000000000002', 'admin', true, 'Hamid Rahman', 'Hamid Rahman', '+447700900102', null, null),
      ('00000000-0000-4000-8000-000000000003', 'admin', false, 'Kavya Menon', 'Kavya Menon', '+447700900103', null, 'kavya@example.com'),
      ('00000000-0000-4000-8000-000000000011', 'teacher', false, 'Daniel Okafor', 'Mr Okafor', '+447700900111', null, null),
      ('00000000-0000-4000-8000-000000000012', 'teacher', false, 'Asha Rao', 'Ms Rao', '+447700900112', null, null),
      ('00000000-0000-4000-8000-000000000013', 'teacher', false, 'Omar Haddad', 'Mr Haddad', '+447700900113', null, null),
      ('00000000-0000-4000-8000-000000000021', 'student', false, 'Riya Kapoor', 'Riya K.', '+447700900121', null, null),
      ('00000000-0000-4000-8000-000000000022', 'student', false, 'Kabir Kapoor', 'Kabir K.', '+447700900131', 'b', null),
      ('00000000-0000-4000-8000-000000000023', 'student', false, 'Aarav Shah', 'Aarav S.', '+447700900123', null, null),
      ('00000000-0000-4000-8000-000000000024', 'student', false, 'Leo Fernandes', 'Leo F.', '+447700900124', null, null),
      ('00000000-0000-4000-8000-000000000025', 'student', false, 'Mira Iyer', 'Mira I.', '+447700900125', null, null),
      ('00000000-0000-4000-8000-000000000026', 'student', false, 'Zoe Clarke', 'Zoe C.', '+447700900126', null, null),
      ('00000000-0000-4000-8000-000000000031', 'parent', false, 'Sunita Kapoor', 'Sunita Kapoor', '+447700900131', null, 'sunita@example.com'),
      ('00000000-0000-4000-8000-000000000032', 'parent', false, 'Grace Liu', 'Grace Liu', '+447700900132', null, null),
      ('00000000-0000-4000-8000-000000000033', 'parent', false, 'Ravi Shah', 'Ravi Shah', '+447700900133', null, null),
      ('00000000-0000-4000-8000-000000000034', 'parent', false, 'Ellen Fernandes', 'Ellen Fernandes', '+447700900134', null, null),
      ('00000000-0000-4000-8000-000000000035', 'parent', false, 'Priya Iyer', 'Priya Iyer', '+447700900135', null, null)
    ) as people (id, role, is_lead, full_name, display_name, phone, suffix, email)
  loop
    -- The address is the login ID without the plus, on the login domain (design.md 6.2).
    v_email := substr(v_person.phone, 2) || coalesce(v_person.suffix, '') || '@' || c_domain;
    insert into auth.users (
      instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
      raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
      confirmation_token, recovery_token, email_change, email_change_token_new, email_change_token_current,
      reauthentication_token, phone_change, phone_change_token
    ) values (
      '00000000-0000-0000-0000-000000000000', v_person.id, 'authenticated', 'authenticated', v_email,
      extensions.crypt('messaging-local-1', extensions.gen_salt('bf')), now(),
      '{"provider": "email", "providers": ["email"]}', '{}', now(), now(),
      '', '', '', '', '', '', '', ''
    );
    insert into auth.identities (
      id, user_id, provider_id, provider, identity_data, last_sign_in_at, created_at, updated_at
    ) values (
      gen_random_uuid(), v_person.id, v_person.id::text, 'email',
      jsonb_build_object('sub', v_person.id, 'email', v_email, 'email_verified', true), now(), now(), now()
    );

    if v_person.id = c_lead then
      -- The first lead has nobody to create them. Everyone else goes through the real function.
      insert into public.profiles (id, role, full_name, display_name, is_lead)
      values (c_lead, 'admin', v_person.full_name, v_person.display_name, true);
      insert into public.person_contacts (person_id, phone, login_suffix, email)
      values (c_lead, v_person.phone, v_person.suffix, v_person.email);
    else
      perform public.create_user_records(
        c_lead, v_person.id, v_person.role::public.user_role, v_person.full_name, v_person.display_name,
        v_person.is_lead, v_person.phone, v_person.suffix, v_person.email
      );
    end if;
  end loop;

  update public.profiles set status = 'suspended' where id = '00000000-0000-4000-8000-000000000013';
  update public.profiles set status = 'deactivated' where id = '00000000-0000-4000-8000-000000000032';
end $$;

-- Families ---------------------------------------------------------------------------------------

insert into public.parent_links (parent_id, student_id, created_by) values
  ('00000000-0000-4000-8000-000000000031', '00000000-0000-4000-8000-000000000021', '00000000-0000-4000-8000-000000000003'),
  ('00000000-0000-4000-8000-000000000031', '00000000-0000-4000-8000-000000000022', '00000000-0000-4000-8000-000000000003'),
  ('00000000-0000-4000-8000-000000000032', '00000000-0000-4000-8000-000000000025', '00000000-0000-4000-8000-000000000003'),
  ('00000000-0000-4000-8000-000000000033', '00000000-0000-4000-8000-000000000023', '00000000-0000-4000-8000-000000000003'),
  ('00000000-0000-4000-8000-000000000034', '00000000-0000-4000-8000-000000000024', '00000000-0000-4000-8000-000000000003'),
  ('00000000-0000-4000-8000-000000000035', '00000000-0000-4000-8000-000000000025', '00000000-0000-4000-8000-000000000003');

-- Labels and groups ------------------------------------------------------------------------------

insert into public.subjects (id, name) values
  ('00000000-0000-4000-8000-0000000000a1', 'IGCSE Physics'),
  ('00000000-0000-4000-8000-0000000000a2', 'IGCSE Chemistry');
insert into public.classes (id, name, academic_year) values
  ('00000000-0000-4000-8000-0000000000b9', 'Year 9', '2026-27'),
  ('00000000-0000-4000-8000-0000000000ba', 'Year 10', '2026-27'),
  ('00000000-0000-4000-8000-0000000000bb', 'Year 11', '2025-26');

insert into public.groups (id, name, subject_id, class_id, created_by, archived_at, archived_by) values
  ('00000000-0000-4000-8000-0000000000c1', 'Year 10 IGCSE Physics', '00000000-0000-4000-8000-0000000000a1',
   '00000000-0000-4000-8000-0000000000ba', '00000000-0000-4000-8000-000000000003', null, null),
  ('00000000-0000-4000-8000-0000000000c2', 'Year 9 IGCSE Chemistry', '00000000-0000-4000-8000-0000000000a2',
   '00000000-0000-4000-8000-0000000000b9', '00000000-0000-4000-8000-000000000003', null, null),
  ('00000000-0000-4000-8000-0000000000c3', 'Year 10 Physics revision', '00000000-0000-4000-8000-0000000000a1',
   '00000000-0000-4000-8000-0000000000ba', '00000000-0000-4000-8000-000000000003', null, null),
  ('00000000-0000-4000-8000-0000000000c4', 'Year 11 Chemistry 2026', '00000000-0000-4000-8000-0000000000a2',
   '00000000-0000-4000-8000-0000000000bb', '00000000-0000-4000-8000-000000000001',
   now() - interval '10 days', '00000000-0000-4000-8000-000000000001');

-- Memberships: one row per stay. Times are in the past so the history reads naturally.
insert into public.group_members (group_id, person_id, added_by, added_at, last_read_at, removed_at, removed_by)
select g::uuid, p::uuid, '00000000-0000-4000-8000-000000000003', now() - interval '20 days',
  coalesce(read_at, now() - interval '20 days'), removed_at, case when removed_at is not null then '00000000-0000-4000-8000-000000000003'::uuid end
from (values
  -- Year 10 IGCSE Physics
  ('00000000-0000-4000-8000-0000000000c1', '00000000-0000-4000-8000-000000000011', now(), null::timestamptz),
  ('00000000-0000-4000-8000-0000000000c1', '00000000-0000-4000-8000-000000000013', null, null),
  ('00000000-0000-4000-8000-0000000000c1', '00000000-0000-4000-8000-000000000021', now() - interval '1 day', null),
  ('00000000-0000-4000-8000-0000000000c1', '00000000-0000-4000-8000-000000000025', null, null),
  ('00000000-0000-4000-8000-0000000000c1', '00000000-0000-4000-8000-000000000031', null, null),
  ('00000000-0000-4000-8000-0000000000c1', '00000000-0000-4000-8000-000000000032', null, null),
  ('00000000-0000-4000-8000-0000000000c1', '00000000-0000-4000-8000-000000000034', null, null),
  ('00000000-0000-4000-8000-0000000000c1', '00000000-0000-4000-8000-000000000024', null, now() - interval '3 days'),
  ('00000000-0000-4000-8000-0000000000c1', '00000000-0000-4000-8000-000000000026', null, now() - interval '5 days'),
  -- Year 9 IGCSE Chemistry
  ('00000000-0000-4000-8000-0000000000c2', '00000000-0000-4000-8000-000000000012', null, null),
  ('00000000-0000-4000-8000-0000000000c2', '00000000-0000-4000-8000-000000000022', null, null),
  ('00000000-0000-4000-8000-0000000000c2', '00000000-0000-4000-8000-000000000023', null, null),
  ('00000000-0000-4000-8000-0000000000c2', '00000000-0000-4000-8000-000000000024', null, null),
  ('00000000-0000-4000-8000-0000000000c2', '00000000-0000-4000-8000-000000000033', null, null),
  -- Year 10 Physics revision
  ('00000000-0000-4000-8000-0000000000c3', '00000000-0000-4000-8000-000000000011', null, null),
  ('00000000-0000-4000-8000-0000000000c3', '00000000-0000-4000-8000-000000000021', null, null),
  -- Year 11 Chemistry 2026 (archived)
  ('00000000-0000-4000-8000-0000000000c4', '00000000-0000-4000-8000-000000000012', null, null),
  ('00000000-0000-4000-8000-0000000000c4', '00000000-0000-4000-8000-000000000025', null, null),
  ('00000000-0000-4000-8000-0000000000c4', '00000000-0000-4000-8000-000000000035', null, null)
) as m (g, p, read_at, removed_at);

-- Zoe was removed five days ago and added back two days ago: a second stay (M5, MC15).
insert into public.group_members (group_id, person_id, added_by, added_at, last_read_at)
values ('00000000-0000-4000-8000-0000000000c1', '00000000-0000-4000-8000-000000000026',
  '00000000-0000-4000-8000-000000000003', now() - interval '2 days', now() - interval '2 days');

-- Messages ---------------------------------------------------------------------------------------
-- Inserted directly so their times can be spread out; the trigger still flags, queues and broadcasts.
-- The seed has no push subscriptions, so the queued pushes are skipped when claimed.

insert into public.messages (id, group_id, sender_id, client_id, body, created_at) values
  ('00000000-0000-4000-8000-0000000000d1', '00000000-0000-4000-8000-0000000000c1', '00000000-0000-4000-8000-000000000011',
   gen_random_uuid(), 'Welcome to Year 10 IGCSE Physics. Homework questions go here.', now() - interval '19 days'),
  ('00000000-0000-4000-8000-0000000000d2', '00000000-0000-4000-8000-0000000000c1', '00000000-0000-4000-8000-000000000024',
   gen_random_uuid(), 'Is the test on chapter 4 or 5?', now() - interval '6 days'),
  ('00000000-0000-4000-8000-0000000000d3', '00000000-0000-4000-8000-0000000000c1', '00000000-0000-4000-8000-000000000011',
   gen_random_uuid(), 'Chapter 4. Questions 1 to 15 on page 204.', now() - interval '6 days' + interval '5 minutes'),
  ('00000000-0000-4000-8000-0000000000d4', '00000000-0000-4000-8000-0000000000c1', '00000000-0000-4000-8000-000000000031',
   gen_random_uuid(), 'Riya will be late on Thursday. Please call me on 07700 900 999.', now() - interval '2 days'),
  ('00000000-0000-4000-8000-0000000000d5', '00000000-0000-4000-8000-0000000000c1', '00000000-0000-4000-8000-000000000003',
   gen_random_uuid(), 'A reminder that the office can pass on messages. Please keep numbers out of the group.', now() - interval '2 days' + interval '1 hour'),
  ('00000000-0000-4000-8000-0000000000d6', '00000000-0000-4000-8000-0000000000c1', '00000000-0000-4000-8000-000000000021',
   gen_random_uuid(), 'Thank you Mr Okafor, the worked answers helped.', now() - interval '20 hours'),
  ('00000000-0000-4000-8000-0000000000d7', '00000000-0000-4000-8000-0000000000c1', '00000000-0000-4000-8000-000000000011',
   gen_random_uuid(), 'Practical write-ups are due Monday. Class at 4:30 pm as usual.', now() - interval '3 hours'),
  ('00000000-0000-4000-8000-0000000000e1', '00000000-0000-4000-8000-0000000000c2', '00000000-0000-4000-8000-000000000012',
   gen_random_uuid(), 'Bring your periodic table to Wednesday''s class.', now() - interval '4 days'),
  ('00000000-0000-4000-8000-0000000000e2', '00000000-0000-4000-8000-0000000000c2', '00000000-0000-4000-8000-000000000023',
   gen_random_uuid(), 'Will we get the past paper 0625/42 back this week?', now() - interval '1 day'),
  ('00000000-0000-4000-8000-0000000000e3', '00000000-0000-4000-8000-0000000000c3', '00000000-0000-4000-8000-000000000011',
   gen_random_uuid(), 'Revision session moved to Saturday 10 am.', now() - interval '1 day'),
  ('00000000-0000-4000-8000-0000000000f1', '00000000-0000-4000-8000-0000000000c4', '00000000-0000-4000-8000-000000000012',
   gen_random_uuid(), 'Well done on the results, everyone.', now() - interval '12 days');

-- One message hidden by the coordinator, with its original kept in the audit log (rule 6).
insert into public.audit_log (actor_id, action, entity, entity_id, before, reason)
select '00000000-0000-4000-8000-000000000003', 'message.hidden', 'messages', m.id::text,
  jsonb_build_object('group_id', m.group_id, 'sender_id', m.sender_id, 'created_at', m.created_at,
    'body', m.body, 'attachment_path', m.attachment_path),
  'Phone number shared in the group'
from public.messages m where m.id = '00000000-0000-4000-8000-0000000000d4';
update public.messages
set hidden_at = now(), hidden_by = '00000000-0000-4000-8000-000000000003',
    hidden_reason = 'Phone number shared in the group'
where id = '00000000-0000-4000-8000-0000000000d4';
update public.message_flags
set reviewed_at = now(), reviewed_by = '00000000-0000-4000-8000-000000000003', outcome = 'hidden'
where message_id = '00000000-0000-4000-8000-0000000000d4';
