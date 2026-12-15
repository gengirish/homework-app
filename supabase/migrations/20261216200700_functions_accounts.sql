-- Accounts, families and sign-in limits (design.md sections 6 and 7.5). Server-only functions take the actor's
-- id from the server, check it with check_admin_actor, then check the person acted on with admin_target_ok.

create or replace function private.check_admin_actor(p_actor uuid) returns void
language plpgsql stable security definer set search_path = '' as $$
begin
  if p_actor is null or not private.has_role(p_actor, 'admin') or not private.may_act(p_actor) then
    raise exception 'not_found';
  end if;
end;
$$;

-- Lock every admin row in one order, so two admins can't pause each other, or the last two leads each
-- other, at the same moment.
create function private.lock_admins() returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform 1 from public.profiles where role = 'admin' order by id for no key update;
end;
$$;

-- People people call -----------------------------------------------------------------------------

-- Works whatever the caller's status, so the app can explain a paused account.
create function public.my_account()
returns table (
  id uuid, role public.user_role, full_name text, display_name text,
  status public.user_status, is_lead boolean, login_id text
)
language sql stable security definer set search_path = '' as $$
  select p.id, p.role, p.full_name, p.display_name, p.status, p.is_lead, c.phone || coalesce(c.login_suffix, '')
  from public.profiles p
  left join public.person_contacts c on c.person_id = p.id
  where p.id = auth.uid();
$$;

create function public.admin_people()
returns table (
  person_id uuid, role public.user_role, full_name text, display_name text, status public.user_status,
  is_lead boolean, phone text, login_suffix text, email text, created_at timestamptz
)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.is_admin() then
    raise exception 'not_found';
  end if;
  return query
  select p.id, p.role, p.full_name, p.display_name, p.status, p.is_lead, c.phone, c.login_suffix, c.email, p.created_at
  from public.profiles p
  left join public.person_contacts c on c.person_id = p.id
  order by p.full_name, p.id;
end;
$$;

-- Changes another person's status and ends their sessions. Reactivating ends their old sessions too: the
-- pause may have been for a lost phone. Refuses self and the last lead who can act (MC10).
create function public.set_user_status(p_user_id uuid, p_status public.user_status, p_reason text default null)
returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_profile public.profiles%rowtype;
begin
  if not private.is_admin() then
    raise exception 'not_found';
  end if;
  perform private.lock_admins();
  if not private.is_admin() then
    raise exception 'not_found';
  end if;
  select * into v_profile from public.profiles where id = p_user_id for no key update;
  if not found or p_status is null or not private.admin_target_ok(p_user_id) then
    raise exception 'not_found';
  end if;
  if p_user_id = auth.uid() then
    raise exception 'not_allowed';
  end if;
  if v_profile.status = p_status then
    return;
  end if;
  if v_profile.is_lead and p_status <> 'active' and not exists (
    select 1 from public.profiles p where p.id <> p_user_id and private.is_lead_user(p.id)
  ) then
    raise exception 'not_allowed';
  end if;
  update public.profiles set status = p_status where id = p_user_id;
  delete from auth.sessions where user_id = p_user_id;
  perform private.audit(
    'user.status_changed', 'profiles', p_user_id::text,
    jsonb_build_object('status', v_profile.status), jsonb_build_object('status', p_status),
    nullif(btrim(p_reason), '')
  );
end;
$$;

