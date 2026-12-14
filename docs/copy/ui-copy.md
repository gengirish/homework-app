# UI copy

Every empty, loading, error and no-permission state, and every confirmation, grouped by the 12 screens in PLAN.md Phase 0. Shared messages come first.

Conventions:

- Each row is `key | text`. Keys are stable and unique: `area.screen.name`. Never rename a key; add a new one.
- `{braces}` are filled in by the app. Dates and times appear as "Mon 14 Dec, 8:00 pm", in India time. Times for submissions come from the server.
- Errors say what happened and what to do next. They never show a phone number, an email address, an id or technical detail.
- Sentence case, no exclamation marks, no emoji. Address the reader as "you".
- Hindi is not drafted yet. When it is, it needs checking by a native speaker.

## Decision: flagged messages

A message with a phone number, email address, link or spelled-out number is sent as normal and marked for an admin to review (PLAN.md Phase 3). The sender is told, once, in a calm note under their message. The other person is not told.

Why tell the sender: admins can read all chats, and people should know that. Telling them is honest, and it stops most people before they share contact details again. The cost is that some will reword to dodge the check. The check is a safety net, not a wall, so we accept that. The note gives the reason in plain words and does not accuse.

## Shared (`common`)

| Key | Text |
|---|---|
| common.loading | Loading. One moment. |
| common.loading_list | Loading your list. |
| common.retry | Try again |
| common.back | Go back |
| common.cancel | Cancel |
| common.save | Save |
| common.saved | Saved. |
| common.close | Close |
| common.error_generic | Something went wrong on our side. Try again in a minute. If it keeps happening, tell your school office. |
| common.error_offline | You are not connected to the internet. Check your connection and try again. |
| common.error_slow | This is taking longer than usual. Wait a moment, or try again. |
| common.error_not_found | We could not find that page. Go back to your home page and try again. |
| error.rate_limited | You are doing that too quickly. Wait a minute and try again. |
| error.upload_limit | You have added too many files today. Please try again tomorrow. |
| error.wrong_state | That cannot be done at this stage. Refresh the page and look again. |
| error.too_many_files | You can add up to {max_count} files. Remove one before you add another. |
| error.file_type | We cannot use this kind of file. Please add a PDF, JPG or PNG. |
| error.photo_location | This photo still holds the place where it was taken, so we did not add it. Please take the photo again inside this app. If it happens again, take a screenshot of the photo and add that. |
| error.file_changed | We could not add this file. Please add the file again. |
| error.file_too_large | This file is too large. The most we accept is {max_size}. |
| common.no_permission | You do not have access to this page. If you think you should, ask your school office. |
| common.no_permission_item | You cannot open this. It may not be meant for you, or it may have been removed. |
| common.not_available | This is not available. |
| common.session_ended | You have been signed out. Sign in again to carry on. Anything you already saved is still there. |
| common.session_ended_action | Sign in |
| common.account_suspended | Your account is paused, so you cannot use the app for now. Please speak to your school office. |
| common.account_deactivated | This account is no longer in use. Please speak to your school office. |
| common.sign_out | Sign out |
| common.sign_out_done | You have signed out. |
| common.time_server_note | Times are shown in India time. |
| common.install_title | Put the app on your home screen |
| common.install_android | Tap the menu in your browser, then tap Install app or Add to home screen. Then tap Install. |
| common.install_ios_title | Add the app to your iPhone home screen |
| common.install_ios_steps | 1. Open this page in Safari. 2. Tap the Share button, the square with an arrow. 3. Scroll down and tap Add to Home Screen. 4. Tap Add. The app now appears with your other apps. |
| common.install_ios_why | This lets the app open like any other app. |
| common.install_button | Install the app |
| common.install_dismiss | Not now |
| common.install_done | The app is on your home screen. |
| common.install_shared_phone | If other people use this phone, sign out when you finish. |

## 1. Login and reset (`auth`)

