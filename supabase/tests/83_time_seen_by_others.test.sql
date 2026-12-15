-- docs/rls-matrix.md section 7: "A suspended student: what others see" (M-seen-suspended-01 to 12), "A deactivated student" (M-seen-deactivated-01 to 12)
-- and "A suspended or deactivated teacher: what students see" (M-seen-teacher-01 to 07).
-- Not built yet: M-seen-suspended-07 and the alert half of M-seen-deactivated-08. Reminders are in 84.
-- API only (listed, not tested here): M-seen-suspended-11, M-seen-teacher-06 (the live channel parts; the events are tested in 76).
begin;
\ir helpers.sqlinc
select * from no_plan();

-- the student's draft becomes submitted work with a saved evaluation of tA
create function t.work_of(sub text) returns text language sql as $$
  select format($f$update public.submissions set status = 'submitted', submitted_at = now() - interval '1 hour' where id = t.id(%L);
    insert into public.evaluations (submission_id, teacher_id, marks, grade, feedback) values (t.id(%L), t.id('tA'), 5, 'C', 'x')$f$, sub, sub) $$;
create function t.ready_hw() returns text language sql as $$
  select $f$update public.homework set pdf_path = t.id('hw_draft') || '/' || t.id('pdf_draft') || '.pdf', pdf_size = 500 where id = t.id('hw_draft'); delete from public.homework_targets where homework_id = t.id('hw_draft')$f$ $$;
grant execute on all functions in schema t to public;

-- ===== A suspended student (st_susp) =================================================================
select t.x('M-seen-suspended-01/AT: the teacher selects the profile; status shows suspended', 'tA', $$select 1 from public.profiles where id = t.id('st_susp') and status = 'suspended'$$, '1');
select t.x('M-seen-suspended-01/AT: ... her class_members row', 'tA', $$select 1 from public.class_members where student_id = t.id('st_susp') and ended_at is null$$, '1');
select t.after('M-seen-suspended-02/AT: the responsible teacher selects her submitted work', t.work_of('sub_susp'), t.steps('setup', 'select 1'), 'tA', $$select 1 from public.submissions where id = t.id('sub_susp')$$, '1');
select t.after('M-seen-suspended-02/AT: ... its files', t.work_of('sub_susp'), t.steps('setup', 'select 1'), 'tA', $$select 1 from public.submission_files where submission_id = t.id('sub_susp')$$, '1');
select t.after('M-seen-suspended-02/AT: ... and its evaluation', t.work_of('sub_susp'), t.steps('setup', 'select 1'), 'tA', $$select 1 from public.evaluations where submission_id = t.id('sub_susp')$$, '1');
select t.after('M-seen-suspended-03/AT: saves an evaluation', t.work_of('sub_susp'), t.steps('setup', 'select 1'), 'tA', $$select public.save_evaluation(t.id('sub_susp'), 6, 'B', 'y')$$, '1');
select t.after('M-seen-suspended-03/AT: publishes it', t.work_of('sub_susp'), t.steps('setup', 'select 1'), 'tA', $$select public.publish_evaluation(t.id('sub_susp'), 6, 'B', 'y')$$, '1');
select t.after('M-seen-suspended-03/AT: returns it', t.work_of('sub_susp'), t.steps('setup', 'select 1'), 'tA', $$select public.return_submission(t.id('sub_susp'), 'redo', now() + interval '3 days')$$, '1');
select t.after('M-seen-suspended-03/AT: corrects it after publishing', t.work_of('sub_susp'), t.steps('tA', $$select public.publish_evaluation(t.id('sub_susp'), 6, 'B', 'y')$$), 'tA', $$select public.publish_evaluation(t.id('sub_susp'), 7, 'A', 'z')$$, '1');
select t.x('M-seen-suspended-04/AT: the teacher reads the chat', 'tA', $$select 1 from public.conversations where id = t.id('c_su_stsusp')$$, '1');
select t.xe('M-seen-suspended-04/AT: ... and sends a message, which is stored', 'tA', $$insert into public.messages (id, conversation_id, body) values (gen_random_uuid(), t.id('c_su_stsusp'), 'hi')$$,
  $$select count(*)::text from public.messages where conversation_id = t.id('c_su_stsusp') and body = 'hi'$$, null, '1|1');
