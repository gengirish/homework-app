-- docs/rls-matrix.md section 7, "Transfer (D4)": M-transfer-01 to 43. API only: 06 and 27 (live channel), and the link part of 04,
-- 37 and 43. 07 and 24 were retired.
-- Cast: T1 = tA (teaches maths to section SA through the class), Riya = s1 (her maths goes to T2 = tNew; she also has a science
-- teacher, tSci), H1 = hw_pub (tA's homework for the class; s1's version 2 is submitted with marks saved, version 1 was returned),
-- another student = s2. First the variants that each start from the fixtures and are undone afterwards (t.after / t.afters);
-- then one story in order: transfer, check everybody, move the homework, check again, give her back, check again.
begin;
\ir helpers.sqlinc
select * from no_plan();

create function t.s_transfer(mo boolean default false, student text default 's1', to_t text default 'tNew') returns text language sql as $$
  select format($f$select t.step('adm', $x$select * from public.transfer_student(t.id(%L), t.id('math'), t.id(%L), %s)$x$)$f$, student, to_t, mo::text) $$;
create function t.s_move(to_sec text, roll int default 77, mo boolean default false) returns text language sql as $$
  select format($f$select t.step('adm', $x$select * from public.move_student(t.id('s1'), %s, %s, %s)$x$)$f$, case when to_sec is null then 'null' else 't.id(' || quote_literal(to_sec) || ')' end, coalesce(roll::text, 'null'), mo::text) $$;
create function t.s_end_direct() returns text language sql as $$
  select $f$select t.step('adm', $x$update public.teacher_assignments set ended_at = now() where teacher_id = t.id('tNew') and student_id = t.id('s1') and subject_id = t.id('math') and ended_at is null$x$)$f$ $$;
grant execute on all functions in schema t to public;

create function t.sci_for_tA() returns text language sql as $$
  select $f$insert into public.teacher_assignments (teacher_id, subject_id, class_id, section_id, created_by) values (t.id('tA'), t.id('sci'), t.id('class'), t.id('sa'), t.id('adm'))$f$ $$;
create function t.math_sb_for_tA() returns text language sql as $$
  select $f$insert into public.teacher_assignments (teacher_id, subject_id, class_id, section_id, created_by) values (t.id('tA'), t.id('math'), t.id('class'), t.id('sb'), t.id('adm'))$f$ $$;
grant execute on all functions in schema t to public;

-- ===== variants =================================================================================
-- M-transfer-30 in one assertion: a move in the same
-- transaction needs the constraint mode reset (t.after does it), and a real call always starts a fresh transaction.
select t.afters('M-transfer-30: a move to another section that T1 also teaches: the same conversation, still open (open / T1 reads its 4 messages / no closing entry)',
  t.math_sb_for_tA(), t.s_move('sb'),
  $$select (select (closed_at is null)::text from public.conversations where id = t.id('c_open')) || '/' ||
    t.run('tA', 'select 1 from public.messages where conversation_id = t.id(''c_open'')') || '/' ||
    (select count(*)::text from public.audit_log where entity_id = t.id('c_open')::text and action <> 'tap.fixture')$$, 'true/4/0');
-- M-transfer-31 and 32
select t.afters('M-transfer-31: in one transaction: end the section assignment, then add the class one: still open', null,
  $q$select t.step('adm', $x$do $y$ begin update public.teacher_assignments set ended_at = now() where id = t.id('a_tA'); insert into public.teacher_assignments (teacher_id, subject_id, class_id) values (t.id('tA'), t.id('math'), t.id('class')); end $y$$x$)$q$,
  $$select (closed_at is null)::text from public.conversations where id = t.id('c_open')$$, 'true');
select t.afters('M-transfer-31: in one transaction: add the class one, then end the section one: still open', null,
  $q$select t.step('adm', $x$do $y$ begin insert into public.teacher_assignments (teacher_id, subject_id, class_id) values (t.id('tA'), t.id('math'), t.id('class')); update public.teacher_assignments set ended_at = now() where id = t.id('a_tA'); end $y$$x$)$q$,
  $$select (closed_at is null)::text from public.conversations where id = t.id('c_open')$$, 'true');
select t.afters('M-transfer-32: in two transactions, adding first: still open', null,
  $q$select t.step('adm', $x$insert into public.teacher_assignments (teacher_id, subject_id, class_id) values (t.id('tA'), t.id('math'), t.id('class'))$x$),
           t.step('adm', $x$update public.teacher_assignments set ended_at = now() where id = t.id('a_tA')$x$)$q$,
  $$select (closed_at is null)::text from public.conversations where id = t.id('c_open')$$, 'true');