| Key | Text |
|---|---|
| auth.login.title | Sign in |
| auth.login.no_signup | Accounts are made by your school. If you do not have one, ask your school office. |
| auth.login.submit | Sign in |
| auth.login.loading | Signing you in. |
| auth.login.error_credentials | We could not sign you in. Check your email and password and try again. |
| auth.login.error_too_many | There have been too many tries. Wait a few minutes, then try again. |
| auth.login.error_captcha | We could not check that you are a person. Try again. |
| auth.login.suspended | Your account is paused, so you cannot sign in for now. Please speak to your school office. |
| auth.login.deactivated | This account is no longer in use. Please speak to your school office. |
| auth.login.forgot_link | Forgot your password? |
| auth.reset.title | Reset your password |
| auth.reset.intro | Enter the email you sign in with. If it matches an account, we will send you a link to choose a new password. |
| auth.reset.submit | Send the link |
| auth.reset.sent | If that email matches an account, we have sent a link to it. It can take a few minutes. Check your spam folder too. |
| auth.reset.sent_note | The link works once and stops working after a short time. |
| auth.reset.error_generic | We could not send that just now. Try again in a minute. |
| auth.reset.link_expired | This link has stopped working. Ask for a new one. |
| auth.reset.new_title | Choose a new password |
| auth.reset.new_rules | Use at least 10 characters. A few words together make a good password. |
| auth.password.rules | Use at least 10 characters. A few words together make a good password. |
| auth.password.error_short | Your password needs at least 10 characters. |
| auth.password.error_current | That is not your current password. Try again. |
| auth.password.changed | Your password is changed. |
| auth.reset.new_error_weak | That password is too easy to guess. Try a longer one. |
| auth.reset.new_error_mismatch | The two passwords are not the same. Type them again. |
| auth.reset.new_success | Your password is changed. Sign in with the new one. |
| auth.invite.title | Welcome. Choose a password |
| auth.invite.expired | This invite link has stopped working. Ask your school office to send a new one. |
| auth.invite.success | Your password is set. You can sign in now. |
| auth.force_change.title | Choose a new password |
| auth.force_change.intro | You signed in with a temporary password. For your safety, choose a new one now. Only you should know it. |
| auth.force_change.submit | Save new password |
| auth.force_change.error_same | Your new password must be different from the temporary one. |
| auth.force_change.success | Your new password is saved. |
| auth.profile.title | Your profile |
| auth.profile.saved | Your changes are saved. |
| auth.profile.error_save | We could not save your changes. Try again. |

## 2. Admin: users (`admin.users`)

| Key | Text |
|---|---|
| admin.users.empty | There are no users yet. Add the first one. |
| admin.users.empty_search | No one matches your search. Check the spelling or clear the search. |
| admin.users.loading | Loading users. |
| admin.users.error_load | We could not load the users. Try again. |
| admin.users.no_permission | Only admins can manage users. |
| admin.users.create_title | Add a user |
| admin.users.create_success | The account for {name} is made. |
| admin.users.create_error_exists | An account with that email already exists. If this is a sibling who shares a parent's inbox, add +name before the at sign. |
| admin.users.create_error_email | That email does not look right. Check it and try again. |
| admin.users.invite_sent | An invite is on its way to {name}. |
| admin.users.invite_resend_confirm | Send a new invite to {name}? The old link will stop working. |
| admin.users.temp_password_title | Set a temporary password |
| admin.users.temp_password_help | Tell {name} the password in person. We never send it by email. They must change it when they first sign in. |
| admin.users.temp_password_success | The temporary password is set. Give it to {name} in person. |
| admin.users.suspend_confirm | Pause the account for {name}? They will be signed out straight away and cannot sign in until you turn it back on. |
| admin.users.suspend_success | The account for {name} is paused. |
| admin.users.unsuspend_success | The account for {name} is active again. {name} must sign in again on every device. |
| admin.users.deactivate_confirm | Close the account for {name}? They lose access at once. Their past work and messages stay on record. |
| admin.users.deactivate_success | The account for {name} is closed. |
| admin.users.contacts_title | Contact details and consent |
| admin.users.contacts_privacy | Only admins can see these details. Teachers cannot. |
| admin.users.consent_label | The guardian has agreed to WhatsApp homework messages. |
| admin.users.consent_missing | No consent is recorded, so no WhatsApp messages will be sent to this student's guardian. |
| admin.users.consent_saved | Consent is recorded on {date}. |
| admin.users.consent_withdrawn | Consent was withdrawn on {date}. No more WhatsApp messages will be sent. |
| admin.users.save_success | Changes saved. |
| admin.users.save_error | We could not save the changes. Try again. |
| admin.users.error_phone_required | Add the guardian's WhatsApp number before you record consent. |
| admin.users.error_not_allowed | You cannot do that. You cannot pause or close your own account, or the last active admin. |
| admin.users.email_change_title | Change login email |
| admin.users.email_change_help | {name} will sign in with the new address from now on. The old address stops working at once, and {name} is signed out everywhere. We do not send {name} a message, so please tell them yourself. Teachers never see this address. |
| admin.users.email_change_confirm | Change the login email for {name}? They must use the new one the next time they sign in. |
| admin.users.email_change_success | The login email for {name} is changed. Tell {name} to sign in with the new one. The change is recorded, without the address. |
| admin.users.email_change_refused | We could not change this email. Nothing was changed. Try again. If it keeps happening, ask the person who looks after this app. |
| admin.users.search_hint | Email search finds students only. For teachers and admins, search by name. |
| admin.users.create_error_not_made | The account was not made, so no one can sign in with it. Check the email and try again. |
| admin.users.create_class_missing | The account for {name} is made, but the class could not be set. Open the Classes page and place {name} there. |
| admin.users.invite_not_pending | {name} has already chosen a password, so there is nothing to resend. |
| admin.users.error_no_mail | This address cannot receive mail. Set a temporary password instead. |
| admin.users.reset_invite_pending | {name} has not accepted the invite yet. Send a new invite instead. |
| admin.users.reset_sent | A password reset email is on its way to {name}. |
| admin.users.temp_password_error | {name} must now change the password, but the new temporary password was not set. Try again. |
| admin.users.temp_password_error_own | You cannot set a temporary password for your own account. |
| admin.users.error_phone_in_use | The guardian's number cannot be removed while WhatsApp alerts are on. Withdraw consent first. |

