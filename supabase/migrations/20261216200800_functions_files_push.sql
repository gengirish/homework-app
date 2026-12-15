-- Files, push, export and the sweep (design.md sections 7.6 to 7.8, 9, 10 and 12). check_object,
-- path_in_folder and count_file_check stay as built.

-- Files ------------------------------------------------------------------------------------------

-- Fixed values; there is no settings table (MC45).
create function public.get_upload_limits()
returns table (max_file_bytes integer, allowed_mime text[], max_files_per_message integer)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.is_active() then
    raise exception 'not_found';
  end if;
  return query select 10485760, array['application/pdf', 'image/jpeg', 'image/png'], 1;
end;
$$;

-- A new upload path in the group's folder, which the caller can't choose. Version 4 uuid: the file is
-- moved to a version 8 name before it is checked and linked (C48).
create function public.prepare_upload(p_group_id uuid, p_mime text, p_size bigint)
returns table (bucket text, path text)
language plpgsql security definer set search_path = '' as $$
declare
  v_admin boolean := private.is_admin();
  v_archived timestamptz;
begin
  if not v_admin and not private.in_group(p_group_id) then
    raise exception 'not_found';
  end if;
  select g.archived_at into v_archived from public.groups g where g.id = p_group_id;
  if not found then
    raise exception 'not_found';
  end if;
  if v_archived is not null then
    if v_admin then
      raise exception 'group_archived';
    end if;
    raise exception 'not_found';
  end if;
  if p_mime is null or p_mime not in ('application/pdf', 'image/jpeg', 'image/png') then
    raise exception 'file_type';
  end if;
  if p_size is null or p_size <= 0 or p_size > 10485760 then
    raise exception 'file_too_large';
  end if;

  perform pg_advisory_xact_lock(hashtextextended('upload:' || auth.uid()::text, 0));
  if (
    select count(*) from private.rate_events e
    where e.user_id = auth.uid() and e.kind = 'upload' and e.at > now() - interval '10 minutes'
  ) >= 60 then
    raise exception 'rate_limited';
  end if;
  if (
    select count(*) from private.rate_events e
    where e.user_id = auth.uid() and e.kind = 'upload' and e.at > now() - interval '24 hours'
  ) >= 150 then
    raise exception 'upload_limit';
  end if;
  insert into private.rate_events (user_id, kind) values (auth.uid(), 'upload');

  bucket := 'chat-attachments';
  path := p_group_id::text || '/' || gen_random_uuid()::text || case p_mime
    when 'application/pdf' then '.pdf' when 'image/jpeg' then '.jpg' else '.png' end;
  return next;
end;
$$;

-- The files module calls this after the file check, for the person who uploaded. The same checks as
-- send_message for that person, plus the path and the object id (C35, C48).
create function public.send_attachment(
  p_user_id uuid, p_group_id uuid, p_client_id uuid, p_body text,
  p_path text, p_object_id uuid, p_mime text, p_size integer
) returns table (id uuid, created_at timestamptz)
language plpgsql security definer set search_path = '' as $$
#variable_conflict use_column
declare
  v_admin boolean := private.has_role(p_user_id, 'admin');
  v_group public.groups%rowtype;
  v_body text := nullif(btrim(p_body, E' \t\r\n'), '');
  v_existing public.messages%rowtype;
begin
  if p_user_id is null or not private.may_act(p_user_id)
    or (not v_admin and not private.is_member(p_group_id, p_user_id)) then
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
  if not v_admin and not private.is_member(p_group_id, p_user_id) then
    raise exception 'not_found';
  end if;
  if p_client_id is null or not private.path_in_folder(p_path, p_group_id::text) then
    raise exception 'not_found';
  end if;
  perform pg_advisory_xact_lock(hashtextextended('message:' || p_user_id::text, 0));
  select * into v_existing from public.messages m where m.sender_id = p_user_id and m.client_id = p_client_id;
  if found then
    if v_existing.group_id <> p_group_id then
      raise exception 'wrong_state';
    end if;
    id := v_existing.id;
    created_at := v_existing.created_at;
    return next;
    return;
  end if;
  if exists (select 1 from public.messages m where m.attachment_path = p_path) then
    raise exception 'wrong_state';
  end if;
  if p_mime is null or p_mime not in ('application/pdf', 'image/jpeg', 'image/png')
    or p_size is null or p_size not between 1 and 10485760
    or (v_body is not null and char_length(v_body) > 2000) then
    raise exception 'invalid_value';
  end if;
  perform private.check_object('chat-attachments', p_path, p_object_id);
  insert into public.messages (group_id, sender_id, client_id, body, attachment_path, attachment_mime, attachment_size)
  values (p_group_id, p_user_id, p_client_id, v_body, p_path, p_mime, p_size)
  returning messages.id, messages.created_at into id, created_at;
  return next;
