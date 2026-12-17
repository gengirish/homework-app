# Messaging app copy

Every label, button, heading, helper text, confirmation, success message, empty state, loading text and error, grouped by the 9 screens in PLAN.md Phase A, with shared sections first and push wording, install steps and a glossary at the end. Task A.6. This file replaces `ui-copy.md` for the messaging app; `ui-copy.md` is for the earlier homework app and is superseded.

## Conventions

- Each row is `id | text`. Ids are stable and unique: `area.screen.name`. Never rename an id; add a new one.
- `{braces}` are filled in by the app. Never show the braces.
- Sentence case. No exclamation marks, no emoji. Address the reader as "you". Short sentences, plain words.
- Errors say what happened and what to do next. They never blame the person, and never show a phone number, an email, an id or technical detail.
- No text reveals another person's phone number, or whether an account exists for a number. Only admin screens show phone numbers, and only the admin's own people list.
- Times are shown in the viewer's own device time zone (M13), for example "Today, 4:30 pm", "Yesterday, 9:05 am", "Mon 14 Dec, 8:00 am". The full date is shown on older messages. Times come from the database clock.
- Phone examples in this file are all from +44 7700 900000 to 900999. Emails use example.com. Names are invented.
- Hindi and Arabic are not drafted. When they are, a native speaker must check them.
- Items marked **[review]** in the last section need the client or a lawyer to read them before launch.

## Decisions about wording

- **One message for a wrong number and a wrong password.** The sign-in screen cannot say which one was wrong, because that would tell a stranger whether a family is a client (decision K1).
- **Suspended and deactivated are shown only after the right password.** Before that, the person sees the normal "could not sign you in" message.
- **"Removed by admin" is the label on a hidden message.** The reason an admin types is never shown to members. Only admins see it.
- **The word "coordinator" is used in messages to families**, because that is who they already know. Admin screens say "admin" because leads and coordinators both have the powers.

## 1. Shared (`common`, `err`, `file`, `role`, `time`)

| Id | Text |
|---|---|
| common.loading | Loading. One moment. |
| common.loading_list | Loading your list. |
| common.retry | Try again |
| common.back | Go back |
| common.cancel | Cancel |
| common.save | Save |
| common.saved | Saved. |
| common.close | Close |
| common.done | Done |
| common.continue | Continue |
| common.confirm | Yes, go ahead |
| common.search | Search |
| common.search_none | Nothing matches your search. Check the spelling, or clear the search. |
| common.sign_out | Sign out |
| common.sign_out_done | You have signed out. |
| common.sign_out_confirm_title | Sign out? |
| common.sign_out_confirm_body | You will stop getting notifications on this phone until you sign in again. |
| common.sign_out_shared_phone | If other people use this phone, sign out when you finish. |
| common.refresh | Refresh |
| common.show | Show |
| common.hide | Hide |
| common.copy | Copy |
| common.copied | Copied. |
| err.generic | Something went wrong on our side. Try again in a minute. If it keeps happening, tell your coordinator. |
| err.offline | You are not connected to the internet. Check your connection and try again. |
| err.load_failed | Something went wrong on our side. Nothing was changed. Try again, and if it keeps happening, contact support. |
| err.offline_banner | You are offline. You can read what is already here. New messages will come when you are back online. |
| err.back_online | You are back online. |
| err.slow | This is taking longer than usual. Wait a moment, or try again. |
| err.not_found | We could not find that page. Go back to your groups and try again. |
| err.rate_limited | You are doing that too quickly. Wait a minute and try again. |
| err.no_permission | You do not have access to this page. If you think you should, ask your coordinator. |
| err.no_permission_item | You cannot open this. It may not be meant for you, or it may have been removed. |
| err.not_available | This is not available. |
| err.session_ended | You have been signed out. Sign in again to carry on. |
| err.session_ended_action | Sign in |
| err.account_suspended | Your account is paused, so you cannot use the app for now. Please speak to your coordinator. |
| err.account_deactivated | This account is no longer in use. Please speak to your coordinator. |
| err.wrong_state | That cannot be done right now. Refresh the page and look again. |
| err.update_available | A new version of the app is ready. |
| err.update_action | Update now |
| role.teacher | Teacher |
| role.student | Student |
| role.parent | Parent of {first_name} |
| role.parent_two | Parent of {first_name} and {second_first_name} |
| role.parent_many | Parent of {first_name} and {count} others |
| role.parent_unlinked | Parent |
| role.admin | Admin |
| role.lead | Lead admin |
| role.you | You |
| time.today | Today |
| time.yesterday | Yesterday |
| time.just_now | Just now |
| time.date_separator_today | Today |
| time.date_separator_yesterday | Yesterday |
| time.zone_note | Times are shown in your phone's time. |
| file.err_type | You can only send photos and PDFs. Choose a JPG, PNG or PDF. |
| file.err_too_large | This file is too big. The most we can send is 10 MB. A photo can be smaller if you take it again, or choose a smaller size. |
| file.err_upload_failed | We could not send that file. Check your connection and try again. |
| file.err_upload_stopped | The upload stopped. Tap to try again. |
| file.err_empty | This file is empty. Choose another one. |
| file.err_unreadable | We could not open this file. Choose another one. |
| file.err_photo_convert | We could not prepare this photo. Try taking it again, or send a screenshot of it. |
| file.converting | Getting your photo ready. One moment. |
| file.converting_heic | Changing this iPhone photo so everyone can see it. One moment. |
| file.uploading | Sending {file_name}. {percent}% |
| file.uploading_short | Sending. |
| file.retry | Try sending again |
| file.upload_cancel | Stop sending |
| file.upload_cancelled | Stopped. Nothing was sent. |
| file.remove_selected | Remove this file |
| file.too_many | You can send one file at a time. |
| file.link_expired | This file link has stopped working. Close it and open the file again. |
| file.open_failed | We could not open this file. Try again. |
| file.pdf_label | PDF |
| file.photo_label | Photo |
| file.size_mb | {size} MB |
| file.rules | Photos (JPG or PNG) and PDFs, up to 10 MB. |

## 2. Sign in (`signin`)

Screen 1 of 9. Used once per phone. People stay signed in until they sign out.