## 3. Admin: classes and allocation (`admin.classes`)

| Key | Text |
|---|---|
| admin.classes.empty | There are no classes yet. Add one to begin. |
| admin.classes.empty_section | This class has no sections yet. |
| admin.classes.empty_students | No students are in this class yet. |
| admin.classes.loading | Loading classes. |
| admin.classes.error_load | We could not load the classes. Try again. |
| admin.classes.no_permission | Only admins can change classes and teachers. |
| admin.classes.assign_success | {teacher} now teaches {subject} to {target}. |
| admin.classes.assign_error_duplicate | That teacher already has this subject for this class. |
| admin.classes.pair_close_warning | Their chat will close for good. Neither of them can open it again. Admins keep the history. If they are paired again later, they start with an empty chat. |
| admin.classes.add_new_first_advice | Before you remove a teacher, add the new teacher first. If you remove first, the chat closes at once and cannot be brought back. |
| admin.classes.unassign_confirm | Remove {teacher} from {subject} for {target}? They will lose access to these students at once. {teacher}'s chat with any student they no longer teach will close for good. Neither of them can open it again. Admins keep the history. If they are paired again later, they start with an empty chat. If another teacher should take over, add that teacher first. |
| admin.classes.unassign_success | {teacher} is removed. |
| admin.classes.transfer_title | Move {student} to a new teacher |
| admin.classes.transfer_confirm | Move {student} from {old_teacher} to {new_teacher}? {old_teacher} will lose access to {student} and their work at once. Their chat with {old_teacher} will close for good. Neither of them can open it again. Admins keep the history. {student} will start a new, empty chat with {new_teacher}. |
| admin.classes.move_section_confirm | Move {student} to {section}? If this means {teacher} no longer teaches {student}, their chat will close for good. Neither of them can open it again. Admins keep the history. If they are paired again later, they start with an empty chat. |
| admin.classes.replace_teacher_confirm | Replace {old_teacher} with {new_teacher} for {target}? {old_teacher}'s chats with students they no longer teach will close for good. Neither side can open them again. Admins keep the history. {new_teacher} starts with empty chats. |
| admin.classes.transfer_reassign_option | Also move {count} open homework items to {new_teacher}. |
| admin.classes.transfer_success | {student} now has {new_teacher}. |
| admin.classes.transfer_error | We could not move {student}. Nothing has changed. Try again. |
| admin.classes.transfer_error_same | {teacher} already teaches {student} this subject. Choose a different teacher. |
| admin.classes.error_teacher_inactive | {teacher} cannot be chosen because their account is not active. |
| admin.classes.error_roll_number_taken | That roll number is already used in this section. Choose a different one. |
| admin.classes.error_same_section | The student is already in this section. |
| admin.classes.error_section_archived | This section is closed. Choose a section that is open. |
| admin.classes.error_reassign_not_assigned | {teacher} does not teach every student you chose for this subject. Check the list and try again. |
| admin.classes.error_in_use | This cannot be closed yet. It still has students or teachers. Move them first, then try again. |
| admin.classes.unassigned_notice | {count} students have homework that is waiting for a teacher. |
| admin.classes.needs_teacher_title | Needs a teacher |
| admin.classes.needs_teacher_intro | These students have homework that no teacher is responsible for now. Choose a teacher for each one. |
| admin.classes.needs_teacher_empty | Every homework has a teacher. Nothing needs your attention. |
| admin.classes.needs_teacher_loading | Loading the list. |
| admin.classes.needs_teacher_error | We could not load this list. Try again. |
| admin.classes.needs_teacher_row | {student}: {title} ({subject}). {status} |
| admin.classes.needs_teacher_status_draft | Not handed in yet |
| admin.classes.needs_teacher_status_submitted | Handed in on {submitted_at}, waiting to be marked |
| admin.classes.reassign_title | Choose a teacher for this homework |
| admin.classes.reassign_confirm | Give {count} students' copies of {title} to {teacher}? {teacher} will be able to see and mark their work. |
| admin.classes.reassign_success | {teacher} now has {count} students' work to mark. |
| admin.classes.transfer_result_left | {moved} pieces of homework were moved. {left} are waiting for a teacher, and are in the Needs a teacher list. |
| admin.classes.error_archived | That class, section or subject is archived. Choose another, or bring it back first. |
| admin.classes.move_success | {student} is now in {section}. |
| admin.classes.remove_success | {student} is now in no section. |
| admin.classes.replace_success | {new_teacher} now takes over from {old_teacher}. |
| admin.classes.move_open_none | Also move open homework to the new teachers, where one teacher takes over. |
| admin.classes.move_open_one | Also move 1 open homework item to the new teachers, where one teacher takes over. |
| admin.classes.move_open_many | Also move up to {count} open homework items to the new teachers, where one teacher takes over. |
| admin.classes.replace_open_none | Also move open homework to {teacher}. |
| admin.classes.replace_open_one | Also move 1 open homework item to {teacher}. |
| admin.classes.replace_open_many | Also move {count} open homework items to {teacher}. |
| admin.classes.move_open_hint | If you leave this off, the homework waits under "Needs a teacher" until you give it to someone. |

