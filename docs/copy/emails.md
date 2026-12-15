# Emails

> **Superseded on 15 Dec 2026.** The client changed the product to a group messaging app (see `PLAN.md` and `docs/decisions.md`). Do not build from this file. It is kept for reference until phase A rewrites it.

Plain text only. Sent through Supabase custom SMTP (decision D11). Names and addresses are invented. Placeholders are in {braces}.

Rules for every email:

- Never put a password in an email, not even a temporary one.
- Say what the email is for in the first line.
- One link, one job. Links open the sign-in or reset page on the app address.
- No phone numbers or email addresses of staff. Point to "your school office".
- Times use the form "Mon 14 Dec, 8:00 pm", in India time.
- Hindi versions are not drafted yet. Add them after the English text is approved, and have a native speaker check them.

Sender name: Example School homework. Sender address: noreply@example.com.

## 1. Invite

Key: `email.invite`
Sent when: an admin creates an account and chooses "send invite". The link works once and expires after 24 hours. (Set in `supabase/config.toml`.)

Subject: Your homework account is ready

Body:

```
Hello {first_name},

Your school has made an account for you on the homework app.

To start, open this link and choose a password:

{invite_link}

The link works once and stops working after 24 hours. If it has stopped, ask your school office to send a new one.

After you choose a password, you can sign in at {app_url}

If you were not expecting this email, you can ignore it. Nothing happens until you open the link.

Example School homework
```

Example: first_name Riya, invite_link https://app.example.com/accept-invite?token=example, app_url https://app.example.com

For a student under 18 whose address is a parent's (decision D1), the same email is used. The greeting uses the student's first name, and the line "Your school has made an account for you" becomes "Your school has made an account for {first_name}". Use the key `email.invite_parent_inbox`.

## 2. Temporary-password notice

Key: `email.temp_password_notice`
Sent when: an admin sets a temporary password for an account, for example when the address cannot receive mail reliably (D1). The admin gives the password in person. The email never contains it.

Subject: A temporary password has been set for your account

Body:

```
Hello {first_name},

An admin at your school has set a temporary password for your homework account, on {set_at}.

The admin will give you the password in person. It is not in this email, and no one should send it to you by email.

When you sign in with it, the app will ask you to choose a new password straight away. Choose one only you know.

If you did not ask for this, tell your school office. Do not share the temporary password with anyone.

Sign in here: {app_url}

Example School homework
```

Example: first_name Aarav, set_at Mon 14 Dec, 8:00 pm, app_url https://app.example.com

## 3. Password reset

Key: `email.password_reset`
Sent when: someone asks for a reset on the sign-in page, and an account matches. If no account matches, no email is sent, and the screen says the same thing either way (`auth.reset.sent`). The link works once and expires after 24 hours, like the invite, because Supabase has one setting for both.

Subject: Reset your homework password

Body:

```
Hello {first_name},

Someone asked to reset the password for your homework account. If it was you, open this link and choose a new password:

{reset_link}

The link works once and stops working after 24 hours.

If it was not you, ignore this email. Your password has not changed.

Example School homework
```

Example: first_name Meera, reset_link https://app.example.com/reset-password?token=example

Note for the build: the greeting needs the first name, so the reset email must be generated only when an account exists, and the screen must not change its wording depending on that.

## 4. New homework alert by email (fallback)

Key: `email.homework_alert_fallback`
Sent when: a teacher publishes homework and the school has turned the alert channel to email (design choice C15), for example while WhatsApp approval is late. It goes to the student's login address, through the same queue and log as WhatsApp. It is sent only when the guardian's consent is recorded, and not if it was withdrawn. It carries the same facts as the WhatsApp template and nothing more: no marks, no phone number, no file and no teacher's name.

Subject: New {subject} homework for {first_name}

Body:

```
Hello.

{first_name} has new {subject} homework: {title}.

The deadline is {deadline}.

Open the homework page to read it and hand it in. You will need to sign in with {first_name}'s account.

{homework_link}

You are getting this because the school has your agreement to send homework alerts. To stop them, tell your school office.

Example School homework
```

Example: first_name Riya, subject Maths, title Fractions practice sheet, deadline Mon 14 Dec, 8:00 pm, homework_link https://app.example.com/homework/b7f3c1d2

The link opens the homework page, which needs a sign-in. It is never a file link.