| Id | Text |
|---|---|
| signin.title | Sign in |
| signin.intro | Use your mobile number and the password your coordinator gave you. |
| signin.phone.label | Mobile number |
| signin.phone.helper | The number your coordinator has for you. |
| signin.phone.placeholder | 7700 900123 |
| signin.country.label | Country |
| signin.country.uae | United Arab Emirates (+971) |
| signin.country.us | United States (+1) |
| signin.country.uk | United Kingdom (+44) |
| signin.country.india | India (+91) |
| signin.country.other | Other country |
| signin.country.search | Search for a country |
| signin.password.label | Password |
| signin.password.helper | Your own password. It is not the same as anyone else's. |
| signin.password.show | Show password |
| signin.password.hide | Hide password |
| signin.submit | Sign in |
| signin.loading | Signing you in. |
| signin.no_signup | You cannot make an account yourself. Your coordinator makes it for you. |
| signin.forgot_link | Forgot your password? |
| signin.forgot.title | Forgot your password? |
| signin.forgot.body | Your coordinator can give you a new one in a few seconds. Send them a message on the usual channel, say your name and that you need a new password. |
| signin.forgot.no_email | We do not send emails or codes. |
| signin.forgot.back | Back to sign in |
| signin.help_link | Need help signing in? |
| signin.help.body | Check that you chose the right country and typed your number without the first zero. If it still does not work, ask your coordinator. |
| signin.err.credentials | We could not sign you in. Check your mobile number and password, then try again. |
| signin.err.phone_format | That number does not look right. Check the country and the digits, then try again. |
| signin.err.phone_empty | Enter your mobile number. |
| signin.err.password_empty | Enter your password. |
| signin.err.too_many | There have been too many tries. Wait a few minutes, then try again. |
| signin.err.suspended | Your account is paused, so you cannot sign in for now. Please speak to your coordinator. |
| signin.err.deactivated | This account is no longer in use. Please speak to your coordinator. |
| signin.err.offline | You are not connected to the internet. Check your connection and try again. |
| signin.err.generic | We could not sign you in just now. Try again in a minute. |
| signin.err.session_other_user | Someone else is signed in on this phone. Sign out first, then sign in again. |
| signin.err.admin_password_short | Admin passwords need at least 12 characters. |
| signin.change_password.title | Choose your own password |
| signin.change_password.intro | You signed in with the password your coordinator gave you. You can keep it, or choose one only you know. |
| signin.change_password.current | Current password |
| signin.change_password.new | New password |
| signin.change_password.confirm | Type the new password again |
| signin.change_password.rules | Use at least 8 characters. Admins need at least 12. A few words together make a good password. |
| signin.change_password.submit | Save new password |
| signin.change_password.skip | Not now |
| signin.change_password.success | Your password is changed. |
| signin.change_password.err_current | That is not your current password. Try again. |
| signin.change_password.err_short | Your new password is too short. Use at least {min} characters. |
| signin.change_password.err_mismatch | The two passwords are not the same. Type them again. |
| signin.change_password.err_same | Your new password must be different from the old one. |
| signin.change_password.err_weak | That password is too easy to guess. Try a few words together. |
| signin.account_paused.title | Your account is paused |
| signin.account_paused.body | You cannot use the app for now. Please speak to your coordinator. |

## 3. Install and allow notifications (`install`)

Screen 2 of 9. Shown after the first sign-in, and again from the menu on "Get notifications". Written for a parent who has never installed a web app. The app picks the Android or iPhone steps from the phone.

### 3.1 Welcome and choosing

| Id | Text |
|---|---|
| install.title | Put the app on your home screen |
| install.intro | This lets you open the app like any other app, and get a notification when someone writes in your groups. It takes about one minute. |
| install.why_title | Why do this? |
| install.why_body | The app opens faster, the icon shows a number or a dot when you have new messages, and you do not need to type the address again. |
| install.free_note | It does not use the app store and it does not cost anything. |
| install.choose_title | Which phone do you have? |
| install.choose_android | Android phone |
| install.choose_iphone | iPhone |
| install.choose_other | Computer or tablet |
| install.step_label | Step {n} of {total} |
| install.next | Next |
| install.previous | Previous step |
| install.skip | Not now |
| install.skip_note | You can do this later from the menu. |
| install.already_title | The app is already on your home screen |
| install.already_body | Open it from there, so you get notifications. |
| install.done_title | The app is on your home screen |
| install.done_body | Open it from your home screen from now on. Next, allow notifications so you do not miss a message. |
| install.done_button | Allow notifications |
| install.shared_phone_note | If other people use this phone, sign out when you finish. |

### 3.2 Android (Chrome)

| Id | Text |
|---|---|
| install.android.title | Add the app on an Android phone |
| install.android.open_chrome | Open this page in Chrome. If you see this page in another browser, tap the three dots, then Open in Chrome. |
| install.android.step1 | Tap the three dots in the top right corner of Chrome. |
| install.android.step2 | Tap Install app. If you do not see it, tap Add to Home screen. |
| install.android.step3 | Tap Install, then tap Install again if Chrome asks. |
| install.android.step4 | Find the new app icon on your home screen and tap it to open. |
| install.android.button | Install the app |
| install.android.button_hint | If this button does nothing, use the steps above. |
| install.android.prompt_cancelled | No problem. You can install the app later from the menu. |
| install.android.not_chrome | This works best in Chrome. Open this page in Chrome to continue. |
| install.android.success | The app is on your home screen. |
| install.android.err_not_possible | We could not add the app from here. Follow the steps above. |

### 3.3 iPhone (Safari)

| Id | Text |
|---|---|
| install.iphone.title | Add the app on an iPhone |
| install.iphone.need_ios | Notifications on an iPhone need iOS 16.4 or later. To check, open Settings, then General, then About. If your iPhone is older, you can still use the app, but you will not get notifications. |
| install.iphone.open_safari | Open this page in Safari, the blue compass icon. It will not work from inside another app. |
| install.iphone.step1 | Tap the Share button. It is the square with an arrow pointing up, at the bottom of the screen. |
| install.iphone.step2 | Scroll down and tap Add to Home Screen. |
| install.iphone.step3 | Tap Add in the top right corner. |
| install.iphone.step4 | Close Safari. Find the new app icon on your home screen and tap it to open. |
| install.iphone.step5 | Sign in again in the app, then allow notifications when it asks. |
| install.iphone.why_again | Your iPhone keeps the app separate from Safari, so you sign in once more. |
| install.iphone.not_safari | This only works in Safari. Open this page in Safari to continue. |
| install.iphone.too_old | This iPhone needs iOS 16.4 or later to get notifications. You can still open the app and read your messages. |
| install.iphone.in_app_browser | You are looking at this page inside another app. Tap the three dots or the Share button and choose Open in Safari. |
| install.iphone.notifications_need_home | On an iPhone, notifications only work after you add the app to your home screen and open it from there. |

### 3.4 Allow notifications

