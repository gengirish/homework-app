-- Triggers: locks on history, audit entries, notifications, live events and closing chats.
-- A trigger that refuses something raises P0001 with a short code as the whole message.
-- Checks on inserts that people make directly run AFTER the row policy, so a forbidden row
-- always gets the policy's 42501 and never a hint from here.

create function private.audit(
  p_action text,
  p_entity text,
  p_entity_id text,
  p_before jsonb default null,
  p_after jsonb default null,
  p_reason text default null,
  p_actor uuid default auth.uid()
) returns void
language sql security definer set search_path = '' as $$
  insert into public.audit_log (actor_id, action, entity, entity_id, before, after, reason)
  values (p_actor, p_action, p_entity, p_entity_id, p_before, p_after, p_reason);
$$;

-- Shared -----------------------------------------------------------------------------------------

create function private.touch_updated_at() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create function private.refuse() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  raise exception 'not_allowed';
end;
$$;

create trigger touch before update on public.profiles for each row execute function private.touch_updated_at();
create trigger touch before update on public.student_contacts for each row execute function private.touch_updated_at();
create trigger touch before update on public.classes for each row execute function private.touch_updated_at();
create trigger touch before update on public.sections for each row execute function private.touch_updated_at();
create trigger touch before update on public.subjects for each row execute function private.touch_updated_at();
create trigger touch before update on public.groups for each row execute function private.touch_updated_at();
create trigger touch before update on public.homework for each row execute function private.touch_updated_at();
create trigger touch before update on public.evaluations for each row execute function private.touch_updated_at();

-- History is never deleted, whoever asks.
create trigger no_delete before delete on public.profiles for each row execute function private.refuse();
create trigger no_delete before delete on public.class_members for each row execute function private.refuse();
create trigger no_delete before delete on public.teacher_assignments for each row execute function private.refuse();
create trigger no_delete before delete on public.homework_recipients for each row execute function private.refuse();
create trigger no_delete before delete on public.submissions for each row execute function private.refuse();
create trigger no_delete before delete on public.evaluations for each row execute function private.refuse();
create trigger no_delete before delete on public.conversations for each row execute function private.refuse();
create trigger no_delete before delete on public.messages for each row execute function private.refuse();

-- The audit log only grows. Task 4.1 adds the one exception, inside erase_content.
create trigger append_only before update or delete on public.audit_log
  for each row execute function private.refuse();
create trigger append_only_truncate before truncate on public.audit_log
  for each statement execute function private.refuse();

-- People -----------------------------------------------------------------------------------------

create function private.guard_profile() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.role is distinct from old.role or new.id is distinct from old.id then
    raise exception 'not_allowed';
  end if;
  return new;
end;
$$;
create trigger guard before update on public.profiles for each row execute function private.guard_profile();

create function private.audit_profile_name() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform private.audit(
    'user.name_changed', 'profiles', new.id::text,
    jsonb_build_object('full_name', old.full_name, 'first_name', old.first_name),
    jsonb_build_object('full_name', new.full_name, 'first_name', new.first_name)
  );
  return null;
end;
$$;
create trigger audit_name after update on public.profiles for each row
  when (old.full_name is distinct from new.full_name or old.first_name is distinct from new.first_name)
  execute function private.audit_profile_name();

create function private.check_contact_student() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if not private.has_role(new.student_id, 'student') then
    raise exception 'not_found';
  end if;
  return null;
end;
$$;
create trigger check_student after insert on public.student_contacts
  for each row execute function private.check_contact_student();

-- Field names only: a value here could never be taken back out.
create function private.audit_contact() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_fields text[] := array_remove(array[
    case when old.phone is distinct from new.phone then 'phone' end,
    case when old.address is distinct from new.address then 'address' end,
    case when old.guardian_name is distinct from new.guardian_name then 'guardian_name' end,
    case when old.guardian_phone is distinct from new.guardian_phone then 'guardian_phone' end
  ], null);
begin
  if cardinality(v_fields) > 0 then
    perform private.audit(
      'contact.changed', 'student_contacts', new.student_id::text,
      null, jsonb_build_object('fields', to_jsonb(v_fields))
    );
  end if;
  return null;
end;
$$;
create trigger audit after update on public.student_contacts for each row execute function private.audit_contact();

-- School structure -------------------------------------------------------------------------------

