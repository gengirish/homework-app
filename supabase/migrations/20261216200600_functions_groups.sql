-- Groups, memberships, messages and the reads members use (design.md sections 7.1 to 7.4).
-- Every function has an empty search_path and checks the caller first. Refusals are P0001 with a code as the
-- whole message; "missing" and "not allowed" both give not_found (C38). Functions that change members or
-- archive lock the group's row first (for no key update), so two admins can't race each other and a message
-- can't be stored in a group that is being archived.

-- Group names are unique among open groups, ignoring case (MC18). The lock keeps two creations apart.
create function private.check_group_name(p_name text, p_except uuid default null) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform pg_advisory_xact_lock(hashtextextended('group_name:' || lower(p_name), 0));
  if exists (
    select 1 from public.groups g
    where lower(btrim(g.name)) = lower(p_name) and g.archived_at is null
      and g.id is distinct from p_except
  ) then
    raise exception 'name_taken';
  end if;
end;
$$;

-- An open label for a group. An unchanged label may stay even if it was archived since.
create function private.check_labels(p_subject uuid, p_class uuid, p_old_subject uuid default null, p_old_class uuid default null)
returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform 1 from public.subjects s
  where s.id = p_subject and (s.archived_at is null or s.id = p_old_subject) for share;
  if not found then
    raise exception 'invalid_value';
  end if;
  perform 1 from public.classes c
  where c.id = p_class and (c.archived_at is null or c.id = p_old_class) for share;
  if not found then
    raise exception 'invalid_value';
  end if;
end;
$$;

-- Groups -----------------------------------------------------------------------------------------

create function public.create_group(p_name text, p_subject_id uuid, p_class_id uuid) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_name text := btrim(p_name);
  v_id uuid;
begin
  if not private.is_admin() then
    raise exception 'not_found';
  end if;
  if v_name is null or char_length(v_name) not between 1 and 60 then
    raise exception 'invalid_value';
  end if;
  perform private.check_labels(p_subject_id, p_class_id);
  perform private.check_group_name(v_name);
  insert into public.groups (name, subject_id, class_id, created_by)
  values (v_name, p_subject_id, p_class_id, auth.uid())
  returning id into v_id;
  perform private.audit(
    'group.created', 'groups', v_id::text, null,
    jsonb_build_object('name', v_name, 'subject_id', p_subject_id, 'class_id', p_class_id)
  );
  return v_id;
end;
$$;

