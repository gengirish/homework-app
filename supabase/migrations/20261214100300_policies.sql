-- Grants and row policies. docs/rls-matrix.md section 4 is the authority.
-- Every policy starts from a helper that checks private.is_active(). Grants decide which columns can
-- be read or written; policies decide which rows.

-- The server reads with the secret key and writes only through functions. audit_log is no exception.
grant usage on schema public to anon, authenticated, service_role;
grant select on all tables in schema public to service_role;

-- profiles ---------------------------------------------------------------------------------------
-- The two flags aren't granted: RLS hides rows, not columns.
grant select (id, role, full_name, first_name, status) on public.profiles to authenticated;
grant update (full_name, first_name) on public.profiles to authenticated;

create policy profiles_select on public.profiles for select to authenticated using (
  (select private.is_active()) and (
    id = (select auth.uid())
    or (select private.is_admin())
    or private.is_pair((select auth.uid()), id)
    or private.is_pair(id, (select auth.uid()))
  )
);
create policy profiles_update on public.profiles for update to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));

-- student_contacts -------------------------------------------------------------------------------
grant select on public.student_contacts to authenticated;
grant update (phone, address, guardian_name, guardian_phone) on public.student_contacts to authenticated;

create policy student_contacts_select on public.student_contacts for select to authenticated
  using ((select private.is_admin()));
create policy student_contacts_update on public.student_contacts for update to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));

-- classes, sections, subjects --------------------------------------------------------------------
grant select on public.classes, public.sections, public.subjects to authenticated;
grant insert (id, name, academic_year), update (name, academic_year, archived_at) on public.classes to authenticated;
grant insert (id, class_id, name), update (name, archived_at) on public.sections to authenticated;
grant insert (id, name), update (name, archived_at) on public.subjects to authenticated;

create policy classes_select on public.classes for select to authenticated
  using ((select private.is_admin()) or private.sees_class(id));
create policy classes_insert on public.classes for insert to authenticated
  with check ((select private.is_admin()));
create policy classes_update on public.classes for update to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));

create policy sections_select on public.sections for select to authenticated
  using ((select private.is_admin()) or private.sees_section(class_id, id));
create policy sections_insert on public.sections for insert to authenticated
  with check ((select private.is_admin()));
create policy sections_update on public.sections for update to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));

create policy subjects_select on public.subjects for select to authenticated
  using ((select private.is_admin()) or private.sees_subject(id));
create policy subjects_insert on public.subjects for insert to authenticated
  with check ((select private.is_admin()));
create policy subjects_update on public.subjects for update to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));

-- class_members ----------------------------------------------------------------------------------
grant select on public.class_members to authenticated;

create policy class_members_select on public.class_members for select to authenticated using (
  (select private.is_active()) and (
    student_id = (select auth.uid())
    or (select private.is_admin())
    or private.is_pair((select auth.uid()), student_id)
  )
);

-- teacher_assignments ----------------------------------------------------------------------------
grant select on public.teacher_assignments to authenticated;
grant insert (id, teacher_id, subject_id, class_id, section_id, student_id), update (ended_at)
  on public.teacher_assignments to authenticated;

create policy teacher_assignments_select on public.teacher_assignments for select to authenticated using (
  (select private.is_admin())
  or (
    ended_at is null and (
      ((select private.is_teacher()) and teacher_id = (select auth.uid()))
      or private.covers_me(teacher_id, subject_id, class_id, section_id, student_id)
    )
  )
);
create policy teacher_assignments_insert on public.teacher_assignments for insert to authenticated with check (
  (select private.is_admin())
  and private.has_role(teacher_id, 'teacher')
  and (student_id is null or private.has_role(student_id, 'student'))
);
create policy teacher_assignments_update on public.teacher_assignments for update to authenticated
  using ((select private.is_admin()) and ended_at is null) with check ((select private.is_admin()));

-- groups, group_members --------------------------------------------------------------------------
grant select, delete on public.groups to authenticated;
grant insert (id, teacher_id, subject_id, name), update (name, archived_at) on public.groups to authenticated;

create policy groups_select on public.groups for select to authenticated using (
  (select private.is_admin()) or ((select private.is_teacher()) and teacher_id = (select auth.uid()))
);
create policy groups_insert on public.groups for insert to authenticated with check (
  (select private.is_teacher()) and teacher_id = (select auth.uid()) and private.teaches_subject(subject_id)
);
create policy groups_update on public.groups for update to authenticated
  using ((select private.is_teacher()) and teacher_id = (select auth.uid()))
  with check ((select private.is_teacher()) and teacher_id = (select auth.uid()));
create policy groups_delete on public.groups for delete to authenticated
  using ((select private.is_teacher()) and teacher_id = (select auth.uid()));

grant select, delete on public.group_members to authenticated;
grant insert (group_id, student_id) on public.group_members to authenticated;

create policy group_members_select on public.group_members for select to authenticated
  using ((select private.is_admin()) or private.may_group(group_id, student_id));
create policy group_members_insert on public.group_members for insert to authenticated
  with check (private.may_group(group_id, student_id));
create policy group_members_delete on public.group_members for delete to authenticated
  using (private.may_group(group_id, student_id));

-- homework ---------------------------------------------------------------------------------------
grant select, delete on public.homework to authenticated;
grant insert (id, teacher_id, subject_id, title, instructions, deadline, max_marks),
  update (subject_id, title, instructions, deadline, max_marks) on public.homework to authenticated;