end;
$$;

-- Objects more than 24 hours old that no message links to (C37). A file of an erased message is listed too.
create function public.unlinked_files(p_limit integer default 100) returns table (bucket text, path text)
language sql stable security definer set search_path = '' as $$
  select o.bucket_id, o.name from storage.objects o
  where o.bucket_id = 'chat-attachments'
    and o.created_at < now() - interval '24 hours'
    and not exists (select 1 from public.messages m where m.attachment_path = o.name)
  order by o.created_at
  limit least(greatest(coalesce(p_limit, 100), 0), 100);
$$;

-- Push -------------------------------------------------------------------------------------------

-- Only known push services, so the push sender can't be aimed at another server (MO-21).
create function private.is_push_host(p_endpoint text) returns boolean
language sql immutable set search_path = '' as $$
  select coalesce(
    substring(p_endpoint from '^https://([a-z0-9.-]+)(?:/|$)') ~ ('^(fcm\.googleapis\.com'
      || '|updates\.push\.services\.mozilla\.com'
      || '|[a-z0-9-]+\.push\.apple\.com'
      || '|[a-z0-9-]+\.notify\.windows\.com)$'),
    false
  );
$$;

-- One endpoint belongs to one person: on a shared phone, whoever saved it last gets the pushes (MC34).
create function public.save_push_subscription(p_endpoint text, p_p256dh text, p_auth text, p_platform text)
returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_active() then
    raise exception 'not_found';
  end if;
  if p_endpoint is null or char_length(p_endpoint) > 1000 or not private.is_push_host(p_endpoint)
    or p_p256dh is null or char_length(p_p256dh) > 200 or p_p256dh !~ '^[A-Za-z0-9_-]+={0,2}$'
    or p_auth is null or char_length(p_auth) > 50 or p_auth !~ '^[A-Za-z0-9_-]+={0,2}$'
    or p_platform is null or p_platform not in ('android', 'ios', 'desktop', 'other') then
    raise exception 'invalid_value';
  end if;
  insert into public.push_subscriptions (user_id, endpoint, p256dh, auth, platform)
  values (auth.uid(), p_endpoint, p_p256dh, p_auth, p_platform)
  on conflict (endpoint) do update
  set user_id = excluded.user_id, p256dh = excluded.p256dh, auth = excluded.auth,
      platform = excluded.platform, last_success_at = null, created_at = now();
end;
$$;

