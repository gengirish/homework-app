-- my_account answers only a token whose session is still live (rule 8; B.5 found a signed-out or
-- unknown session could still read it). Status is not checked: a suspended person who signs in again
-- reads their own status, so the app can say why nothing loads (G-fn-01).
create or replace function public.my_account()
returns table (
  id uuid, role public.user_role, full_name text, display_name text,
  status public.user_status, is_lead boolean, login_id text
)
language sql stable security definer set search_path = '' as $$
  select p.id, p.role, p.full_name, p.display_name, p.status, p.is_lead, c.phone || coalesce(c.login_suffix, '')
  from public.profiles p
  left join public.person_contacts c on c.person_id = p.id
  where p.id = auth.uid() and private.has_live_session();
$$;