-- The update already holds the row's lock here, and new members and assignments take a share lock
-- on the same row (below), so archiving can't slip past one that is being added.
create function private.guard_archive() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_in_use boolean;
begin
  if tg_table_name = 'classes' then
    v_in_use := exists (select 1 from public.class_members where class_id = new.id and ended_at is null)
      or exists (select 1 from public.teacher_assignments where class_id = new.id and ended_at is null);
  elsif tg_table_name = 'sections' then
    v_in_use := exists (select 1 from public.class_members where section_id = new.id and ended_at is null)
      or exists (select 1 from public.teacher_assignments where section_id = new.id and ended_at is null);
  else
    v_in_use := exists (select 1 from public.teacher_assignments where subject_id = new.id and ended_at is null);
  end if;
  if v_in_use then
    raise exception 'in_use';
  end if;
  return new;
end;
$$;
create trigger guard_archive before update on public.classes for each row
  when (old.archived_at is null and new.archived_at is not null) execute function private.guard_archive();
create trigger guard_archive before update on public.sections for each row
  when (old.archived_at is null and new.archived_at is not null) execute function private.guard_archive();
create trigger guard_archive before update on public.subjects for each row
  when (old.archived_at is null and new.archived_at is not null) execute function private.guard_archive();

-- For rows with nothing private in them. The argument is the name used in the action.
create function private.audit_structure() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_new jsonb := to_jsonb(new) - array['created_at', 'updated_at', 'updated_by'];
  v_old jsonb;
  v_action text;
begin
  if tg_op = 'INSERT' then
    perform private.audit(tg_argv[0] || '.created', tg_table_name, v_new ->> 'id', null, v_new);
    return null;
  end if;
  v_old := to_jsonb(old) - array['created_at', 'updated_at', 'updated_by'];
  if v_old = v_new then
    return null;
  end if;
  v_action := case
    when v_old ->> 'archived_at' is null and v_new ->> 'archived_at' is not null then '.archived'
    else '.changed'
  end;
  perform private.audit(
    tg_argv[0] || v_action, tg_table_name, v_new ->> 'id',
    (select jsonb_object_agg(key, value) from jsonb_each(v_old) where value is distinct from v_new -> key),
    (select jsonb_object_agg(key, value) from jsonb_each(v_new) where value is distinct from v_old -> key)
  );
  return null;
end;
$$;
create trigger audit after insert or update on public.classes
  for each row execute function private.audit_structure('class');
create trigger audit after insert or update on public.sections
  for each row execute function private.audit_structure('section');
create trigger audit after insert or update on public.subjects
  for each row execute function private.audit_structure('subject');
create trigger audit after update on public.settings
  for each row execute function private.audit_structure('settings');

create function private.stamp_settings() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  new.updated_at := now();
  new.updated_by := coalesce(auth.uid(), old.updated_by);
  return new;
end;
$$;
create trigger stamp before update on public.settings for each row execute function private.stamp_settings();
create trigger no_delete before delete on public.settings for each row execute function private.refuse();

-- Assignments and class membership ---------------------------------------------------------------

-- After the policy, and for functions too: the right roles, and nothing archived.
create function private.check_assignment() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if not private.has_role(new.teacher_id, 'teacher')
    or (new.student_id is not null and not private.has_role(new.student_id, 'student')) then
    raise exception 'not_found';
  end if;
  perform 1 from public.subjects where id = new.subject_id and archived_at is null for share;
  if not found then
    raise exception 'archived';
  end if;
  if new.class_id is not null then
    perform 1 from public.classes where id = new.class_id and archived_at is null for share;
    if not found then
      raise exception 'archived';
    end if;
  end if;
  if new.section_id is not null then
    perform 1 from public.sections where id = new.section_id and archived_at is null for share;
    if not found then
      raise exception 'archived';
    end if;
  end if;
  return null;
end;
$$;
create trigger a_check after insert on public.teacher_assignments
  for each row execute function private.check_assignment();

-- Only ended_at changes, only once, and only to the database's own time.
create function private.guard_assignment() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if (to_jsonb(new) - 'ended_at') is distinct from (to_jsonb(old) - 'ended_at')
    or (old.ended_at is not null and new.ended_at is distinct from old.ended_at) then
    raise exception 'not_allowed';
  end if;
  if old.ended_at is null and new.ended_at is not null then
    new.ended_at := now();
  end if;
  return new;
