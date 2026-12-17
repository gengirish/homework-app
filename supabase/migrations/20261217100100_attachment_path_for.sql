-- Follow-up to 20261217100000: since people can't read messages.attachment_path, the files module needs
-- another way to the path, and the secret key has no select on messages (G-messages-01: "not used").
-- attachment_path_for is server-only (G-fn-50). Like the other functions that act for a person, it
-- checks that person's right again in the database: the same rule as G-files-03, so a wrong or stale
-- call from the server still can't hand out a file the person may not open.

create function public.attachment_path_for(p_user_id uuid, p_message_id uuid) returns text
language sql stable security definer set search_path = '' as $$
  select m.attachment_path
  from public.messages m
  where m.id = p_message_id
    and m.attachment_path is not null
    and m.erased_at is null
    and private.may_act(p_user_id)
    and (
      private.has_role(p_user_id, 'admin')
      or (
        m.hidden_at is null
        and private.is_member(m.group_id, p_user_id)
        and exists (select 1 from public.groups g where g.id = m.group_id and g.archived_at is null)
      )
    );
$$;

grant execute on function public.attachment_path_for(uuid, uuid) to service_role;