select t.afters('M-transfer-32: in two transactions, ending first: closed', null,
  $q$select t.step('adm', $x$update public.teacher_assignments set ended_at = now() where id = t.id('a_tA')$x$),
           t.step('adm', $x$insert into public.teacher_assignments (teacher_id, subject_id, class_id) values (t.id('tA'), t.id('math'), t.id('class'))$x$)$q$,
  $$select (closed_at is not null)::text from public.conversations where id = t.id('c_open')$$, 'true');
select t.afters('M-transfer-28: after the transfer the old conversation has closed_at set', null, t.s_transfer(),
  $$select (closed_at is not null)::text from public.conversations where id = t.id('c_open')$$, 'true');
select t.afters('M-transfer-28: ... and there is one audit entry for it', null, t.s_transfer(),
  $$select count(*)::text from public.audit_log where entity_id = t.id('c_open')::text and action <> 'tap.fixture'$$, '1');
select t.afters('M-transfer-29: if T1 also teaches her another subject the conversation stays open', t.sci_for_tA(), t.s_transfer(),
  $$select (closed_at is null)::text from public.conversations where id = t.id('c_open')$$, 'true');
select t.afters('M-transfer-29: ... and no closing entry was written', t.sci_for_tA(), t.s_transfer(),
  $$select count(*)::text from public.audit_log where entity_id = t.id('c_open')::text and action <> 'tap.fixture'$$, '0');
select t.after('M-transfer-12/AT: T1 who also teaches her science still reads her profile', t.sci_for_tA(), t.s_transfer(), 'tA', $$select 1 from public.profiles where id = t.id('s1')$$, '1');
select t.after('M-transfer-12/AT: ... and the chat with her', t.sci_for_tA(), t.s_transfer(), 'tA', $$select 1 from public.conversations where id = t.id('c_open')$$, '1');
select t.after('M-transfer-12/AT: ... but not her maths work', t.sci_for_tA(), t.s_transfer(), 'tA', $$select 1 from public.homework_recipients where student_id = t.id('s1') and homework_id = t.id('hw_pub')$$, '0');
-- M-transfer-26: move_student instead of a transfer
select t.after('M-transfer-26/OT: a teacher of the old section loses her after move_student: profile', null, t.s_move('sb'), 'tA', $$select 1 from public.profiles where id = t.id('s1')$$, '0');
select t.after('M-transfer-26/OT: ... class_members', null, t.s_move('sb'), 'tA', $$select 1 from public.class_members where student_id = t.id('s1')$$, '0');
select t.after('M-transfer-26/OT: ... her recipient rows', null, t.s_move('sb'), 'tA', $$select 1 from public.homework_recipients where student_id = t.id('s1')$$, '0');
select t.after('M-transfer-26/OT: ... her submissions', null, t.s_move('sb'), 'tA', $$select 1 from public.submissions where student_id = t.id('s1')$$, '0');
select t.after('M-transfer-26/OT: ... the chat', null, t.s_move('sb'), 'tA', $$select 1 from public.conversations where id = t.id('c_open')$$, '0');
select t.afters('M-transfer-26: ... and the chat is closed', null, t.s_move('sb'), $$select (closed_at is not null)::text from public.conversations where id = t.id('c_open')$$, 'true');
select t.after('M-transfer-26/AT: the teacher of the new section (tNone, maths) reads her profile', null, t.s_move('sb'), 'tNone', $$select 1 from public.profiles where id = t.id('s1')$$, '1');
select t.after('M-transfer-26: unless a current assignment covers her in the new section: a direct one keeps her profile for tA',
  $$insert into public.teacher_assignments (teacher_id, subject_id, student_id, created_by) values (t.id('tA'), t.id('math'), t.id('s1'), t.id('adm'))$$,
  t.s_move('sb'), 'tA', $$select 1 from public.profiles where id = t.id('s1')$$, '1');
-- M-transfer-33: a direct assignment inserted without a function
select t.afters('M-transfer-33: a direct maths assignment for T2 and Riya, inserted by the admin without a function: the conversation of T1 with her closes', null,
  $q$select t.step('adm', $x$insert into public.teacher_assignments (teacher_id, subject_id, student_id) values (t.id('tNew'), t.id('math'), t.id('s1'))$x$)$q$,
  $$select (closed_at is not null)::text from public.conversations where id = t.id('c_open')$$, 'true');