end;
$$;
create trigger guard before update on public.teacher_assignments
  for each row execute function private.guard_assignment();
create trigger guard before update on public.class_members
  for each row execute function private.guard_assignment();

create function private.audit_assignment() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'UPDATE' and new.ended_at is not distinct from old.ended_at then
    return null;
  end if;
  perform private.audit(
    case when tg_op = 'INSERT' then 'assignment.started' else 'assignment.ended' end,
    'teacher_assignments', new.id::text, null,
    jsonb_build_object(
      'teacher_id', new.teacher_id, 'subject_id', new.subject_id,
      'class_id', new.class_id, 'section_id', new.section_id, 'student_id', new.student_id
    )
  );
  return null;
end;
$$;
create trigger b_audit after insert or update on public.teacher_assignments
  for each row execute function private.audit_assignment();

-- Closes every open chat whose two people are no longer allocated to each other (C12).
-- Deferred to the end of the transaction, so a change that keeps the pair together closes nothing.
create function private.close_chats() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_row jsonb := to_jsonb(new);
  v_teacher uuid := (v_row ->> 'teacher_id')::uuid;   -- null for class_members
  v_student uuid := (v_row ->> 'student_id')::uuid;   -- null for a class or section assignment
  v_closed record;
begin
  -- Lock the students first, in id order, and look afterwards. Two changes at once then can't each
  -- miss the other, and open_conversation, which takes the same lock, can't slip in behind this.
  -- The lock and the checks must stay separate statements: each gets a fresh view of the data.
  if v_student is not null then
    perform 1 from public.profiles where id = v_student for no key update;
  else
    perform 1 from public.profiles p
    where p.id in (
      select c.student_id from public.conversations c
      where c.teacher_id = v_teacher and c.closed_at is null
      union
      select m.student_id from public.class_members m
      where m.class_id = (v_row ->> 'class_id')::uuid and m.ended_at is null
    )
    order by p.id
    for no key update;
  end if;

  for v_closed in
    update public.conversations c
    set closed_at = now()
    where c.closed_at is null
      and (case when v_student is not null then c.student_id = v_student else c.teacher_id = v_teacher end)
      and not private.is_allocated_pair(c.teacher_id, c.student_id)
    returning c.id, c.teacher_id, c.student_id
  loop
    perform private.audit(
      'conversation.closed', 'conversations', v_closed.id::text, null,
      jsonb_build_object('teacher_id', v_closed.teacher_id, 'student_id', v_closed.student_id)
    );
  end loop;
  return null;
end;
$$;
create constraint trigger close_chats after insert or update on public.teacher_assignments
  deferrable initially deferred for each row execute function private.close_chats();
create constraint trigger close_chats after insert or update on public.class_members
  deferrable initially deferred for each row execute function private.close_chats();

-- Homework ---------------------------------------------------------------------------------------

create function private.guard_homework() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if old.status = 'published' then
    raise exception 'already_published';
  end if;
  if tg_op = 'DELETE' then
    return old;
  end if;
  if new.teacher_id is distinct from old.teacher_id then
    raise exception 'not_allowed';
  end if;
  return new;
end;
$$;
create trigger guard before update or delete on public.homework
  for each row execute function private.guard_homework();

-- The share lock waits for a publish that is under way, so a target can't change behind it.
-- When a draft is deleted its row is already gone, and the cascade may go ahead.
create function private.guard_target() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_status public.homework_status;
begin
  select h.status into v_status from public.homework h
  where h.id = case when tg_op = 'DELETE' then old.homework_id else new.homework_id end
  for share;
  if v_status = 'published' then
    raise exception 'already_published';
  end if;
  return null;
end;
$$;
create trigger guard after insert or update or delete on public.homework_targets
  for each row execute function private.guard_target();

-- Submissions ------------------------------------------------------------------------------------

create function private.guard_submission() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if (new.id, new.homework_id, new.student_id, new.version, new.due_at)
    is distinct from (old.id, old.homework_id, old.student_id, old.version, old.due_at) then
    raise exception 'wrong_state';
  end if;
  if old.status = 'draft' then
    if new.status not in ('draft', 'submitted') then
      raise exception 'wrong_state';
    end if;
  elsif (new.submitted_at, new.is_late) is distinct from (old.submitted_at, old.is_late)
    or (new.status <> old.status
        and not (old.status = 'submitted' and new.status in ('evaluated', 'resubmit'))) then
    raise exception 'wrong_state';
  end if;
  return new;