## 4. Admin: chat moderation (`admin.moderation`)

| Key | Text |
|---|---|
| admin.moderation.empty_flagged | Nothing is waiting for review. |
| admin.moderation.empty_chats | There are no chats to show. |
| admin.moderation.loading | Loading messages. |
| admin.moderation.error_load | We could not load the messages. Try again. |
| admin.moderation.no_permission | Only admins can read chats and review messages. |
| admin.moderation.flag_reason | Flagged because it looks like it has contact details. |
| admin.moderation.hide_confirm | Hide this message? {sender} and {recipient} will see "Message removed". The original text is kept in the audit record. You cannot undo this. |
| admin.moderation.hide_success | The message is hidden. |
| admin.moderation.hide_error | We could not hide the message. Try again. |
| admin.moderation.reason_label | Why are you hiding this message? |
| admin.moderation.reason_required | Write a short reason before you continue. |
| admin.moderation.erased_label | Erased |
| admin.moderation.erased_note | Erased by an admin on {date}. The content is gone and cannot be brought back. |
| admin.moderation.already_reviewed | Someone has already reviewed this flag. |
| admin.moderation.dismiss_flag | This is fine. Clear the flag. |
| admin.moderation.dismiss_success | The flag is cleared. |
| admin.moderation.erase_confirm | Erase this message for good? The audit record will say it was erased, but not what it said. This cannot be undone. |
| admin.moderation.erase_success | The message is erased. |
| admin.moderation.audit_empty | No changes have been recorded yet. |
| admin.moderation.versions_empty | This student has not handed in any work for this homework. |
| admin.moderation.chat_ended_label | This chat is closed. It closed for good when the two people stopped being teacher and student. Only admins can read it. |

