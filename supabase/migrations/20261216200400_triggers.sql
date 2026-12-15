-- Triggers for the group messaging app (design.md sections 4, 6.2, 8, 9.2, 11 and 20.2). A trigger that
-- refuses something raises P0001 with a short code as the whole message. audit, touch_updated_at, refuse,
-- broadcast, guard_profile, audit_structure and the audit_log triggers stay as built.

-- Shared -----------------------------------------------------------------------------------------

create trigger touch before update on public.person_contacts for each row execute function private.touch_updated_at();
create trigger touch before update on public.groups for each row execute function private.touch_updated_at();

-- Nothing that is history is deleted, whoever asks, the secret key included (MO-23).
create trigger no_delete before delete on public.person_contacts for each row execute function private.refuse();
create trigger no_delete before delete on public.groups for each row execute function private.refuse();
create trigger no_delete before delete on public.group_members for each row execute function private.refuse();
create trigger no_delete before delete on public.messages for each row execute function private.refuse();
create trigger no_delete before delete on public.message_flags for each row execute function private.refuse();

-- parent_links: only unlink_parent deletes, and it says so for its own transaction.
create function private.guard_link_delete() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if coalesce(current_setting('private.unlinking', true), '') <> 'on' then
    raise exception 'not_allowed';
  end if;
  return old;
end;
$$;
create trigger no_delete before delete on public.parent_links
  for each row execute function private.guard_link_delete();

-- People -----------------------------------------------------------------------------------------

create or replace function private.audit_profile_name() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform private.audit(
    'user.name_changed', 'profiles', new.id::text,
    jsonb_build_object('full_name', old.full_name, 'display_name', old.display_name),
    jsonb_build_object('full_name', new.full_name, 'display_name', new.display_name)
  );
  return null;
end;
$$;

-- Field names only: a value here could never be taken back out (R2.7).
create function private.audit_contact() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_fields text[] := array_remove(array[
    case when old.phone is distinct from new.phone then 'phone' end,
    case when old.login_suffix is distinct from new.login_suffix then 'login_suffix' end,
    case when old.email is distinct from new.email then 'email' end
  ], null);
begin
  if cardinality(v_fields) > 0 then
    perform private.audit(
      'contact.changed', 'person_contacts', new.person_id::text,
      null, jsonb_build_object('fields', to_jsonb(v_fields))
    );
  end if;
  return null;
end;
$$;
create trigger audit after update on public.person_contacts
  for each row execute function private.audit_contact();

create function private.check_link() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if not private.has_role(new.parent_id, 'parent') or not private.has_role(new.student_id, 'student') then
    raise exception 'not_allowed';
  end if;
  return new;
end;
$$;
create trigger check_roles before insert or update on public.parent_links
  for each row execute function private.check_link();

-- Labels -----------------------------------------------------------------------------------------

-- No archiving while a group that isn't archived uses the label. The update already holds the label's
-- row lock, and create_group and update_group take a share lock on it, so neither can slip past the other.
create or replace function private.guard_archive() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if exists (
    select 1 from public.groups g
    where g.archived_at is null
      and (case when tg_table_name = 'classes' then g.class_id else g.subject_id end) = new.id
  ) then
    raise exception 'in_use';
  end if;
  return new;
end;
$$;

-- Memberships ------------------------------------------------------------------------------------

-- Admins are never members (MC14). After insert, only removal once and the read point moving forward.
create function private.guard_membership() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    if private.has_role(new.person_id, 'admin') then
      raise exception 'not_allowed';
    end if;
    return new;
  end if;
  if (to_jsonb(new) - array['removed_at', 'removed_by', 'last_read_at'])
      is distinct from (to_jsonb(old) - array['removed_at', 'removed_by', 'last_read_at'])
    or (old.removed_at is not null
        and (new.removed_at, new.removed_by) is distinct from (old.removed_at, old.removed_by))
    or new.last_read_at < old.last_read_at then
    raise exception 'not_allowed';
  end if;
  if old.removed_at is null and new.removed_at is not null then
    new.removed_at := now();
  end if;
  return new;
end;
$$;
create trigger guard before insert or update on public.group_members
  for each row execute function private.guard_membership();

-- Messages ---------------------------------------------------------------------------------------

-- Nobody edits a message, the secret key included (M9). Only hiding and erasure change a row.
create function private.guard_message() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  c_hide constant text[] := array['hidden_at', 'hidden_by', 'hidden_reason'];
  c_erase constant text[] := array[
    'body', 'attachment_path', 'attachment_mime', 'attachment_size',
    'erased_at', 'erased_by', 'hidden_at', 'hidden_by', 'hidden_reason'
  ];
