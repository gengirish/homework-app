-- Row counts that the planner guesses (M-leak-13).
--
-- Row-level security hides rows, but not what Postgres knows about a column's values. The API can return
-- the planner's guess of a row count (Prefer: count=planned), and by moving a limit in a filter and
-- watching the guess, a teacher could read guardians' phone numbers digit by digit.

-- 1. Keep no statistics about private values. A test fails if a new column is missed.
do $$
declare
  v_column record;
begin
  for v_column in
    select a.attrelid::regclass as tab, a.attname
    from pg_attribute a
    join pg_class c on c.oid = a.attrelid
    join pg_type t on t.oid = a.atttypid
    where c.relnamespace = 'public'::regnamespace and c.relkind in ('r', 'p')
      and a.attnum > 0 and not a.attisdropped
      and (
        c.relname in ('student_contacts', 'evaluations')
        or not (t.typname in ('uuid', 'bool', 'timestamptz') or t.typtype = 'e')
      )
  loop
    execute format('alter table %s alter column %I set statistics 0', v_column.tab, v_column.attname);
  end loop;
end $$;

-- 2. Refuse such requests as well. Exact counts stay allowed: they count only rows the person may read.
-- Signed-out people may not run this function, so they get 42501 for everything, as before.
create function private.check_request() returns void
language plpgsql stable set search_path = '' as $$
begin
  if coalesce(nullif(current_setting('request.headers', true), '')::json ->> 'prefer', '') ~* 'planned|estimated' then
    raise sqlstate 'PT400' using message = 'count_not_allowed';
  end if;
end;
$$;
grant execute on function private.check_request() to authenticated, service_role;
grant usage on schema private to service_role;

alter role authenticator set pgrst.db_pre_request = 'private.check_request';
notify pgrst, 'reload config';
