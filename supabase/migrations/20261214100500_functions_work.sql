-- Homework, submissions, evaluations, chat and files. Design sections 5 to 7, matrix section 5.
-- Lock order for a student's work: homework_recipients, then submissions, and only then the check of
-- who teaches whom. A transfer locks the same recipient rows, so the second to commit sees the first.

-- Publishing -------------------------------------------------------------------------------------

-- May this student's guardian be alerted on this channel now?
create function private.alert_allowed(p_student uuid, p_channel public.alert_channel) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.student_contacts c join public.profiles p on p.id = c.student_id
    where c.student_id = p_student and p.status = 'active'
      and c.guardian_consent_at is not null and c.consent_withdrawn_at is null
      and case p_channel
        when 'whatsapp' then c.whatsapp_opt_in and c.guardian_phone is not null
        when 'email' then p.email_deliverable
        else false
      end
  );
$$;

create function public.publish_homework(p_homework_id uuid) returns integer
language plpgsql security definer set search_path = '' as $$
declare
  v_homework public.homework%rowtype;
  v_missing text[];
  v_count integer;
  v_channel public.alert_channel;
  v_template text;
begin
  if not private.is_teacher() then
    raise exception 'not_found';
  end if;
  select * into v_homework from public.homework h
  where h.id = p_homework_id and h.teacher_id = auth.uid() for update;
  if not found then
    raise exception 'not_found';
  end if;
  if v_homework.status = 'published' then
    raise exception 'already_published';
  end if;

  v_missing := array_remove(array[
    case when v_homework.pdf_path is null then 'pdf' end,
    case when v_homework.deadline is null then 'deadline' end,
    case when v_homework.max_marks is null then 'max_marks' end,
    case when not exists (
      select 1 from public.homework_targets t where t.homework_id = p_homework_id
    ) then 'targets' end
  ], null);
  if cardinality(v_missing) > 0 then
    raise exception 'incomplete:%', array_to_string(v_missing, ',');
  end if;
  if v_homework.deadline <= now() then
    raise exception 'deadline_past';
  end if;
  -- The subject can have changed since a target was added, so groups are checked again as well.
  if exists (
    select 1 from public.homework_targets t
    left join public.groups g on g.id = t.group_id
    where t.homework_id = p_homework_id and (
      (t.student_id is not null and not private.teaches_as(auth.uid(), t.student_id, v_homework.subject_id))
      or (t.group_id is not null and (g.teacher_id, g.subject_id) is distinct from (auth.uid(), v_homework.subject_id))
    )
  ) then
    raise exception 'target_not_assigned';
  end if;

  update public.homework set status = 'published', published_at = now() where id = p_homework_id;

  insert into public.homework_recipients (homework_id, student_id, teacher_id, due_at)
  select p_homework_id, chosen.student_id, auth.uid(), v_homework.deadline
  from (
    select t.student_id from public.homework_targets t
    where t.homework_id = p_homework_id and t.student_id is not null
    union
    select m.student_id from public.homework_targets t
    join public.class_members m
      on m.class_id = t.class_id and (t.section_id is null or m.section_id = t.section_id) and m.ended_at is null
    where t.homework_id = p_homework_id
    union
    select gm.student_id from public.homework_targets t
    join public.group_members gm on gm.group_id = t.group_id
    where t.homework_id = p_homework_id
  ) chosen
  join public.profiles p on p.id = chosen.student_id and p.status = 'active'
  where private.teaches_as(auth.uid(), chosen.student_id, v_homework.subject_id)
  order by chosen.student_id;
  get diagnostics v_count = row_count;
  if v_count = 0 then
    raise exception 'no_recipients';
  end if;

  select s.alert_channel, case s.alert_channel when 'email' then 'email_new_homework' else s.whatsapp_template end
  into v_channel, v_template from public.settings s;
  if v_channel <> 'off' then
    insert into public.whatsapp_log (homework_id, student_id, channel, template)
    select r.homework_id, r.student_id, v_channel, v_template
    from public.homework_recipients r
    where r.homework_id = p_homework_id and private.alert_allowed(r.student_id, v_channel);
  end if;

  perform private.audit(
    'homework.published', 'homework', p_homework_id::text, null, jsonb_build_object('recipients', v_count)
  );
  return v_count;