select t.x('M-seen-suspended-05/AT: adds her to a group', 'tA', $$insert into public.group_members (group_id, student_id) values (t.id('g_tA2'), t.id('st_susp'))$$, '1');
select t.x('M-seen-suspended-05/AT: ... or targets her by name', 'tA', $$insert into public.homework_targets (homework_id, student_id) values (t.id('hw_draft'), t.id('st_susp'))$$, '1');
select t.afters('M-seen-suspended-06/AT: publishing by class: she gets no recipient row', t.ready_hw() || $$; insert into public.homework_targets (homework_id, class_id, section_id) values (t.id('hw_draft'), t.id('class'), t.id('sa'))$$,
  t.steps('tA', $$select public.publish_homework(t.id('hw_draft'))$$), $$select count(*)::text from public.homework_recipients where homework_id = t.id('hw_draft') and student_id = t.id('st_susp')$$, '0');
select t.afters('M-seen-suspended-06/AT: publishing by name when nobody else is targeted: no_recipients', t.ready_hw() || $$; insert into public.homework_targets (homework_id, student_id) values (t.id('hw_draft'), t.id('st_susp'))$$,
  t.steps('setup', 'select 1'), $q$select t.run('tA', $$select public.publish_homework(t.id('hw_draft'))$$)$q$, 'E:P0001:no_recipients');
select t.afters('M-seen-suspended-06/AT: publishing by group (a group of only her): no_recipients', t.ready_hw() || $$; insert into public.group_members (group_id, student_id) values (t.id('g_tA2'), t.id('st_susp')); insert into public.homework_targets (homework_id, group_id) values (t.id('hw_draft'), t.id('g_tA2'))$$,
  t.steps('setup', 'select 1'), $q$select t.run('tA', $$select public.publish_homework(t.id('hw_draft'))$$)$q$, 'E:P0001:no_recipients');
select t.x('M-seen-suspended-09/XS: another student selects anything about her: profile', 's2', $$select 1 from public.profiles where id = t.id('st_susp')$$, '0');
select t.x('M-seen-suspended-09/XS: ... class_members', 's2', $$select 1 from public.class_members where student_id = t.id('st_susp')$$, '0');
select t.x('M-seen-suspended-09/XS: ... recipients', 's2', $$select 1 from public.homework_recipients where student_id = t.id('st_susp')$$, '0');
select t.x('M-seen-suspended-09/XS: ... conversations', 's2', $$select 1 from public.conversations where student_id = t.id('st_susp')$$, '0');
select t.after('M-seen-suspended-09/XS: ... submissions', t.work_of('sub_susp'), t.steps('setup', 'select 1'), 's2', $$select 1 from public.submissions where student_id = t.id('st_susp')$$, '0');
select t.x('M-seen-suspended-10/AD: the admin selects her profile', 'adm', $$select 1 from public.profiles where id = t.id('st_susp')$$, '1');
select t.x('M-seen-suspended-10/AD: ... recipients, conversation and draft', 'adm', $$select 1 from public.homework_recipients where student_id = t.id('st_susp')$$, '1');
select t.x('M-seen-suspended-10/AD: ... the conversation', 'adm', $$select 1 from public.conversations where student_id = t.id('st_susp')$$, '1');
select t.x('M-seen-suspended-10/AD: ... the draft', 'adm', $$select 1 from public.submissions where student_id = t.id('st_susp')$$, '1');
select t.x('M-seen-suspended-12/AD: the conversation is open (closed_at is null)', 'adm', $$select 1 from public.conversations where id = t.id('c_su_stsusp') and closed_at is null$$, '1');
select t.afters('M-seen-suspended-12/AD: ... also right after the suspension of a student who was active (s1: c_open stays open)', null, t.steps('adm', $$select public.set_user_status(t.id('s1'), 'suspended', 'x')$$),
  $$select (closed_at is null)::text from public.conversations where id = t.id('c_open')$$, 'true');