end;
$$;
create trigger guard before update on public.submissions
  for each row execute function private.guard_submission();

-- Files can change only while the version is a draft. The share lock waits for a submit that is
-- under way. The one exception is marking a file as erased (design section 9).
create function private.guard_submission_file() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_status public.submission_status;
begin
  if tg_op = 'UPDATE'
    and old.erased_at is null and new.erased_at is not null
    and (to_jsonb(new) - 'erased_at') = (to_jsonb(old) - 'erased_at') then
    return null;
  end if;
  select s.status into v_status from public.submissions s
  where s.id = case when tg_op = 'DELETE' then old.submission_id else new.submission_id end
  for share;
  if v_status is distinct from 'draft' then
    raise exception 'wrong_state';
  end if;
  if tg_op = 'UPDATE'
    and (to_jsonb(new) - 'position') is distinct from (to_jsonb(old) - 'position') then
    raise exception 'not_allowed';
  end if;
  return null;
end;
$$;
create trigger guard after insert or update or delete on public.submission_files
  for each row execute function private.guard_submission_file();

-- Live events ------------------------------------------------------------------------------------

-- One id and the event's name, never text. realtime.send turns its own errors into warnings, so a
-- failed event never undoes the change that caused it.
create function private.broadcast(p_topic text, p_event text, p_payload jsonb) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform realtime.send(p_payload, p_event, p_topic, true);
end;
$$;

-- Notifications ----------------------------------------------------------------------------------

create function private.notify(
  p_user uuid, p_type public.notification_type, p_payload jsonb, p_key text
) returns void
language sql security definer set search_path = '' as $$
  insert into public.notifications (user_id, type, payload, dedupe_key)
  values (p_user, p_type, p_payload, p_key)
  on conflict (user_id, dedupe_key) do nothing;
$$;

create function private.notification_created() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if private.may_act(new.user_id) then
    perform private.broadcast(
      'user:' || new.user_id::text, 'notification_created', jsonb_build_object('notification_id', new.id)
    );
  end if;
  return null;
end;
$$;
create trigger broadcast after insert on public.notifications
  for each row execute function private.notification_created();

create function private.stamp_read() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  new.read_at := coalesce(old.read_at, now());
  return new;
end;
$$;
create trigger stamp before update on public.notifications
  for each row execute function private.stamp_read();

create function private.notify_recipient() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform private.notify(
    new.student_id, 'new_homework',
    jsonb_build_object('homework_id', new.homework_id),
    'homework:' || new.homework_id::text
  );
  return null;
end;
$$;
create trigger notify after insert on public.homework_recipients
  for each row execute function private.notify_recipient();

create function private.notify_submission() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_payload jsonb := jsonb_build_object('homework_id', new.homework_id, 'submission_id', new.id);
  v_teacher uuid;
begin
  if new.status = 'submitted' then
    select r.teacher_id into v_teacher
    from public.homework_recipients r
    join public.homework h on h.id = r.homework_id
    where r.homework_id = new.homework_id and r.student_id = new.student_id
      and private.teaches_as(r.teacher_id, r.student_id, h.subject_id);
    if v_teacher is not null then
      perform private.notify(v_teacher, 'submission_received', v_payload, 'submission:' || new.id::text);
    end if;
  elsif new.status = 'evaluated' then
    perform private.notify(new.student_id, 'evaluated', v_payload, 'evaluated:' || new.id::text);
  elsif new.status = 'resubmit' then
    perform private.notify(new.student_id, 'resubmission_requested', v_payload, 'returned:' || new.id::text);
  end if;
  return null;
end;
$$;
create trigger notify after update on public.submissions for each row
  when (old.status is distinct from new.status) execute function private.notify_submission();

-- Chat -------------------------------------------------------------------------------------------

create function private.check_conversation() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if not private.has_role(new.teacher_id, 'teacher') or not private.has_role(new.student_id, 'student') then
    raise exception 'not_found';
  end if;
  return null;
end;
$$;
create trigger check_roles after insert on public.conversations
  for each row execute function private.check_conversation();

-- closed_at is set once and never cleared, and the two people never change.
create function private.guard_conversation() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if (new.id, new.teacher_id, new.student_id) is distinct from (old.id, old.teacher_id, old.student_id)
    or (old.closed_at is not null and new.closed_at is distinct from old.closed_at) then
    raise exception 'not_allowed';
  end if;
  return new;