end;
$$;

-- Submitting -------------------------------------------------------------------------------------

create function public.start_submission(p_homework_id uuid) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_due timestamptz;
  v_id uuid;
begin
  if not private.is_recipient(p_homework_id) then
    raise exception 'not_found';
  end if;
  select r.due_at into v_due from public.homework_recipients r
  where r.homework_id = p_homework_id and r.student_id = auth.uid() for update;
  select s.id into v_id from public.submissions s
  where s.homework_id = p_homework_id and s.student_id = auth.uid()
  order by s.version desc limit 1;
  if v_id is null then
    insert into public.submissions (homework_id, student_id, version, due_at)
    values (p_homework_id, auth.uid(), 1, v_due)
    returning id into v_id;
  end if;
  return v_id;
end;
$$;

-- The only place a submission time is set. It takes no time from the caller (product rule 5).
create function public.submit_submission(p_submission_id uuid)
returns table (submitted_at timestamptz, is_late boolean)
language plpgsql security definer set search_path = '' as $$
#variable_conflict use_column
declare
  v_submission public.submissions%rowtype;
  v_files integer;
begin
  if not private.owns_submission(p_submission_id, false) then
    raise exception 'not_found';
  end if;
  perform 1 from public.homework_recipients r
  join public.submissions s on s.homework_id = r.homework_id and s.student_id = r.student_id
  where s.id = p_submission_id for update of r;
  select * into v_submission from public.submissions where id = p_submission_id for update;
  if v_submission.status <> 'draft' then
    raise exception 'already_submitted';
  end if;

  select count(*) into v_files from public.submission_files where submission_id = p_submission_id;
  if v_files = 0 then
    raise exception 'no_files';
  end if;
  if v_files > (select max_files_per_version from public.settings) then
    raise exception 'too_many_files';
  end if;
  if exists (
    select 1 from public.submission_files f
    where f.submission_id = p_submission_id and not exists (
      select 1 from storage.objects o
      where o.bucket_id = 'submission-files' and o.name = f.path
        and (o.metadata ->> 'size')::bigint = f.size
    )
  ) then
    raise exception 'file_missing';
  end if;

  update public.submissions
  set status = 'submitted', submitted_at = now(), is_late = now() > due_at
  where id = p_submission_id
  returning submissions.submitted_at, submissions.is_late into submitted_at, is_late;
  perform private.audit(
    'submission.submitted', 'submissions', p_submission_id::text, null,
    jsonb_build_object('version', v_submission.version, 'is_late', is_late)
  );
  return next;
end;
$$;

-- Evaluating -------------------------------------------------------------------------------------

-- Locks the student's copy and the version, then checks that the caller handles it.
create function private.lock_for_marking(p_submission uuid) returns public.submissions
language plpgsql security definer set search_path = '' as $$
declare
  v_submission public.submissions%rowtype;
begin
  perform 1 from public.homework_recipients r
  join public.submissions s on s.homework_id = r.homework_id and s.student_id = r.student_id
  where s.id = p_submission for update of r;
  select * into v_submission from public.submissions where id = p_submission for update;
  if v_submission.id is null
    or not private.is_responsible(v_submission.homework_id, v_submission.student_id) then
    raise exception 'not_found';
  end if;
  return v_submission;
end;
$$;

create function private.check_marks(p_homework uuid, p_marks numeric, p_grade text) returns void
language plpgsql stable security definer set search_path = '' as $$
begin
  if p_marks is not null and (
    p_marks < 0 or p_marks > (select h.max_marks from public.homework h where h.id = p_homework)
  ) then
    raise exception 'marks_range';
  end if;
  if char_length(btrim(p_grade)) > 10 then
    raise exception 'grade_length';
  end if;