create function public.update_group(p_group_id uuid, p_name text, p_subject_id uuid, p_class_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_group public.groups%rowtype;
  v_name text := btrim(p_name);
  v_old jsonb;
  v_new jsonb;
begin
  if not private.is_admin() then
    raise exception 'not_found';
  end if;
  select * into v_group from public.groups where id = p_group_id for no key update;
  if not found then
    raise exception 'not_found';
  end if;
  if v_name is null or char_length(v_name) not between 1 and 60 then
    raise exception 'invalid_value';
  end if;
  perform private.check_labels(p_subject_id, p_class_id, v_group.subject_id, v_group.class_id);
  if (v_name, p_subject_id, p_class_id) is not distinct from (v_group.name, v_group.subject_id, v_group.class_id) then
    return;
  end if;
  if v_group.archived_at is null and lower(v_name) <> lower(btrim(v_group.name)) then
    perform private.check_group_name(v_name, p_group_id);
  end if;
  update public.groups set name = v_name, subject_id = p_subject_id, class_id = p_class_id
  where id = p_group_id;
  v_old := jsonb_build_object('name', v_group.name, 'subject_id', v_group.subject_id, 'class_id', v_group.class_id);
  v_new := jsonb_build_object('name', v_name, 'subject_id', p_subject_id, 'class_id', p_class_id);
  perform private.audit(
    'group.updated', 'groups', p_group_id::text,
    (select jsonb_object_agg(key, value) from jsonb_each(v_old) where value is distinct from v_new -> key),
    (select jsonb_object_agg(key, value) from jsonb_each(v_new) where value is distinct from v_old -> key)
  );
end;
$$;

create function public.archive_group(p_group_id uuid, p_reason text default null) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_group public.groups%rowtype;
begin
  if not private.is_admin() then
    raise exception 'not_found';
  end if;
  select * into v_group from public.groups where id = p_group_id for no key update;
  if not found then
    raise exception 'not_found';
  end if;
  if v_group.archived_at is not null then
    return;   -- a double tap changes nothing (MC56)
  end if;
  update public.groups set archived_at = now(), archived_by = auth.uid() where id = p_group_id;
  perform private.audit(
    'group.archived', 'groups', p_group_id::text, null, null, nullif(btrim(p_reason), '')
  );
end;
$$;

create function public.restore_group(p_group_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_group public.groups%rowtype;
begin
  if not private.is_admin() then
    raise exception 'not_found';
  end if;
  select * into v_group from public.groups where id = p_group_id for no key update;
  if not found then
    raise exception 'not_found';
  end if;
  if v_group.archived_at is null then
    return;
  end if;
  perform private.check_group_name(btrim(v_group.name), p_group_id);
  update public.groups set archived_at = null, archived_by = null where id = p_group_id;
  perform private.audit('group.restored', 'groups', p_group_id::text);
end;
$$;

-- Members ----------------------------------------------------------------------------------------

-- Adds people who aren't current members, with the read point at now (MC15). p_parent_ids are linked
-- parents of students in p_person_ids or already in the group, offered ticked by the screen (MC16).
create function public.add_members(p_group_id uuid, p_person_ids uuid[], p_parent_ids uuid[] default '{}')
returns table (person_id uuid, added boolean)
language plpgsql security definer set search_path = '' as $$
#variable_conflict use_column
declare
  v_group public.groups%rowtype;
  v_parents uuid[] := coalesce(p_parent_ids, '{}');
  v_people uuid[] := coalesce(p_person_ids, '{}');
  v_all uuid[];
  v_id uuid;
begin
  if not private.is_admin() then
    raise exception 'not_found';
  end if;
  select * into v_group from public.groups g where g.id = p_group_id for no key update;
  if not found then
    raise exception 'not_found';
  end if;
  if v_group.archived_at is not null then
    raise exception 'group_archived';
  end if;
  v_all := array(select distinct x from unnest(v_people || v_parents) as x where x is not null order by x);
  if cardinality(v_all) = 0 then
    raise exception 'invalid_value';
  end if;
  if cardinality(v_all) > 200 then
    raise exception 'group_full';
  end if;
  if exists (
    select 1 from unnest(v_all) as x (id)
    where not exists (select 1 from public.profiles p where p.id = x.id)
  ) then
    raise exception 'not_found';
  end if;
  -- Lock the people being added, so a status change can't slip in between the check and the insert.
  perform 1 from public.profiles p where p.id = any (v_all) order by p.id for share;
  if exists (
    select 1 from public.profiles p
    where p.id = any (v_all) and (p.role = 'admin' or p.status = 'deactivated')
  ) then
    raise exception 'not_allowed';
  end if;
  if exists (
    select 1 from unnest(v_parents) as x (id)
    where not exists (
      select 1 from public.parent_links l
      where l.parent_id = x.id
        and (l.student_id = any (v_people) or private.is_member(p_group_id, l.student_id))
    )
  ) then
    raise exception 'not_allowed';
  end if;
  if (
    select count(*) from public.group_members gm where gm.group_id = p_group_id and gm.removed_at is null
  ) + (
    select count(*) from unnest(v_all) as x (id) where not private.is_member(p_group_id, x.id)
  ) > 200 then
    raise exception 'group_full';
  end if;

  foreach v_id in array v_all loop
    person_id := v_id;
    if private.is_member(p_group_id, v_id) then
      added := false;
    else
      insert into public.group_members (group_id, person_id, added_by)
      values (p_group_id, v_id, auth.uid());
      perform private.audit(
        'member.added', 'group_members', p_group_id::text, null, jsonb_build_object('person_id', v_id)
      );
      added := true;
    end if;
    return next;
  end loop;
end;
$$;

-- Removes a person, and the parents named, from the group at once (M6). Allowed on archived groups (MO-20).
create function public.remove_member(p_group_id uuid, p_person_id uuid, p_parent_ids uuid[] default '{}')
returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_parents uuid[] := array(
    select distinct x from unnest(coalesce(p_parent_ids, '{}')) as x where x is not null and x <> p_person_id
  );
  v_id uuid;
begin
  if not private.is_admin() then
    raise exception 'not_found';
  end if;
  perform 1 from public.groups where id = p_group_id for no key update;
  if not found or not private.is_member(p_group_id, p_person_id) then
    raise exception 'not_found';
  end if;
  -- Each parent: a current member, linked to this student, with no other linked child still in the group.
  if exists (
    select 1 from unnest(v_parents) as x (id)
    where not private.is_member(p_group_id, x.id)
      or not exists (select 1 from public.parent_links l where l.parent_id = x.id and l.student_id = p_person_id)
      or exists (
        select 1 from public.parent_links l
        where l.parent_id = x.id and l.student_id <> p_person_id and private.is_member(p_group_id, l.student_id)
      )
  ) then
    raise exception 'not_allowed';
  end if;

  foreach v_id in array p_person_id || v_parents loop
    update public.group_members set removed_at = now(), removed_by = auth.uid()
    where group_id = p_group_id and person_id = v_id and removed_at is null;
    perform private.audit(
      'member.removed', 'group_members', p_group_id::text, null, jsonb_build_object('person_id', v_id)
    );
  end loop;
end;
$$;

-- Messages ---------------------------------------------------------------------------------------

-- The only way to post text. No time argument: the database clock sets it (rule 5). A retry with the same
-- client_id in the same group returns the first message and stores nothing (MC52).
create function public.send_message(p_group_id uuid, p_client_id uuid, p_body text)
returns table (id uuid, created_at timestamptz)
language plpgsql security definer set search_path = '' as $$
#variable_conflict use_column
declare
  v_admin boolean := private.is_admin();
  v_group public.groups%rowtype;
  v_body text := btrim(p_body, E' \t\r\n');
  v_existing public.messages%rowtype;
begin
  if not v_admin and not private.in_group(p_group_id) then
    raise exception 'not_found';
  end if;
  select * into v_group from public.groups g where g.id = p_group_id for no key update;
  if not found then
    raise exception 'not_found';
  end if;
  if v_group.archived_at is not null then
    if v_admin then
      raise exception 'group_archived';
    end if;
    raise exception 'not_found';
  end if;
  -- Removed while waiting for the lock?
  if not v_admin and not private.is_member(p_group_id, auth.uid()) then
    raise exception 'not_found';
  end if;
  if p_client_id is null then
    raise exception 'invalid_value';
  end if;
  perform pg_advisory_xact_lock(hashtextextended('message:' || auth.uid()::text, 0));
  select * into v_existing from public.messages m where m.sender_id = auth.uid() and m.client_id = p_client_id;
  if found then
    if v_existing.group_id <> p_group_id then
      raise exception 'wrong_state';
    end if;
    id := v_existing.id;
    created_at := v_existing.created_at;
    return next;
    return;
  end if;
  if v_body is null or char_length(v_body) not between 1 and 2000 then
    raise exception 'invalid_value';
  end if;
  insert into public.messages (group_id, sender_id, client_id, body)
  values (p_group_id, auth.uid(), p_client_id, v_body)
  returning messages.id, messages.created_at into id, created_at;
  return next;
end;
$$;

-- Copies the original to audit_log and hides the message for members (rule 6). No unhide (C13).
create function public.hide_message(p_message_id uuid, p_reason text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_message public.messages%rowtype;
  v_reason text := btrim(p_reason);
begin
  if not private.is_admin() then
    raise exception 'not_found';
  end if;
  select * into v_message from public.messages where id = p_message_id for update;
  if not found then
    raise exception 'not_found';
  end if;
  if v_reason is null or v_reason = '' then
    raise exception 'reason_required';
  end if;
  if char_length(v_reason) > 500 then
    raise exception 'invalid_value';
  end if;
  if v_message.hidden_at is not null then
    return;
  end if;
  perform private.audit(
    'message.hidden', 'messages', p_message_id::text,
    jsonb_build_object(
      'group_id', v_message.group_id, 'sender_id', v_message.sender_id, 'created_at', v_message.created_at,
      'body', v_message.body, 'attachment_path', v_message.attachment_path
    ),
    null, v_reason
  );
  update public.messages set hidden_at = now(), hidden_by = auth.uid(), hidden_reason = v_reason
  where id = p_message_id;
  update public.message_flags set reviewed_at = now(), reviewed_by = auth.uid(), outcome = 'hidden'
  where message_id = p_message_id and reviewed_at is null;
end;
$$;

create function public.review_flag(p_message_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_flag public.message_flags%rowtype;
begin
  if not private.is_admin() then
    raise exception 'not_found';
  end if;
  select * into v_flag from public.message_flags where message_id = p_message_id for update;
  if not found then
    raise exception 'not_found';
  end if;
  if v_flag.reviewed_at is not null then
    raise exception 'already_reviewed';
  end if;
  update public.message_flags set reviewed_at = now(), reviewed_by = auth.uid(), outcome = 'cleared'
  where message_id = p_message_id;
  perform private.audit('flag.cleared', 'message_flags', p_message_id::text);
end;
$$;

-- Reads for members ------------------------------------------------------------------------------

-- The caller's open groups, newest first, in one call. Admins are never members, so they get no rows (MO-22).
create function public.my_groups()
returns table (
  group_id uuid, name text, subject_name text, class_name text, last_message_id uuid,
  last_sender_name text, last_preview text, last_message_at timestamptz, unread_count integer
)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.is_active() then
    raise exception 'not_found';
  end if;
  return query
  select
    g.id, g.name, s.name, c.name, lm.id, sp.display_name,
    case
      when lm.id is null then null
      when lm.hidden_at is not null or lm.erased_at is not null then 'Removed by admin'
      when lm.body is not null then left(split_part(lm.body, E'\n', 1), 80)
      when lm.attachment_mime = 'application/pdf' then 'PDF'
      else 'Photo'
    end,
    g.last_message_at,
    u.n::integer
  from public.group_members gm
  join public.groups g on g.id = gm.group_id and g.archived_at is null
  join public.subjects s on s.id = g.subject_id
  join public.classes c on c.id = g.class_id
  left join lateral (
    select m.id, m.sender_id, m.body, m.attachment_mime, m.hidden_at, m.erased_at
    from public.messages m where m.group_id = g.id
    order by m.created_at desc, m.id desc limit 1
  ) lm on true
  left join public.profiles sp on sp.id = lm.sender_id
  cross join lateral (
    select count(*) as n from (
      select 1 from public.messages m
      where m.group_id = g.id and m.sender_id <> auth.uid()
        and m.hidden_at is null and m.erased_at is null and m.created_at > gm.last_read_at
      limit 100
    ) x
  ) u
  where gm.person_id = auth.uid() and gm.removed_at is null
  order by g.last_message_at desc nulls last, g.name, g.id;
end;
$$;

-- Messages with names and labels for every sender, past members and admins included (MC23). Hidden or
-- erased messages come back as placeholders, for admins too; there is no flag column (MC53).
create function public.group_messages(
  p_group_id uuid, p_before timestamptz default null, p_after timestamptz default null, p_limit integer default 50
)
returns table (
  id uuid, created_at timestamptz, sender_id uuid, sender_name text, sender_label text, is_mine boolean,
  body text, attachment_mime text, attachment_size integer, is_hidden boolean
)
language plpgsql stable security definer set search_path = '' as $$
declare
  v_limit integer := least(greatest(coalesce(p_limit, 50), 1), 100);
begin
  if not private.may_read_group(p_group_id) then
    raise exception 'not_found';
  end if;
  return query
  select
    m.id, m.created_at, m.sender_id, p.display_name, private.label_for(p.id, p.role, p_group_id),
    m.sender_id = auth.uid(),
    case when m.hidden then null else m.body end,
    case when m.hidden then null else m.attachment_mime end,
    case when m.hidden then null else m.attachment_size end,
    m.hidden
  from (
    select x.*, (x.hidden_at is not null or x.erased_at is not null) as hidden
    from public.messages x
    where x.group_id = p_group_id
      and (p_before is null or x.created_at < p_before)
      and (p_after is null or x.created_at > p_after)
    order by
      case when p_after is not null then x.created_at end asc,
      case when p_after is not null then x.id end asc,
      case when p_after is null then x.created_at end desc,
      case when p_after is null then x.id end desc
    limit v_limit
  ) m
  join public.profiles p on p.id = m.sender_id
  order by m.created_at, m.id;
end;
$$;

-- Current members who aren't deactivated: names and labels only (design.md 7.3, MC12).
create function public.group_people(p_group_id uuid)
returns table (person_id uuid, display_name text, label text, role public.user_role, is_me boolean)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.may_read_group(p_group_id) then
    raise exception 'not_found';
  end if;
  return query
  select p.id, p.display_name, private.label_for(p.id, p.role, p_group_id), p.role, p.id = auth.uid()
  from public.group_members gm
  join public.profiles p on p.id = gm.person_id and p.status <> 'deactivated'
  where gm.group_id = p_group_id and gm.removed_at is null
  order by case p.role when 'teacher' then 1 when 'student' then 2 else 3 end, p.display_name, p.id;
end;
$$;

-- Moves the read point forward to the message's database time (MC26). Returns the badge total.
create function public.mark_read(p_group_id uuid, p_message_id uuid) returns integer
language plpgsql security definer set search_path = '' as $$
declare
  v_at timestamptz;
begin
  if not private.in_group(p_group_id) then
    raise exception 'not_found';
  end if;
  select m.created_at into v_at from public.messages m where m.id = p_message_id and m.group_id = p_group_id;
  if not found then
    raise exception 'not_found';
  end if;
  update public.group_members set last_read_at = greatest(last_read_at, v_at)
  where group_id = p_group_id and person_id = auth.uid() and removed_at is null;
  return private.unread_total(auth.uid());
end;
$$;

revoke execute on function
  private.check_group_name(text, uuid), private.check_labels(uuid, uuid, uuid, uuid)
from public;
grant execute on function
  public.create_group(text, uuid, uuid),
  public.update_group(uuid, text, uuid, uuid),
  public.archive_group(uuid, text),
  public.restore_group(uuid),
  public.add_members(uuid, uuid[], uuid[]),
  public.remove_member(uuid, uuid, uuid[]),
  public.send_message(uuid, uuid, text),
  public.hide_message(uuid, text),
  public.review_flag(uuid),
  public.my_groups(),
  public.group_messages(uuid, timestamptz, timestamptz, integer),
  public.group_people(uuid),
  public.mark_read(uuid, uuid)
to authenticated;
