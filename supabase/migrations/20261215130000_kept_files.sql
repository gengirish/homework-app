-- Files that can't be replaced, and limits on checking them (design.md 5.2, C48).
--
-- An upload link lives 2 hours. "No overwriting" holds for a plain upload, but not for a resumable one:
-- that replaces the stored file and keeps the object's id. So a file is never linked at a path that had
-- an upload link. The server moves it first, and a moved file has a version 8 uuid in its name. The
-- uploads that prepare_upload names are version 4 (gen_random_uuid), so this function refuses them.
create or replace function private.path_in_folder(p_path text, p_folder text) returns boolean
language sql immutable set search_path = '' as $$
  select coalesce(
    left(p_path, char_length(p_folder) + 1) = p_folder || '/'
    and substr(p_path, char_length(p_folder) + 2)
      ~ '^[0-9a-f]{8}-[0-9a-f]{4}-8[0-9a-f]{3}-[0-9a-f]{4}-[0-9a-f]{12}\.(pdf|jpg|png)$',
    false
  );
$$;

-- As before, with a limit for each 24 hours.
create or replace function public.prepare_upload(p_kind text, p_parent_id uuid, p_mime text, p_size bigint)
returns table (bucket text, path text)
language plpgsql security definer set search_path = '' as $$
declare
  v_settings public.settings%rowtype;
  v_submission public.submissions%rowtype;
  v_status public.homework_status;
  v_folder text;
begin
  if not private.is_active() then
    raise exception 'not_found';
  end if;
  select * into v_settings from public.settings;

  if p_kind = 'homework_pdf' then
    select h.status into v_status from public.homework h
    where h.id = p_parent_id and h.teacher_id = auth.uid() and private.is_teacher();
    if not found then
      raise exception 'not_found';
    end if;
    if v_status <> 'draft' then
      raise exception 'wrong_state';
    end if;
    bucket := 'homework-pdfs';
    v_folder := p_parent_id::text;
  elsif p_kind = 'submission_file' then
    if not private.owns_submission(p_parent_id, false) then
      raise exception 'not_found';
    end if;
    select * into v_submission from public.submissions where id = p_parent_id;
    if v_submission.status <> 'draft' then
      raise exception 'wrong_state';
    end if;
    bucket := 'submission-files';
    v_folder := concat_ws('/', v_submission.homework_id, v_submission.student_id, v_submission.version);
  elsif p_kind = 'chat_attachment' then
    if not private.in_chat(p_parent_id) then
      raise exception 'not_found';
    end if;
    bucket := 'chat-attachments';
    v_folder := p_parent_id::text;
  else
    raise exception 'not_found';
  end if;

  if p_mime is null
    or (p_kind = 'homework_pdf' and p_mime <> 'application/pdf')
    or (p_kind <> 'homework_pdf' and not p_mime = any (v_settings.allowed_mime)) then
    raise exception 'file_type';
  end if;
  if p_size is null or p_size <= 0 or p_size > v_settings.max_file_mb * 1048576::bigint then
    raise exception 'file_too_large';
  end if;
  if p_kind = 'submission_file' and (
    select count(*) from public.submission_files f where f.submission_id = p_parent_id
  ) >= v_settings.max_files_per_version then
    raise exception 'too_many_files';
  end if;

  perform pg_advisory_xact_lock(hashtextextended('upload:' || auth.uid()::text, 0));
  if (
    select count(*) from private.rate_events e
    where e.user_id = auth.uid() and e.kind = 'upload' and e.at > now() - interval '10 minutes'
  ) >= 60 then
    raise exception 'rate_limited';
  end if;
  -- Storage, not this function, sees how much is really sent: up to 20 MB a file. This caps a day's worth.
  if (
    select count(*) from private.rate_events e
    where e.user_id = auth.uid() and e.kind = 'upload' and e.at > now() - interval '24 hours'
  ) >= 150 then
    raise exception 'upload_limit';
  end if;
  insert into private.rate_events (user_id, kind) values (auth.uid(), 'upload');

  path := v_folder || '/' || gen_random_uuid()::text || case p_mime
    when 'application/pdf' then '.pdf' when 'image/jpeg' then '.jpg' else '.png' end;
  return next;
end;
$$;

-- The server calls this as the user before it reads an uploaded file, which costs it time and memory.
create function public.count_file_check() returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_active() then
    raise exception 'not_found';
  end if;
  perform pg_advisory_xact_lock(hashtextextended('file_check:' || auth.uid()::text, 0));
  if (
    select count(*) from private.rate_events e
    where e.user_id = auth.uid() and e.kind = 'file_check' and e.at > now() - interval '10 minutes'
  ) >= 60 then
    raise exception 'rate_limited';
  end if;
  insert into private.rate_events (user_id, kind) values (auth.uid(), 'file_check');
end;
$$;

revoke execute on function public.count_file_check() from public, anon;
grant execute on function public.count_file_check() to authenticated;
