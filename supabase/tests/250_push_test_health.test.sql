-- docs/rls-matrix.md G-fn-51 test_push_target, G-fn-52 record_test_push (server-only) and G-fn-28 push_health
-- with the viewer's time zone. Migration 20261217110000_push_test_and_health.
-- Codes: AD coordinator, LD lead, TG/SG/PG in the group, OG other group, RM removed, AR archived group, SU can't act, AN signed out.
-- Every fixture person has one subscription, sub_<code>, at https://fcm.googleapis.com/fcm/send/tap-<code>.
begin;
\ir helpers.sqlinc
select plan(25);

-- ===== G-fn-51 test_push_target (server-only) ====================================================
select t.xs('G-fn-51/AD+LD+TG+SG+PG+OG+RM+AR+SU+AN: nobody calls it with a user token', t.codes('AD') || t.codes('LD') || t.codes('TG') || t.codes('SG') || t.codes('PG') || t.codes('OG') || t.codes('RM') || t.codes('AR') || t.codes('SU') || t.codes('AN'), $tap$select * from public.test_push_target(t.id('sG'), 'https://fcm.googleapis.com/fcm/send/tap-sG')$tap$, 'E:42501');
select t.xv('G-fn-51/SV: a student''s own device: that one subscription, with its keys', 'service', $tap$(select string_agg(s.id::text || ':' || (s.p256dh is not null and s.auth is not null)::text, ',') from public.test_push_target(t.id('sG'), 'https://fcm.googleapis.com/fcm/send/tap-sG') s)$tap$, t.id('sub_sG') || ':true');
select t.xv('G-fn-51/SV: an admin gets nothing: admins get no pushes (R11.17, MC14)', 'service', $tap$(select coalesce(string_agg(s.id::text, ','), 'NULL') from public.test_push_target(t.id('coord'), 'https://fcm.googleapis.com/fcm/send/tap-coord') s)$tap$, 'NULL');
select t.xv('G-fn-51/SV: someone else''s endpoint: nothing', 'service', $tap$(select coalesce(string_agg(s.id::text, ','), 'NULL') from public.test_push_target(t.id('sG'), 'https://fcm.googleapis.com/fcm/send/tap-tG') s)$tap$, 'NULL');
select t.xv('G-fn-51/SV: an endpoint nobody has: nothing', 'service', $tap$(select coalesce(string_agg(s.id::text, ','), 'NULL') from public.test_push_target(t.id('sG'), 'https://fcm.googleapis.com/fcm/send/nobody') s)$tap$, 'NULL');
select t.xv('G-fn-51/SV: a suspended person''s own device: nothing', 'service', $tap$(select coalesce(string_agg(s.id::text, ','), 'NULL') from public.test_push_target(t.id('t_susp'), 'https://fcm.googleapis.com/fcm/send/tap-t_susp') s)$tap$, 'NULL');
select t.xv('G-fn-51/SV: a deactivated parent''s own device: nothing', 'service', $tap$(select coalesce(string_agg(s.id::text, ','), 'NULL') from public.test_push_target(t.id('p_deact'), 'https://fcm.googleapis.com/fcm/send/tap-p_deact') s)$tap$, 'NULL');
select t.seq('G-fn-51/SV: three tests in 10 minutes, then rate_limited; a call for someone else''s endpoint is not counted', '1|0|1|1|E:P0001:rate_limited',
  $tap$service$tap$, $tap$select * from public.test_push_target(t.id('pG'), 'https://fcm.googleapis.com/fcm/send/tap-pG')$tap$,
  $tap$service$tap$, $tap$select * from public.test_push_target(t.id('pG'), 'https://fcm.googleapis.com/fcm/send/tap-sG')$tap$,
  $tap$service$tap$, $tap$select * from public.test_push_target(t.id('pG'), 'https://fcm.googleapis.com/fcm/send/tap-pG')$tap$,
  $tap$service$tap$, $tap$select * from public.test_push_target(t.id('pG'), 'https://fcm.googleapis.com/fcm/send/tap-pG')$tap$,
  $tap$service$tap$, $tap$select * from public.test_push_target(t.id('pG'), 'https://fcm.googleapis.com/fcm/send/tap-pG')$tap$);
select t.seq('G-fn-51/SV: a test writes no outbox row', '1|0', $tap$service$tap$, $tap$select * from public.test_push_target(t.id('tG'), 'https://fcm.googleapis.com/fcm/send/tap-tG')$tap$, $tap$val:su$tap$, $tap$(select count(*) from public.push_outbox where recipient_id = t.id('tG') and created_at > now() - interval '1 minute')$tap$);

-- ===== G-fn-52 record_test_push (server-only) ====================================================
select t.xs('G-fn-52/AD+LD+TG+SG+PG+OG+RM+AR+SU+AN: nobody calls it with a user token', t.codes('AD') || t.codes('LD') || t.codes('TG') || t.codes('SG') || t.codes('PG') || t.codes('OG') || t.codes('RM') || t.codes('AR') || t.codes('SU') || t.codes('AN'), $tap$select public.record_test_push(t.id('sG'), array[t.id('sub_sG')], '{}')$tap$, 'E:42501');
select t.seq('G-fn-52/SV: the device that took it gets last_success_at; another person''s id in the list changes nothing', '1|true/false',
  $tap$service$tap$, $tap$select public.record_test_push(t.id('sG'), array[t.id('sub_sG'), t.id('sub_tG')], '{}')$tap$,
  $tap$val:su$tap$, $tap$(select (last_success_at is not null)::text from public.push_subscriptions where id = t.id('sub_sG')) || '/' || (select (last_success_at is not null)::text from public.push_subscriptions where id = t.id('sub_tG'))$tap$);