select t.afters('M-transfer-33: ... and T1''s chat with another student (s2) stays open', null,
  $q$select t.step('adm', $x$insert into public.teacher_assignments (teacher_id, subject_id, student_id) values (t.id('tNew'), t.id('math'), t.id('s1'))$x$)$q$,
  $$select (closed_at is null)::text from public.conversations where id = t.id('c_s2')$$, 'true');
-- M-transfer-34: the class assignment of T1 ends
select t.afters('M-transfer-34: T1''s class assignment ends: the chat with Riya closes', null,
  $q$select t.step('adm', $x$update public.teacher_assignments set ended_at = now() where id = t.id('a_tA')$x$)$q$,
  $$select (closed_at is not null)::text from public.conversations where id = t.id('c_open')$$, 'true');
select t.afters('M-transfer-34: ... and with every other student of that class (s2)', null,
  $q$select t.step('adm', $x$update public.teacher_assignments set ended_at = now() where id = t.id('a_tA')$x$)$q$,
  $$select (closed_at is not null)::text from public.conversations where id = t.id('c_s2')$$, 'true');
select t.afters('M-transfer-34: ... but the chat of another teacher with Riya (tSci) stays open', null,
  $q$select t.step('adm', $x$update public.teacher_assignments set ended_at = now() where id = t.id('a_tA')$x$)$q$,
  $$select (closed_at is null)::text from public.conversations where id = t.id('c_sci')$$, 'true');
select t.after('M-transfer-42/AT: T1 reads none of her own ended teacher_assignments rows (C36)', null,
  $q$select t.step('adm', $x$update public.teacher_assignments set ended_at = now() where id = t.id('a_tA')$x$)$q$, 'tA', $$select 1 from public.teacher_assignments where id = t.id('a_tA')$$, '0');
-- M-transfer-35: taken out of her section, then placed back
select t.afters('M-transfer-35: taken out of her section (null): closed at the first step', null, t.s_move(null, null),
  $$select (closed_at is not null)::text from public.conversations where id = t.id('c_open')$$, 'true');
select t.afters('M-transfer-35: ... and not reopened when she is placed back in SA', null, t.s_move(null, null) || ', ' || substr(t.s_move('sa', 78), 8),
  $$select (closed_at is not null)::text from public.conversations where id = t.id('c_open')$$, 'true');
select t.after('M-transfer-35/AT: ... and T1 reads no message of the old chat although she teaches her again', null, t.s_move(null, null) || ', ' || substr(t.s_move('sa', 78), 8), 'tA', $$select 1 from public.messages where conversation_id = t.id('c_open')$$, '0');
-- M-transfer-40: T1's assignment ends while Riya is suspended
select t.afters('M-transfer-40: the assignment ends while the student is suspended: the chat closes ...', $$update public.profiles set status = 'suspended' where id = t.id('s1')$$,
  $q$select t.step('adm', $x$update public.teacher_assignments set ended_at = now() where id = t.id('a_tA')$x$)$q$,
  $$select (closed_at is not null)::text from public.conversations where id = t.id('c_open')$$, 'true');
select t.afters('M-transfer-40: ... and making her active again doesn''t bring it back', $$update public.profiles set status = 'suspended' where id = t.id('s1')$$,
  $q$select t.step('adm', $x$update public.teacher_assignments set ended_at = now() where id = t.id('a_tA')$x$), t.setup($x$update public.profiles set status = 'active' where id = t.id('s1')$x$)::text$q$,
  $$select (closed_at is not null)::text from public.conversations where id = t.id('c_open')$$, 'true');
select t.afters('M-transfer-40: the same when the teacher is the one suspended: it closes', $$update public.profiles set status = 'suspended' where id = t.id('tA')$$,
  $q$select t.step('adm', $x$update public.teacher_assignments set ended_at = now() where id = t.id('a_tA')$x$)$q$,
  $$select (closed_at is not null)::text from public.conversations where id = t.id('c_open')$$, 'true');