| Id | Text |
|---|---|
| notify.title | Get a notification when someone writes |
| notify.explain | When someone writes in one of your groups, your phone will show the group name, who wrote, and the first line. You will never see anyone's phone number. |
| notify.explain_privacy | We only use notifications for messages in your groups. We do not send adverts. |
| notify.explain_control | You can turn them off at any time in your phone settings. |
| notify.allow | Allow notifications |
| notify.later | Not now |
| notify.waiting | Your phone is asking you now. Tap Allow. |
| notify.success_title | Notifications are on |
| notify.success_body | You will see a notification on this phone when someone writes in your groups. |
| notify.test_button | Send me a test notification |
| notify.test_sent | We sent a test notification. It should arrive in a few seconds. |
| notify.test_title | Test from the app |
| notify.test_body | This is how a message will look. |
| notify.test_not_received | Did it not arrive? Check that your phone is not in silent or Do Not Disturb mode. |
| notify.test_sending | Sending a test. |
| notify.test_no_device | This phone is not set up for notifications yet. Turn them on first, then try again. |
| notify.test_too_many | You have sent three tests in the last few minutes. Wait ten minutes, then try again. |
| notify.test_no_answer | The notification service did not answer. Try again in a minute. |
| notify.test_not_configured | Notifications are not switched on for this app yet. Tell your coordinator. |
| notify.first_continue | Go to my groups |
| notify.status_on | Notifications are on for this phone. |
| notify.status_off | Notifications are off for this phone. |
| notify.status_blocked | Notifications are blocked for this phone. |
| notify.turn_off | Turn off notifications on this phone |
| notify.turned_off | Notifications are off on this phone. You will still see new messages when you open the app. |
| notify.skipped | Notifications are off. You will still see new messages and numbers when you open the app. |
| notify.reminder_banner | Turn on notifications so you do not miss a message. |
| notify.reminder_action | Turn on |
| notify.reminder_dismiss | Not now |
| notify.err_unsupported | This phone or browser cannot show notifications. You can still read your messages when you open the app. |
| notify.err_subscribe_failed | We could not turn on notifications. Try again in a minute. |
| notify.err_offline | You need to be online to turn on notifications. Check your connection and try again. |

### 3.5 If notifications are blocked

| Id | Text |
|---|---|
| notify.blocked.title | Notifications are blocked |
| notify.blocked.body | You said no earlier, or your phone is blocking them. The app cannot turn them on again by itself. You can switch them on in your phone settings. |
| notify.blocked.android_title | On an Android phone |
| notify.blocked.android_step1 | Press and hold the app icon on your home screen, then tap App info. |
| notify.blocked.android_step2 | Tap Notifications. |
| notify.blocked.android_step3 | Turn on Allow notifications. |
| notify.blocked.android_chrome | If you are using Chrome and not the app, tap the lock icon next to the address, tap Permissions, then turn on Notifications. |
| notify.blocked.iphone_title | On an iPhone |
| notify.blocked.iphone_step1 | Open Settings on your iPhone. |
| notify.blocked.iphone_step2 | Scroll down and tap the name of this app. If you cannot find it, tap Notifications and look for it there. |
| notify.blocked.iphone_step3 | Tap Notifications, then turn on Allow notifications. |
| notify.blocked.iphone_not_listed | If the app is not in the list, it may not be on your home screen yet. Follow the steps to add it, open it from there, then allow notifications. |
| notify.blocked.silent | Notifications can also be quiet if your phone is on silent, in Do Not Disturb, or in a Focus mode. Check those too. |
| notify.blocked.recheck | I have changed it |
| notify.blocked.still_blocked | Notifications are still blocked. Check your phone settings and try again. |
| notify.blocked.now_on | Notifications are on. |
| notify.blocked.skip | I will do this later |
| notify.blocked.ask_coordinator | Still stuck? Ask your coordinator to help. |

## 4. My groups (`groups`)

Screen 3 of 9. Teachers, students and parents. Each row shows the group name, the last message, its time, and a number for unread messages.

| Id | Text |
|---|---|
| groups.title | Your groups |
| groups.subtitle | {count} groups |
| groups.subtitle_one | 1 group |
| groups.search.placeholder | Search your groups |
| groups.unread_total | {count} new |
| groups.unread_badge | {count} unread |
| groups.unread_badge_many | 99+ unread |
| groups.last_message.you | You: {first_line} |
| groups.last_message.sender | {sender}: {first_line} |
| groups.last_message.photo | Photo |
| groups.last_message.pdf | PDF |
| groups.last_message.removed | Removed by admin |
| groups.last_message.none | No messages yet |
| groups.row.members | {count} members |
| groups.row.label_subject_class | {subject}, {class} |
| groups.filter.all | All |
| groups.filter.unread | Unread |
| groups.menu.notifications | Notifications |
| groups.menu.install | Add to home screen |
| groups.menu.password | Change my password |
| groups.menu.help | Help |
| groups.menu.sign_out | Sign out |
| groups.empty.title | You are not in any groups yet |
| groups.empty.body | Your coordinator adds you to your groups. When they do, they will appear here. |
| groups.empty.action | Refresh |
| groups.empty_unread | Nothing unread. You are up to date. |
| groups.empty_search | No group matches your search. Check the spelling, or clear the search. |
| groups.loading | Loading your groups. |
| groups.err.load | We could not load your groups. |
| groups.err.offline | You are offline. Your groups will update when you are back online. |
| groups.notice.added | You have been added to {group}. |
| groups.notice.removed | You were removed from a group. It no longer appears here. |
| groups.notice.archived | A group has been archived. It no longer appears here. Ask your coordinator if you need it. |
| groups.no_permission | You do not have access to this page. Sign in again, or ask your coordinator. |
| groups.account.paused | Your account is paused, so you cannot use the app for now. Please speak to your coordinator. |
| groups.badge.notifications_off | Notifications are off. Turn them on. |
| groups.admin_hint | You are signed in as an admin. Open the admin area to see every group. |
| groups.admin_link | Admin area |

## 5. Group chat (`chat`)

Screen 4 of 9. Text up to 2,000 characters, photos and PDFs. Nobody can edit or delete a message. Admins can remove one.

### 5.1 Header, list and states

| Id | Text |
|---|---|
| chat.header.members | {count} members |
| chat.header.info | Group info |
| chat.header.back | Back to groups |
| chat.loading | Loading messages. |
| chat.loading_older | Loading earlier messages. |
| chat.load_older | Show earlier messages |
| chat.no_more | This is the start of the group. |
| chat.empty.title | No messages yet |
| chat.empty.body | Say hello to the group. Everyone in it can see your name. |
| chat.empty.admin_hint | You are looking at this group as an admin. |
| chat.new_messages | {count} new messages |
| chat.new_messages_one | 1 new message |
| chat.jump_latest | Go to latest |
| chat.unread_divider | New messages |
| chat.sender.you | You |
| chat.time.sent | Sent {time} |
| chat.status.sending | Sending |
| chat.status.sent | Sent |
| chat.status.failed | Not sent |
| chat.err.load | We could not load the messages. |
| chat.err.offline | You are offline. You can read what is already here. You can send when you are back online. |
| chat.err.reconnecting | Reconnecting. |
| chat.err.reconnected | You are back online. |
| chat.err.not_a_member | You are not in this group. If you think you should be, ask your coordinator. |
| chat.err.removed_from_group | You were removed from this group, so you cannot open it now. |
| chat.err.group_archived | This group has been archived, so it is read only. |
| chat.err.not_found | We could not find this group. Go back to your groups and try again. |
| chat.no_permission | You do not have access to this group. If you think you should, ask your coordinator. |

