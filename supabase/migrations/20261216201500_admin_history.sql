-- Task C.4: the admin's group history and change log (screen 9, copy section 10.1).
-- Both are reads for admins only, any group, archived included (like export_group, G-fn-19), and write
-- no audit entry: reading a group is not an export. They exist so the screen never works out labels
-- (private.label_for, MC24) or audit formats itself.
-- Neither returns a phone, email, login ID, status, file path or link (rule 2, R10.3). Files open
-- through the files module's openFile(message_id), which signs for 60 seconds.

-- Messages, newest first, with hidden originals, flag state and filters. Paged by (created_at, id):
-- pass the last row's pair as p_before_at and p_before_id for the next page.
create function public.admin_group_history(
  p_group_id uuid,
  p_from timestamptz default null,
  p_to timestamptz default null,
  p_sender uuid default null,
  p_type text default null,
  p_before_at timestamptz default null,
  p_before_id uuid default null,
  p_limit integer default 50
)
returns table (
  message_id uuid, created_at timestamptz, sender_id uuid, sender_name text, sender_label text,
  sender_is_member boolean, kind text, body text, attachment_mime text, attachment_size integer,
  file_name text, status text, hidden_at timestamptz, hidden_by_name text, hidden_reason text,
  flag_reasons text[], flag_outcome text
)
language plpgsql stable security definer set search_path = '' as $$
declare
  v_limit integer := least(greatest(coalesce(p_limit, 50), 1), 100);
  v_type text := coalesce(nullif(p_type, ''), 'all');
begin
  if not private.is_admin() or not exists (select 1 from public.groups g where g.id = p_group_id) then
    raise exception 'not_found';
  end if;
  if v_type not in ('all', 'text', 'photo', 'pdf', 'hidden', 'flagged')
    or (p_before_at is null) <> (p_before_id is null)
    or (p_from is not null and p_to is not null and p_from >= p_to) then
    raise exception 'invalid_value';
  end if;
  return query
  select
    m.id, m.created_at, m.sender_id, p.display_name, private.label_for(p.id, p.role, p_group_id),
    exists (
      select 1 from public.group_members gm
      where gm.group_id = p_group_id and gm.person_id = m.sender_id and gm.removed_at is null
    ),
    case when m.attachment_mime = 'application/pdf' then 'pdf'
      when m.attachment_mime is not null then 'photo' else 'text' end,
    m.body,
    m.attachment_mime,
    m.attachment_size,
    case when m.attachment_mime is null then null
      else (case when m.attachment_mime = 'application/pdf' then 'pdf-' else 'photo-' end)
        || left(m.id::text, 8)
        || (case m.attachment_mime when 'application/pdf' then '.pdf' when 'image/jpeg' then '.jpg' else '.png' end)
    end,
    case when m.erased_at is not null then 'erased' when m.hidden_at is not null then 'hidden' else 'shown' end,
    m.hidden_at, h.display_name, m.hidden_reason,
    f.reasons, f.outcome::text
  from public.messages m
  join public.profiles p on p.id = m.sender_id
  left join public.profiles h on h.id = m.hidden_by
  left join public.message_flags f on f.message_id = m.id
  where m.group_id = p_group_id
    and (p_from is null or m.created_at >= p_from)
    and (p_to is null or m.created_at < p_to)
    and (p_sender is null or m.sender_id = p_sender)
    and (p_before_at is null or (m.created_at, m.id) < (p_before_at, p_before_id))
    and case v_type
      when 'text' then m.attachment_mime is null and m.erased_at is null
      when 'photo' then m.attachment_mime in ('image/jpeg', 'image/png')
      when 'pdf' then m.attachment_mime = 'application/pdf'
      when 'hidden' then m.hidden_at is not null or m.erased_at is not null
      when 'flagged' then f.message_id is not null
      else true
    end
  order by m.created_at desc, m.id desc
  limit v_limit;
end;
$$;

-- "Changes to this group", newest first: members added and removed, archived and restored, messages
-- hidden, content erased. Paged by (at, event_key): pass the last row's pair for the next page.
create function public.admin_group_events(
  p_group_id uuid,
  p_before_at timestamptz default null,
  p_before_key text default null,
  p_limit integer default 50
)
returns table (
  at timestamptz, event_key text, action text, actor_name text, person_name text, message_id uuid, reason text
)
language plpgsql stable security definer set search_path = '' as $$
declare
  v_limit integer := least(greatest(coalesce(p_limit, 50), 1), 100);
begin
  if not private.is_admin() or not exists (select 1 from public.groups g where g.id = p_group_id) then
    raise exception 'not_found';
  end if;
  if (p_before_at is null) <> (p_before_key is null) then
    raise exception 'invalid_value';
  end if;
  return query
  select e.at, e.event_key, e.action, actor.display_name, person.display_name, e.message_id, e.reason
  from (
    select a.at, 'a' || lpad(a.id::text, 19, '0') as event_key, a.action, a.actor_id,
      case when a.action in ('member.added', 'member.removed') then (a.after ->> 'person_id')::uuid end as person_id,
      null::uuid as message_id, a.reason
    from public.audit_log a
    where (a.entity = 'group_members' and a.entity_id = p_group_id::text
        and a.action in ('member.added', 'member.removed'))
      or (a.entity = 'groups' and a.entity_id = p_group_id::text
        and a.action in ('group.archived', 'group.restored'))
    union all
    -- A hide on its own. Erasure also fills hidden_* when they were empty (guard_message), at the same
    -- time: that is the erasure, listed below, not a hide.
    select m.hidden_at, 'h' || m.id::text, 'message.hidden', m.hidden_by, null::uuid, m.id, m.hidden_reason
    from public.messages m
    where m.group_id = p_group_id and m.hidden_at is not null
      and (m.erased_at is null or m.hidden_at < m.erased_at)
    union all
    -- A legal erasure (G-fn-20), by the lead who did it.
    select m.erased_at, 'm' || m.id::text, 'content.erased', m.erased_by, null::uuid, m.id,
      case when m.hidden_at = m.erased_at then m.hidden_reason end
    from public.messages m
    where m.group_id = p_group_id and m.erased_at is not null
  ) e
  left join public.profiles actor on actor.id = e.actor_id
  left join public.profiles person on person.id = e.person_id
  where p_before_at is null or (e.at, e.event_key) < (p_before_at, p_before_key)
  order by e.at desc, e.event_key desc
  limit v_limit;
end;
$$;

grant execute on function
  public.admin_group_history(uuid, timestamptz, timestamptz, uuid, text, timestamptz, uuid, integer),
  public.admin_group_events(uuid, timestamptz, text, integer)
to authenticated;