-- Someone else's endpoint: no change, the same answer.
create function public.delete_push_subscription(p_endpoint text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_active() then
    raise exception 'not_found';
  end if;
  delete from public.push_subscriptions where endpoint = p_endpoint and user_id = auth.uid();
end;
$$;

-- Claims pending pushes for one message, or a batch of older ones, checking each again (design.md 9.3).
-- Title and body are made here, so the rules about what a lock screen shows live in one place.
create function public.claim_push(p_message_id uuid default null, p_limit integer default 200)
returns table (
  outbox_id bigint, recipient_id uuid, subscriptions jsonb, title text, body text, group_id uuid,
  unread_total integer
)
language plpgsql security definer set search_path = '' as $$
#variable_conflict use_column
declare
  v_limit integer := least(greatest(coalesce(p_limit, 200), 1), 500);
  v_row public.push_outbox%rowtype;
  v_message public.messages%rowtype;
  v_group public.groups%rowtype;
  v_sender text;
  v_skip text;
  v_text text;
begin
  for v_row in
    select o.* from public.push_outbox o
    where o.status = 'pending'
      and (o.claimed_until is null or o.claimed_until < now())
      and case when p_message_id is null then o.created_at < now() - interval '30 seconds'
          else o.message_id = p_message_id end
    order by o.id
    limit v_limit
    for update skip locked
  loop
    if v_row.created_at < now() - interval '24 hours' then
      update public.push_outbox set status = 'failed', last_error = 'expired', claimed_until = null
      where id = v_row.id;
      continue;
    end if;
    if v_row.attempts >= 5 then
      update public.push_outbox set status = 'failed', last_error = 'max_attempts', claimed_until = null
      where id = v_row.id;
      continue;
    end if;
    select * into v_message from public.messages m where m.id = v_row.message_id;
    select * into v_group from public.groups g where g.id = v_message.group_id;
    v_skip := case
      when not private.may_act(v_row.recipient_id) then 'inactive'
      when not private.is_member(v_group.id, v_row.recipient_id) then 'not_member'
      when v_group.archived_at is not null then 'group_archived'
      when v_message.hidden_at is not null or v_message.erased_at is not null then 'hidden'
      when not exists (select 1 from public.push_subscriptions s where s.user_id = v_row.recipient_id) then 'no_device'
    end;
    if v_skip is not null then
      update public.push_outbox set status = 'skipped', last_error = v_skip, claimed_until = null
      where id = v_row.id;
      continue;
    end if;

    update public.push_outbox set attempts = attempts + 1, claimed_until = now() + interval '2 minutes'
    where id = v_row.id;

    outbox_id := v_row.id;
    recipient_id := v_row.recipient_id;
    group_id := v_group.id;
    title := v_group.name;
    -- A flagged message may hold a phone number: no name, no text (MC36).
    if exists (select 1 from public.message_flags f where f.message_id = v_message.id) then
      body := 'New message';
    else
      select p.display_name into v_sender from public.profiles p where p.id = v_message.sender_id;
      v_text := coalesce(
        nullif(split_part(v_message.body, E'\n', 1), ''),
        case when v_message.attachment_mime = 'application/pdf' then 'PDF' else 'Photo' end
      );
      body := left(v_sender || ': ' || v_text, 100);
    end if;
    subscriptions := (
      select coalesce(jsonb_agg(jsonb_build_object(
        'id', s.id, 'endpoint', s.endpoint, 'p256dh', s.p256dh, 'auth', s.auth
      ) order by s.created_at), '[]'::jsonb)
      from public.push_subscriptions s where s.user_id = v_row.recipient_id
    );
    unread_total := private.unread_total(v_row.recipient_id);
    return next;
  end loop;
end;
$$;

-- Records what the push service said, as codes only (design.md 9.3, R14.3).
create function public.record_push_result(
  p_outbox_id bigint, p_outcome text, p_error text, p_dead_subscription_ids uuid[],
  p_sent_subscription_ids uuid[] default '{}'
) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_row public.push_outbox%rowtype;
begin
  if p_outcome is null or p_outcome not in ('sent', 'retry', 'failed')
    or (p_error is not null and p_error not in ('gone', 'rate_limited', 'server_error', 'timeout', 'bad_request')) then
    raise exception 'invalid_value';
  end if;
  select * into v_row from public.push_outbox where id = p_outbox_id for update;
  if not found then
    raise exception 'not_found';
  end if;
  delete from public.push_subscriptions
  where id = any (coalesce(p_dead_subscription_ids, '{}')) and user_id = v_row.recipient_id;
  if v_row.status <> 'pending' then
    return;
  end if;
  if p_outcome = 'sent' then
    update public.push_outbox set status = 'sent', sent_at = now(), claimed_until = null, last_error = null
    where id = p_outbox_id;
    update public.push_subscriptions set last_success_at = now()
    where id = any (coalesce(p_sent_subscription_ids, '{}')) and user_id = v_row.recipient_id;
  elsif p_outcome = 'retry' and v_row.attempts < 5 then
    update public.push_outbox set claimed_until = null, last_error = p_error where id = p_outbox_id;
  elsif p_outcome = 'retry' then
    update public.push_outbox set status = 'failed', claimed_until = null, last_error = 'max_attempts'
    where id = p_outbox_id;
  else
    update public.push_outbox set status = 'failed', claimed_until = null, last_error = coalesce(p_error, 'bad_request')
    where id = p_outbox_id;
  end if;
end;
$$;

-- Counts only: pushes per day, and people with no device (MC41).
create function public.push_health(p_days integer default 7) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  v_days integer := least(greatest(coalesce(p_days, 7), 1), 30);
begin
  if not private.is_admin() then
    raise exception 'not_found';
  end if;
  return jsonb_build_object(
    'days', coalesce((
      select jsonb_agg(d order by d ->> 'day')
      from (
        select jsonb_build_object(
          'day', date_trunc('day', o.created_at, 'UTC'),
          'sent', count(*) filter (where o.status = 'sent'),
          'failed', count(*) filter (where o.status = 'failed'),
          'skipped', count(*) filter (where o.status = 'skipped'),
          'pending', count(*) filter (where o.status = 'pending')
        ) as d
        from public.push_outbox o
        where o.created_at > now() - make_interval(days => v_days)
        group by date_trunc('day', o.created_at, 'UTC')
      ) per_day
    ), '[]'::jsonb),
    'no_device', coalesce((
      select jsonb_agg(jsonb_build_object('person_id', p.id, 'display_name', p.display_name, 'role', p.role)
        order by p.display_name, p.id)
      from public.profiles p
      where p.role <> 'admin' and p.status = 'active'
        and not exists (select 1 from public.push_subscriptions s where s.user_id = p.id)
    ), '[]'::jsonb)
  );
end;
$$;

-- Export and sweep -------------------------------------------------------------------------------

-- One row per message in the range, with hidden originals, names and labels; never a phone, email,
-- login ID, file path or link (design.md 12, R10.3). Writes its own audit entry (MC46).
create function public.export_group(p_group_id uuid, p_from timestamptz, p_to timestamptz, p_format text)
returns table (
  message_id uuid, created_at timestamptz, sender_name text, sender_label text, kind text, body text,
  file_name text, file_size integer, status text, hidden_at timestamptz, hidden_by_name text, hidden_reason text
)
language plpgsql security definer set search_path = '' as $$
declare
  v_count integer;
begin
  if not private.is_admin() or not exists (select 1 from public.groups g where g.id = p_group_id) then
    raise exception 'not_found';
  end if;
  if p_from is null or p_to is null or not isfinite(p_from) or not isfinite(p_to) or p_from >= p_to
    or p_format is null or p_format not in ('csv', 'pdf') then
    raise exception 'invalid_value';
  end if;
  return query
  select
    m.id, m.created_at, p.display_name, private.label_for(p.id, p.role, p_group_id),
    case when m.attachment_mime = 'application/pdf' then 'pdf'
      when m.attachment_mime is not null then 'photo' else 'text' end,
    m.body,
    case when m.attachment_mime is null then null
      else (case when m.attachment_mime = 'application/pdf' then 'pdf-' else 'photo-' end)
        || left(m.id::text, 8)
        || (case m.attachment_mime when 'application/pdf' then '.pdf' when 'image/jpeg' then '.jpg' else '.png' end)
    end,
    m.attachment_size,
    case when m.erased_at is not null then 'erased' when m.hidden_at is not null then 'hidden' else 'shown' end,
    m.hidden_at, h.display_name, m.hidden_reason
  from public.messages m
  join public.profiles p on p.id = m.sender_id
  left join public.profiles h on h.id = m.hidden_by
  where m.group_id = p_group_id and m.created_at >= p_from and m.created_at < p_to
  order by m.created_at, m.id;
  get diagnostics v_count = row_count;
  perform private.audit(
    'group.exported', 'groups', p_group_id::text, null,
    jsonb_build_object('from', p_from, 'to', p_to, 'format', p_format, 'rows', v_count)
  );
end;
$$;

-- Hourly, from the scheduled job. Leftover files are deleted by the job through the Storage API (MC49).
create function public.sweep() returns table (outbox_rows integer, rate_rows integer, approvals integer)
language plpgsql security definer set search_path = '' as $$
declare
  v_n integer;
begin
  delete from public.push_outbox where created_at < now() - interval '30 days';
  get diagnostics v_n = row_count;
  outbox_rows := v_n;
  delete from private.rate_events where at < now() - interval '1 day';
  get diagnostics v_n = row_count;
  rate_rows := v_n;
  delete from private.approved_password_changes where expires_at < now();
  get diagnostics v_n = row_count;
  approvals := v_n;
  delete from private.approved_login_changes where expires_at < now();
  get diagnostics v_n = row_count;
  approvals := approvals + v_n;
  return next;
end;
$$;

grant execute on function
  public.get_upload_limits(),
  public.prepare_upload(uuid, text, bigint),
  public.save_push_subscription(text, text, text, text),
  public.delete_push_subscription(text),
  public.push_health(integer),
  public.export_group(uuid, timestamptz, timestamptz, text)
to authenticated;
grant execute on function
  public.send_attachment(uuid, uuid, uuid, text, text, uuid, text, integer),
  public.unlinked_files(integer),
  public.claim_push(uuid, integer),
  public.record_push_result(bigint, text, text, uuid[], uuid[]),
  public.sweep()
to service_role;