### 5.2 Composer

| Id | Text |
|---|---|
| chat.composer.placeholder | Write a message |
| chat.composer.send | Send |
| chat.composer.sending | Sending. |
| chat.composer.attach | Add a photo or PDF |
| chat.composer.attach_photo | Photo |
| chat.composer.attach_camera | Take a photo |
| chat.composer.attach_pdf | PDF |
| chat.composer.caption_placeholder | Add a note, if you like |
| chat.composer.count | {count} of 2,000 |
| chat.composer.err_too_long | Your message is too long. The most you can send is 2,000 characters. Split it into two messages. |
| chat.composer.err_empty | Write a message or add a file first. |
| chat.composer.err_send_failed | We could not send your message. Check your connection and try again. |
| chat.composer.err_offline | You are offline. We will keep your message here. Tap Send when you are back online. |
| chat.composer.retry | Try sending again |
| chat.composer.discard | Discard |
| chat.composer.disabled_archived | This group is archived. You cannot write in it. |
| chat.composer.disabled_paused | Your account is paused, so you cannot write for now. Please speak to your coordinator. |
| chat.composer.rule_note | Everyone in this group can see your name. Nobody can edit or delete a message, so check it before you send. |
| chat.composer.rule_note_short | Messages cannot be edited or deleted. |

### 5.3 Messages and attachments

| Id | Text |
|---|---|
| chat.message.removed | Removed by admin |
| chat.message.removed_by_you | You wrote a message that was removed by an admin. |
| chat.message.removed_admin_view | Removed by admin. You can see the original because you are an admin. |
| chat.message.photo_alt | Photo from {sender} |
| chat.message.photo_open | Open photo |
| chat.message.photo_loading | Loading photo. |
| chat.message.photo_err | We could not load this photo. Tap to try again. |
| chat.message.pdf_open | Open PDF |
| chat.message.pdf_download | Download PDF |
| chat.message.pdf_pages | PDF, {size} MB |
| chat.message.pdf_err | We could not open this PDF. Tap to try again. |
| chat.message.attachment_removed | This file was removed by an admin. |
| chat.message.attachment_link_expired | This link has stopped working. Close it and open the file again. |
| chat.message.read_more | Read more |
| chat.message.read_less | Show less |
| chat.message.link_note | Links are not opened for you here. Copy the link only if you trust the sender. |
| chat.message.sender_removed_person | {name} (no longer in this group) |
| chat.message.sender_label_admin | Admin |
| chat.viewer.close | Close |
| chat.viewer.save | Save to my phone |
| chat.viewer.next | Next |
| chat.viewer.previous | Previous |

### 5.4 Flagged messages

A message with a phone number, an email address, a link or words like "WhatsApp me" is sent as normal and flagged for admins (M10). Nobody in the group is told, including the sender (lead decision, 15 Dec 2026: telling the sender teaches them to reword it). Members learn that admins can read every group from `info.rules_body`.

## 6. Group info (`info`)

Screen 5 of 9. Names and labels only. Never a phone number or email, for any role. Admins see the same screen, with an extra link to the admin group page.

| Id | Text |
|---|---|
| info.title | Group info |
| info.group_name | {group} |
| info.subject_class | {subject}, {class} |
| info.members_title | Members |
| info.members_count | {count} members |
| info.members_count_one | 1 member |
| info.you_suffix | (you) |
| info.search_members | Search members |
| info.search_none | No member matches your search. |
| info.section_teachers | Teachers |
| info.section_students | Students |
| info.section_parents | Parents |
| info.section_admins | Admins |
| info.privacy_title | About privacy |
| info.privacy_body | In this group you see names only. Phone numbers and emails are never shown. There are no private messages. Everything written here stays in this group. |
| info.rules_title | About messages |
| info.rules_body | Messages cannot be edited or deleted. Only an admin can remove a message. Admins can read every group. |
| info.notifications_title | Notifications |
| info.notifications_on | You get a notification for new messages in this group. |
| info.notifications_off | Notifications are off on this phone. |
| info.notifications_action | Change notification settings |
| info.archived_notice | This group has been archived. You can no longer write in it. |
| info.admin_link | Open in admin area |
| info.loading | Loading group info. |
| info.err.load | We could not load the group info. Try again. |
| info.err.not_a_member | You are not in this group. |
| info.no_permission | You do not have access to this group. If you think you should, ask your coordinator. |
| info.empty_members | There is nobody in this group yet. |
| info.leave_hint | To leave a group, ask your coordinator. |

## 7. Admin people (`people`)

Screen 6 of 9. Create, edit, reset password, suspend, link parent. Leads and coordinators have equal powers, except that only a lead can make or remove an admin. Admins are the only people who ever see phone numbers.

### 7.1 List

| Id | Text |
|---|---|
| people.title | People |
| people.add | Add a person |
| people.search.placeholder | Search by name or number |
| people.filter.all | Everyone |
| people.filter.teachers | Teachers |
| people.filter.students | Students |
| people.filter.parents | Parents |
| people.filter.admins | Admins |
| people.filter.paused | Paused |
| people.filter.inactive | No longer in use |
| people.row.phone | {phone} |
| people.row.groups | In {count} groups |
| people.row.groups_one | In 1 group |
| people.row.groups_none | Not in any group |
| people.row.status_active | Active |
| people.row.status_suspended | Paused |
| people.row.status_deactivated | No longer in use |
| people.row.last_seen | Last seen {time} |
| people.row.never_signed_in | Has not signed in yet |
| people.empty | There are no people yet. Add the first one. |
| people.empty_search | No one matches your search. Check the spelling or clear the search. |
| people.empty_filter | Nobody is in this list. |
| people.loading | Loading people. |
| people.err.load | We could not load the people. |
| people.no_permission | Only admins can manage people. |

### 7.2 Add or edit a person

