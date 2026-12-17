-- design.md section 11: the contact flag's examples (R9.1-R9.8, R9.12, B.9 finding 4). The function is
-- called directly; 180_functions_messages checks that sending a message writes its flag.
begin;
\ir helpers.sqlinc
select plan(90);

-- Must flag, with exactly these reasons.
select is(private.contact_reasons(b)::text, e, 'R9.8 flags ' || e || ': ' || b) from (values
  ('+971 50 123 4567', '{phone}'),
  ('call 0501234567', '{phone}'),
  ('04 123 4567', '{phone}'),
  ('(+44) 7700-900-123', '{phone}'),
  ('９８７６５４３２１０', '{phone}'),
  ('०९८७६५४३२१', '{phone}'),
  ('٠٥٠١٢٣٤٥٦٧', '{phone}'),
  ('০১৭১২৩৪৫৬৭৮', '{phone}'),
  ('੯੮੭੬੫੪੩੨੧੦', '{phone}'),
  ('૯૮૭૬૫ ૪૩૨૧૦', '{phone}'),
  ('୯୮୭୬୫୪୩୨୧୦', '{phone}'),
  ('௯௮௭௬௫௪௩௨௧', '{phone}'),
  ('౯౮౭౬౫౪౩౨౧౦', '{phone}'),
  ('೯೮೭೬೫೪೩೨೧೦', '{phone}'),
  ('൯൮൭൬൫൪൩൨൧൦', '{phone}'),
  ('98 seven six 5 4 three 2 one 0', '{phone}'),
  ('nine eight 7 6 double five 4 3 2', '{phone}'),
  ('9 8 7 6 5 four 3 2 1', '{phone}'),
  ('nine eight seven six five four three two one', '{number_words}'),
  ('nau aath saat chhe paanch chaar', '{number_words}'),
  ('नौ आठ सात छह पांच चार', '{number_words}'),
  ('واحد اثنان ثلاثة أربعة خمسة ستة', '{number_words}'),
  ('riya@example.com', '{email}'),
  ('riya at example dot com', '{email}'),
  ('see www.example.com', '{link}'),
  ('wa.me/447700', '{link}'),
  ('https://example.org/x', '{link}'),
  ('whatsapp me', '{phrase}'),
  ('mera number lo', '{phrase}'),
  ('whatsapp me on 0501234567', '{phone,phrase}'),
  ('reach me 050/1234567', '{phone}'),
  ('98765_43210', '{phone}'),
  ('98765|43210', '{phone}'),
  ('O5O1234567', '{phone}'),
  ('05O1234567', '{phone}'),
  ('05OOOOO1234', '{phone}'),
  ('reach me 0501/234567', '{phone}'),
  ('ring 07700•900•999 after six', '{phone}'),
  ('07700*900*999', '{phone}'),
  ('07700~900~999', '{phone}'),
  ('07700#900#999', '{phone}'),
  ('07700''900''999', '{phone}'),
  ('0⃣7⃣7⃣0⃣0⃣9⃣0⃣0⃣9⃣9⃣9⃣', '{phone}'),
  ('7️⃣7️⃣0️⃣0️⃣9️⃣0️⃣0️⃣9️⃣9️⃣9️⃣', '{phone}'),
  ('zero7700nine00999', '{phone}'),
  ('sunita@example·com', '{email}'),
  ('sunita@example,com', '{email}'),
  ('sunita (@) example (.) com', '{email}')
) as v(b, e);

-- Must not flag.
select is(private.contact_reasons(b)::text, '{}', 'R9.12 leaves alone: ' || b) from (values
  ('18/20'),
  ('14-12-2026'),
  ('questions 1 to 15 on page 204'),
  ('paper 0625/42'),
  ('class at 4:30 pm'),
  ('call the register'),
  ('questions 1, 2, 3, 4, 5, 6, 7, 8, 9'),
  ('Do one, two and three by Monday'),
  ('Read chapter 7, then do exercises 3 and 4 on page 120'),
  ('Test on 14-12-2026 at 4 pm in room 12'),
  ('I got 18/20 and 17/20, so 35 out of 40'),
  ('Paper 2 is on 03/01/2027, paper 3 on 05/01/2027'),
  ('Question ٣ and ٤ please'),
  ('صفحة ١٢ و ١٣'),
  ('Do 12, 13, 14, 15, 16 and 17'),
  ('Room no 204, 205, 206'),
  ('Q no. 1, 2, 3, 4, 5, 6, 7, 8, 9'),
  ('do 2, 4, 6, 8, 10, 12, 14'),
  ('Do 1, 2, 3, 4, 5, 6, 7, 8 and 9'),
  ('triple 100 points for the team'),
  ('Do pages 120 and 121 and 122 tonight'),
  ('Scores: 12/20, 15/20, 18/20'),
  ('Go to room 2 or 3, not 4'),
  ('Lesson 4:30-5:30, then 6:00-7:00'),
  ('Speed of light is 299,792,458 m/s'),
  ('India has about 1,400,000,000 people'),
  ('The budget was 10,00,00,000 rupees'),
  ('Find the sum of 45678 and 12345'),
  ('Add 12500 and 37500'),
  ('Compare 1857, 1905 and 1947'),
  ('Pages 1001-1010 and 1020'),
  ('Due 12/20/2026 5:30pm'),
  ('Test on 2026/12/20 9am'),
  ('Scores 12/20,15/20,18/20'),
  ('Answers 1,2,3,4,5,6,7,8,9'),
  ('Class 9:00-10:00, 11:00-12:00'),
  ('1234 * 5678 = 7006652'),
  ('Total: 12 + 34 = 46, then 56 + 78 = 134'),
  ('Room 204 • Floor 3 • Block 7'),
  ('@everyone, see you at 4'),
  ('Well done ⭐⭐⭐ 10/10')
) as v(b);

-- Still only flags: a flagged message is stored and announced as "New message" (M10, MC36).
select is((select count(*) from pg_trigger where tgname = 'created' and tgrelid = 'public.messages'::regclass)::text, '1', 'R9.1 the message trigger still runs the flag');

select * from finish();
rollback;
