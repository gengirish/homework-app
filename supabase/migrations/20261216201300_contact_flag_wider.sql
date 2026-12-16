-- The contact flag catches more ways of writing a number (B.9 finding 4, design.md section 11, task C.1).
--
-- 1. Digits of every Indian script and both Arabic ones count as digits: Devanagari, Bengali, Gurmukhi,
--    Gujarati, Oriya, Tamil, Telugu, Kannada, Malayalam, Arabic-Indic and Eastern Arabic-Indic. NFKC already
--    turns full-width, circled, superscript and mathematical digits into 0-9.
-- 2. Arabic number words join the English and Hindi ones.
-- 3. A number written partly in digits and partly in words, such as "98 seven six 5 4 three 2 one 0", is
--    caught when the run holds 9 or more digits. Only mixed runs count here: plain digit runs are the phone
--    check's, and plain word runs the number_words check's, so "questions 1, 2, 3, 4, 5, 6, 7, 8, 9" stays
--    unflagged as before. "double" and "triple" repeat the next digit. "do", "no", "sat", "tin", "che" and
--    "ath" don't count here: they are ordinary English words ("Do 12, 13, 14", "Room no 204").
-- 4. A slash between groups of three or more digits, and an underscore or bar with no space, may split a
--    number: "050/1234567". Not a comma or colon, and not a slash between short groups, so "299,792,458",
--    "4:30" and "12/20" stay unflagged.
-- 5. The letter O next to a digit is read as a zero: "O5O1234567".
-- 6. Dates in US order (12/20/2026) and year first (2026/12/20) are taken out too.
-- (4-6 from the two independent reviews of C.1. Accepted misses, because catching them would flag ordinary
-- maths and history: "98765,43210", "98765 and 43210", and digits split by a word such as "do" or "x".)
--
-- It still never blocks a message (M10).

create or replace function private.contact_reasons(p_body text) returns text[]
language plpgsql immutable set search_path = '' as $$
declare
  -- NFKC turns full-width digits into plain ones. Zero-width characters could split a number.
  -- The digits of the scripts listed above become 0-9.
  v_text text := translate(
    regexp_replace(normalize(p_body, nfkc), '[\u200B-\u200D\u2060\uFEFF]', '', 'g'),
    '०१२३४५६७८९٠١٢٣٤٥٦٧٨٩۰۱۲۳۴۵۶۷۸۹০১২৩৪৫৬৭৮৯੦੧੨੩੪੫੬੭੮੯૦૧૨૩૪૫૬૭૮૯୦୧୨୩୪୫୬୭୮୯௦௧௨௩௪௫௬௭௮௯౦౧౨౩౪౫౬౭౮౯೦೧೨೩೪೫೬೭೮೯൦൧൨൩൪൫൬൭൮൯',
    '01234567890123456789012345678901234567890123456789012345678901234567890123456789012345678901234567890123456789'
  );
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
  -- 9 rather than 10, so UAE landlines are caught. Between digits: spaces, dots, brackets, dashes and a plus,
  -- or an underscore or bar with no space.
  if v_digit_text ~ '([0-9]([\s.()\[\]+\u2010-\u2015-]*|[_|])){9}' then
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

  -- Digits and number words mixed in one run (dates already taken out).
  foreach v_word in array regexp_split_to_array(normalize(lower(v_digit_text), nfc), '[\s,،.;:/|()_।+\[\]\u2010-\u2015-]+') loop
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