-- ===== A deactivated student (st_deact) ==============================================================
select t.setup($$insert into public.group_members (group_id, student_id) values (t.id('g_tA'), t.id('st_deact'))$$);
select t.x('M-seen-deactivated-01/AT: the former teacher selects the profile: zero rows', 'tA', $$select 1 from public.profiles where id = t.id('st_deact')$$, '0');
select t.x('M-seen-deactivated-01/AT: ... class_members', 'tA', $$select 1 from public.class_members where student_id = t.id('st_deact')$$, '0');
select t.x('M-seen-deactivated-01/AT: ... group_members', 'tA', $$select 1 from public.group_members where student_id = t.id('st_deact')$$, '0');
select t.x('M-seen-deactivated-01/AT: ... homework_recipients', 'tA', $$select 1 from public.homework_recipients where student_id = t.id('st_deact')$$, '0');
select t.after('M-seen-deactivated-02/AT: her submitted work: zero rows', t.work_of('sub_deact'), t.steps('setup', 'select 1'), 'tA', $$select 1 from public.submissions where id = t.id('sub_deact')$$, '0');
select t.after('M-seen-deactivated-02/AT: ... its files', t.work_of('sub_deact'), t.steps('setup', 'select 1'), 'tA', $$select 1 from public.submission_files where submission_id = t.id('sub_deact')$$, '0');
select t.after('M-seen-deactivated-02/AT: ... its evaluations', t.work_of('sub_deact'), t.steps('setup', 'select 1'), 'tA', $$select 1 from public.evaluations where submission_id = t.id('sub_deact')$$, '0');
select t.after('M-seen-deactivated-03/AT: save_evaluation: not_found', t.work_of('sub_deact'), t.steps('setup', 'select 1'), 'tA', $$select public.save_evaluation(t.id('sub_deact'), 6, 'B', 'y')$$, 'E:P0001:not_found');
select t.after('M-seen-deactivated-03/AT: publish_evaluation: not_found', t.work_of('sub_deact'), t.steps('setup', 'select 1'), 'tA', $$select public.publish_evaluation(t.id('sub_deact'), 6, 'B', 'y')$$, 'E:P0001:not_found');
select t.after('M-seen-deactivated-03/AT: return_submission: not_found', t.work_of('sub_deact'), t.steps('setup', 'select 1'), 'tA', $$select public.return_submission(t.id('sub_deact'), 'redo', now() + interval '3 days')$$, 'E:P0001:not_found');
select t.x('M-seen-deactivated-04/AT: the conversation: zero rows', 'tA', $$select 1 from public.conversations where id = t.id('c_su_stdeact')$$, '0');
select t.x('M-seen-deactivated-04/AT: ... messages', 'tA', $$select 1 from public.messages where conversation_id = t.id('c_su_stdeact')$$, '0');
select t.x('M-seen-deactivated-04/AT: ... inserting a message: 42501', 'tA', $$insert into public.messages (id, conversation_id, body) values (gen_random_uuid(), t.id('c_su_stdeact'), 'hi')$$, 'E:42501');
select t.x('M-seen-deactivated-05/AT: adds her to a group: 42501', 'tA', $$insert into public.group_members (group_id, student_id) values (t.id('g_tA2'), t.id('st_deact'))$$, 'E:42501');
select t.x('M-seen-deactivated-05/AT: ... targets her by name: 42501', 'tA', $$insert into public.homework_targets (homework_id, student_id) values (t.id('hw_draft'), t.id('st_deact'))$$, 'E:42501');
select t.afters('M-seen-deactivated-06/AT: publishing a draft that targets her by name: target_not_assigned', t.ready_hw() || $$; insert into public.homework_targets (homework_id, student_id) values (t.id('hw_draft'), t.id('st_deact')), (t.id('hw_draft'), t.id('s2'))$$,
  t.steps('setup', 'select 1'), $q$select t.run('tA', $$select public.publish_homework(t.id('hw_draft'))$$)$q$, 'E:P0001:target_not_assigned');
