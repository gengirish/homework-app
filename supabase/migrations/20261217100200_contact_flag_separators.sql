-- C.6 review, finding 1: a phone number or email written with uncommon separators wasn't flagged, so
-- claim_push put it on members' lock screens with the sender's name ("07700•900•999", keycap digits,
-- "zero7700nine00999", "name@school·com", "name (@) school (.) com").
--
-- 1. private.contact_text: the normalising contact_reasons already did (NFKC, zero-width characters out,
--    the digits of Indian and Arabic scripts as 0-9), now also taking out the keycap mark (U+20E3) and
--    emoji variation selectors (U+FE00 to U+FE0F), so 0️⃣7️⃣7️⃣ reads as 077.
-- 2. contact_reasons: any run of characters that are neither letters nor digits may split a number, except a
--    comma, colon, equals sign or slash (the accepted misses stay: "98765,43210"); letters touching digits
--    are split from them in the mixed check; more ways of writing an email's @ and dot.
-- 3. claim_push: a first line with nine or more digits in any form gets "New message", like a flagged one,
--    so whatever the flag misses still never reaches a lock screen (rule 2, MC36).
-- It still never blocks a message (M10).

create function private.contact_text(p_body text) returns text
language sql immutable set search_path = '' as $$
  select translate(
    regexp_replace(normalize(coalesce(p_body, ''), nfkc), '[\u200B-\u200D\u2060\uFEFF\u20E3\uFE00-\uFE0F]', '', 'g'),
    '०१२३४५६७८९٠١٢٣٤٥٦٧٨٩۰۱۲۳۴۵۶۷۸۹০১২৩৪৫৬৭৮৯੦੧੨੩੪੫੬੭੮੯૦૧૨૩૪૫૬૭૮૯୦୧୨୩୪୫୬୭୮୯௦௧௨௩௪௫௬௭௮௯౦౧౨౩౪౫౬౭౮౯೦೧೨೩೪೫೬೭೮೯൦൧൨൩൪൫൬൭൮൯',
    '01234567890123456789012345678901234567890123456789012345678901234567890123456789012345678901234567890123456789'
  );
$$;

-- How many digits the text holds, in any script or form, whatever separates them.
create function private.digit_count(p_body text) returns integer
language sql immutable set search_path = '' as $$
  select char_length(regexp_replace(private.contact_text(p_body), '[^0-9]', '', 'g'));
$$;

create or replace function private.contact_reasons(p_body text) returns text[]
language plpgsql immutable set search_path = '' as $$
declare
  v_text text := private.contact_text(p_body);
  v_lower text := lower(v_text);
  v_no_dates text;
  v_no_emails text;
  v_reasons text[] := array[]::text[];
  v_word text;
  v_run integer := 0;
  v_digits integer := 0;
  v_times integer := 1;
  v_has_word boolean := false;
  v_has_digit boolean := false;
  v_mixed boolean := false;
  v_digit_text text;
  c_words constant text[] := array[
    'zero', 'oh', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten',
    'double', 'triple',
    'shunya', 'shoonya', 'sifar', 'ek', 'do', 'teen', 'tin', 'char', 'chaar', 'paanch', 'panch',
    'chhe', 'chhah', 'chah', 'che', 'chey', 'saat', 'sat', 'aath', 'ath', 'nau', 'no', 'das',
    'शून्य', 'एक', 'दो', 'तीन', 'चार', 'पांच', 'पाँच', 'पाच', 'छह', 'छः', 'छ', 'छे', 'सात', 'आठ', 'नौ', 'दस',
    'صفر', 'واحد', 'اثنان', 'اثنين', 'ثلاثة', 'أربعة', 'اربعة', 'خمسة', 'ستة', 'سبعة', 'ثمانية', 'تسعة', 'عشرة'
  ];