select t.seq('G-fn-52/SV: a gone device is deleted; another person''s id in the list is kept', '1|0/1',
  $tap$service$tap$, $tap$select public.record_test_push(t.id('sG'), '{}', array[t.id('sub_sG'), t.id('sub_tG')])$tap$,
  $tap$val:su$tap$, $tap$(select count(*) from public.push_subscriptions where id = t.id('sub_sG'))::text || '/' || (select count(*) from public.push_subscriptions where id = t.id('sub_tG'))::text$tap$);

-- ===== G-fn-28 push_health(days, tz) ============================================================
select t.xv('G-fn-28/AD: the answer has days, devices, last delivery and people with no device', 'coord', $tap$(select string_agg(k, ',' order by k) from jsonb_object_keys(public.push_health(7, 'Asia/Kolkata')) k)$tap$, 'days,devices,last_success_at,no_device');
select t.xv('G-fn-28/LD: the default zone is UTC', 'lead', $tap$(jsonb_typeof(public.push_health(7)->'days'))$tap$, 'array');
select t.xs('G-fn-28/AD: an unknown zone is invalid_value', array['coord'], $tap$select public.push_health(7, 'Mars/Olympus')$tap$, 'E:P0001:invalid_value');
select t.xs('G-fn-28/AD: a null zone is invalid_value', array['coord'], $tap$select public.push_health(7, null)$tap$, 'E:P0001:invalid_value');
select t.xs('G-fn-28/TG+SG+PG+OG+RM+AR+SU: with a zone, still admins only (MA-74)', t.codes('TG') || t.codes('SG') || t.codes('PG') || t.codes('OG') || t.codes('RM') || t.codes('AR') || t.codes('SU'), $tap$select public.push_health(7, 'Asia/Kolkata')$tap$, 'E:P0001:not_found');
select t.xs('G-fn-28/AN: with a zone, signed out is refused', t.codes('AN'), $tap$select public.push_health(7, 'Asia/Kolkata')$tap$, 'E:42501');
select t.xv('G-fn-28/AD: days are the viewer''s own dates', 'coord',
  $tap$(select string_agg(d->>'day', ',' order by d->>'day') from jsonb_array_elements(public.push_health(30, 'Pacific/Kiritimati')->'days') d)$tap$,
  (select string_agg(distinct ((o.created_at at time zone 'Pacific/Kiritimati')::date)::text, ',') from public.push_outbox o where o.created_at >= (((now() at time zone 'Pacific/Kiritimati')::date - 29)::timestamp at time zone 'Pacific/Kiritimati')));
select t.xv('G-fn-28/AD: every row in the range is counted once', 'coord',
  $tap$(select sum((d->>'sent')::int + (d->>'failed')::int + (d->>'skipped')::int + (d->>'pending')::int)::text from jsonb_array_elements(public.push_health(30, 'America/New_York')->'days') d)$tap$,
  (select count(*)::text from public.push_outbox o where o.created_at >= (((now() at time zone 'America/New_York')::date - 29)::timestamp at time zone 'America/New_York')));
select t.seq('G-fn-28/AD: failures and skips are counted by their code, with no other detail', '{"max_attempts": 1}',
  $tap$setup$tap$, $tap$delete from public.push_outbox where created_at > now() - interval '2 days'; insert into public.push_outbox (id, message_id, recipient_id, status, attempts, created_at, last_error) overriding system value values (9100, t.id('m_norm'), t.id('tG'), 'failed', 5, now(), 'max_attempts')$tap$,
  $tap$val:coord$tap$, $tap$(public.push_health(1, 'UTC')->'days'->-1->'reasons')$tap$);
select t.xv('G-fn-28/AD: devices counts active non-admin people''s subscriptions', 'coord', $tap$(public.push_health(7, 'UTC')->>'devices')$tap$,
  (select count(*)::text from public.push_subscriptions s join public.profiles p on p.id = s.user_id where p.status = 'active' and p.role <> 'admin'));

select t.seq('G-fn-28/AD: "7 days" is today and the six days before, whole days in the zone', 'true',
  $tap$setup$tap$, $tap$delete from public.push_outbox; insert into public.push_outbox (id, message_id, recipient_id, status, attempts, created_at) overriding system value select 9200 + g, t.id('m_norm'), p.id, 'sent', 1, now() - make_interval(hours => 24 * g::int - 1) from (select id, row_number() over (order by id) as g from public.profiles) p where g <= 8$tap$,
  $tap$val:coord$tap$, $tap$(select bool_and((d->>'day')::date > ((now() at time zone 'Asia/Kolkata')::date - 7)) and count(*) <= 7 from jsonb_array_elements(public.push_health(7, 'Asia/Kolkata')->'days') d)$tap$);
select t.seq('G-fn-28/AD: the last delivery counts members'' devices only, not an admin''s', 'NULL',
  $tap$setup$tap$, $tap$update public.push_subscriptions set last_success_at = null; update public.push_subscriptions set last_success_at = now() where id = t.id('sub_coord')$tap$,
  $tap$val:coord$tap$, $tap$coalesce(public.push_health(7, 'UTC')->>'last_success_at', 'NULL')$tap$);
select t.seq('G-fn-28/AD: a member''s delivery shows', 'true',
  $tap$setup$tap$, $tap$update public.push_subscriptions set last_success_at = null; update public.push_subscriptions set last_success_at = now() where id = t.id('sub_sG')$tap$,
  $tap$val:coord$tap$, $tap$(public.push_health(7, 'UTC')->>'last_success_at' is not null)$tap$);

select * from finish();
rollback;