select t.x('M-seen-deactivated-07/AT: the author selects the homework: it is there', 'tA', $$select 1 from public.homework where id = t.id('hw_pub')$$, '1');
select t.x('M-seen-deactivated-07/AT: ... and the counts leave her out (4 recipients: s1, s2, the suspended and the temporary-password student)', 'tA', $$select 1 from public.homework_recipients where homework_id = t.id('hw_pub')$$, '4');
select t.x('M-seen-deactivated-09/AD: the admin selects everything about her: profile', 'adm', $$select 1 from public.profiles where id = t.id('st_deact')$$, '1');
select t.after('M-seen-deactivated-09/AD: ... work', t.work_of('sub_deact'), t.steps('setup', 'select 1'), 'adm', $$select 1 from public.submissions where student_id = t.id('st_deact')$$, '1');
select t.x('M-seen-deactivated-09/AD: ... recipients, class_members, conversation, groups: nothing was deleted', 'adm', $$select 1 from public.homework_recipients where student_id = t.id('st_deact')$$, '1');
select t.x('M-seen-deactivated-09/AD: ... class_members', 'adm', $$select 1 from public.class_members where student_id = t.id('st_deact') and ended_at is null$$, '1');
select t.x('M-seen-deactivated-09/AD: ... the conversation', 'adm', $$select 1 from public.conversations where student_id = t.id('st_deact')$$, '1');
select t.x('M-seen-deactivated-09/AD: ... the group row', 'adm', $$select 1 from public.group_members where student_id = t.id('st_deact')$$, '1');
select t.after('M-seen-deactivated-10/AT: made active again: the profile is back', $$update public.profiles set status = 'active' where id = t.id('st_deact')$$, t.steps('setup', 'select 1'), 'tA', $$select 1 from public.profiles where id = t.id('st_deact')$$, '1');
select t.after('M-seen-deactivated-10/AT: ... her recipient row and group row', $$update public.profiles set status = 'active' where id = t.id('st_deact')$$, t.steps('setup', 'select 1'), 'tA', $$select 1 from public.homework_recipients where student_id = t.id('st_deact')$$, '1');
select t.after('M-seen-deactivated-10/AT: ... the same conversation', $$update public.profiles set status = 'active' where id = t.id('st_deact')$$, t.steps('setup', 'select 1'), 'tA', $$select 1 from public.conversations where id = t.id('c_su_stdeact')$$, '1');
select t.after('M-seen-deactivated-10/AT: ... and her work, with the same teacher', $$update public.profiles set status = 'active' where id = t.id('st_deact')$$ || ';' || t.work_of('sub_deact'), t.steps('setup', 'select 1'), 'tA', $$select 1 from public.submissions where id = t.id('sub_deact')$$, '1');
select t.after('M-seen-deactivated-10/OS: the student herself again reads her homework', $$update public.profiles set status = 'active' where id = t.id('st_deact')$$, t.steps('setup', 'select 1'), 'st_deact', $$select 1 from public.homework where id = t.id('hw_pub')$$, '1');
select t.x('M-seen-deactivated-11/AD: the conversation is not closed (closed_at is null)', 'adm', $$select 1 from public.conversations where id = t.id('c_su_stdeact') and closed_at is null$$, '1');
select t.x('M-seen-deactivated-11/AT: ... but the teacher can''t read it', 'tA', $$select 1 from public.conversations where id = t.id('c_su_stdeact')$$, '0');
select t.x('M-seen-deactivated-11/SU: ... nor the student', 'st_deact', $$select 1 from public.conversations where id = t.id('c_su_stdeact')$$, '0');
select t.afters('M-seen-deactivated-12/AD: needs_teacher() doesn''t list her (while it lists an active student, s1, in the same state)',
  $$update public.teacher_assignments set ended_at = now() where section_id = t.id('sa') and ended_at is null$$ || ';' || t.work_of('sub_deact'),
  t.steps('setup', 'select 1'),
  t.cat(t.R('adm', $$select 1 from public.needs_teacher() where student_id = t.id('st_deact')$$), t.R('adm', $$select 1 from public.needs_teacher() where student_id = t.id('s1')$$)), '0|3');