## 5. Admin: reports (`admin.reports`)

| Key | Text |
|---|---|
| admin.reports.empty | There is nothing to show for these dates. Try a wider range. |
| admin.reports.loading | Building the report. This can take a moment. |
| admin.reports.error_load | We could not build the report. Try again. |
| admin.reports.no_permission | Only admins can see reports. |
| admin.reports.export_start | Preparing your file. |
| admin.reports.export_ready | Your file is ready. |
| admin.reports.export_error | We could not make the file. Try again, or choose fewer dates. |
| admin.reports.export_note | Names in Hindi and other languages open correctly in Excel. If they look wrong, open the file with Import from text. |

## 6. Teacher: homework list (`teacher.homework_list`)

| Key | Text |
|---|---|
| teacher.homework_list.empty | You have not set any homework yet. Tap New homework to start. |
| teacher.homework_list.empty_filter | No homework matches this filter. |
| teacher.homework_list.loading | Loading your homework. |
| teacher.homework_list.error_load | We could not load your homework. Try again. |
| teacher.homework_list.no_students | You have no students assigned to you yet. Ask your school office. |
| teacher.homework_list.draft_label | Draft. Students cannot see it yet. |
| teacher.homework_list.overdue_count | {count} students have not handed in. |
| teacher.homework_list.delete_draft_confirm | Delete this draft? This cannot be undone. |
| teacher.homework_list.delete_draft_success | The draft is deleted. |
| teacher.homework_list.published_locked_note | Published homework cannot be edited. To fix a mistake, publish a new homework and explain in chat. |

## 7. Teacher: create homework (`teacher.homework_create`)

| Key | Text |
|---|---|
| teacher.homework_create.title_required | Add a title so students know what this is. |
| teacher.homework_create.deadline_required | Choose a deadline. |
| teacher.homework_create.deadline_past | The deadline has already passed. Choose a later time. |
| teacher.homework_create.target_required | Choose who this is for: a class, a group or some students. |
| teacher.homework_create.target_empty | You have no students to choose from. Ask your school office. |
| teacher.homework_create.pdf_hint | You can add one PDF. It is the homework students will read. |
| teacher.homework_create.pdf_uploading | Adding your PDF. |
| teacher.homework_create.pdf_error_type | This file is not a PDF. Choose a PDF file. |
| teacher.homework_create.pdf_error_size | This PDF is too large. The most we accept is {max_size}. Make it smaller and try again. |
| teacher.homework_create.pdf_error_upload | The upload stopped before it finished. Check your connection and add the file again. |
| teacher.homework_create.draft_saved | Draft saved. |
| teacher.homework_create.publish_confirm | Publish this homework for {count} students? Check it carefully first. Once it is published you cannot edit it, change the deadline or take it back. If there is a mistake, you will need to publish a new homework and explain in chat. Students will see it at once, and guardians who agreed will get a WhatsApp message. |
| teacher.homework_create.publish_warning_locked | After you publish, this homework cannot be edited, extended or withdrawn. |
| teacher.homework_create.publish_success | Published. {count} students can see it now. |
| teacher.homework_create.publish_error | We could not publish this. Nothing was sent. Try again. |
| teacher.homework_create.error_already_published | This homework is already published. You cannot publish it again. |
| teacher.homework_create.error_incomplete | This homework is not ready to publish. Please add: {fields}. |
| teacher.homework_create.error_no_recipients | None of the students you chose can receive this homework right now. Choose different students, or ask your school office. |
| teacher.homework_create.error_unassigned | One or more students are not assigned to you. Remove them and try again. |
| teacher.homework_create.group_create_title | Make a group |
| teacher.homework_create.group_empty_name | Give the group a name. |
| teacher.homework_create.group_name_taken | You already have a group with this name for this subject. Choose another name. |
| teacher.homework_create.group_saved | The group is saved. |
| teacher.homework_create.no_permission | This is not available. |

## 8. Teacher: submission list (`teacher.submissions`)

| Key | Text |
|---|---|
| teacher.submissions.empty | No one has handed in yet. |
| teacher.submissions.empty_filter | No submissions match this filter. |
| teacher.submissions.loading | Loading submissions. |
| teacher.submissions.error_load | We could not load the submissions. Try again. |
| teacher.submissions.no_permission | This is not available. |
| teacher.submissions.late_label | Late. Handed in {submitted_at}, after the deadline. |
| teacher.submissions.not_submitted | Not handed in |