-- ===== the story ===============================================================================
select t.setup($$insert into public.notifications (id, user_id, type, payload, dedupe_key) values (t.id('n_tA_sub'), t.id('tA'), 'submission_received', jsonb_build_object('submission_id', t.id('sub_s1_v2')), 'tap-tA-sub')$$);
select t.setup($$insert into public.homework (id, teacher_id, subject_id, title) values (t.id('hw_draft2'), t.id('tA'), t.id('math'), 'Tap draft 2')$$);
-- before the transfer: T1 reads everything of Riya's (the controls)
select t.x('M-transfer-01/AT: before: T1 reads Riya''s profile', 'tA', $$select 1 from public.profiles where id = t.id('s1')$$, '1');
select t.x('M-transfer-01/AT: before: her class_members row', 'tA', $$select 1 from public.class_members where student_id = t.id('s1') and ended_at is null$$, '1');
select t.x('M-transfer-01/AT: before: her two recipient rows', 'tA', $$select 1 from public.homework_recipients where student_id = t.id('s1')$$, '2');
select t.x('M-transfer-01/AT: before: her submitted versions', 'tA', $$select 1 from public.submissions where student_id = t.id('s1')$$, '2');
select t.x('M-transfer-01/AT: before: their files', 'tA', $$select 1 from public.submission_files where submission_id in (t.id('sub_s1_v1'), t.id('sub_s1_v2'))$$, '2');
select t.x('M-transfer-01/AT: before: their evaluations', 'tA', $$select 1 from public.evaluations where submission_id in (t.id('sub_s1_v1'), t.id('sub_s1_v2'))$$, '2');
select t.x('M-transfer-01/AT: before: the chat', 'tA', $$select 1 from public.conversations where id = t.id('c_open')$$, '1');
select t.x('M-transfer-23/AD: before: the admin reads all seven messages of the chat, hidden ones too', 'adm', $$select 1 from public.messages where conversation_id = t.id('c_open')$$, '7');

-- the transfer
select is(t.step('adm', $$select * from public.transfer_student(t.id('s1'), t.id('math'), t.id('tNew'), false)$$), '1', 'M-transfer-00: the admin transfers Riya''s maths from tA to tNew, without moving the homework');

-- T1 ---------------------------------------------------------------------------------------------
select t.x('M-transfer-01/AT: T1 reads no profile of Riya', 'tA', $$select 1 from public.profiles where id = t.id('s1')$$, '0');
select t.x('M-transfer-01/AT: ... no class_members row', 'tA', $$select 1 from public.class_members where student_id = t.id('s1')$$, '0');
select t.x('M-transfer-01/AT: ... no homework_recipients row', 'tA', $$select 1 from public.homework_recipients where student_id = t.id('s1')$$, '0');
select t.x('M-transfer-01/AT: ... no submissions row', 'tA', $$select 1 from public.submissions where student_id = t.id('s1')$$, '0');
select t.x('M-transfer-01/AT: ... no submission_files row', 'tA', $$select 1 from public.submission_files where submission_id in (t.id('sub_s1_v1'), t.id('sub_s1_v2'))$$, '0');
select t.x('M-transfer-01/AT: ... no evaluations row', 'tA', $$select 1 from public.evaluations where submission_id in (t.id('sub_s1_v1'), t.id('sub_s1_v2'))$$, '0');
select t.x('M-transfer-02/AT: H1 is still there for its author', 'tA', $$select 1 from public.homework where id = t.id('hw_pub')$$, '1');
select t.x('M-transfer-02/AT: the other students of the class are still there: recipients of H1 leave Riya out (s2, st_susp, st_temp remain)', 'tA', $$select 1 from public.homework_recipients where homework_id = t.id('hw_pub')$$, '3');
select t.x('M-transfer-02/AT: s2''s own recipient row is there', 'tA', $$select 1 from public.homework_recipients where homework_id = t.id('hw_pub') and student_id = t.id('s2')$$, '1');
select t.x('M-transfer-02/AT: the counts leave Riya out: s2''s evaluated version is the only submission of H1 she reads', 'tA', $$select 1 from public.submissions where homework_id = t.id('hw_pub')$$, '1');
select t.x('M-transfer-03/AT: save_evaluation on Riya''s work gives not_found', 'tA', $$select public.save_evaluation(t.id('sub_s1_v2'), 6, 'B', 'x')$$, 'E:P0001:not_found');
select t.x('M-transfer-03/AT: publish_evaluation gives not_found', 'tA', $$select public.publish_evaluation(t.id('sub_s1_v2'), 6, 'B', 'x')$$, 'E:P0001:not_found');
select t.x('M-transfer-03/AT: return_submission gives not_found', 'tA', $$select public.return_submission(t.id('sub_s1_v2'), 'redo', now() + interval '3 days')$$, 'E:P0001:not_found');
select t.x('M-transfer-04/AT: the row a link would depend on isn''t visible: her submitted file', 'tA', $$select 1 from public.submission_files where id = t.id('f_s1_v2')$$, '0');
select t.x('M-transfer-05/AT: T1 reads no conversation with her', 'tA', $$select 1 from public.conversations where id = t.id('c_open')$$, '0');
select t.x('M-transfer-05/AT: ... no message in it', 'tA', $$select 1 from public.messages where conversation_id = t.id('c_open')$$, '0');
select t.x('M-transfer-05/AT: ... and the insert of a message gives 42501', 'tA', $$insert into public.messages (id, conversation_id, body) values (gen_random_uuid(), t.id('c_open'), 'still there?')$$, 'E:42501');
select t.x('M-transfer-08/AT: targeting Riya in new homework gives 42501', 'tA', $$insert into public.homework_targets (homework_id, student_id) values (t.id('hw_draft2'), t.id('s1'))$$, 'E:42501');
select t.x('M-transfer-08/AT: adding her to a group gives 42501', 'tA', $$insert into public.group_members (group_id, student_id) values (t.id('g_tA2'), t.id('s1'))$$, 'E:42501');
select t.scn('M-transfer-09/AT: publishing to the class and to a group that still has her row: she isn''t a recipient (s2 is)', $$update public.homework set pdf_path = t.id('hw_draft') || '/' || t.id('pdf_draft') || '.pdf', pdf_size = 500 where id = t.id('hw_draft'); delete from public.homework_targets where id in (t.id('tg_d_s1'), t.id('tg_d_s6'))$$,
  'tA', $$select public.publish_homework(t.id('hw_draft'))$$,
  $$select (select count(*) from public.homework_recipients where homework_id = t.id('hw_draft') and student_id = t.id('s1'))::text || '/' || (select count(*) from public.homework_recipients where homework_id = t.id('hw_draft') and student_id = t.id('s2'))::text$$, '0/1');