| Id | Text |
|---|---|
| people.form.create_title | Add a person |
| people.form.edit_title | Edit {name} |
| people.form.name.label | Full name |
| people.form.name.helper | As it should appear to the group. |
| people.form.display_name.label | Name shown in groups |
| people.form.display_name.helper | Leave empty to use the full name. For a parent, use the name families know them by. |
| people.form.role.label | Role |
| people.form.role.teacher | Teacher |
| people.form.role.student | Student |
| people.form.role.parent | Parent |
| people.form.role.admin | Admin |
| people.form.role.admin_lead_only | Only a lead can make an admin. |
| people.form.phone.label | Mobile number |
| people.form.phone.helper | This is the person's login. Only admins can see it. |
| people.form.phone.example | For example +44 7700 900123 |
| people.form.shared_phone_help | The student has no phone, or uses a parent's? Use the parent's number with a letter added, for example +44 7700 900123b. The student then signs in with that. |
| people.form.email.label | Email (optional) |
| people.form.email.helper | Only admins can see this. We do not send emails to it. |
| people.form.email.example | name@example.com |
| people.form.password.label | Password |
| people.form.password.helper | The person signs in with this. Choose an easy one, or use the suggestion. |
| people.form.password.suggest | Suggest a password |
| people.form.password.suggested | Suggested: {password} |
| people.form.password.admin_rule | Admin passwords need at least 12 characters. |
| people.form.password.rule | Use at least 8 characters. |
| people.form.link_parent.label | Parent of |
| people.form.link_parent.helper | Choose the student this parent is connected to. A parent can be linked to more than one student. |
| people.form.link_parent.add | Link another student |
| people.form.link_parent.none | No students found. Add the student first. |
| people.form.submit_create | Create account |
| people.form.submit_save | Save changes |
| people.form.saved | Your changes are saved. |
| people.form.err.name_empty | Enter the person's name. |
| people.form.err.phone_empty | Enter a mobile number. |
| people.form.err.phone_format | That number does not look right. Check the country code and the digits. |
| people.form.err.phone_taken | This number is already used by someone. Each person needs their own login. For a student on a parent's phone, add a letter to the end. |
| people.form.err.email_format | That email does not look right. Check it and try again. |
| people.form.err.password_short | The password is too short. Use at least {min} characters. |
| people.form.err.role_not_allowed | Only a lead can make or change an admin. |
| people.form.err.save | We could not save the changes. Try again. |
| people.form.err.self_role | You cannot change your own role. |

### 7.3 Account made, with the password shown once

| Id | Text |
|---|---|
| people.created.title | Account created for {name} |
| people.created.body | Send the mobile number and password to {name} on your usual channel. |
| people.created.password_label | Password |
| people.created.password_once | This is the only time you can see this password. After you leave this page, you can only set a new one. |
| people.created.copy | Copy password |
| people.created.copy_message | Copy a message to send |
| people.created.message_template | Hello {name}, your account for the group app is ready. Sign in with your mobile number {phone} and the password {password}. You can change the password after you sign in. |
| people.created.next_add_to_group | Add to a group |
| people.created.next_add_another | Add another person |
| people.created.next_done | Done |
| people.created.leave_confirm | Have you copied the password? You cannot see it again. |

### 7.4 Reset password

| Id | Text |
|---|---|
| people.reset.button | Reset password |
| people.reset.title | Reset password for {name}? |
| people.reset.body | We will make a new easy password. The old one stops working at once. {name} will be signed out of every phone. |
| people.reset.confirm | Make a new password |
| people.reset.working | Making a new password. |
| people.reset.success_title | New password for {name} |
| people.reset.success_body | Send it to {name} on your usual channel. |
| people.reset.password_once | This is the only time you can see this password. After you leave this page, you can only set another new one. |
| people.reset.copy | Copy password |
| people.reset.custom | Choose my own instead |
| people.reset.err | We could not reset the password. Try again. |
| people.reset.err_admin_by_coordinator | Only a lead can reset an admin's password. |
| people.reset.err_own | To change your own password, use Change my password in the menu. |

### 7.5 Suspend, deactivate, reactivate

| Id | Text |
|---|---|
| people.suspend.button | Suspend |
| people.suspend.title | Suspend {name}? |
| people.suspend.body | {name} cannot use the app until you switch the account back on. They are signed out at once, on every phone. Their old messages stay in the groups. |
| people.suspend.reason.label | Reason (only admins see this) |
| people.suspend.confirm | Suspend {name} |
| people.suspend.success | {name} is suspended. |
| people.suspend.err | We could not suspend this account. Try again. |
| people.suspend.err_self | You cannot suspend your own account. |
| people.suspend.err_lead | Only a lead can suspend an admin. |
| people.reactivate.button | Switch back on |
| people.reactivate.title | Switch {name} back on? |
| people.reactivate.body | {name} can sign in again with their current password. If you are not sure they remember it, reset it. |
| people.reactivate.confirm | Switch back on |
| people.reactivate.success | {name} can use the app again. |
| people.deactivate.button | Deactivate |
| people.deactivate.title | Deactivate {name}? |
| people.deactivate.body | Use this when someone has left for good. {name} cannot sign in and is signed out at once. Their messages stay in the groups, under their name, as a record. |
| people.deactivate.reason.label | Reason (only admins see this) |
| people.deactivate.confirm | Deactivate {name} |
| people.deactivate.success | {name} is deactivated. |
| people.deactivate.err | We could not deactivate this account. Try again. |
| people.deactivate.err_self | You cannot deactivate your own account. |
| people.deactivate.note | Nothing is deleted. You can switch the account back on later if you need to. |
| people.status.label | Status |
| people.status.err_no_contacts | This account has no phone number on file, so it cannot be switched back on. Make a new account for this person instead. |

### 7.6 Make or remove an admin (leads only)

| Id | Text |
|---|---|
| people.admin.make_button | Make admin |
| people.admin.make_title | Make {name} an admin? |
| people.admin.make_body | Admins can see every group, every phone number and every email, and can remove messages. Only do this for people you trust with that. |
| people.admin.make_password | Admins need a password of at least 12 characters. You will choose one next. |
| people.admin.make_confirm | Make {name} an admin |
| people.admin.make_success | {name} is now an admin. |
| people.admin.remove_button | Remove admin rights |
| people.admin.remove_title | Remove admin rights from {name}? |
| people.admin.remove_body | {name} will no longer see the admin area, other people's numbers or hidden messages. They keep their account and groups. |
| people.admin.remove_confirm | Remove admin rights |
| people.admin.remove_success | {name} is no longer an admin. |
| people.admin.err_lead_only | Only a lead can make or remove an admin. |
| people.admin.err_last_lead | There must be at least one lead. You cannot remove the last one. |
| people.admin.err | We could not change this. Try again. |

### 7.7 Person page and parent links

| Id | Text |
|---|---|
| people.detail.title | {name} |
| people.detail.contact_title | Contact (admins only) |
| people.detail.groups_title | Groups |
| people.detail.groups_empty | Not in any group yet. |
| people.detail.add_to_group | Add to a group |
| people.detail.children_title | Parent of |
| people.detail.parents_title | Parents |
| people.detail.parents_empty | No parent linked yet. |
| people.detail.children_empty | No student linked yet. |
| people.detail.activity_title | Activity |
| people.detail.created | Account made {time} |
| people.detail.last_seen | Last seen {time} |
| people.detail.push_on | Notifications are on for {count} phone. |
| people.detail.push_off | Notifications are off. |
| people.detail.sessions_signout | Sign out of every phone |
| people.link.title | Link a parent |
| people.link.search | Search for a student |
| people.link.add | Link |
| people.link.remove | Unlink |
| people.link.remove_confirm | Unlink {parent} from {student}? They stay in any groups they are already in. |
| people.link.success | {parent} is now linked to {student}. |
| people.link.removed | {parent} is no longer linked to {student}. |
| people.link.err_not_parent | Only a parent can be linked to a student. |
| people.link.err | We could not link them. Try again. |
| people.link.note_groups | When you add a student to a group, you will be asked if you want to add their parents too. |