end;
$$;

create function public.save_evaluation(
  p_submission_id uuid, p_marks numeric default null, p_grade text default null, p_feedback text default null
) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_submission public.submissions%rowtype;
begin
  if not private.is_teacher() then
    raise exception 'not_found';
  end if;
  v_submission := private.lock_for_marking(p_submission_id);
  if v_submission.status <> 'submitted' then
    raise exception 'wrong_state';
  end if;
  perform private.check_marks(v_submission.homework_id, p_marks, p_grade);
  insert into public.evaluations (submission_id, teacher_id, marks, grade, feedback)
  values (
    p_submission_id, auth.uid(), round(p_marks, 2), nullif(btrim(p_grade), ''), nullif(btrim(p_feedback), '')
  )
  on conflict (submission_id) do update
  set teacher_id = excluded.teacher_id, marks = excluded.marks,
    grade = excluded.grade, feedback = excluded.feedback;
end;
$$;

-- Publishes a result, or corrects one that is already published (C11).
create function public.publish_evaluation(
  p_submission_id uuid, p_marks numeric, p_grade text default null, p_feedback text default null
) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_submission public.submissions%rowtype;
  v_old public.evaluations%rowtype;
  v_marks numeric := round(p_marks, 2);
  v_grade text := nullif(btrim(p_grade), '');
  v_feedback text := nullif(btrim(p_feedback), '');
begin
  if not private.is_teacher() then
    raise exception 'not_found';
  end if;
  v_submission := private.lock_for_marking(p_submission_id);
  if v_submission.status not in ('submitted', 'evaluated') then
    raise exception 'wrong_state';
  end if;
  if p_marks is null then
    raise exception 'marks_required';
  end if;
  perform private.check_marks(v_submission.homework_id, p_marks, p_grade);

  if v_submission.status = 'submitted' then
    insert into public.evaluations (submission_id, teacher_id, marks, grade, feedback, published_at)
    values (p_submission_id, auth.uid(), v_marks, v_grade, v_feedback, now())
    on conflict (submission_id) do update
    set teacher_id = excluded.teacher_id, marks = excluded.marks, grade = excluded.grade,
      feedback = excluded.feedback, published_at = excluded.published_at;
    update public.submissions set status = 'evaluated' where id = p_submission_id;
    perform private.audit(
      'evaluation.published', 'evaluations', p_submission_id::text, null,
      jsonb_build_object('marks', v_marks, 'grade', v_grade)
    );
    return;
  end if;

  select * into v_old from public.evaluations where submission_id = p_submission_id for update;
  if (v_old.marks, v_old.grade, v_old.feedback) is not distinct from (v_marks, v_grade, v_feedback) then
    return;
  end if;
  update public.evaluations
  set teacher_id = auth.uid(), marks = v_marks, grade = v_grade, feedback = v_feedback, corrected_at = now()
  where submission_id = p_submission_id;
  perform private.audit(
    'evaluation.corrected', 'evaluations', p_submission_id::text,
    jsonb_build_object('marks', v_old.marks, 'grade', v_old.grade, 'feedback', v_old.feedback),
    jsonb_build_object('marks', v_marks, 'grade', v_grade, 'feedback', v_feedback)
  );
end;
$$;

create function public.return_submission(
  p_submission_id uuid, p_feedback text, p_revised_deadline timestamptz
) returns integer
language plpgsql security definer set search_path = '' as $$
declare
  v_submission public.submissions%rowtype;
  v_feedback text := nullif(btrim(p_feedback), '');
