-- Push pacing, from the independent review of task C.1 (docs/progress.md, Phase C).
--
-- 1. record_push_result: a retry holds the row for one minute instead of releasing it at once. Released at
--    once, the next claim took it straight back, so a phone that was briefly unreachable used up its five
--    attempts in seconds. Matrix G-fn-35 is updated to match.
-- 2. claim_push: rows it marks skipped or failed no longer count towards p_limit. Before, a batch made only of
--    such rows returned nothing, and the job took that to mean the queue was empty. It now looks up to 1,000
--    rows ahead, whatever p_limit is.
-- Grants are kept: create or replace doesn't change them.

create or replace function public.claim_push(p_message_id uuid default null, p_limit integer default 200)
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
  v_returned integer := 0;
begin
  for v_row in
    select o.* from public.push_outbox o
    where o.status = 'pending'
      and (o.claimed_until is null or o.claimed_until < now())
      and case when p_message_id is null then o.created_at < now() - interval '30 seconds'
          else o.message_id = p_message_id end
    order by o.id
    -- Skipped and expired rows don't count towards p_limit, so look up to 1,000 rows ahead (C.1 reviews).
    limit 1000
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
    v_returned := v_returned + 1;
    exit when v_returned >= v_limit;
  end loop;
end;
$$;

create or replace function public.record_push_result(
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
    -- Held for a minute, so the job doesn't take it straight back and spend its five attempts in seconds.
    update public.push_outbox set claimed_until = now() + interval '1 minute', last_error = p_error
    where id = p_outbox_id;
  elsif p_outcome = 'retry' then
    update public.push_outbox set status = 'failed', claimed_until = null, last_error = 'max_attempts'
    where id = p_outbox_id;
  else
    update public.push_outbox set status = 'failed', claimed_until = null, last_error = coalesce(p_error, 'bad_request')
    where id = p_outbox_id;
  end if;
end;
$$;