-- ===== A suspended or deactivated teacher (t_susp, t_deact) ============================================
select t.x('M-seen-teacher-01/XS: the student selects the profile of a suspended teacher: zero rows', 's2', $$select 1 from public.profiles where id = t.id('t_susp')$$, '0');
select t.x('M-seen-teacher-01/XS: ... a deactivated teacher', 's2', $$select 1 from public.profiles where id = t.id('t_deact')$$, '0');
select t.x('M-seen-teacher-01/XS: ... the control: an active teacher of hers (tA) is readable', 's2', $$select 1 from public.profiles where id = t.id('tA')$$, '1');
select t.x('M-seen-teacher-02/XS: the conversation with a suspended teacher: zero rows', 's2', $$select 1 from public.conversations where id = t.id('c_su_tsusp')$$, '0');
select t.x('M-seen-teacher-02/XS: ... messages', 's2', $$select 1 from public.messages where conversation_id = t.id('c_su_tsusp')$$, '0');
select t.x('M-seen-teacher-02/XS: ... inserting a message: 42501', 's2', $$insert into public.messages (id, conversation_id, body) values (gen_random_uuid(), t.id('c_su_tsusp'), 'hi')$$, 'E:42501');
select t.x('M-seen-teacher-02/XS: ... a deactivated teacher: zero rows', 's2', $$select 1 from public.conversations where id = t.id('c_su_tdeact')$$, '0');
select t.x('M-seen-teacher-02/XS: ... and inserting a message: 42501', 's2', $$insert into public.messages (id, conversation_id, body) values (gen_random_uuid(), t.id('c_su_tdeact'), 'hi')$$, 'E:42501');

-- homework of the suspended teacher, with a published result
create function t.hw_of_susp() returns text language sql as $$
  select $f$insert into public.homework (id, teacher_id, subject_id, title, instructions, pdf_path, pdf_size, deadline, max_marks, status, published_at)
      values (t.id('hw_ts'), t.id('t_susp'), t.id('math'), 'Tap by suspended', 'x', t.id('hw_ts') || '/' || t.id('pdf_ts') || '.pdf', 1000, now() + interval '7 days', 10, 'published', now() - interval '1 day');
    insert into public.homework_recipients (homework_id, student_id, teacher_id, due_at) values (t.id('hw_ts'), t.id('s2'), t.id('t_susp'), now() + interval '7 days');
    insert into public.submissions (id, homework_id, student_id, version, status, due_at, submitted_at, is_late) values (t.id('sub_ts'), t.id('hw_ts'), t.id('s2'), 1, 'evaluated', now() + interval '7 days', now() - interval '2 hours', false);
    insert into public.submission_files (submission_id, position, path, mime, size) values (t.id('sub_ts'), 1, t.id('hw_ts') || '/' || t.id('s2') || '/1/' || t.id('o_ts') || '.pdf', 'application/pdf', 500);
    insert into public.evaluations (submission_id, teacher_id, marks, grade, feedback, published_at) values (t.id('sub_ts'), t.id('t_susp'), 8, 'A', 'ok', now() - interval '1 hour')$f$ $$;
