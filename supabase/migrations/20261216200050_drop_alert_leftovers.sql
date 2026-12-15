-- The stopped Phase 3 alert queue (20261216100000_alerts.sql, now only on the side branch
-- homework-phase-3-alerts) was applied to the hosted project before it stopped. Its functions use
-- homework types and tables, so they go before 20261216200100 drops those. Nothing to do on a fresh database.
drop function if exists private.fail_alert(uuid, text);
drop function if exists private.check_alert_code(text);
drop function if exists public.claim_alert(uuid);
drop function if exists public.record_alert_result(uuid, text, text, text);
drop function if exists public.apply_alert_status(text, text, timestamptz, text);
drop function if exists public.stuck_alerts(uuid);
drop function if exists public.purge_expired();