create policy homework_select on public.homework for select to authenticated using (
  (select private.is_admin())
  or ((select private.is_teacher()) and (teacher_id = (select auth.uid()) or private.handles_homework(id)))
  or private.is_recipient(id)
);
create policy homework_insert on public.homework for insert to authenticated with check (
  (select private.is_teacher()) and teacher_id = (select auth.uid()) and status = 'draft'
  and private.teaches_subject(subject_id)
);
create policy homework_update on public.homework for update to authenticated
  using ((select private.is_teacher()) and teacher_id = (select auth.uid()) and status = 'draft')
  with check (
    (select private.is_teacher()) and teacher_id = (select auth.uid()) and status = 'draft'
    and private.teaches_subject(subject_id)
  );
create policy homework_delete on public.homework for delete to authenticated
  using ((select private.is_teacher()) and teacher_id = (select auth.uid()) and status = 'draft');

-- homework_targets -------------------------------------------------------------------------------
grant select, delete on public.homework_targets to authenticated;
grant insert (id, homework_id, class_id, section_id, group_id, student_id) on public.homework_targets to authenticated;

create policy homework_targets_select on public.homework_targets for select to authenticated
  using ((select private.is_admin()) or private.sees_target(homework_id, student_id));
create policy homework_targets_insert on public.homework_targets for insert to authenticated
  with check (private.may_target(homework_id, class_id, section_id, group_id, student_id));
create policy homework_targets_delete on public.homework_targets for delete to authenticated
  using (private.authors_draft(homework_id) and private.sees_target(homework_id, student_id));

-- homework_recipients ----------------------------------------------------------------------------
grant select on public.homework_recipients to authenticated;

create policy homework_recipients_select on public.homework_recipients for select to authenticated using (
  (select private.is_active()) and (
    student_id = (select auth.uid())
    or (select private.is_admin())
    or (teacher_id = (select auth.uid()) and private.is_responsible(homework_id, student_id))
  )
);

-- submissions, submission_files, evaluations -----------------------------------------------------
grant select on public.submissions to authenticated;

create policy submissions_select on public.submissions for select to authenticated using (
  (select private.is_active()) and (
    student_id = (select auth.uid())
    or (select private.is_admin())
    or (status <> 'draft' and private.is_responsible(homework_id, student_id))
  )
);

grant select, delete on public.submission_files to authenticated;
grant update (position) on public.submission_files to authenticated;

create policy submission_files_select on public.submission_files for select to authenticated using (
  (select private.is_admin())
  or private.owns_submission(submission_id, false)
  or private.marks_submission(submission_id)
);
create policy submission_files_update on public.submission_files for update to authenticated
  using (private.owns_submission(submission_id, true)) with check (private.owns_submission(submission_id, true));
create policy submission_files_delete on public.submission_files for delete to authenticated
  using (private.owns_submission(submission_id, true));

grant select on public.evaluations to authenticated;

create policy evaluations_select on public.evaluations for select to authenticated using (
  (select private.is_admin())
  or (published_at is not null and private.owns_submission(submission_id, false))
  or private.marks_submission(submission_id)
);

-- conversations, messages, message_flags ---------------------------------------------------------
grant select on public.conversations to authenticated;

create policy conversations_select on public.conversations for select to authenticated
  using ((select private.is_admin()) or private.in_chat(id));

grant select on public.messages to authenticated;
grant insert (id, conversation_id, body) on public.messages to authenticated;

create policy messages_select on public.messages for select to authenticated using (
  (select private.is_admin())
  or (hidden_at is null and erased_at is null and private.in_chat(conversation_id))
);
create policy messages_insert on public.messages for insert to authenticated
  with check (sender_id = (select auth.uid()) and private.in_chat(conversation_id));

grant select on public.message_flags to authenticated;
create policy message_flags_select on public.message_flags for select to authenticated
  using ((select private.is_admin()));

-- notifications ----------------------------------------------------------------------------------
grant select on public.notifications to authenticated;
grant update (read_at) on public.notifications to authenticated;

create policy notifications_select on public.notifications for select to authenticated
  using ((select private.is_active()) and user_id = (select auth.uid()));
create policy notifications_update on public.notifications for update to authenticated
  using ((select private.is_active()) and user_id = (select auth.uid()))
  with check ((select private.is_active()) and user_id = (select auth.uid()));

-- whatsapp_log, audit_log, settings --------------------------------------------------------------
grant select on public.whatsapp_log, public.audit_log, public.settings to authenticated;
grant update (
  school_name, max_file_mb, max_files_per_version, allowed_mime,
  alert_channel, whatsapp_template, whatsapp_template_language
) on public.settings to authenticated;

create policy whatsapp_log_select on public.whatsapp_log for select to authenticated
  using ((select private.is_admin()));
create policy audit_log_select on public.audit_log for select to authenticated
  using ((select private.is_admin()));
create policy settings_select on public.settings for select to authenticated
  using ((select private.is_admin()));
create policy settings_update on public.settings for update to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));

-- Live channels ----------------------------------------------------------------------------------
-- Receiving only. With no insert policy, nobody can send from a browser, and presence is refused.
create policy homework_app_receive on realtime.messages for select to authenticated
  using (extension = 'broadcast' and private.may_join((select realtime.topic())));

-- Storage ----------------------------------------------------------------------------------------
-- Private buckets and, on purpose, no policy on storage.objects: with one, a user could sign their
-- own link with any lifetime, and it would outlive a transfer or a suspension (C1).
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('homework-pdfs', 'homework-pdfs', false, 20971520, array['application/pdf']),
  ('submission-files', 'submission-files', false, 20971520, array['application/pdf', 'image/jpeg', 'image/png']),
  ('chat-attachments', 'chat-attachments', false, 20971520, array['application/pdf', 'image/jpeg', 'image/png']);