begin
  -- Hiding: the three hidden columns go from empty to set, nothing else changes.
  if old.hidden_at is null and old.erased_at is null and new.hidden_at is not null and new.erased_at is null
    and (to_jsonb(new) - c_hide) = (to_jsonb(old) - c_hide) then
    new.hidden_at := now();
    return new;
  end if;
  -- Erasure: the content goes, erased_* is set, and hidden_* is set if it wasn't already.
  if old.erased_at is null and new.erased_at is not null
    and (to_jsonb(new) - c_erase) = (to_jsonb(old) - c_erase)
    and num_nulls(new.body, new.attachment_path, new.attachment_mime, new.attachment_size) = 4
    and new.hidden_at is not null
    and (old.hidden_at is null
         or (new.hidden_at, new.hidden_by, new.hidden_reason)
            is not distinct from (old.hidden_at, old.hidden_by, old.hidden_reason)) then
    new.erased_at := now();
    if old.hidden_at is null then
      new.hidden_at := now();
    end if;
    return new;
  end if;
  raise exception 'immutable';
end;
$$;
create trigger guard before update on public.messages
  for each row execute function private.guard_message();

-- What in this text looks like a way to make contact outside the app? (design.md section 11, MC42)
create or replace function private.contact_reasons(p_body text) returns text[]
language plpgsql immutable set search_path = '' as $$
declare
  -- NFKC turns full-width digits into plain ones. Zero-width characters could split a number.
  -- Devanagari, Arabic-Indic and Eastern Arabic-Indic digits become 0-9.
  v_text text := translate(
    regexp_replace(normalize(p_body, nfkc), '[\u200B-\u200D\u2060\uFEFF]', '', 'g'),
    '०१२३४५६७८९٠١٢٣٤٥٦٧٨٩۰۱۲۳۴۵۶۷۸۹',
    '012345678901234567890123456789'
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
  -- A date next to another number would otherwise reach nine digits.
  v_no_dates := regexp_replace(
    v_text, '\m(0?[1-9]|[12][0-9]|3[01])[-./](0?[1-9]|1[0-2])[-./]([0-9]{4}|[0-9]{2})\M', ' x ', 'g'
  );
  -- 9 rather than 10, so UAE landlines are caught.
  if v_no_dates ~ '([0-9][\s.()\[\]+\u2010-\u2015-]*){9}' then
    v_reasons := v_reasons || 'phone'::text;
  end if;

  if v_lower ~ '[^\s@]+\s*@\s*[a-z0-9-]+(\s*\.\s*|\s+dot\s+)[a-z]{2,}'
    or v_lower ~ '[a-z0-9._+-]+\s*[(\[]?\s*\mat\M\s*[)\]]?\s*[a-z0-9-]+\s*[(\[]?\s*\mdot\M\s*[)\]]?\s*(com|in|org|net|co|edu|ae|uk)\M'
  then
    v_reasons := v_reasons || 'email'::text;
  end if;

  v_no_emails := regexp_replace(v_text, '[^\s@]+@[^\s@]+', ' ', 'g');
  if v_no_emails ~* '(https?://|\mwww\.|\mwa\.me\M|\mt\.me\M)'
    or v_no_emails ~* '[a-z0-9]\.(com|org|net|edu|gov|info|xyz|app|link|live|online|site|shop|io)\M'
    -- Also ordinary words, so only in lower case and not at the start of a new sentence.
    or v_no_emails ~ '[a-z0-9]\.(in|co|me|ly|gl|ae|uk)\M'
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

  if regexp_replace(v_lower, '\s+', ' ', 'g') ~ ('\m(whatsapp me|whatsapp number|call me|text me|message me on'
      || '|msg me|dm me|my number|my contact|add me on|find me on|telegram|signal me|instagram|insta id'
      || '|snapchat|mera number|mujhe call|call karo)\M') then
    v_reasons := v_reasons || 'phrase'::text;
  end if;

  return v_reasons;
end;
$$;

-- Runs for every new message, whichever way it arrives: rate limit, contact flag, the group's last
-- message time, the push queue and the live event (design.md 7.2, 9.2).
create function private.message_created() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_reasons text[];
begin
  -- 20 a minute from one sender (MC54). The lock stops parallel requests from all counting the same total.
  perform pg_advisory_xact_lock(hashtextextended('message:' || new.sender_id::text, 0));
  if (
    select count(*) from private.rate_events e
    where e.user_id = new.sender_id and e.kind = 'message' and e.at > now() - interval '1 minute'
  ) >= 20 then
    raise exception 'rate_limited';
  end if;
  insert into private.rate_events (user_id, kind) values (new.sender_id, 'message');

  if new.body is not null then
    v_reasons := private.contact_reasons(new.body);
    if cardinality(v_reasons) > 0 then
      insert into public.message_flags (message_id, reasons) values (new.id, v_reasons);
    end if;
  end if;

  update public.groups set last_message_at = new.created_at where id = new.group_id;

  -- One row for each current member who can act, except the sender, if the group is open. Admins aren't
  -- members, so they get none (MC14).
  insert into public.push_outbox (message_id, recipient_id)
  select new.id, gm.person_id
  from public.group_members gm
  join public.profiles p on p.id = gm.person_id and p.status = 'active'
  join public.groups g on g.id = gm.group_id and g.archived_at is null
  where gm.group_id = new.group_id and gm.removed_at is null and gm.person_id <> new.sender_id;

  perform private.broadcast(
    'group:' || new.group_id::text, 'message_created', jsonb_build_object('message_id', new.id)
  );
  return null;
end;
$$;
create trigger created after insert on public.messages
  for each row execute function private.message_created();

-- Tells the group's channel to drop the text. Also on erasure.
create function private.message_hidden() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform private.broadcast(
    'group:' || new.group_id::text, 'message_hidden', jsonb_build_object('message_id', new.id)
  );
  return null;
end;
$$;
create trigger hidden after update on public.messages for each row
  when ((old.hidden_at is null and new.hidden_at is not null) or (old.erased_at is null and new.erased_at is not null))
  execute function private.message_hidden();

-- Logins (design.md 6.2) -------------------------------------------------------------------------

-- Every login is an email address made from the login ID (digits and the M2 letter, without the plus) on a
-- domain that receives no mail. Supabase Auth lets people change their own email, phone and password outside
-- our policies, and its server uses one database role for that and for our admin calls, so an approval row
-- tells them apart (C33, K5).
create or replace function private.guard_login() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_wanted text;
  v_approval private.approved_login_changes%rowtype;
  v_domain text := split_part(old.email, '@', 2);
begin
  -- The phone provider is off (MC1); nothing may put a phone on a login.
  if (coalesce(new.phone, '') <> '' and new.phone is distinct from old.phone)
    or (coalesce(new.phone_change, '') <> '' and new.phone_change is distinct from old.phone_change) then
    raise exception 'login_change_refused';
  end if;

  -- Auth lets anyone who holds a signed-in phone set a new password without the old one, even while they
  -- are paused. So a password changes only right after the server has approved it.
  if new.encrypted_password is distinct from old.encrypted_password then
    delete from private.approved_password_changes where user_id = new.id and expires_at > now();
    if not found then
      raise exception 'password_change_refused';
    end if;
  end if;

  -- A new address must be exactly the one built from an approved login ID, on the same domain.
  foreach v_wanted in array array[
    case when new.email is distinct from old.email then coalesce(new.email, '') end,
    case when new.email_change is distinct from old.email_change then coalesce(new.email_change, '') end
  ] loop
    if v_wanted is null or v_wanted = '' then
      continue;   -- unchanged, or a pending change being cleared
    end if;
    select * into v_approval from private.approved_login_changes a
    where a.user_id = new.id and a.expires_at > now()
      and lower(v_wanted) = substr(a.new_login, 2) || '@' || v_domain;
    if not found then
      raise exception 'login_change_refused';
    end if;
  end loop;

  if new.email is distinct from old.email and coalesce(new.email, '') = '' then
    raise exception 'login_change_refused';
  end if;

  if new.email is distinct from old.email then
    delete from private.approved_login_changes where user_id = new.id;
    -- Whoever is signed in with the old login ID is out (MC8).
    delete from auth.sessions where user_id = new.id;
    update public.person_contacts
    set phone = substring(v_approval.new_login from '^(\+[0-9]+)'),
        login_suffix = nullif(substring(v_approval.new_login from '[a-z]$'), '')
    where person_id = new.id;
    perform private.audit(
      'user.login_changed', 'profiles', new.id::text, null, null, null, v_approval.approved_by
    );
  end if;
  return new;
end;
$$;
