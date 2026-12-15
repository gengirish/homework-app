-- Takes the homework objects out (design.md section 2.3). The old migration files stay as history.
-- The hosted project holds test data in some of these tables: the owner is asked before this runs there.

-- Every policy in public, and the old live-channel policy. They name helpers that go below; the
-- messaging policies are made again in 20261216200500_policies.sql.
do $$
declare
  v_policy record;
begin
  for v_policy in select schemaname, tablename, policyname from pg_policies where schemaname = 'public' loop
    execute format('drop policy %I on %I.%I', v_policy.policyname, v_policy.schemaname, v_policy.tablename);
  end loop;
end $$;
drop policy if exists homework_app_receive on realtime.messages;

-- Functions first, every overload of each name: some return homework row types. cascade takes only the
-- triggers on tables that go next. Functions that keep their name but change their arguments or
-- result are dropped too and made again later; count_file_check, check_object, path_in_folder, audit,
-- broadcast, refuse, touch_updated_at, has_live_session, has_role, is_active, is_admin, guard_profile,
-- audit_structure and check_request stay as built.
do $$
declare
  v_function regprocedure;
begin
  for v_function in
    select p.oid::regprocedure
    from pg_proc p
    where (p.pronamespace = 'private'::regnamespace and p.proname = any (array[
        'is_teacher', 'is_student', 'assigned_as', 'teaches_as', 'teaches', 'is_pair', 'is_allocated_pair',
        'teaches_subject', 'sees_class', 'sees_section', 'covers_me', 'is_responsible', 'handles_homework',
        'is_recipient', 'sees_subject', 'may_group', 'sees_target', 'authors_draft', 'may_target',
        'owns_submission', 'marks_submission', 'in_chat_as', 'in_chat', 'lock_allocation', 'is_open_work',
        'hand_over', 'check_new_teacher', 'alert_allowed', 'lock_for_marking', 'check_marks',
        'homework_audience', 'notify',
        'check_assignment', 'guard_assignment', 'audit_assignment', 'close_chats', 'guard_homework',
        'guard_target', 'guard_submission', 'guard_submission_file', 'notification_created', 'stamp_read',
        'notify_recipient', 'notify_submission', 'check_conversation', 'guard_conversation',
        'stamp_settings', 'check_contact_student',
        'may_join', 'message_created', 'message_hidden', 'audit_contact'
      ]))
      or (p.pronamespace = 'public'::regnamespace and p.proname = any (array[
        'set_guardian_consent', 'log_admin_event', 'move_student', 'transfer_student', 'replace_teacher',
        'reassign_homework', 'needs_teacher', 'publish_homework', 'start_submission', 'submit_submission',
        'save_evaluation', 'publish_evaluation', 'return_submission', 'open_conversation',
        'removed_messages', 'my_flagged_messages', 'attach_homework_pdf', 'attach_submission_file',
        'create_deadline_reminders', 'save_homework', 'count_homework_audience', 'my_students',
        'my_homework_counts', 'require_password_change', 'clear_must_change_password',
        'admin_user_flags', 'approve_email_change',
        'my_account', 'create_user_records', 'approve_password_change', 'set_user_status',
        'get_upload_limits', 'prepare_upload', 'send_attachment', 'unlinked_files', 'hide_message',
        'review_flag'
      ]))
  loop
    execute format('drop function %s cascade', v_function);
  end loop;
end $$;

-- Tables, with their indexes, policies and triggers. groups, group_members, messages and message_flags
-- come back in a new shape: their keys change and they hold only test data.
drop table
  public.whatsapp_log, public.notifications, public.evaluations, public.submission_files,
  public.submissions, public.homework_recipients, public.homework_targets, public.homework,
  public.message_flags, public.messages, public.conversations, public.group_members, public.groups,
  public.teacher_assignments, public.class_members, public.sections, public.student_contacts,
  public.settings;
drop table private.approved_email_changes;

drop type public.homework_status, public.submission_status, public.notification_type,
  public.alert_channel, public.alert_status;

-- The homework buckets, if they are empty. Storage refuses direct deletes unless asked; a bucket that still
-- holds files is left for the owner to empty through the Storage API (design.md 2.3).
set local storage.allow_delete_query = 'true';
delete from storage.buckets b
where b.id in ('homework-pdfs', 'submission-files')
  and not exists (select 1 from storage.objects o where o.bucket_id = b.id);
reset storage.allow_delete_query;