## 8. Admin groups (`agroups`)

Screen 7 of 9. Create a group, choose members, archive, restore. A student in four subjects is in four groups. A person added later sees the whole history (M5). A person removed loses all access at once (M6). Archived groups are read only and vanish from members' lists (M7).

### 8.1 List

| Id | Text |
|---|---|
| agroups.title | Groups |
| agroups.add | Create a group |
| agroups.search.placeholder | Search groups |
| agroups.filter.active | Active |
| agroups.filter.archived | Archived |
| agroups.filter.all | All |
| agroups.filter.subject | Subject |
| agroups.filter.class | Class |
| agroups.row.members | {count} members |
| agroups.row.last_active | Last message {time} |
| agroups.row.no_messages | No messages yet |
| agroups.row.archived_badge | Archived |
| agroups.row.flags | {count} to review |
| agroups.empty | There are no groups yet. Create the first one. |
| agroups.empty_archived | There are no archived groups. |
| agroups.empty_search | No group matches your search. Check the spelling or clear the search. |
| agroups.loading | Loading groups. |
| agroups.err.load | We could not load the groups. |
| agroups.no_permission | Only admins can manage groups. |

### 8.2 Create or edit a group

| Id | Text |
|---|---|
| agroups.form.create_title | Create a group |
| agroups.form.edit_title | Edit group |
| agroups.form.name.label | Group name |
| agroups.form.name.helper | Members see this name. For example, Year 10 IGCSE Physics. |
| agroups.form.subject.label | Subject |
| agroups.form.subject.placeholder | Choose a subject |
| agroups.form.subject.add_new | Add a new subject |
| agroups.form.class.label | Class |
| agroups.form.class.placeholder | Choose a class |
| agroups.form.class.add_new | Add a new class |
| agroups.form.submit_create | Create group |
| agroups.form.submit_save | Save changes |
| agroups.form.created | The group {group} is created. Add the members next. |
| agroups.form.saved | Your changes are saved. |
| agroups.form.err.name_empty | Enter a group name. |
| agroups.form.err.subject_empty | Choose a subject. |
| agroups.form.err.class_empty | Choose a class. |
| agroups.form.err.name_taken | A group with this name already exists. Choose a different name. |
| agroups.form.err.save | We could not save the group. Try again. |
| agroups.form.err.archived | This group is archived. Restore it before you change it. |

### 8.3 Members

| Id | Text |
|---|---|
| agroups.members.title | Members of {group} |
| agroups.members.count | {count} members |
| agroups.members.add | Add members |
| agroups.members.add_search | Search by name |
| agroups.members.add_role_filter | Show |
| agroups.members.add_selected | Add {count} people |
| agroups.members.add_selected_one | Add 1 person |
| agroups.members.already_in | Already in this group |
| agroups.members.empty | Nobody is in this group yet. Add the teacher, the students and their parents. |
| agroups.members.empty_search | Nobody matches your search. |
| agroups.members.add_parents_title | Add their parents too? |
| agroups.members.add_parents_body | {count} parents are linked to the students you chose. |
| agroups.members.add_parents_body_one | 1 parent is linked to the students you chose. |
| agroups.members.add_parents_yes | Add students and parents |
| agroups.members.add_parents_no | Add students only |
| agroups.members.add_history_note | New members can read the whole history of this group. |
| agroups.members.add_success | {count} people added to {group}. |
| agroups.members.add_success_one | {name} is added to {group}. |
| agroups.members.add_err | We could not add everyone. Try again. |
| agroups.members.add_err_archived | You cannot add people to an archived group. Restore it first. |
| agroups.members.add_err_full | A group can have up to 200 members. Remove someone first, or start another group. |
| agroups.members.add_err_inactive | {name} is paused or no longer in use, so we did not add them. |
| agroups.members.remove_button | Remove from group |
| agroups.members.remove_title | Remove {name} from {group}? |
| agroups.members.remove_body | {name} loses access to this group at once, including the history. Their earlier messages stay here, under their name. |
| agroups.members.remove_confirm | Remove {name} |
| agroups.members.remove_success | {name} is removed from {group}. |
| agroups.members.remove_err | We could not remove them. Try again. |
| agroups.members.remove_last_teacher | This is the only teacher in the group. Remove them anyway? |

### 8.4 Archive and restore

| Id | Text |
|---|---|
| agroups.archive.button | Archive group |
| agroups.archive.title | Archive {group}? |
| agroups.detail.history | History |
| agroups.archive.body | The group becomes read only and disappears from everyone's list. Admins can still read and export it. Nothing is deleted. You can restore it at any time. |
| agroups.archive.confirm | Archive {group} |
| agroups.archive.success | {group} is archived. |
| agroups.archive.err | We could not archive this group. Try again. |
| agroups.restore.button | Restore group |
| agroups.restore.title | Restore {group}? |
| agroups.restore.body | The group comes back in every member's list, with its whole history. Members can write in it again. |
| agroups.restore.confirm | Restore {group} |
| agroups.restore.success | {group} is restored. |
| agroups.restore.err | We could not restore this group. Try again. |
| agroups.archived.banner | This group is archived. It is read only. |
| agroups.archived.banner_action | Restore |

## 9. Admin flags and hidden messages (`flags`)

Screen 8 of 9. A message with a phone number, email, link or phrase like "WhatsApp me" is flagged for review, not blocked. Admins can hide a message. Members then see "Removed by admin". The original stays in the audit log. Admins cannot change someone else's words.

### 9.1 Flag queue

| Id | Text |
|---|---|
| flags.title | Messages to review |
| flags.subtitle | {count} to review |
| flags.filter.open | To review |
| flags.filter.reviewed | Reviewed |
| flags.filter.hidden | Hidden |
| flags.filter.group | Group |
| flags.filter.person | Sender |
| flags.row.reason_phone | Looks like a phone number |
| flags.row.reason_email | Looks like an email address |
| flags.row.reason_link | Contains a link |
| flags.row.reason_phrase | Asks to move the chat elsewhere |
| flags.row.reason_number_words | Spells out a number in words |
| flags.row.reason_other | Flagged for review |
| flags.row.from | {sender} in {group} |
| flags.row.time | {time} |
| flags.row.open | Open |
| flags.empty | Nothing to review. |
| flags.empty_reviewed | You have not reviewed anything yet. |
| flags.empty_hidden | No messages are hidden. |
| flags.loading | Loading messages to review. |
| flags.err.load | We could not load the list. Try again. |
| flags.no_permission | Only admins can review messages. |
| flags.limit_note | The check cannot read text inside photos or PDFs. Open the group to look at them. |