create function public.set_lead(p_user_id uuid, p_is_lead boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_profile public.profiles%rowtype;
begin
  if not private.is_lead() then
    raise exception 'not_found';
  end if;
  perform private.lock_admins();
  if not private.is_lead() then
    raise exception 'not_found';
  end if;
  select * into v_profile from public.profiles where id = p_user_id;
  if not found or p_is_lead is null then
    raise exception 'not_found';
  end if;
  if v_profile.role <> 'admin' or p_user_id = auth.uid() then
    raise exception 'not_allowed';
  end if;
  if v_profile.is_lead = p_is_lead then
    return;
  end if;
  if not p_is_lead and not exists (
    select 1 from public.profiles p where p.id <> p_user_id and private.is_lead_user(p.id)
  ) then
    raise exception 'not_allowed';
  end if;
  update public.profiles set is_lead = p_is_lead where id = p_user_id;
  perform private.audit(
    'user.lead_changed', 'profiles', p_user_id::text,
    jsonb_build_object('is_lead', v_profile.is_lead), jsonb_build_object('is_lead', p_is_lead)
  );
end;
$$;

create function public.link_parent(p_parent_id uuid, p_student_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_admin() then
    raise exception 'not_found';
  end if;
  if not exists (select 1 from public.profiles where id = p_parent_id)
    or not exists (select 1 from public.profiles where id = p_student_id) then
    raise exception 'not_found';
  end if;
  if not private.has_role(p_parent_id, 'parent') or not private.has_role(p_student_id, 'student') then
    raise exception 'not_allowed';
  end if;
  insert into public.parent_links (parent_id, student_id, created_by)
  values (p_parent_id, p_student_id, auth.uid())
  on conflict do nothing;
  if found then
    perform private.audit(
      'parent.linked', 'parent_links', p_parent_id::text, null, jsonb_build_object('student_id', p_student_id)
    );
  end if;
end;
$$;

-- Labels change at once; nobody leaves a group.
create function public.unlink_parent(p_parent_id uuid, p_student_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_admin() then
    raise exception 'not_found';
  end if;
  perform set_config('private.unlinking', 'on', true);
  delete from public.parent_links where parent_id = p_parent_id and student_id = p_student_id;
  if found then
    perform private.audit(
      'parent.unlinked', 'parent_links', p_parent_id::text, jsonb_build_object('student_id', p_student_id)
    );
  end if;
  perform set_config('private.unlinking', '', true);
end;
$$;

-- Server only ------------------------------------------------------------------------------------

-- The accounts module creates the Auth login (already confirmed, with the address built from the login ID),
-- then calls this. If it fails, the server deletes the new login.
create function public.create_user_records(
  p_actor uuid,
  p_user_id uuid,
  p_role public.user_role,
  p_full_name text,
  p_display_name text,
  p_is_lead boolean,
  p_phone text,
  p_login_suffix text,
  p_email text
) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_email text;
  v_suffix text := nullif(lower(btrim(p_login_suffix)), '');
begin
  perform private.check_admin_actor(p_actor);
  if (p_role = 'admin' or coalesce(p_is_lead, false)) and not private.is_lead_user(p_actor) then
    raise exception 'not_allowed';
  end if;
  select u.email into v_email from auth.users u where u.id = p_user_id;
  if v_email is null then
    raise exception 'not_found';
  end if;
  -- The login must be the one built from this login ID, so the two can never disagree.
  if split_part(v_email, '@', 1) is distinct from substr(p_phone, 2) || coalesce(v_suffix, '') then
    raise exception 'invalid_value';
  end if;
  if exists (
    select 1 from public.person_contacts c
    where c.phone = p_phone and coalesce(c.login_suffix, '') = coalesce(v_suffix, '')
  ) then
    raise exception 'phone_taken';
  end if;
  insert into public.profiles (id, role, full_name, display_name, is_lead)
  values (p_user_id, p_role, btrim(p_full_name), btrim(p_display_name), coalesce(p_is_lead, false));
  insert into public.person_contacts (person_id, phone, login_suffix, email)
  values (p_user_id, p_phone, v_suffix, nullif(lower(btrim(p_email)), ''));
  perform private.audit(
    'user.created', 'profiles', p_user_id::text, null,
    jsonb_build_object('role', p_role, 'is_lead', coalesce(p_is_lead, false)), null, p_actor
  );
exception when check_violation or not_null_violation or invalid_text_representation then
  -- Postgres puts the whole row, contact details included, in the detail of these errors (M-leak-10).
  raise exception 'invalid_value';
end;
$$;

-- One password change within a minute, after ending every session of the person (K5). The actor is the
-- person themselves, or an admin allowed to act on them. The server checks an admin's 12 characters first.
create function public.approve_password_change(p_actor uuid, p_user_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if p_actor is null or p_user_id is null then
    raise exception 'not_found';
  end if;
  if p_actor = p_user_id then
    if not private.may_act(p_user_id) then
      raise exception 'not_found';
    end if;
  else
    perform private.check_admin_actor(p_actor);
    if not exists (select 1 from public.profiles where id = p_user_id)
      or not private.admin_target_ok(p_user_id, p_actor) then
      raise exception 'not_found';
    end if;
  end if;
  delete from auth.sessions where user_id = p_user_id;
  insert into private.approved_password_changes (user_id, approved_by) values (p_user_id, p_actor)
  on conflict (user_id) do update
  set approved_by = excluded.approved_by, expires_at = now() + interval '1 minute';
  if p_actor <> p_user_id then
    perform private.audit('user.password_reset', 'profiles', p_user_id::text, null, null, null, p_actor);
  end if;
end;
$$;

-- A 5-minute approval for guard_login. The server then changes the Auth email to the address built from the
-- new login ID (design.md 6.2, MC8).
create function public.approve_login_change(p_actor uuid, p_user_id uuid, p_new_phone text, p_new_suffix text)
returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_suffix text := nullif(lower(btrim(p_new_suffix)), '');
begin
  perform private.check_admin_actor(p_actor);
  if not exists (select 1 from public.profiles where id = p_user_id)
    or not private.admin_target_ok(p_user_id, p_actor) then
    raise exception 'not_found';
  end if;
  if p_new_phone is null or p_new_phone !~ '^\+[1-9][0-9]{7,14}$' or (v_suffix is not null and v_suffix !~ '^[a-z]$') then
    raise exception 'invalid_value';
  end if;
  if exists (
    select 1 from public.person_contacts c
    where c.person_id <> p_user_id and c.phone = p_new_phone and coalesce(c.login_suffix, '') = coalesce(v_suffix, '')
  ) then
    raise exception 'phone_taken';
  end if;
  insert into private.approved_login_changes (user_id, new_login, approved_by)
  values (p_user_id, p_new_phone || coalesce(v_suffix, ''), p_actor)
  on conflict (user_id) do update
  set new_login = excluded.new_login, approved_by = excluded.approved_by, expires_at = now() + interval '5 minutes';
end;
$$;

-- On an admin's password reset, so a lost phone stops showing previews (MC7).
create function public.drop_push_subscriptions(p_actor uuid, p_user_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.check_admin_actor(p_actor);
  if not exists (select 1 from public.profiles where id = p_user_id)
    or not private.admin_target_ok(p_user_id, p_actor) then
    raise exception 'not_found';
  end if;
  delete from public.push_subscriptions where user_id = p_user_id;
end;
$$;

-- Sign-in failures per login ID, as an HMAC the server makes; never the number (MC9).
create function public.note_sign_in_failure(p_key text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if p_key is null or p_key !~ '^[0-9a-f]{64}$' then
    raise exception 'invalid_value';
  end if;
  insert into private.rate_events (key, kind) values (p_key, 'sign_in_fail');
end;
$$;

create function public.sign_in_blocked(p_key text) returns boolean
language sql stable security definer set search_path = '' as $$
  select (
    select count(*) from private.rate_events e
    where e.key = p_key and e.kind = 'sign_in_fail' and e.at > now() - interval '15 minutes'
  ) >= 10;
$$;

revoke execute on function private.lock_admins() from public;
grant execute on function
  public.my_account(),
  public.admin_people(),
  public.set_user_status(uuid, public.user_status, text),
  public.set_lead(uuid, boolean),
  public.link_parent(uuid, uuid),
  public.unlink_parent(uuid, uuid)
to authenticated;
grant execute on function
  public.create_user_records(uuid, uuid, public.user_role, text, text, boolean, text, text, text),
  public.approve_password_change(uuid, uuid),
  public.approve_login_change(uuid, uuid, text, text),
  public.drop_push_subscriptions(uuid, uuid),
  public.note_sign_in_failure(text),
  public.sign_in_blocked(text)
to service_role;