begin
  if not private.is_teacher() then
    raise exception 'not_found';
  end if;
  v_submission := private.lock_for_marking(p_submission_id);
  if v_submission.status <> 'submitted' then
    raise exception 'wrong_state';
  end if;
  if v_feedback is null then
    raise exception 'feedback_required';
  end if;
  if p_revised_deadline is null or p_revised_deadline <= now() then
    raise exception 'deadline_past';
  end if;

  insert into public.evaluations (submission_id, teacher_id, feedback, revised_deadline, published_at)
  values (p_submission_id, auth.uid(), v_feedback, p_revised_deadline, now())
  on conflict (submission_id) do update
  set teacher_id = excluded.teacher_id, marks = null, grade = null, feedback = excluded.feedback,
    revised_deadline = excluded.revised_deadline, published_at = excluded.published_at;
  update public.submissions set status = 'resubmit' where id = p_submission_id;
  update public.homework_recipients set due_at = p_revised_deadline
  where homework_id = v_submission.homework_id and student_id = v_submission.student_id;
  insert into public.submissions (homework_id, student_id, version, due_at)
  values (v_submission.homework_id, v_submission.student_id, v_submission.version + 1, p_revised_deadline);
  perform private.audit(
    'submission.returned', 'submissions', p_submission_id::text, null,
    jsonb_build_object('next_version', v_submission.version + 1, 'revised_deadline', p_revised_deadline)
  );
  return v_submission.version + 1;
end;
$$;

-- Chat -------------------------------------------------------------------------------------------

create function public.open_conversation(p_other_user uuid) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_teacher uuid := case when private.is_teacher() then auth.uid() when private.is_student() then p_other_user end;
  v_student uuid := case when v_teacher = auth.uid() then p_other_user else auth.uid() end;
  v_id uuid;
begin
  if v_teacher is null or not private.is_pair(v_teacher, v_student) then
    raise exception 'not_found';
  end if;
  -- The lock the closing trigger takes, so a chat can't open behind a transfer that is committing.
  perform 1 from public.profiles where id = v_student for no key update;
  if not private.is_pair(v_teacher, v_student) then
    raise exception 'not_found';
  end if;
  select c.id into v_id from public.conversations c
  where c.teacher_id = v_teacher and c.student_id = v_student and c.closed_at is null;
  if v_id is null then
    insert into public.conversations (teacher_id, student_id) values (v_teacher, v_student) returning id into v_id;
  end if;
  return v_id;
end;
$$;

create function public.removed_messages(p_conversation_id uuid)
returns table (id uuid, sender_id uuid, created_at timestamptz)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.in_chat(p_conversation_id) then
    raise exception 'not_found';
  end if;
  return query
  select m.id, m.sender_id, m.created_at from public.messages m
  where m.conversation_id = p_conversation_id and (m.hidden_at is not null or m.erased_at is not null)
  order by m.created_at;
end;
$$;

create function public.my_flagged_messages(p_conversation_id uuid) returns setof uuid
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.in_chat(p_conversation_id) then
    raise exception 'not_found';
  end if;
  return query
  select m.id from public.messages m join public.message_flags f on f.message_id = m.id
  where m.conversation_id = p_conversation_id and m.sender_id = auth.uid();
end;
$$;