begin
  -- A date next to another number would otherwise reach nine digits.
  -- Day first, month first and year first.
  v_no_dates := regexp_replace(
    v_text, '\m(0?[1-9]|[12][0-9]|3[01])[-./](0?[1-9]|1[0-2])[-./]([0-9]{4}|[0-9]{2})\M', ' x ', 'g'
  );
  v_no_dates := regexp_replace(
    v_no_dates, '\m(0?[1-9]|1[0-2])[-./](0?[1-9]|[12][0-9]|3[01])[-./]([0-9]{4}|[0-9]{2})\M', ' x ', 'g'
  );
  v_no_dates := regexp_replace(
    v_no_dates, '\m[0-9]{4}[-./](0?[1-9]|1[0-2])[-./](0?[1-9]|[12][0-9]|3[01])\M', ' x ', 'g'
  );
  -- The letter O beside a digit is a zero. Repeated, because each pass reaches one more O of "5OOO"; at most
  -- ten passes, which covers any real number.
  v_digit_text := v_no_dates;
  for i in 1..10 loop
    v_word := regexp_replace(v_digit_text, '(?<=[0-9])[oO]|[oO](?=[0-9])', '0', 'g');
    exit when v_word = v_digit_text;
    v_digit_text := v_word;
  end loop;
  -- A slash between groups of three or more digits splits a number: "050/1234567", not "12/20".
  v_digit_text := regexp_replace(v_digit_text, '(?<=[0-9]{3})/(?=[0-9]{3})', ' ', 'g');
  -- 9 rather than 10, so UAE landlines are caught. Between digits: any run of characters that are neither
  -- letters nor digits (07700•900•999, 07700*900*999, 07700#900#999; C.6 review), except a comma, a colon,
  -- an equals sign or a slash, so "299,792,458", "4:30", "12/20" and "1234 * 5678 = 7006652" stay unflagged.
  if v_digit_text ~ '([0-9][^[:alnum:],:/=]*){9}' then
    v_reasons := v_reasons || 'phone'::text;
  end if;

  -- Also "name (@) school (.) com", a middle dot or bullet for the dot, and a comma before a common ending.
  if v_lower ~ '[^\s@]+\s*[(\[]?\s*@\s*[)\]]?\s*[a-z0-9-]+(\s*[(\[]?\s*[.·•∙。]\s*[)\]]?\s*|\s+dot\s+)[a-z]{2,}'
    or v_lower ~ '[^\s@]+\s*@\s*[a-z0-9-]+\s*,\s*(com|in|org|net|co|edu|ae|uk)\M'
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

  -- Digits and number words mixed in one run (dates already taken out).
  -- Letters touching digits are split from them first, so "zero7700nine00999" counts (C.6 review).
  foreach v_word in array regexp_split_to_array(
    regexp_replace(regexp_replace(normalize(lower(v_digit_text), nfc), '([0-9])([[:alpha:]])', '\1 \2', 'g'), '([[:alpha:]])([0-9])', '\1 \2', 'g'),
    '[\s,،.;:/|()_।+\[\]\u2010-\u2015•·∙*~#=''"‘’“”!?-]+'
  ) loop
    if v_word = '' then
      continue;
    elsif v_word in ('double', 'triple') then
      v_times := case v_word when 'double' then 2 else 3 end;
      v_has_word := true;
      continue;
    elsif v_word ~ '^[0-9]+$' then
      v_digits := v_digits + char_length(v_word) + v_times - 1;
      v_has_digit := true;
      v_times := 1;
      continue when v_digits < 9;
    elsif v_word = any (c_words) and v_word not in ('do', 'no', 'sat', 'tin', 'che', 'ath') then
      v_digits := v_digits + v_times;
      v_has_word := true;
    else
      v_digits := 0;
      v_has_word := false;
      v_has_digit := false;
    end if;
    v_times := 1;
    if v_digits >= 9 and v_has_word and v_has_digit then
      v_mixed := true;
      exit;
    end if;
  end loop;
  if v_mixed and not 'phone' = any (v_reasons) then
    v_reasons := v_reasons || 'phone'::text;
  end if;

  if regexp_replace(v_lower, '\s+', ' ', 'g') ~ ('\m(whatsapp me|whatsapp number|call me|text me|message me on'
      || '|msg me|dm me|my number|my contact|add me on|find me on|telegram|signal me|instagram|insta id'
      || '|snapchat|mera number|mujhe call|call karo)\M') then
    v_reasons := v_reasons || 'phrase'::text;
  end if;

  return v_reasons;
end;
$$;

create or replace function public.claim_push(p_message_id uuid default null, p_limit integer default 200)
returns table (
  outbox_id bigint, recipient_id uuid, subscriptions jsonb, title text, body text, group_id uuid,
  unread_total integer
)
language plpgsql security definer set search_path = '' as $$
#variable_conflict use_column
declare
  v_limit integer := least(greatest(coalesce(p_limit, 200), 1), 500);
  v_row public.push_outbox%rowtype;
  v_message public.messages%rowtype;
  v_group public.groups%rowtype;
  v_sender text;
  v_skip text;
  v_text text;
  v_returned integer := 0;
begin
  for v_row in
    select o.* from public.push_outbox o
    where o.status = 'pending'
      and (o.claimed_until is null or o.claimed_until < now())
      and case when p_message_id is null then o.created_at < now() - interval '30 seconds'
          else o.message_id = p_message_id end
    order by o.id
    -- Skipped and expired rows don't count towards p_limit, so look up to 1,000 rows ahead (C.1 reviews).
    limit 1000
    for update skip locked
  loop
    if v_row.created_at < now() - interval '24 hours' then
      update public.push_outbox set status = 'failed', last_error = 'expired', claimed_until = null
      where id = v_row.id;
      continue;
    end if;
    if v_row.attempts >= 5 then
      update public.push_outbox set status = 'failed', last_error = 'max_attempts', claimed_until = null
      where id = v_row.id;
      continue;
    end if;
    select * into v_message from public.messages m where m.id = v_row.message_id;
    select * into v_group from public.groups g where g.id = v_message.group_id;
    v_skip := case
      when not private.may_act(v_row.recipient_id) then 'inactive'
      when not private.is_member(v_group.id, v_row.recipient_id) then 'not_member'
      when v_group.archived_at is not null then 'group_archived'
      when v_message.hidden_at is not null or v_message.erased_at is not null then 'hidden'
      when not exists (select 1 from public.push_subscriptions s where s.user_id = v_row.recipient_id) then 'no_device'
    end;
    if v_skip is not null then
      update public.push_outbox set status = 'skipped', last_error = v_skip, claimed_until = null
      where id = v_row.id;
      continue;
    end if;

    update public.push_outbox set attempts = attempts + 1, claimed_until = now() + interval '2 minutes'
    where id = v_row.id;

    outbox_id := v_row.id;
    recipient_id := v_row.recipient_id;
    group_id := v_group.id;
    title := v_group.name;
    -- A flagged message may hold a phone number: no name, no text (MC36). So may a first line with nine
    -- or more digits in any form, whatever the flag missed (C.6 review): it stays off the lock screen too.
    v_text := coalesce(
      nullif(split_part(v_message.body, E'\n', 1), ''),
      case when v_message.attachment_mime = 'application/pdf' then 'PDF' else 'Photo' end
    );
    if exists (select 1 from public.message_flags f where f.message_id = v_message.id)
      or private.digit_count(v_text) >= 9 then
      body := 'New message';
    else
      select p.display_name into v_sender from public.profiles p where p.id = v_message.sender_id;
      body := left(v_sender || ': ' || v_text, 100);
    end if;
    subscriptions := (
      select coalesce(jsonb_agg(jsonb_build_object(
        'id', s.id, 'endpoint', s.endpoint, 'p256dh', s.p256dh, 'auth', s.auth
      ) order by s.created_at), '[]'::jsonb)
      from public.push_subscriptions s where s.user_id = v_row.recipient_id
    );
    unread_total := private.unread_total(v_row.recipient_id);
    return next;
    v_returned := v_returned + 1;
    exit when v_returned >= v_limit;
  end loop;
end;
$$;
