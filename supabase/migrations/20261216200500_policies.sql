-- Grants and row policies (docs/rls-matrix.md sections 4 to 6 are the authority). Every policy starts from a
-- helper that checks private.is_active(). Grants decide which columns can be read or written; policies decide
-- which rows. Members read people only through group_people and group_messages.

-- The server writes only through functions, and the matrix uses the secret key for no direct table reads.
revoke all on all tables in schema public from anon, authenticated, service_role;

-- profiles ---------------------------------------------------------------------------------------
-- status and is_lead aren't granted: admins read them through admin_people (G-profiles-05).
grant select (id, role, full_name, display_name) on public.profiles to authenticated;
grant update (full_name, display_name) on public.profiles to authenticated;

create policy profiles_select on public.profiles for select to authenticated
  using ((select private.is_admin()));
-- A coordinator changes the names of people who aren't admins, and their own (G-profiles-03).
create policy profiles_update on public.profiles for update to authenticated
  using ((select private.is_admin()) and (private.admin_target_ok(id) or id = (select auth.uid())))
  with check ((select private.is_admin()) and (private.admin_target_ok(id) or id = (select auth.uid())));

-- person_contacts --------------------------------------------------------------------------------
grant select, update (email) on public.person_contacts to authenticated;

create policy person_contacts_select on public.person_contacts for select to authenticated
  using ((select private.is_admin()));
create policy person_contacts_update on public.person_contacts for update to authenticated
  using ((select private.is_admin()) and private.admin_target_ok(person_id))
  with check ((select private.is_admin()) and private.admin_target_ok(person_id));

-- parent_links -----------------------------------------------------------------------------------
grant select on public.parent_links to authenticated;

create policy parent_links_select on public.parent_links for select to authenticated
  using ((select private.is_admin()));

-- classes and subjects ---------------------------------------------------------------------------
grant select on public.classes, public.subjects to authenticated;
grant insert (name, academic_year), update (name, academic_year, archived_at) on public.classes to authenticated;
grant insert (name), update (name, archived_at) on public.subjects to authenticated;

create policy classes_select on public.classes for select to authenticated
  using ((select private.is_active()));
create policy classes_insert on public.classes for insert to authenticated
  with check ((select private.is_admin()));
create policy classes_update on public.classes for update to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));
create policy subjects_select on public.subjects for select to authenticated
  using ((select private.is_active()));
create policy subjects_insert on public.subjects for insert to authenticated
  with check ((select private.is_admin()));
create policy subjects_update on public.subjects for update to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));

-- groups -----------------------------------------------------------------------------------------
grant select on public.groups to authenticated;

create policy groups_select on public.groups for select to authenticated
  using ((select private.is_admin()) or private.in_group(id));

-- group_members ----------------------------------------------------------------------------------
-- A member reads only their own current row, so read points never work as read receipts (MC25).
grant select on public.group_members to authenticated;

create policy group_members_select on public.group_members for select to authenticated
  using (
    (select private.is_admin())
    or (person_id = (select auth.uid()) and removed_at is null and private.in_group(group_id))
  );

-- messages ---------------------------------------------------------------------------------------
-- Members see the whole history of a group they can read, without hidden or erased rows.
grant select on public.messages to authenticated;

create policy messages_select on public.messages for select to authenticated
  using (
    (select private.is_admin())
    or (hidden_at is null and erased_at is null and private.in_group(group_id))
  );

-- message_flags ----------------------------------------------------------------------------------
grant select on public.message_flags to authenticated;

create policy message_flags_select on public.message_flags for select to authenticated
  using ((select private.is_admin()));

-- push_subscriptions -----------------------------------------------------------------------------
-- The browser's encryption keys aren't granted: only the push sender uses them.
grant select (id, endpoint, platform, created_at, last_success_at) on public.push_subscriptions to authenticated;

create policy push_subscriptions_select on public.push_subscriptions for select to authenticated
  using ((select private.is_active()) and user_id = (select auth.uid()));

-- push_outbox: nothing for anyone; the push sender works through claim_push and record_push_result.

-- audit_log --------------------------------------------------------------------------------------
grant select on public.audit_log to authenticated;

create policy audit_log_select on public.audit_log for select to authenticated
  using ((select private.is_admin()));

-- Live channels ----------------------------------------------------------------------------------
-- Receiving only. With no insert policy, nobody can send from a browser, and presence is refused.
create policy messaging_receive on realtime.messages for select to authenticated
  using (extension = 'broadcast' and private.may_join((select realtime.topic())));

-- Storage ----------------------------------------------------------------------------------------
-- One private bucket and, on purpose, no policy on storage.objects (C1).
update storage.buckets
set public = false, file_size_limit = 10485760, allowed_mime_types = array['application/pdf', 'image/jpeg', 'image/png']
where id = 'chat-attachments';

-- Planner statistics (M-leak-13) -----------------------------------------------------------------
-- No statistics about private values in the new tables, as in 20261214100600_estimates.sql.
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
        c.relname in ('person_contacts', 'push_subscriptions')
        or not (t.typname in ('uuid', 'bool', 'timestamptz') or t.typtype = 'e')
      )
  loop
    execute format('alter table %s alter column %I set statistics 0', v_column.tab, v_column.attname);
  end loop;
end $$;
