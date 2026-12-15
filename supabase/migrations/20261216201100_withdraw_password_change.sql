-- B.9 finding 5: when the server's password write fails after approve_password_change, the approval must
-- not stay open. Otherwise anyone holding the old password could sign in and set their own new password
-- through Auth within that minute (guard_login would accept it). The server calls this on any failure.
create function public.withdraw_password_change(p_user_id uuid) returns void
language sql security definer set search_path = '' as $$
  delete from private.approved_password_changes where user_id = p_user_id;
$$;

revoke execute on function public.withdraw_password_change(uuid) from public, anon, authenticated;
grant execute on function public.withdraw_password_change(uuid) to service_role;