select t.scn('M-transfer-10/AT: publishing a draft that targets her by name gives target_not_assigned', $$update public.homework set pdf_path = t.id('hw_draft') || '/' || t.id('pdf_draft') || '.pdf', pdf_size = 500 where id = t.id('hw_draft'); delete from public.homework_targets where id = t.id('tg_d_s6')$$,
  'tA', $$select public.publish_homework(t.id('hw_draft'))$$, null, 'E:P0001:target_not_assigned');
select t.scn('M-transfer-10/AT: ... and nothing is published', $$update public.homework set pdf_path = t.id('hw_draft') || '/' || t.id('pdf_draft') || '.pdf', pdf_size = 500 where id = t.id('hw_draft'); delete from public.homework_targets where id = t.id('tg_d_s6')$$,
  'tA', $q$do $d$ begin perform public.publish_homework(t.id('hw_draft')); exception when others then null; end $d$$q$,
  $$select (select status::text from public.homework where id = t.id('hw_draft')) || '/' || (select count(*) from public.homework_recipients where homework_id = t.id('hw_draft'))::text$$, 'draft/0');
select t.x('M-transfer-11/AT: the old notification about her is still there', 'tA', $$select 1 from public.notifications where id = t.id('n_tA_sub')$$, '1');
select t.x('M-transfer-11/AT: ... it holds an id only', 'tA', $$select 1 from public.notifications where id = t.id('n_tA_sub') and payload = jsonb_build_object('submission_id', t.id('sub_s1_v2'))$$, '1');
select t.x('M-transfer-11/AT: ... and the id leads to zero rows', 'tA', $$select 1 from public.submissions s join public.notifications n on n.payload->>'submission_id' = s.id::text where n.id = t.id('n_tA_sub')$$, '0');

-- T2 ---------------------------------------------------------------------------------------------
select t.x('M-transfer-13/AT: T2 reads Riya''s profile', 'tNew', $$select 1 from public.profiles where id = t.id('s1')$$, '1');
select t.x('M-transfer-13/AT: ... and her class_members row', 'tNew', $$select 1 from public.class_members where student_id = t.id('s1') and ended_at is null$$, '1');
select t.x('M-transfer-14/OT: homework not moved: T2 reads no H1 (hw_pub2 here, where she is responsible for nobody)', 'tNew', $$select 1 from public.homework where id = t.id('hw_pub2')$$, '0');
select t.x('M-transfer-14/OT: ... no recipient row of Riya', 'tNew', $$select 1 from public.homework_recipients where student_id = t.id('s1')$$, '0');
select t.x('M-transfer-14/OT: ... no submission of Riya', 'tNew', $$select 1 from public.submissions where student_id = t.id('s1')$$, '0');
select t.x('M-transfer-14/OT: ... no file of Riya', 'tNew', $$select 1 from public.submission_files where submission_id in (t.id('sub_s1_v1'), t.id('sub_s1_v2'))$$, '0');
select t.x('M-transfer-14/OT: ... no evaluation of Riya', 'tNew', $$select 1 from public.evaluations where submission_id in (t.id('sub_s1_v1'), t.id('sub_s1_v2'))$$, '0');
select t.x('M-transfer-14/AD: only the admin and Riya see them, and needs_teacher() lists her work (hw_pub)', 'adm', $$select 1 from public.needs_teacher() where homework_id = t.id('hw_pub') and student_id = t.id('s1')$$, '1');
select t.x('M-transfer-14/AD: ... and her other open homework (hw_pub2)', 'adm', $$select 1 from public.needs_teacher() where homework_id = t.id('hw_pub2') and student_id = t.id('s1')$$, '1');
select t.x('M-transfer-18/OT: T2 reads the conversation between T1 and Riya: zero rows', 'tNew', $$select 1 from public.conversations where id = t.id('c_open')$$, '0');
select t.x('M-transfer-18/OT: ... and its messages', 'tNew', $$select 1 from public.messages where conversation_id = t.id('c_open')$$, '0');

