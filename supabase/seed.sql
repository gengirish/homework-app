-- Local and test data only. Every person is invented and every address is example.com.
-- Everyone's password is "homework-local-1". Never run this against a hosted project.
--
--   …01 admin      Meera Kulkarni
--   …11 teacher    Anil Deshpande   Maths, class 8 section A
--   …12 teacher    Sunita Rao       Science, class 8 section A; Maths, class 9 section A
--   …13 teacher    Farah Ali        deactivated
--   …21 student    Riya Sharma      8-A
--   …22 student    Kabir Khan       8-A
--   …23 student    Isha Patel       9-A
--   …24 student    Dev Nair         no section, no teacher
--   …25 student    Om Joshi         8-A, suspended
--   …26 student    Tara Bose        8-A, temporary password not changed yet

do $$
declare
  c_admin constant uuid := '00000000-0000-4000-8000-000000000001';
  v_person record;
begin
  for v_person in
    select * from (values
      (c_admin, 'admin', 'Meera Kulkarni', 'Meera', 'admin@example.com'),
      ('00000000-0000-4000-8000-000000000011', 'teacher', 'Anil Deshpande', 'Anil', 'anil@example.com'),
      ('00000000-0000-4000-8000-000000000012', 'teacher', 'Sunita Rao', 'Sunita', 'sunita@example.com'),
      ('00000000-0000-4000-8000-000000000013', 'teacher', 'Farah Ali', 'Farah', 'farah@example.com'),
      ('00000000-0000-4000-8000-000000000021', 'student', 'Riya Sharma', 'Riya', 'parent+riya@example.com'),
      ('00000000-0000-4000-8000-000000000022', 'student', 'Kabir Khan', 'Kabir', 'kabir@example.com'),
      ('00000000-0000-4000-8000-000000000023', 'student', 'Isha Patel', 'Isha', 'isha@example.com'),
      ('00000000-0000-4000-8000-000000000024', 'student', 'Dev Nair', 'Dev', 'dev@example.com'),
      ('00000000-0000-4000-8000-000000000025', 'student', 'Om Joshi', 'Om', 'om@example.com'),
      ('00000000-0000-4000-8000-000000000026', 'student', 'Tara Bose', 'Tara', 'parent+tara@example.com')
    ) as people (id, role, full_name, first_name, email)
  loop
    insert into auth.users (
      instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
      raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
      confirmation_token, recovery_token, email_change, email_change_token_new, email_change_token_current,
      reauthentication_token, phone_change, phone_change_token
    ) values (
      '00000000-0000-0000-0000-000000000000', v_person.id, 'authenticated', 'authenticated', v_person.email,
      extensions.crypt('homework-local-1', extensions.gen_salt('bf')), now(),
      '{"provider": "email", "providers": ["email"]}', '{}', now(), now(),
      '', '', '', '', '', '', '', ''
    );
    insert into auth.identities (
      id, user_id, provider_id, provider, identity_data, last_sign_in_at, created_at, updated_at
    ) values (
      gen_random_uuid(), v_person.id, v_person.id::text, 'email',
      jsonb_build_object('sub', v_person.id, 'email', v_person.email, 'email_verified', true), now(), now(), now()
    );

    if v_person.id = c_admin then
      -- The first admin has nobody to create them. Everyone else goes through the real function.
      insert into public.profiles (id, role, full_name, first_name)
      values (c_admin, 'admin', v_person.full_name, v_person.first_name);
    else
      perform public.create_user_records(
        c_admin, v_person.id, v_person.role::public.user_role, v_person.full_name, v_person.first_name,
        case when v_person.role = 'student' then jsonb_build_object(
          'phone', '+9190000000' || right(v_person.id::text, 2),
          'address', 'Example Road, Pune',
          'guardian_name', v_person.first_name || '''s guardian',
          'guardian_phone', '+9191000000' || right(v_person.id::text, 2)
        ) end
      );
    end if;
  end loop;
end;
$$;

insert into public.classes (id, name, academic_year) values
  ('00000000-0000-4000-8000-000000000108', 'Class 8', '2026-27'),
  ('00000000-0000-4000-8000-000000000109', 'Class 9', '2026-27');
insert into public.sections (id, class_id, name) values
  ('00000000-0000-4000-8000-000000000181', '00000000-0000-4000-8000-000000000108', 'A'),
  ('00000000-0000-4000-8000-000000000182', '00000000-0000-4000-8000-000000000108', 'B'),
  ('00000000-0000-4000-8000-000000000191', '00000000-0000-4000-8000-000000000109', 'A');
insert into public.subjects (id, name) values
  ('00000000-0000-4000-8000-000000000201', 'Maths'),
  ('00000000-0000-4000-8000-000000000202', 'Science');

insert into public.class_members (student_id, class_id, section_id, roll_number, created_by) values
  ('00000000-0000-4000-8000-000000000021', '00000000-0000-4000-8000-000000000108', '00000000-0000-4000-8000-000000000181', 1, '00000000-0000-4000-8000-000000000001'),
  ('00000000-0000-4000-8000-000000000022', '00000000-0000-4000-8000-000000000108', '00000000-0000-4000-8000-000000000181', 2, '00000000-0000-4000-8000-000000000001'),
  ('00000000-0000-4000-8000-000000000025', '00000000-0000-4000-8000-000000000108', '00000000-0000-4000-8000-000000000181', 3, '00000000-0000-4000-8000-000000000001'),
  ('00000000-0000-4000-8000-000000000026', '00000000-0000-4000-8000-000000000108', '00000000-0000-4000-8000-000000000181', 4, '00000000-0000-4000-8000-000000000001'),
  ('00000000-0000-4000-8000-000000000023', '00000000-0000-4000-8000-000000000109', '00000000-0000-4000-8000-000000000191', 1, '00000000-0000-4000-8000-000000000001');

insert into public.teacher_assignments (id, teacher_id, subject_id, class_id, section_id, created_by) values
  ('00000000-0000-4000-8000-000000000301', '00000000-0000-4000-8000-000000000011', '00000000-0000-4000-8000-000000000201', '00000000-0000-4000-8000-000000000108', '00000000-0000-4000-8000-000000000181', '00000000-0000-4000-8000-000000000001'),
  ('00000000-0000-4000-8000-000000000302', '00000000-0000-4000-8000-000000000012', '00000000-0000-4000-8000-000000000202', '00000000-0000-4000-8000-000000000108', '00000000-0000-4000-8000-000000000181', '00000000-0000-4000-8000-000000000001'),
  ('00000000-0000-4000-8000-000000000303', '00000000-0000-4000-8000-000000000012', '00000000-0000-4000-8000-000000000201', '00000000-0000-4000-8000-000000000109', '00000000-0000-4000-8000-000000000191', '00000000-0000-4000-8000-000000000001');

update public.profiles set status = 'deactivated' where id = '00000000-0000-4000-8000-000000000013';
update public.profiles set status = 'suspended' where id = '00000000-0000-4000-8000-000000000025';
update public.profiles set must_change_password = true where id = '00000000-0000-4000-8000-000000000026';