end;
$$;
create trigger guard before update on public.conversations
  for each row execute function private.guard_conversation();

-- What in this text looks like a way to make contact outside the app? (R11.3 to R11.6)
create function private.contact_reasons(p_body text) returns text[]
language plpgsql immutable set search_path = '' as $$
declare
  -- NFKC turns full-width digits into plain ones. Zero-width characters could split a number.
  v_text text := translate(
    regexp_replace(normalize(p_body, nfkc), '[\u200B-\u200D\u2060\uFEFF]', '', 'g'),
    '०१२३४५६७८९', '0123456789'
  );
  v_lower text := lower(v_text);
  v_no_dates text;
  v_no_emails text;
  v_reasons text[] := array[]::text[];
  v_word text;
  v_run integer := 0;
  c_words constant text[] := array[
    'zero', 'oh', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten',
    'double', 'triple',
    'shunya', 'shoonya', 'sifar', 'ek', 'do', 'teen', 'tin', 'char', 'chaar', 'paanch', 'panch',
    'chhe', 'chhah', 'chah', 'che', 'chey', 'saat', 'sat', 'aath', 'ath', 'nau', 'no', 'das',
    'शून्य', 'एक', 'दो', 'तीन', 'चार', 'पांच', 'पाँच', 'पाच', 'छह', 'छः', 'छ', 'छे', 'सात', 'आठ', 'नौ', 'दस'
  ];
begin
  -- A date next to another number would otherwise reach ten digits.
  v_no_dates := regexp_replace(
    v_text, '\m(0?[1-9]|[12][0-9]|3[01])[-./](0?[1-9]|1[0-2])[-./]([0-9]{4}|[0-9]{2})\M', ' x ', 'g'
  );
  if v_no_dates ~ '([0-9][\s.()\[\]+\u2010-\u2015-]*){10}' then
    v_reasons := v_reasons || 'phone'::text;
  end if;

  if v_lower ~ '[^\s@]+\s*@\s*[a-z0-9-]+(\s*\.\s*|\s+dot\s+)[a-z]{2,}'
    or v_lower ~ '[a-z0-9._+-]+\s*[(\[]?\s*\mat\M\s*[)\]]?\s*[a-z0-9-]+\s*[(\[]?\s*\mdot\M\s*[)\]]?\s*(com|in|org|net|co|edu)\M'
  then
    v_reasons := v_reasons || 'email'::text;
  end if;

  v_no_emails := regexp_replace(v_text, '[^\s@]+@[^\s@]+', ' ', 'g');
  if v_no_emails ~* '(https?://|\mwww\.|\mwa\.me\M|\mt\.me\M)'
    or v_no_emails ~* '[a-z0-9]\.(com|org|net|edu|gov|info|xyz|app|link|live|online|site|shop|io)\M'
    -- Also ordinary words, so only in lower case and not at the start of a new sentence.
    or v_no_emails ~ '[a-z0-9]\.(in|co|me|ly|gl)\M'
  then
    v_reasons := v_reasons || 'link'::text;
  end if;

  foreach v_word in array regexp_split_to_array(normalize(v_lower, nfc), '[\s,.;:/|()_।-]+') loop
    if v_word = any (c_words) then
      v_run := v_run + 1;
      exit when v_run >= 6;
    elsif v_word <> '' then
      v_run := 0;
    end if;
  end loop;
  if v_run >= 6 then
    v_reasons := v_reasons || 'number_words'::text;
  end if;

  return v_reasons;
end;
$$;

-- Runs for every insert, whichever way the message arrives.
create function private.message_created() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_conversation public.conversations%rowtype;
  v_other uuid;
  v_reasons text[];