### 9.2 One flagged message

| Id | Text |
|---|---|
| flags.detail.title | Message to review |
| flags.detail.context | See the messages around it |
| flags.detail.why | Why it was flagged |
| flags.detail.mark_ok | This is fine |
| flags.detail.mark_ok_success | Marked as reviewed. |
| flags.detail.hide | Hide this message |
| flags.detail.open_group | Open the group |
| flags.detail.note.label | Note (only admins see this) |
| flags.detail.note.saved | Note saved. |
| flags.detail.err | We could not save that. Try again. |
| flags.detail.already_hidden | This message is already hidden. |
| flags.detail.reviewed_by | Reviewed by {admin}, {time} |

### 9.3 Hide a message

| Id | Text |
|---|---|
| flags.hide.title | Hide this message? |
| flags.hide.body | Everyone in the group will see "Removed by admin" instead. The original stays here for admins, and in the audit log. You cannot change the words, only hide them. |
| flags.hide.reason.label | Reason |
| flags.hide.reason.helper | Only admins see this. It is saved with the original. |
| flags.hide.reason.wrong_info | Wrong information |
| flags.hide.reason.sent_by_mistake | Sent by mistake |
| flags.hide.reason.contact | Contact details |
| flags.hide.reason.inappropriate | Not appropriate |
| flags.hide.reason.other | Other |
| flags.hide.reason.other_label | Tell us more |
| flags.hide.confirm | Hide message |
| flags.hide.success | The message is hidden. Members see "Removed by admin". |
| flags.hide.err_reason | Choose a reason first. |
| flags.hide.err | We could not hide this message. Try again. |
| flags.hide.err_already | This message is already hidden. |
| flags.hide.correct_hint | To correct a message, hide it, then post the right version yourself. |
| flags.hide.attachment_note | If the message has a photo or PDF, the file is hidden too. |

### 9.4 Hidden messages

Hiding can't be undone (C13, matrix MO-07): there is no restore. To correct a message, the admin hides it and posts the right version (`flags.hide.correct_hint`).

| Id | Text |
|---|---|
| flags.hidden.title | Hidden messages |
| flags.hidden.row | Hidden by {admin}, {time} |
| flags.hidden.reason | Reason: {reason} |
| flags.hidden.original_title | Original message |
| flags.hidden.original_note | Only admins can see this. Members see "Removed by admin". |
| flags.hidden.permanent | Hiding cannot be undone. To correct a message, post the right version in the group. |

### 9.5 Notification health (C.7, R11.16, MC41)

Counts and codes only: never message text, a phone number, an email or a device address.

| Id | Text |
|---|---|
| flags.push.tab | Notifications |
| flags.push.title | Notification health |
| flags.push.intro | How many notifications reached phones each day, and who has no phone set up. No message text is shown here. |
| flags.push.zone_note | Days are in your own time zone. |
| flags.push.range_label | Show |
| flags.push.range_7 | Last 7 days |
| flags.push.range_30 | Last 30 days |
| flags.push.devices | {count} phones and computers are set up for notifications. |
| flags.push.last_success | Last notification delivered {time}. |
| flags.push.never | No notification has been delivered yet. |
| flags.push.days_title | Each day |
| flags.push.col_day | Day |
| flags.push.col_sent | Delivered |
| flags.push.col_failed | Failed |
| flags.push.col_skipped | Not sent |
| flags.push.col_pending | Waiting |
| flags.push.empty_days | No notifications in this time. |
| flags.push.reasons_title | Why some were not delivered |
| flags.push.reason_row | {reason}: {count} |
| flags.push.reason.gone | The phone turned notifications off |
| flags.push.reason.rate_limited | The notification service asked us to slow down |
| flags.push.reason.server_error | The notification service had a problem |
| flags.push.reason.timeout | The notification service did not answer |
| flags.push.reason.bad_request | The phone's notification details could not be used |
| flags.push.reason.max_attempts | Gave up after 5 tries |
| flags.push.reason.expired | Too old to send (over 24 hours) |
| flags.push.reason.inactive | The person is paused |
| flags.push.reason.not_member | The person had left the group |
| flags.push.reason.group_archived | The group was archived |
| flags.push.reason.hidden | The message was hidden |
| flags.push.reason.no_device | The person has no phone set up |
| flags.push.reason.other | Other |
| flags.push.no_device_title | People with no phone set up ({count}) |
| flags.push.no_device_none | Everyone has at least one phone or computer set up. |
| flags.push.no_device_hint | They still see new messages when they open the app. Help them turn notifications on from Alerts. |
| flags.push.err_load | We could not load notification health. Try again. |

## 10. Admin group history and export (`history`)

Screen 9 of 9. Admins read any group, in full, including hidden originals, and export a group as a PDF or a spreadsheet (CSV). Exports have names, roles and database times. They never have phone numbers or emails.

### 10.1 History

| Id | Text |
|---|---|
| history.title | History of {group} |
| history.subtitle | {count} messages, {first_date} to {last_date} |
| history.admin_banner | You are reading this group as an admin. Members do not see that you have opened it. |
| history.filter.from | From |
| history.filter.to | To |
| history.filter.sender | Sender |
| history.filter.type | Type |
| history.filter.type_all | All messages |
| history.filter.type_text | Text |
| history.filter.type_photo | Photos |
| history.filter.type_pdf | PDFs |
| history.filter.type_hidden | Hidden |
| history.filter.type_flagged | Flagged |
| history.filter.clear | Clear filters |
| history.row.hidden_marker | Hidden by {admin} |
| history.row.flag_marker | Flagged |
| history.empty | There are no messages in this group yet. |
| history.empty_filter | No messages match your filters. Clear them to see everything. |
| history.loading | Loading history. |
| history.load_more | Show more |
| history.err.load | We could not load the history. Try again. |
| history.no_permission | Only admins can read a group's history. |
| history.members_tab | Members |
| history.messages_tab | Messages |
| history.files_tab | Photos and PDFs |
| history.files_empty | Nobody has sent a photo or PDF in this group. |
| history.members_removed_title | Removed members |
| history.members_removed_empty | Nobody has been removed from this group. |
| history.members_removed_row | {name}, removed {time} |
| history.change_log_title | Changes to this group |
| history.change_log_added | {admin} added {name}, {time} |
| history.change_log_removed | {admin} removed {name}, {time} |
| history.change_log_archived | {admin} archived the group, {time} |
| history.change_log_restored | {admin} restored the group, {time} |
| history.change_log_hidden | {admin} hid a message, {time} |
| history.change_log_erased | {admin} removed a message's words and file for a legal request, {time} |

### 10.2 Export