-- Riya -------------------------------------------------------------------------------------------
select t.x('M-transfer-19/OS: Riya reads no conversation with T1', 's1', $$select 1 from public.conversations where id = t.id('c_open')$$, '0');
select t.x('M-transfer-19/OS: ... and no message in it', 's1', $$select 1 from public.messages where conversation_id = t.id('c_open')$$, '0');
select t.x('M-transfer-19/OS: ... and the insert of a message gives 42501', 's1', $$insert into public.messages (id, conversation_id, body) values (gen_random_uuid(), t.id('c_open'), 'hello?')$$, 'E:42501');
select t.x('M-transfer-22/OS: Riya reads T1''s profile: zero rows', 's1', $$select 1 from public.profiles where id = t.id('tA')$$, '0');
select t.x('M-transfer-41/OS: open_conversation(T1) gives not_found', 's1', $$select public.open_conversation(t.id('tA'))$$, 'E:P0001:not_found');
select t.x('M-transfer-21/OS: Riya still reads H1 and her own work: H1', 's1', $$select 1 from public.homework where id = t.id('hw_pub')$$, '1');
select t.x('M-transfer-21/OS: ... her three versions of the two homeworks', 's1', $$select 1 from public.submissions where student_id = t.id('s1')$$, '3');
select t.xe('M-transfer-21/OS: ... she can start (it returns her draft) and nothing about the deadline moves', 's1', $$select public.start_submission(t.id('hw_pub2'))$$,
  null, $$select md5(string_agg(due_at::text, ',' order by homework_id)) from public.homework_recipients where student_id = t.id('s1')$$, '1|same');
select t.x('M-transfer-21/OS: ... she can ask to add a file to the draft', 's1', $$select * from public.prepare_upload('submission_file', t.id('sub_s1_d'), 'application/pdf', 1000)$$, '1');
select t.putobj('submission-files', t.id('hw_pub2') || '/' || t.id('s1') || '/1/' || t.id('o_d2') || '.png', 500, 0);
select t.xe('M-transfer-21/OS: ... and submit it, with the same deadline', 's1', $$select * from public.submit_submission(t.id('sub_s1_d'))$$,
  $$select (status::text || ',' || (due_at = (select due_at from public.homework_recipients where homework_id = t.id('hw_pub2') and student_id = t.id('s1')))::text) from public.submissions where id = t.id('sub_s1_d')$$, null, '1|submitted,true');
select t.step('s1', $$select public.open_conversation(t.id('tNew'))$$);
select t.x('M-transfer-20/OS: open_conversation(T2) gave a new conversation', 's1', $$select 1 from public.conversations where teacher_id = t.id('tNew') and student_id = t.id('s1') and closed_at is null$$, '1');
select t.x('M-transfer-20/OS: ... with no earlier messages', 's1', $$select 1 from public.messages m join public.conversations c on c.id = m.conversation_id where c.teacher_id = t.id('tNew') and c.student_id = t.id('s1')$$, '0');
select t.x('M-transfer-20/OS: ... and it is not the old one', 's1', $$select 1 from public.conversations where teacher_id = t.id('tNew') and student_id = t.id('s1') and id = t.id('c_open')$$, '0');

-- the admin ------------------------------------------------------------------------------------------
select t.x('M-transfer-23/AD: the admin reads the closed conversation', 'adm', $$select 1 from public.conversations where id = t.id('c_open') and closed_at is not null$$, '1');
select t.x('M-transfer-23/AD: ... all seven of its messages', 'adm', $$select 1 from public.messages where conversation_id = t.id('c_open')$$, '7');
select t.x('M-transfer-23/AD: ... and every version of the work', 'adm', $$select 1 from public.submissions where student_id = t.id('s1')$$, '3');

