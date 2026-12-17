-- Two follow-ups from the C.2 to C.4 reviews (docs/progress.md, "C.2 to C.4 notes").
--
-- 1. export_group_json: the export file route read export_group through the Data API, which returns at
--    most max_rows (1,000) rows, so a bigger group couldn't be exported. This returns the same rows as
--    one JSON array, after refusing more than 20,000 (EXPORT_MAX_ROWS in src/lib/contracts/messages.ts)
--    with too_many_rows, before any row is built or the export is audited. export_group still does the
--    admin check, the range check and the audit entry (G-fn-19); nothing about who may export changes.
--
-- 2. messages.attachment_path is no longer granted to authenticated. A member could read the storage
--    path of every file in their groups through the table grant. That was harmless after the PR #25 fix
--    (only fresh upload names are ever moved), but no person needs a path: the server selects the
--    message by id as the person, then reads the path with the secret key and signs a 60-second link
--    (G-files-03). Admins lose the column too; their screens never show it.

create function public.export_group_json(p_group_id uuid, p_from timestamptz, p_to timestamptz, p_format text)
returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_count integer;
  v_rows jsonb;
begin
  if not private.is_admin() or not exists (select 1 from public.groups g where g.id = p_group_id) then
    raise exception 'not_found';
  end if;
  if p_from is null or p_to is null or not isfinite(p_from) or not isfinite(p_to) or p_from >= p_to then
    raise exception 'invalid_value';
  end if;
  select count(*) into v_count
  from public.messages m
  where m.group_id = p_group_id and m.created_at >= p_from and m.created_at < p_to;
  if v_count > 20000 then
    raise exception 'too_many_rows';
  end if;
  select coalesce(jsonb_agg(to_jsonb(e) order by e.created_at, e.message_id), '[]'::jsonb) into v_rows
  from public.export_group(p_group_id, p_from, p_to, p_format) e;
  return v_rows;
end;
$$;

revoke execute on function public.export_group_json(uuid, timestamptz, timestamptz, text) from public, anon;
grant execute on function public.export_group_json(uuid, timestamptz, timestamptz, text) to authenticated;

revoke select on public.messages from authenticated;
grant select (
  id, group_id, sender_id, client_id, body, attachment_mime, attachment_size, created_at,
  hidden_at, hidden_by, hidden_reason, erased_at, erased_by
) on public.messages to authenticated;