begin
  -- 20 a minute from one sender. The lock stops parallel requests from all counting the same total.
  perform pg_advisory_xact_lock(hashtextextended('message:' || new.sender_id::text, 0));
  if (
    select count(*) from public.messages m
    where m.sender_id = new.sender_id and m.created_at > now() - interval '1 minute'
  ) > 20 then
    raise exception 'rate_limited';
  end if;

  if new.body is not null then
    v_reasons := private.contact_reasons(new.body);
    if cardinality(v_reasons) > 0 then
      insert into public.message_flags (message_id, reasons) values (new.id, v_reasons);
    end if;
  end if;

  update public.conversations set last_message_at = new.created_at
  where id = new.conversation_id
  returning * into v_conversation;
  -- The policy saw an open chat, but it can have closed while we waited for the row above.
  if v_conversation.closed_at is not null then
    raise insufficient_privilege using message = 'not_found';
  end if;
  v_other := case
    when new.sender_id = v_conversation.teacher_id then v_conversation.student_id
    else v_conversation.teacher_id
  end;

  if not exists (
    select 1 from public.notifications n
    where n.user_id = v_other and n.type = 'new_message' and n.read_at is null
      and n.payload ->> 'conversation_id' = new.conversation_id::text
  ) then
    perform private.notify(
      v_other, 'new_message',
      jsonb_build_object('conversation_id', new.conversation_id),
      'message:' || new.id::text
    );
  end if;

  -- Checked again for every event: a connection can outlive the right to be there (C30).
  if v_conversation.closed_at is null
    and private.is_pair(v_conversation.teacher_id, v_conversation.student_id)
    and private.may_act(v_conversation.teacher_id) and private.may_act(v_conversation.student_id) then
    perform private.broadcast(
      'conversation:' || new.conversation_id::text, 'message_created',
      jsonb_build_object('message_id', new.id)
    );
  end if;
  return null;
end;
$$;
create trigger created after insert on public.messages
  for each row execute function private.message_created();

-- Tells each of the two people who can still see the chat, on their own channel, to drop the text.
create function private.message_hidden() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_person uuid;
begin
  for v_person in
    select person
    from public.conversations c
    cross join lateral (values (c.teacher_id), (c.student_id)) as people (person)
    where c.id = new.conversation_id and c.closed_at is null
      and private.is_pair(c.teacher_id, c.student_id)
      and private.may_act(person)
  loop
    perform private.broadcast(
      'user:' || v_person::text, 'message_hidden', jsonb_build_object('message_id', new.id)
    );
  end loop;
  return null;
end;
$$;
create trigger hidden after update on public.messages for each row
  when (old.hidden_at is null and new.hidden_at is not null) execute function private.message_hidden();

-- Login emails -----------------------------------------------------------------------------------

-- Supabase Auth lets people ask to change their own email, outside our policies. Its server uses one
-- database role for that and for our own admin calls, so an approval row tells them apart (C33).
create function private.guard_login() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_wanted text;
  v_approval private.approved_email_changes%rowtype;
begin
  if (coalesce(new.phone, '') <> '' and new.phone is distinct from old.phone)
    or (coalesce(new.phone_change, '') <> '' and new.phone_change is distinct from old.phone_change) then
    raise exception 'email_change_refused';
  end if;

  -- Auth lets anyone who holds a signed-in phone set a new password without the old one, even while
  -- they are paused. So a password changes only right after the server has approved it. A login with no
  -- password yet is an invite: Auth gives it a random one when the link is opened.
  if coalesce(old.encrypted_password, '') <> '' and new.encrypted_password is distinct from old.encrypted_password then
    delete from private.approved_password_changes where user_id = new.id and expires_at > now();
    if not found then
      raise exception 'password_change_refused';
    end if;
  end if;

  foreach v_wanted in array array[
    case when new.email is distinct from old.email then coalesce(new.email, '') end,
    case when new.email_change is distinct from old.email_change then coalesce(new.email_change, '') end
  ] loop
    if v_wanted is null or v_wanted = '' then
      continue;   -- unchanged, or a pending change being cleared
    end if;
    select * into v_approval from private.approved_email_changes a
    where a.user_id = new.id and a.new_email = lower(v_wanted) and a.expires_at > now();
    if not found then
      raise exception 'email_change_refused';
    end if;
  end loop;

  if new.email is distinct from old.email and coalesce(new.email, '') = '' then
    raise exception 'email_change_refused';
  end if;

  if new.email is distinct from old.email then
    delete from private.approved_email_changes where user_id = new.id;
    -- The old address may have been a stranger's, who opened the invite. Whoever is signed in now is out.
    delete from auth.sessions where user_id = new.id;
    update public.student_contacts set email = new.email where student_id = new.id;
    update public.profiles set email_deliverable = true where id = new.id;
    perform private.audit(
      'user.email_changed', 'profiles', new.id::text, null, null, null, v_approval.approved_by
    );
  end if;
  return new;
end;
$$;
create trigger guard_login before update on auth.users
  for each row execute function private.guard_login();