-- the homework is moved to T2 ----------------------------------------------------------------------
select is(t.step('adm', $$select public.reassign_homework(t.id('hw_pub'), array[t.id('s1')], t.id('tNew'))$$), '1', 'M-transfer-15: the admin moves Riya''s H1 work to T2');
select t.x('M-transfer-15/AT: T2 reads H1', 'tNew', $$select 1 from public.homework where id = t.id('hw_pub')$$, '1');
select t.x('M-transfer-15/AT: ... the recipient rows of Riya and of s6 only', 'tNew', $$select 1 from public.homework_recipients where homework_id = t.id('hw_pub')$$, '2');
select t.x('M-transfer-15/AT: ... Riya''s two versions', 'tNew', $$select 1 from public.submissions where student_id = t.id('s1')$$, '2');
select t.x('M-transfer-15/AT: ... their files', 'tNew', $$select 1 from public.submission_files where submission_id in (t.id('sub_s1_v1'), t.id('sub_s1_v2'))$$, '2');
select t.x('M-transfer-15/AT: ... and T1''s saved marks', 'tNew', $$select 1 from public.evaluations where id = t.id('ev_s1_v2') and marks = 7$$, '1');
select t.x('M-transfer-15/AT: ... but no other student''s (s2)', 'tNew', $$select 1 from public.submissions where student_id = t.id('s2')$$, '0');
select t.scn('M-transfer-16/AT: T2 evaluates Riya''s submitted work', null, 'tNew', $$select public.save_evaluation(t.id('sub_s1_v2'), 6, 'B', 'x')$$, null, '1');
select t.scn('M-transfer-16/AT: ... publishes it', null, 'tNew', $$select public.publish_evaluation(t.id('sub_s1_v2'), 6, 'B', 'x')$$, null, '1');
select t.scn('M-transfer-16/AT: ... or returns it', null, 'tNew', $$select public.return_submission(t.id('sub_s1_v2'), 'redo', now() + interval '3 days')$$, null, '1');
select t.z('M-transfer-17/AT: T2 edits H1: zero rows changed', 'tNew', $$update public.homework set title = 'changed' where id = t.id('hw_pub')$$, t.snap('public.homework'));
select t.x('M-transfer-17/AT: ... and prepare_upload for its PDF gives not_found', 'tNew', $$select * from public.prepare_upload('homework_pdf', t.id('hw_pub'), 'application/pdf', 1000)$$, 'E:P0001:not_found');
select t.x('M-transfer-15/AT: T1 still reads none of it', 'tA', $$select 1 from public.homework_recipients where student_id = t.id('s1')$$, '0');

-- Riya is given back to T1 ----------------------------------------------------------------------------
select is(t.step('adm', $$update public.teacher_assignments set ended_at = now() where teacher_id = t.id('tNew') and student_id = t.id('s1') and subject_id = t.id('math') and ended_at is null$$), '1',
  'M-transfer-39: the admin ends T2''s direct assignment, so she goes back to the class teacher T1');
select t.x('M-transfer-39/AT: T1 is paired with her again: her profile', 'tA', $$select 1 from public.profiles where id = t.id('s1')$$, '1');
select t.x('M-transfer-39/AT: T2''s conversation with her has closed', 'adm', $$select 1 from public.conversations where teacher_id = t.id('tNew') and student_id = t.id('s1') and closed_at is not null$$, '1');
select t.x('M-transfer-25/AT: T1 reads Riya''s H1 work again only if it was never moved: it was moved, so no recipient row yet', 'tA', $$select 1 from public.homework_recipients where student_id = t.id('s1') and homework_id = t.id('hw_pub')$$, '0');
select t.x('M-transfer-25/AT: ... and no submission yet', 'tA', $$select 1 from public.submissions where homework_id = t.id('hw_pub') and student_id = t.id('s1')$$, '0');
select t.x('M-transfer-25/AT: ... T2 doesn''t read it either: she no longer teaches Riya', 'tNew', $$select 1 from public.homework_recipients where student_id = t.id('s1') and homework_id = t.id('hw_pub')$$, '0');
select t.x('M-transfer-25/AT: ... but the other homework that was never moved (hw_pub2) is T1''s again', 'tA', $$select 1 from public.homework_recipients where student_id = t.id('s1') and homework_id = t.id('hw_pub2')$$, '1');
select is(t.step('adm', $$select public.reassign_homework(t.id('hw_pub'), array[t.id('s1')], t.id('tA'))$$), '1', 'M-transfer-25: the admin moves the work back to T1');
select t.x('M-transfer-25/AT: now T1 reads Riya''s H1 work again', 'tA', $$select 1 from public.homework_recipients where student_id = t.id('s1') and homework_id = t.id('hw_pub')$$, '1');
select t.x('M-transfer-36/AT: T1 and Riya paired again: open_conversation gives a new id', 'tA', $$select 1 where public.open_conversation(t.id('s1')) <> t.id('c_open')$$, '1');
select t.step('tA', $$select public.open_conversation(t.id('s1'))$$);
select t.x('M-transfer-36/AT: ... with no messages', 'tA', $$select 1 from public.messages m join public.conversations c on c.id = m.conversation_id where c.teacher_id = t.id('tA') and c.student_id = t.id('s1') and c.closed_at is null$$, '0');
select t.x('M-transfer-36/AT: ... and a second call returns the same new id', 'tA',
  $$select 1 where public.open_conversation(t.id('s1')) = (select id from public.conversations where teacher_id = t.id('tA') and student_id = t.id('s1') and closed_at is null)$$, '1');