## 9. Teacher: evaluation (`teacher.evaluation`)

| Key | Text |
|---|---|
| teacher.evaluation.loading | Opening the work. |
| teacher.evaluation.error_load | We could not open this work. Try again. |
| teacher.evaluation.file_error | We could not open this file. Try again. The link may have expired. |
| teacher.evaluation.marks_error_range | Marks must be between 0 and {max_marks}. |
| teacher.evaluation.grade_error_length | A grade can be up to 10 characters. |
| teacher.evaluation.draft_saved | Your marks and comments are saved as a draft. The student cannot see them yet. |
| teacher.evaluation.publish_confirm | Send the result to {student}? They will see {marks} out of {max_marks} and your comments. |
| teacher.evaluation.publish_success | The result is sent to {student}. |
| teacher.evaluation.correct_title | Change a result you already sent |
| teacher.evaluation.correct_confirm | Change the result for {student}? They will see the new marks and comments. They will not get a new alert. The earlier marks are kept in the record. |
| teacher.evaluation.correct_success | The result is changed. |
| teacher.evaluation.correct_no_change | Nothing was different, so nothing was changed. |
| teacher.evaluation.return_deadline_past | The new deadline has already passed. Choose a later time. |
| teacher.evaluation.feedback_required | Write a comment before you send this back, so the student knows what to improve. |
| teacher.evaluation.marks_required | Add marks before you send the result. |
| teacher.evaluation.return_title | Send back for another try |
| teacher.evaluation.return_confirm | Send this work back to {student}? They get a new version to fill in by the new deadline. Their first version stays as it is. |
| teacher.evaluation.return_deadline_required | Choose a new deadline for the second try. |
| teacher.evaluation.return_success | Sent back to {student}. They have until {deadline}. |
| teacher.evaluation.return_error | We could not send it back. Try again. |
| teacher.evaluation.locked_note | This version is locked. Students cannot change it. |
| teacher.evaluation.no_permission | This is not available. |

## 10. Student: dashboard (`student.dashboard`)

| Key | Text |
|---|---|
| student.dashboard.empty_all | You have no homework right now. Enjoy the break. |
| student.dashboard.empty_new | No new homework. |
| student.dashboard.empty_upcoming | Nothing is due soon. |
| student.dashboard.empty_overdue | Nothing is overdue. |
| student.dashboard.empty_submitted | You have not handed in any work yet. |
| student.dashboard.empty_evaluated | No results yet. Your teacher will send them here. |
| student.dashboard.loading | Loading your homework. |
| student.dashboard.error_load | We could not load your homework. Pull down to try again. |
| student.dashboard.due_soon | Due {deadline} |
| student.dashboard.overdue_label | Overdue. It was due {deadline}. |
| student.dashboard.new_label | New |
| student.dashboard.returned_label | Your teacher sent this back. Try again by {deadline}. |
| student.dashboard.no_teacher | You do not have a teacher for this subject yet. Please ask your school office. |
| student.dashboard.install_prompt | Add this app to your home screen so it is easy to find. |
| student.dashboard.notifications_empty | You have no notifications. |
| student.dashboard.notifications_all_read | You have read everything. |

## 11. Student: homework, submission and result (`student.homework`)

