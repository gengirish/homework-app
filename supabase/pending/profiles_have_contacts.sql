-- NOT APPLIED. Kept in supabase/pending/, which `supabase db reset` and `supabase db push` don't read.
-- To apply it, follow docs/incidents/2026-12-15-people-null-phone.md: move it into supabase/migrations/
-- with a timestamp later than the newest migration there, add its pgTAP tests, then run the full check.
--
-- Apply it only once no active or suspended profile is missing its person_contacts row. The old homework
-- profiles on hosted have none; they were deactivated on 15 Dec 2026, so they don't block it. The block
-- below refuses to run while any other profile is still missing one.
--
-- Why: admin_people() left-joins person_contacts, so a profile with no contacts row came back with a null
-- phone and crashed /admin/people (15 Dec 2026). person_contacts.phone is already NOT NULL with an E.164
-- check (20261216200200_tables.sql); what was missing is the rule that every profile that can be used has
-- a contacts row. create_user_records() and seed.sql already write both rows in one transaction, and
-- no_delete already refuses deleting a contacts row. This stops a profile made any other way, such as
-- by hand in the SQL editor, and stops a contact-less profile being reactivated.

do $$
begin
  if exists (
    select 1 from public.profiles p
    where p.status <> 'deactivated'
      and not exists (select 1 from public.person_contacts c where c.person_id = p.id)
  ) then
    raise exception 'profiles_without_contacts';
  end if;
end;
$$;

-- Checked at commit, so a profile and its contacts row can be inserted in either order in one transaction.
create function private.check_has_contacts() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_id uuid;
begin
  -- Separate statements: plpgsql resolves new.id against the row type, and person_contacts has no id.
  if tg_table_name = 'profiles' then
    v_id := new.id;
  else
    v_id := old.person_id;
  end if;
  if exists (
    select 1 from public.profiles p
    where p.id = v_id
      and p.status <> 'deactivated'
      and not exists (select 1 from public.person_contacts c where c.person_id = p.id)
  ) then
    raise exception 'contacts_required';
  end if;
  return null;
end;
$$;

create constraint trigger has_contacts
  after insert or update of status on public.profiles
  deferrable initially deferred
  for each row execute function private.check_has_contacts();

create constraint trigger keeps_profile
  after update of person_id on public.person_contacts
  deferrable initially deferred
  for each row execute function private.check_has_contacts();
