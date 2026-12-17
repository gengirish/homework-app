-- C.7 (17 Dec 2026): "Send me a test notification" and push health by the admin's own day.
--
-- 1. test_push_target and record_test_push (G-fn-51, G-fn-52) are server-only, like attachment_path_for:
--    the server passes the verified account id. A test goes only to the device that asked (its endpoint),
--    at most 3 times in 10 minutes per person, and only while the person can act. It writes no outbox row:
--    a test is not a message.
-- 2. push_health takes the viewer's time zone, so a "day" is the admin's own day (conventions: times in
--    the viewer's zone), and adds per-day error codes, the number of devices and the last delivery. Still
--    counts and codes only: no content, endpoint, phone or email (MC41, G-fn-28).

alter table private.rate_events drop constraint rate_events_kind;
alter table private.rate_events
  add constraint rate_events_kind check (kind in ('message', 'upload', 'file_check', 'sign_in_fail', 'test_push'));

-- The caller's subscription for this endpoint, keys included, for the push sender only. Nothing (and no
-- rate event) when the person can't act, is an admin (admins get no pushes, R11.17, MC14) or the endpoint
-- isn't theirs; rate_limited after 3 in 10 minutes.
create function public.test_push_target(p_user_id uuid, p_endpoint text)
returns table (id uuid, endpoint text, p256dh text, auth text)
language plpgsql security definer set search_path = '' as $$
#variable_conflict use_column
begin
  if p_user_id is null or p_endpoint is null or not private.may_act(p_user_id)
    or private.has_role(p_user_id, 'admin') then
    return;
  end if;
  if not exists (select 1 from public.push_subscriptions s where s.user_id = p_user_id and s.endpoint = p_endpoint) then
    return;
  end if;
  perform pg_advisory_xact_lock(hashtextextended('test_push:' || p_user_id::text, 0));
  if (
    select count(*) from private.rate_events e
    where e.user_id = p_user_id and e.kind = 'test_push' and e.at > now() - interval '10 minutes'
  ) >= 3 then
    raise exception 'rate_limited';
  end if;
  insert into private.rate_events (user_id, kind) values (p_user_id, 'test_push');
  return query
    select s.id, s.endpoint, s.p256dh, s.auth from public.push_subscriptions s
    where s.user_id = p_user_id and s.endpoint = p_endpoint;
end;
$$;

-- After a test: the device that took it gets last_success_at; a device the push service says is gone
-- (404 or 410) is deleted. Only that person's own rows change.
create function public.record_test_push(p_user_id uuid, p_sent_ids uuid[], p_dead_ids uuid[])
returns void
language plpgsql security definer set search_path = '' as $$
begin
  if p_user_id is null then
    return;
  end if;
  update public.push_subscriptions set last_success_at = now()
  where user_id = p_user_id and id = any(coalesce(p_sent_ids, '{}'));
  delete from public.push_subscriptions
  where user_id = p_user_id and id = any(coalesce(p_dead_ids, '{}'));
end;
$$;

revoke execute on function public.test_push_target(uuid, text) from public, anon, authenticated;
revoke execute on function public.record_test_push(uuid, uuid[], uuid[]) from public, anon, authenticated;
grant execute on function public.test_push_target(uuid, text) to service_role;
grant execute on function public.record_test_push(uuid, uuid[], uuid[]) to service_role;

-- push_health with the viewer's zone. The old one-argument form goes, so there is one function to test.
drop function public.push_health(integer);

create function public.push_health(p_days integer default 7, p_tz text default 'UTC') returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  v_days integer := least(greatest(coalesce(p_days, 7), 1), 30);
begin
  if not private.is_admin() then
    raise exception 'not_found';
  end if;
  if p_tz is null or char_length(p_tz) > 64
    or not exists (select 1 from pg_catalog.pg_timezone_names z where z.name = p_tz) then
    raise exception 'invalid_value';
  end if;
  return jsonb_build_object(
    'days', coalesce((
      with rows as (
        select (o.created_at at time zone p_tz)::date as day, o.status, o.last_error
        from public.push_outbox o
        -- Whole days in the zone: today and the days before it, never a part of an older day.
        where o.created_at >= (((now() at time zone p_tz)::date - (v_days - 1))::timestamp at time zone p_tz)
      ),
      per_day as (
        select r.day,
          count(*) filter (where r.status = 'sent') as sent,
          count(*) filter (where r.status = 'failed') as failed,
          count(*) filter (where r.status = 'skipped') as skipped,
          count(*) filter (where r.status = 'pending') as pending
        from rows r group by r.day
      ),
      reasons as (
        select c.day, jsonb_object_agg(c.last_error, c.n order by c.last_error) as reasons
        from (
          select r.day, r.last_error, count(*) as n from rows r
          where r.status in ('failed', 'skipped') and r.last_error is not null
          group by r.day, r.last_error
        ) c
        group by c.day
      )
      select jsonb_agg(jsonb_build_object(
          'day', p.day, 'sent', p.sent, 'failed', p.failed, 'skipped', p.skipped, 'pending', p.pending,
          'reasons', coalesce(r.reasons, '{}'::jsonb)
        ) order by p.day)
      from per_day p left join reasons r on r.day = p.day
    ), '[]'::jsonb),
    'devices', (
      select count(*) from public.push_subscriptions s
      join public.profiles p on p.id = s.user_id
      where p.status = 'active' and p.role <> 'admin'
    ),
    'last_success_at', (
      select max(s.last_success_at) from public.push_subscriptions s
      join public.profiles p on p.id = s.user_id
      where p.status = 'active' and p.role <> 'admin'
    ),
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

revoke execute on function public.push_health(integer, text) from public, anon;
grant execute on function public.push_health(integer, text) to authenticated;