| Key | Text |
|---|---|
| student.homework.loading | Opening your homework. |
| student.homework.error_load | We could not open this homework. Try again. |
| student.homework.no_permission | You cannot open this homework. It may not be meant for you. |
| student.homework.pdf_error | We could not open the homework file. Try again. The link may have expired. |
| student.homework.files_empty | You have not added any files yet. Add a photo or PDF of your answers. |
| student.homework.add_files | Add photos or a PDF |
| student.homework.file_ok | Added. |
| student.homework.file_remove_confirm | Remove this file? |
| student.homework.file_error_too_large | This file is too large. The most we accept is {max_size}. Take the photo again, or choose a smaller file. |
| student.homework.file_error_type | We cannot use this kind of file. Please add a PDF, JPG or PNG. |
| student.homework.file_error_heic | This photo is in a format we cannot use yet (HEIC). On your iPhone, go to Settings, then Camera, then Formats, and choose Most Compatible. Then take the photo again. Or choose a photo that is already a JPG. |
| student.homework.file_converted | We changed this photo to a JPG so you can hand it in. |
| student.homework.file_error_corrupt | This file looks damaged and will not open. Choose it again, or take a new photo. |
| student.homework.upload_interrupted | The upload stopped before it finished. Check your connection, then add the file again. The files you already added are saved. |
| student.homework.upload_progress | Uploading {done} of {total}. Keep this page open. |
| student.homework.submit_button | Hand in |
| student.homework.submit_disabled_no_files | Add at least one file before you hand in. |
| student.homework.submit_confirm | Hand in this work? You are handing in {count} files. Once you hand in, you cannot change it. Only your teacher can send it back to you. |
| student.homework.submit_confirm_one | Hand in this work? You are handing in 1 file. Once you hand in, you cannot change it. Only your teacher can send it back to you. |
| student.homework.submit_confirm_late | The deadline was {deadline}. You can still hand in, but your work will be marked as late. Once you hand in, you cannot change it. Only your teacher can send it back to you. |
| student.homework.submit_confirm_yes | Yes, hand in |
| student.homework.submit_confirm_no | Go back |
| student.homework.submit_progress | Handing in. Please wait. |
| student.homework.submit_success | Handed in on {submitted_at}. Your teacher can see it now. |
| student.homework.submit_success_late | Handed in on {submitted_at}. This was after the deadline, so it is marked as late. |
| student.homework.submit_error | We could not hand in your work. It has not been handed in. Check your connection and try again. |
| student.homework.submit_error_file_missing | One of your files did not finish uploading. Add it again, then hand in. |
| student.homework.submit_error_already | This work is already handed in. You cannot change it. |
| student.homework.error_too_many_files | You can add up to {max_count} files. Remove one before you add another. |
| student.homework.locked_note | You handed this in on {submitted_at}. It cannot be changed. |
| student.homework.waiting_note | Your work is handed in. Your result will appear here. |
| student.homework.no_teacher_handed_in | You handed this in on {submitted_at}. Your work is safe. It is waiting for the school to choose a teacher to mark it. |
| student.homework.file_erased | This file was erased by an admin. |
| student.homework.result_title | Your result |
| student.homework.result_marks | {marks} out of {max_marks} |
| student.homework.result_corrected | Corrected on {date} |
| student.homework.result_feedback_empty | Your teacher did not leave a comment. |
| student.homework.returned_title | Your teacher sent this back |
| student.homework.returned_note | Read the comments, then add your new work by {deadline}. Your first try is kept. |
| student.homework.version_label | Try {number} |

## Notifications (`notification`)

One text for each of the six types. Shown in the bell list and as the line on the home screen. Each type is sent to one person only. WhatsApp and email carry only the new-homework alert.

| Key | Text |
|---|---|
| notification.new_homework | New {subject} homework from {teacher}: {title}. Due {deadline}. |
| notification.submission_received | {student} handed in {title}. |
| notification.evaluated | Your result for {title} is ready. |
| notification.resubmission_requested | {teacher} sent {title} back. Try again by {deadline}. |
| notification.new_message | New message from {sender}. |
| notification.deadline_reminder | {title} is due {deadline}. You have not handed it in yet. |
| notification.list_empty | You have no notifications. |
| notification.mark_read | Mark as read |
| notification.mark_all_read | Mark all as read |

## 12. Chat (`chat`)