| Id | Text |
|---|---|
| history.export.button | Export |
| history.export.title | Export {group} |
| history.export.intro | This makes a copy of the group's messages that you can save or print. |
| history.export.format.label | Format |
| history.export.format.pdf | PDF, to read or print |
| history.export.format.csv | Spreadsheet (CSV), to sort and search |
| history.export.range.label | Which messages |
| history.export.range.all | Everything |
| history.export.range.dates | A range of dates |
| history.export.include_hidden.label | Hidden messages |
| history.export.include_hidden.yes | Include the original words, marked as hidden |
| history.export.include_hidden.no | Show only "Removed by admin" |
| history.export.includes_note | The export has names, roles, message times from our system, and the text. Photos and PDFs are listed by name, not copied in. |
| history.export.privacy_note | It does not contain phone numbers or emails. |
| history.export.keep_safe | Keep the file safe. It may include private conversations, and children's names. |
| history.export.submit | Make the export |
| history.export.working | Making your export. This can take a minute for a big group. |
| history.export.ready_title | Your export is ready |
| history.export.ready_body | The download link works for a few minutes. If it stops working, make the export again. |
| history.export.download | Download {file_name} |
| history.export.success_logged | We saved a note in the audit log that you made this export. |
| history.export.err | We could not make the export. Try again in a minute. |
| history.export.err_too_big | This is too much to export at once. Choose a shorter range of dates. |
| history.export.err_empty | There are no messages in that range. |
| history.export.err_link_expired | The download link has stopped working. Make the export again. |
| history.export.file_name | {group} messages {date} |
| history.export.pdf_title | Messages in {group} |
| history.export.pdf_footer | Made {time} by {admin}. Times come from the system clock. |
| history.export.csv_columns | Time, Sender, Role, Message, File, Status |
| history.export.hidden_label | Hidden by an admin |
| history.export.removed_label | Removed by admin |

## 11. Push notifications (`push`)

Shown on the lock screen and in the notification shade. Never a phone number, an email, or a file link. The group name is the title, so the sender is in the body.

| Id | Text |
|---|---|
| push.text.title | {group} |
| push.text.body | {sender}: {first_line} |
| push.photo.title | {group} |
| push.photo.body | {sender} sent a photo |
| push.photo_caption.body | {sender} sent a photo: {first_line} |
| push.pdf.title | {group} |
| push.pdf.body | {sender} sent a PDF |
| push.pdf_caption.body | {sender} sent a PDF: {first_line} |
| push.hidden.title | {group} |
| push.hidden.body | A message was removed by an admin |
| push.admin_post.body | {sender} (Admin): {first_line} |
| push.many.title | {group} |
| push.many.body | {count} new messages |
| push.many_groups.title | New messages |
| push.many_groups.body | {count} new messages in {group_count} groups |
| push.truncate_note | If the first line is long, it is cut after 100 characters. |
| push.privacy_rule | A notification never contains a phone number or email, even if the message did. If the first line looks like a phone number, an email or a link, the notification says "{sender} sent a message" instead. |
| push.sensitive.body | {sender} sent a message |
| push.tap_hint | Tap to open the group. |
| push.badge_label | {count} unread |
| push.removed_member.body | You can no longer open this group. |
| push.err_open_group | You cannot open that group now. Go to your groups. |
| push.err_open_signed_out | Sign in to see the message. |
| push.test.title | Test from the app |
| push.test.body | This is how a message will look. |

## 12. Glossary

Use these words, and only these, in every text, in the code and in guides.

| Use | Do not use | Meaning |
|---|---|---|
| group | chat room, channel, class chat, thread | A conversation for one subject and one class. Everyone in it sees the same messages |
| member | participant, user (in family-facing text) | A person who is in a group |
| coordinator | support person, school office, helpdesk | The person at the institute a family speaks to. Leads and coordinators are all "admins" in admin screens |
| admin | super admin, moderator, manager | A lead or coordinator. In family-facing text, say "coordinator" |
| lead | owner, head | An admin who can also make or remove other admins |
| removed by admin | deleted, censored, blocked | What members see in place of a hidden message |
| hide | delete, remove (for an admin action) | An admin action. The original stays for admins |
| remove (a member) | kick, delete | Take a person out of a group. Their old messages stay |
| archived | closed, deleted, ended | A group that is read only and gone from members' lists. It can be restored |
| restore | undelete, reopen | Bring an archived group back |
| suspended | banned, blocked, locked | A person's account is paused. Shown to the person as "paused" |
| deactivated | deleted, closed | A person's account is no longer in use. Nothing is deleted |
| password | passcode, PIN, credentials | The person's own password, set by a coordinator |
| sign in, sign out | log in, log out | Use these everywhere |
| notification | alert, push, ping | What appears on the phone. "Push" is for the team only |
| photo | image, picture | A JPG or PNG |
| PDF | document, attachment (in family text) | A PDF file |
| home screen | desktop, install the app | Where the app icon sits on the phone |
| mobile number | phone number (in sign-in text), username | The login. In admin text, "phone" is also fine |
| name shown in groups | nickname, handle | What members see for a person |
| Parent of {first name} | Guardian of, Mom of | The label for a parent |

## 13. Needs the client's or a lawyer's review

Before launch, someone with authority must read these. They touch privacy, children's data, consent, or the institute's promises.

1. **[review] Retention and permanence.** `info.rules_body`, `chat.composer.rule_note`, `people.deactivate.body` and `history.export.keep_safe` say that messages are never deleted and stay under a person's name. Users are in the UK, the UAE and India, and many are children. A lawyer should confirm what the app may promise, what it must say about keeping data, and how a deletion request is handled (decision M11).
2. **[review] Admin visibility.** `history.admin_banner` and `info.rules_body` say that admins can read every group. Confirm the client is happy to say this in the app, and that it matches what families have been told.
3. **[settled] Notice to the sender about flagged messages.** Dropped by the lead on 15 Dec 2026: the sender is not told. Tell the client.
4. **[review] "Removed by admin" and hidden originals.** `chat.message.removed`, `flags.hide.body` and `flags.hidden.original_note`. Confirm that members need not be told the reason (M9).
5. **[review] Notifications.** `notify.explain` and `notify.explain_privacy` say what a notification shows and that there are no adverts. Check this matches the final design. Check any consent wording needed in the UAE, UK and India for notifications to children's phones.
6. **[review] Exports.** `history.export.includes_note`, `history.export.privacy_note` and `history.export.success_logged`. Confirm who may export, and what a lawyer wants said about handling exports.
7. **[review] Admin number visibility.** `people.form.phone.helper`, `people.admin.make_body` and `people.detail.contact_title` tell admins that they can see numbers. Confirm the client's own policy for who gets admin access.
8. **[review] Family wording.** The messages that name the "coordinator" assume every family knows who that is. Confirm the right word for the client's institute (for example "your coordinator" or "the office").
9. **[review] Shared phones.** `people.form.shared_phone_help` and the sign-in help text depend on the client's answer to the shared-phone question (M2) in the login proposal.
10. **[review] Hindi and Arabic.** Not drafted. Many parents may prefer them. Ask the client.
