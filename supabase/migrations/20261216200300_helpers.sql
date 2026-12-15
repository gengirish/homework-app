-- Who may act, and in which group (design.md section 5, matrix section 3). Every helper is stable, runs with
-- its owner's rights, has an empty search_path and returns only true or false. has_live_session, is_active,
-- has_role and is_admin stay as built in 20261214100100_helpers.sql.

-- Status only: the first-password flag is gone (MC5).
create or replace function private.may_act(p_user uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles where id = p_user and status = 'active');
$$;

create function private.is_lead() returns boolean
language sql stable security definer set search_path = '' as $$
  select private.is_admin()
    and exists (select 1 from public.profiles where id = auth.uid() and is_lead);
$$;

-- A lead who can act. Used about an actor named by the server.
create function private.is_lead_user(p_user uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.profiles
    where id = p_user and role = 'admin' and is_lead and status = 'active'
  );
$$;

-- Only a lead changes an admin account (MC10, lead ruling 8). Callers check first that the actor is an
-- admin who can act; this adds the rule about the person acted on.
create function private.admin_target_ok(p_person uuid, p_actor uuid default auth.uid()) returns boolean
language sql stable security definer set search_path = '' as $$
  select private.is_lead_user(p_actor) or not private.has_role(p_person, 'admin');
$$;

create function private.is_member(p_group uuid, p_person uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.group_members
    where group_id = p_group and person_id = p_person and removed_at is null
  );
$$;

-- A removed member and a member of an archived group are strangers to it (MC17).
create function private.in_group(p_group uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select private.is_active()
    and private.is_member(p_group, auth.uid())
    and exists (select 1 from public.groups where id = p_group and archived_at is null);
$$;

create function private.may_read_group(p_group uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select (private.is_admin() and exists (select 1 from public.groups where id = p_group))
    or private.in_group(p_group);
$$;

-- One private topic per group, group:{id}. Every other topic is refused (MC32).
create function private.may_join(p_topic text) returns boolean
language sql stable security definer set search_path = '' as $$
  select private.is_active() and case
    when p_topic ~ '^group:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
      then private.may_read_group(substr(p_topic, 7)::uuid)
    else false
  end;
$$;

-- Names and labels (design.md 7.4) -----------------------------------------------------------------

-- "Riya", "Riya and Kabir", "Riya, Kabir and Mira".
create function private.join_names(p_names text[]) returns text
language sql immutable set search_path = '' as $$
  select case
    when coalesce(cardinality(p_names), 0) = 0 then null
    when cardinality(p_names) = 1 then p_names[1]
    else array_to_string(p_names[1:cardinality(p_names) - 1], ', ') || ' and ' || p_names[cardinality(p_names)]
  end;
$$;

-- Worked out at read time. A parent's label names only linked children who are current members of this
-- group and aren't deactivated, so it never tells a group about a child who isn't in it (MC24).
create function private.label_for(p_person uuid, p_role public.user_role, p_group uuid) returns text
language sql stable security definer set search_path = '' as $$
  select case p_role
    when 'admin' then 'Admin'
    when 'teacher' then 'Teacher'
    when 'student' then 'Student'
    else coalesce(
      'Parent of ' || (
        select private.join_names(array_agg(c.display_name order by c.display_name, c.id))
        from public.parent_links l
        join public.group_members gm
          on gm.person_id = l.student_id and gm.group_id = p_group and gm.removed_at is null
        join public.profiles c on c.id = l.student_id and c.status <> 'deactivated'
        where l.parent_id = p_person
      ),
      'Parent'
    )
  end;
$$;

-- Unread messages for one person across their groups, for the badge. Each group counts up to 100 (MC27).
create function private.unread_total(p_person uuid) returns integer
language sql stable security definer set search_path = '' as $$
  select coalesce(sum(u.n), 0)::integer
  from public.group_members gm
  join public.groups g on g.id = gm.group_id and g.archived_at is null
  cross join lateral (
    select count(*) as n from (
      select 1 from public.messages m
      where m.group_id = gm.group_id and m.sender_id <> p_person
        and m.hidden_at is null and m.erased_at is null and m.created_at > gm.last_read_at
      limit 100
    ) x
  ) u
  where gm.person_id = p_person and gm.removed_at is null;
$$;

-- Policies call these, so signed-in users may execute them; the API doesn't expose this schema. The
-- name, label and count helpers are used only inside functions that run as their owner.
revoke execute on function
  private.join_names(text[]),
  private.label_for(uuid, public.user_role, uuid),
  private.unread_total(uuid)
from public;
grant execute on function
  private.may_act(uuid), private.is_lead(), private.is_lead_user(uuid),
  private.admin_target_ok(uuid, uuid), private.is_member(uuid, uuid), private.in_group(uuid),
  private.may_read_group(uuid), private.may_join(text)
to authenticated;