| Key | Text |
|---|---|
| chat.list.empty_student | You have not started a chat with {teacher} yet. Say hello, or ask a question about your homework. |
| chat.list.empty_teacher | No student has messaged you yet. |
| chat.list.loading | Loading your chats. |
| chat.list.error_load | We could not load your chats. Try again. |
| chat.thread.empty | No messages yet. Say hello. |
| chat.thread.loading | Loading messages. |
| chat.thread.error_load | We could not load this chat. Try again. |
| chat.thread.reconnecting | Reconnecting. New messages may be late. |
| chat.thread.reconnected | You are back online. |
| chat.thread.no_permission | This is not available. |
| chat.send.placeholder | Write a message |
| chat.send.error | Your message was not sent. Check your connection and try again. |
| chat.send.error_empty | Write something before you send. |
| chat.send.too_long | This message is too long. Shorten it and try again. |
| chat.attach.error_type | We cannot send this kind of file. Please use a PDF, JPG or PNG. |
| chat.attach.error_size | This file is too large. The most we accept is {max_size}. |
| chat.attach.error_upload | The file did not finish uploading. Try again. |
| chat.message.removed | Message removed by an admin. |
| chat.message.flagged_sender_note | Your message was sent. It looked like it had contact details, so an admin may read it. Please keep this chat about schoolwork. |
| chat.message.flagged_reason | Contact details in chat are checked to keep students and teachers safe. |
| chat.ended.student | Your earlier chat with {teacher} is closed, and you cannot open it again. {teacher} is no longer your teacher for this subject. You can start a new chat with your new teacher. |
| chat.ended.no_send | You cannot send messages in this chat. |
| chat.new.student_start | Start a chat with {teacher} |
| chat.notice.admin_can_read | Admins at your school can read chats to keep everyone safe. |

## Error codes and the text shown

Every code raised by the database functions that a person can meet, and the key to show. "Not found" and "not allowed" are the same code on purpose (`not_found`), so the text must never say which it was.

| Code | Raised by | Key |
|---|---|---|
| not_found | every function | common.not_available |
| already_published | publish_homework, save_homework | teacher.homework_create.error_already_published |
| incomplete | publish_homework | teacher.homework_create.error_incomplete |
| deadline_past | publish_homework | teacher.homework_create.deadline_past |
| deadline_past | return_submission | teacher.evaluation.return_deadline_past |
| target_not_assigned | publish_homework, save_homework | teacher.homework_create.error_unassigned |
| no_recipients | publish_homework | teacher.homework_create.error_no_recipients |
| already_submitted | submit_submission | student.homework.submit_error_already |
| no_files | submit_submission | student.homework.submit_disabled_no_files |
| too_many_files | submit_submission, prepare_upload | student.homework.error_too_many_files (students), error.too_many_files (others) |
| file_missing | submit_submission | student.homework.submit_error_file_missing |
| file_missing | attach file (homework PDF, answer file, chat file) | error.file_changed ("add the file again") |
| file_changed | attach file | error.file_changed |
| cache_time | upload or attach file | error.file_changed |
| wrong_state | save_evaluation, publish_evaluation, return_submission, prepare_upload | error.wrong_state |
| marks_range | save_evaluation, publish_evaluation | teacher.evaluation.marks_error_range |
| marks_required | publish_evaluation | teacher.evaluation.marks_required |
| grade_length | save_evaluation, publish_evaluation | teacher.evaluation.grade_error_length |
| feedback_required | return_submission | teacher.evaluation.feedback_required |
| reason_required | hide_message, erase_content | admin.moderation.reason_required |
| already_assigned | transfer_student | admin.classes.transfer_error_same |
| already_assigned | replace_teacher | admin.classes.assign_error_duplicate |
| teacher_inactive | transfer_student, replace_teacher | admin.classes.error_teacher_inactive |
| not_allowed | set_user_status | admin.users.error_not_allowed |
| phone_required | set_guardian_consent | admin.users.error_phone_required |
| same_section | move_student | admin.classes.error_same_section |
| section_archived | move_student | admin.classes.error_section_archived |
| roll_number_taken | move_student | admin.classes.error_roll_number_taken |
| not_assigned | reassign_homework | admin.classes.error_reassign_not_assigned |
| already_reviewed | review_flag | admin.moderation.already_reviewed |
| file_type | prepare_upload, file checks | error.file_type (or the screen's own, such as student.homework.file_error_type) |
| photo_location | file checks | error.photo_location |
| file_too_large | prepare_upload, file checks | error.file_too_large (or student.homework.file_error_too_large) |
| rate_limited | prepare_upload, count_file_check, chat | error.rate_limited |
| upload_limit | prepare_upload | error.upload_limit |
| archived | adding an assignment to an archived class, section or subject | admin.classes.error_archived |
| in_use | archiving a class, section or subject | admin.classes.error_in_use |
| email_change_refused | changing a login email | admin.users.email_change_refused |
| bad_action | log_admin_event | not shown to people; use common.error_generic if it ever appears |
| anything else | any | common.error_generic |