grant execute on all functions in schema t to public;
select t.after('M-seen-teacher-03/XS: the student opens the homework of a suspended teacher', t.hw_of_susp(), t.steps('setup', 'select 1'), 's2', $$select 1 from public.homework where id = t.id('hw_ts')$$, '1');
select t.after('M-seen-teacher-03/XS: ... reads her recipient row', t.hw_of_susp(), t.steps('setup', 'select 1'), 's2', $$select 1 from public.homework_recipients where homework_id = t.id('hw_ts')$$, '1');
select t.after('M-seen-teacher-03/XS: ... and reads the published result', t.hw_of_susp(), t.steps('setup', 'select 1'), 's2', $$select 1 from public.evaluations where submission_id = t.id('sub_ts')$$, '1');
select t.after('M-seen-teacher-03/XS: ... and her submitted version and files', t.hw_of_susp(), t.steps('setup', 'select 1'), 's2', $$select 1 from public.submission_files where submission_id = t.id('sub_ts')$$, '1');
select t.after('M-seen-teacher-03/XS: ... and starts a draft on another homework of that teacher', t.hw_of_susp() || $$; delete from public.submissions where id = t.id('sub_ts')$$, t.steps('setup', 'select 1'), 's2', $$select public.start_submission(t.id('hw_ts'))$$, '1');
select t.setup($$insert into storage.objects (id, bucket_id, name, metadata) values (t.id('obj:o_ts'), 'submission-files', t.id('hw_ts') || '/' || t.id('s2') || '/1/' || t.id('o_ts') || '.pdf', '{"size": 500}')$$);
select t.afters('M-seen-teacher-04/XS: ... after the student submits, the suspended teacher has no notification',
  t.hw_of_susp() || $$; update public.submissions set status = 'draft', submitted_at = null where id = t.id('sub_ts'); delete from public.evaluations where submission_id = t.id('sub_ts')$$,
  t.steps('s2', $$select * from public.submit_submission(t.id('sub_ts'))$$),
  $$select count(*)::text from public.notifications where user_id = t.id('t_susp') and type = 'submission_received' and payload->>'submission_id' = t.id('sub_ts')::text$$, '0');
select t.afters('M-seen-teacher-04/XS: ... and needs_teacher() lists the work',
  t.hw_of_susp() || $$; update public.submissions set status = 'draft', submitted_at = null where id = t.id('sub_ts'); delete from public.evaluations where submission_id = t.id('sub_ts')$$,
  t.steps('s2', $$select * from public.submit_submission(t.id('sub_ts'))$$),
  t.cat(t.R('adm', $$select 1 from public.needs_teacher() where student_id = t.id('s2') and homework_id = t.id('hw_ts')$$)), '1');
select t.after('M-seen-teacher-05/OT: a class teacher of the same subject (tB): the suspended teacher has a direct assignment to the student: tB still reads zero rows (profile)',
  $$insert into public.teacher_assignments (teacher_id, subject_id, student_id, created_by) values (t.id('t_susp'), t.id('math'), t.id('s2'), t.id('adm'))$$, t.steps('setup', 'select 1'), 'tB', $$select 1 from public.profiles where id = t.id('s2')$$, '0');
select t.after('M-seen-teacher-05/OT: ... and the chat of tA with s2 (tA is overridden too): zero rows',
  $$insert into public.teacher_assignments (teacher_id, subject_id, student_id, created_by) values (t.id('t_susp'), t.id('math'), t.id('s2'), t.id('adm'))$$, t.steps('setup', 'select 1'), 'tA', $$select 1 from public.conversations where id = t.id('c_s2')$$, '0');
select t.after('M-seen-teacher-07/XS: the teacher is made active again, the pair never ended: the same conversation, with its history',
  $$update public.profiles set status = 'active' where id = t.id('t_susp'); insert into public.messages (id, conversation_id, sender_id, body) values (t.id('m_ts'), t.id('c_su_tsusp'), t.id('t_susp'), 'old words')$$,
  t.steps('setup', 'select 1'), 's2', $$select 1 from public.messages where conversation_id = t.id('c_su_tsusp') and body = 'old words'$$, '1');
select t.after('M-seen-teacher-07/XS: ... a deactivated teacher too', $$update public.profiles set status = 'active' where id = t.id('t_deact'); insert into public.messages (id, conversation_id, sender_id, body) values (t.id('m_td'), t.id('c_su_tdeact'), t.id('t_deact'), 'old words')$$,
  t.steps('setup', 'select 1'), 's2', $$select 1 from public.messages where conversation_id = t.id('c_su_tdeact') and body = 'old words'$$, '1');

select * from finish();
rollback;