create function public.hide_message(p_message_id uuid, p_reason text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_message public.messages%rowtype;
begin
  if not private.is_admin() then
    raise exception 'not_found';
  end if;
  select * into v_message from public.messages where id = p_message_id for update;
  if not found then
    raise exception 'not_found';
  end if;
  if nullif(btrim(p_reason), '') is null then
    raise exception 'reason_required';
  end if;
  if v_message.hidden_at is not null then
    return;
  end if;
  perform private.audit(
    'message.hidden', 'messages', p_message_id::text,
    jsonb_build_object(
      'body', v_message.body, 'attachment_path', v_message.attachment_path,
      'sender_id', v_message.sender_id, 'created_at', v_message.created_at
    ),
    null, btrim(p_reason)
  );
  update public.messages set hidden_at = now(), hidden_by = auth.uid(), hidden_reason = btrim(p_reason)
  where id = p_message_id;
  update public.message_flags set reviewed_at = now(), reviewed_by = auth.uid(), outcome = 'hidden'
  where message_id = p_message_id and reviewed_at is null;
end;
$$;

create function public.review_flag(p_message_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_flag public.message_flags%rowtype;
begin
  if not private.is_admin() then
    raise exception 'not_found';
  end if;
  select * into v_flag from public.message_flags where message_id = p_message_id for update;
  if not found then
    raise exception 'not_found';
  end if;
  if v_flag.reviewed_at is not null then
    raise exception 'already_reviewed';
  end if;
  update public.message_flags set reviewed_at = now(), reviewed_by = auth.uid(), outcome = 'cleared'
  where message_id = p_message_id;
  perform private.audit('flag.cleared', 'message_flags', p_message_id::text);
end;
$$;

-- Files ------------------------------------------------------------------------------------------

create function public.get_upload_limits()
returns table (max_file_mb integer, max_files_per_version integer, allowed_mime text[])
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.is_active() then
    raise exception 'not_found';
  end if;
  return query select s.max_file_mb::integer, s.max_files_per_version::integer, s.allowed_mime from public.settings s;
end;
$$;

-- The database chooses the path. The caller can't.
create function public.prepare_upload(p_kind text, p_parent_id uuid, p_mime text, p_size bigint)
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
  insert into private.rate_events (user_id, kind) values (auth.uid(), 'upload');

  path := v_folder || '/' || gen_random_uuid()::text || case p_mime
    when 'application/pdf' then '.pdf' when 'image/jpeg' then '.jpg' else '.png' end;
  return next;
end;
$$;

-- The file the server checked must still be the one at this path, and not too old: the sweep deletes
-- unlinked objects after 24 hours, so one can't be linked as it is being deleted (C35, C37).
create function private.check_object(p_bucket text, p_path text, p_object_id uuid) returns void
language plpgsql stable security definer set search_path = '' as $$
declare
  v_object record;
begin
  select o.id, o.created_at into v_object from storage.objects o where o.bucket_id = p_bucket and o.name = p_path;
  if not found then
    raise exception 'file_missing';
  end if;
  if v_object.id is distinct from p_object_id then
    raise exception 'file_changed';
  end if;
  if v_object.created_at < now() - interval '12 hours' then
    raise exception 'file_missing';
  end if;
end;
$$;

-- The path must be exactly what prepare_upload makes for this folder.
create function private.path_in_folder(p_path text, p_folder text) returns boolean
language sql immutable set search_path = '' as $$
  select coalesce(
    left(p_path, char_length(p_folder) + 1) = p_folder || '/'
    and substr(p_path, char_length(p_folder) + 2)
      ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(pdf|jpg|png)$',
    false
  );
$$;

create function public.attach_homework_pdf(
  p_user_id uuid, p_homework_id uuid, p_path text, p_object_id uuid, p_size integer
) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_homework public.homework%rowtype;
begin
  if not private.may_act(p_user_id) or not private.has_role(p_user_id, 'teacher') then
    raise exception 'not_found';
  end if;
  select * into v_homework from public.homework h
  where h.id = p_homework_id and h.teacher_id = p_user_id for update;
  if not found or not private.path_in_folder(p_path, p_homework_id::text) then
    raise exception 'not_found';
  end if;
  if v_homework.status <> 'draft' then
    raise exception 'wrong_state';
  end if;
  if v_homework.pdf_path = p_path then
    return;
  end if;
  perform private.check_object('homework-pdfs', p_path, p_object_id);
  update public.homework set pdf_path = p_path, pdf_size = p_size where id = p_homework_id;
end;
$$;

create function public.attach_submission_file(
  p_user_id uuid, p_submission_id uuid, p_path text, p_object_id uuid, p_mime text, p_size integer
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_submission public.submissions%rowtype;
  v_id uuid;
begin
  if not private.may_act(p_user_id) then
    raise exception 'not_found';
  end if;
  select * into v_submission from public.submissions s
  where s.id = p_submission_id and s.student_id = p_user_id for update;
  if not found or not private.path_in_folder(
    p_path, concat_ws('/', v_submission.homework_id, v_submission.student_id, v_submission.version)
  ) then
    raise exception 'not_found';
  end if;
  if v_submission.status <> 'draft' then
    raise exception 'wrong_state';
  end if;
  select f.id into v_id from public.submission_files f
  where f.submission_id = p_submission_id and f.path = p_path;
  if found then
    return v_id;
  end if;
  if (select count(*) from public.submission_files f where f.submission_id = p_submission_id)
    >= (select max_files_per_version from public.settings) then
    raise exception 'too_many_files';
  end if;
  perform private.check_object('submission-files', p_path, p_object_id);
  insert into public.submission_files (submission_id, position, path, mime, size)
  select p_submission_id, coalesce(max(f.position), 0) + 1, p_path, p_mime, p_size
  from public.submission_files f where f.submission_id = p_submission_id
  returning id into v_id;
  return v_id;
end;
$$;

create function public.send_attachment(
  p_user_id uuid, p_conversation_id uuid, p_message_id uuid, p_body text,
  p_path text, p_object_id uuid, p_mime text, p_size integer
) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not private.in_chat_as(p_user_id, p_conversation_id)
    or not private.path_in_folder(p_path, p_conversation_id::text) then
    raise exception 'not_found';
  end if;
  -- The same message sent again after a lost connection is stored once (C35, O-15).
  perform 1 from public.messages m
  where m.id = p_message_id and m.sender_id = p_user_id and m.conversation_id = p_conversation_id;
  if found then
    return;
  end if;
  if exists (select 1 from public.messages m where m.id = p_message_id or m.attachment_path = p_path) then
    raise exception 'wrong_state';
  end if;
  perform private.check_object('chat-attachments', p_path, p_object_id);
  insert into public.messages (
    id, conversation_id, sender_id, body, attachment_path, attachment_mime, attachment_size
  ) values (
    p_message_id, p_conversation_id, p_user_id, nullif(btrim(p_body), ''), p_path, p_mime, p_size
  );
end;
$$;

-- For the sweep: what no row links to after a day. An erased file doesn't count as linked.
create function public.unlinked_files(p_limit integer default 100) returns table (bucket text, path text)
language sql stable security definer set search_path = '' as $$
  select o.bucket_id, o.name from storage.objects o
  where o.created_at < now() - interval '24 hours'
    and case o.bucket_id
      when 'homework-pdfs' then not exists (select 1 from public.homework h where h.pdf_path = o.name)
      when 'submission-files' then not exists (
        select 1 from public.submission_files f where f.path = o.name and f.erased_at is null
      )
      when 'chat-attachments' then not exists (
        select 1 from public.messages m where m.attachment_path = o.name and m.erased_at is null
      )
      else false
    end
  order by o.created_at
  limit least(greatest(coalesce(p_limit, 100), 0), 100);
$$;

-- Who can run what -------------------------------------------------------------------------------

grant execute on function
  public.publish_homework(uuid),
  public.start_submission(uuid),
  public.submit_submission(uuid),
  public.save_evaluation(uuid, numeric, text, text),
  public.publish_evaluation(uuid, numeric, text, text),
  public.return_submission(uuid, text, timestamptz),
  public.open_conversation(uuid),
  public.removed_messages(uuid),
  public.my_flagged_messages(uuid),
  public.hide_message(uuid, text),
  public.review_flag(uuid),
  public.get_upload_limits(),
  public.prepare_upload(text, uuid, text, bigint)
to authenticated;

grant execute on function
  public.attach_homework_pdf(uuid, uuid, text, uuid, integer),
  public.attach_submission_file(uuid, uuid, text, uuid, text, integer),
  public.send_attachment(uuid, uuid, uuid, text, text, uuid, text, integer),
  public.unlinked_files(integer)
to service_role;