select t.x('M-transfer-37/AT: the closed conversation''s id: select gives zero rows', 'tA', $$select 1 from public.conversations where id = t.id('c_open')$$, '0');
select t.x('M-transfer-37/AT: ... its messages', 'tA', $$select 1 from public.messages where conversation_id = t.id('c_open')$$, '0');
select t.x('M-transfer-37/AT: ... an insert in it gives 42501', 'tA', $$insert into public.messages (id, conversation_id, body) values (gen_random_uuid(), t.id('c_open'), 'again')$$, 'E:42501');
select t.x('M-transfer-37/AT: ... removed_messages gives not_found', 'tA', $$select * from public.removed_messages(t.id('c_open'))$$, 'E:P0001:not_found');
select t.x('M-transfer-37/AT: ... my_flagged_messages gives not_found', 'tA', $$select * from public.my_flagged_messages(t.id('c_open'))$$, 'E:P0001:not_found');
select t.x('M-transfer-37/OS: the student: select gives zero rows', 's1', $$select 1 from public.conversations where id = t.id('c_open')$$, '0');
select t.x('M-transfer-37/OS: ... an insert gives 42501', 's1', $$insert into public.messages (id, conversation_id, body) values (gen_random_uuid(), t.id('c_open'), 'again')$$, 'E:42501');
select t.x('M-transfer-37/OS: ... removed_messages gives not_found', 's1', $$select * from public.removed_messages(t.id('c_open'))$$, 'E:P0001:not_found');
select t.x('M-transfer-37/OS: ... my_flagged_messages gives not_found', 's1', $$select * from public.my_flagged_messages(t.id('c_open'))$$, 'E:P0001:not_found');
select t.x('M-transfer-38/AD: the old chat stays with the admin, with its messages', 'adm', $$select 1 from public.messages where conversation_id = t.id('c_open')$$, '7');
select t.x('M-transfer-43/AD: the admin hides a message in the closed conversation: allowed', 'adm', $$select public.hide_message(t.id('m1'), 'tap')$$, '1');
-- M-transfer-25 when the work was never moved: transfer, give back, T1 reads it at once (a fresh scenario)
select t.after('M-transfer-25/AT: if the homework was never moved, T1 reads Riya''s H1 work again as soon as she is given back', null,
  t.s_transfer() || ', ' || substr(t.s_end_direct(), 8), 'tA', $$select 1 from public.homework_recipients where student_id = t.id('s1') and homework_id = t.id('hw_pub')$$, '1');
select t.afters('M-transfer-39: in a fresh run: T2''s conversation (opened by Riya) closes when the direct assignment ends (the story already left one closed: two)', $$select 1$$,
  t.s_transfer() || ', ' || substr($f$select t.step('s1', $x$select public.open_conversation(t.id('tNew'))$x$)$f$, 8) || ', ' || substr(t.s_end_direct(), 8),
  $$select (select count(*) from public.conversations where teacher_id = t.id('tNew') and student_id = t.id('s1') and closed_at is not null)::text$$, '2');
select t.after('M-transfer-38/AT: "undone a minute later": the same, an empty new chat for T1 and Riya', null,
  t.s_transfer() || ', ' || substr(t.s_end_direct(), 8) || ', ' || substr($f$select t.step('tA', $x$select public.open_conversation(t.id('s1'))$x$)$f$, 8), 'tA',
  $$select 1 from public.messages m join public.conversations c on c.id = m.conversation_id where c.teacher_id = t.id('tA') and c.student_id = t.id('s1') and c.closed_at is null$$, '0');

select * from finish();
rollback;
