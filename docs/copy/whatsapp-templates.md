# WhatsApp message templates

> **Superseded on 15 Dec 2026.** The client changed the product to a group messaging app (see `PLAN.md` and `docs/decisions.md`). Do not build from this file. It is kept for reference until phase A rewrites it.

Ready to submit to Meta for approval. The reader is the guardian (decision D6), so each message names the child and says what to do next. English first, then Hindi.

Status: draft, 13 Dec 2026. Nothing here has been submitted. Do not send any real message before a person approves it (CLAUDE.md, rule 9).

## What is required and what is optional

| Template | Source | Required for pilot |
|---|---|---|
| `new_homework_alert` | PDF "WhatsApp alert" row (P0); PLAN.md Phase 3 | Yes |
| `homework_deadline_reminder` | Not used in the first release. Reminders are in-app only (design choice C16). PLAN.md task 2.6 (deadline reminder job) and the `whatsapp_log` key on (`homework_id`, `student_id`, `template`), which allows more than one template per homework | No. Submit only if the school wants reminders on WhatsApp. If not, the reminder stays in-app and the job needs no template |

The PDF and PLAN.md call for no other WhatsApp messages. Evaluation results, returned work and chat messages stay in-app only.

## Rules these templates follow

Facts taken from Meta's documentation (pages cited at the end):

- Name: lowercase letters, numbers and underscores only. The same name can be reused for another language, and each language counts against the template limit.
- Body: required, up to 1024 characters. Footer: up to 60. Button text: up to 25. URL: up to 2000.
- Variables: positional (`{{1}}`, `{{2}}`) is the default and is used here. Each one needs an example value when you submit.
- A URL button may have one variable, added to the end of the URL, with one example value.
- Utility means non-promotional and specific to the user's own account or activity. A template with promotional wording, or one that is only a variable, can be treated as marketing.

Choices made here:

- Category is `UTILITY`. The message is about one child's own homework and has no offers or persuasion. Keep it that way: do not add words such as "great", "don't miss out" or "download our app".
- No variable starts or ends the body, and none sit next to each other. Meta's current pages do not state a rule on this (see "Could not confirm"), so this is the careful choice.
- The link is a URL button, not text in the body. It opens the homework page, which needs the student's login. It is never a file link or a signed URL (PLAN.md, Phase 3).
- The button variable is only an opaque homework code, so the full address cannot be guessed from the message alone.
- No phone number, email address or marks appear in any message.

## Template 1: new homework

| Field | Value |
|---|---|
| Name | `new_homework_alert` |
| Category | UTILITY |
| Languages | `en`, `hi` (see "Could not confirm") |
| Parameter format | Positional |
| Sent | Once per student when the teacher publishes the homework. One attempt per queue delivery, at most five, then marked failed. Sent only if the guardian has opted in and consent is recorded. Never sent twice for the same homework and student |

### English (`en`)

Body:

```
Hello. {{1}} has new {{2}} homework: {{3}}. The deadline is {{4}}. Open the homework page below to read it and hand it in. You will need to sign in with your child's account.
```

Footer: `Example School homework app`

Button (URL): text `Open homework`, URL `https://app.example.com/homework/{{1}}`

| Variable | Meaning | Example |
|---|---|---|
| Body `{{1}}` | Student's first name | Riya |
| Body `{{2}}` | Subject | Maths |
| Body `{{3}}` | Homework title | Fractions practice sheet |
| Body `{{4}}` | Deadline, India time | Mon 14 Dec, 8:00 pm |
| Button `{{1}}` | Homework code, added to the end of the URL | b7f3c1d2 |

Example of the finished message: "Hello. Riya has new Maths homework: Fractions practice sheet. The deadline is Mon 14 Dec, 8:00 pm. Open the homework page below to read it and hand it in. You will need to sign in with your child's account."

### Hindi (`hi`) - needs checking by a native speaker

Body:

```
नमस्ते। {{1}} के लिए {{2}} का नया होमवर्क आया है: {{3}}। जमा करने की अंतिम तारीख {{4}} है। होमवर्क पढ़ने और जमा करने के लिए नीचे दिया पेज खोलें। इसके लिए अपने बच्चे के खाते से लॉगिन करना होगा।
```

Footer: `Example School homework app`

Button (URL): text `होमवर्क खोलें`, URL `https://app.example.com/homework/{{1}}`

Variables and examples: the same as English. Use "Riya", "Maths" (or "गणित" if the school enters subjects in Hindi), "Fractions practice sheet", "Mon 14 Dec, 8:00 pm", "b7f3c1d2".

Questions for the native speaker: is "लॉगिन" better than "साइन इन" for parents here? Should the deadline stay in the app's English format, or be written in Hindi?

## Template 2: deadline reminder (not used in the first release)

Not used in the first release: reminders are in-app only (design choice C16). The text is kept so it can be submitted later without new drafting. Do not submit it for the pilot, and do not mention reminders in the consent wording.

| Field | Value |
|---|---|
| Name | `homework_deadline_reminder` |
| Category | UTILITY |
| Languages | `en`, `hi` |
| Parameter format | Positional |
| Sent | By the deadline reminder job (task 2.6), once per student and homework, when the work is not yet handed in and the deadline is near. Running the job twice sends once |

### English (`en`)

Body:

```
Hello. This is a reminder that {{1}} has not yet handed in {{2}} homework: {{3}}. The deadline is {{4}}. Open the homework page below to hand it in.
```

Footer: `Example School homework app`

Button (URL): text `Open homework`, URL `https://app.example.com/homework/{{1}}`

| Variable | Meaning | Example |
|---|---|---|
| Body `{{1}}` | Student's first name | Riya |
| Body `{{2}}` | Subject | Maths |
| Body `{{3}}` | Homework title | Fractions practice sheet |
| Body `{{4}}` | Deadline, India time | Tue 15 Dec, 6:00 pm |
| Button `{{1}}` | Homework code | b7f3c1d2 |

### Hindi (`hi`) - needs checking by a native speaker

Body:

```
नमस्ते। यह याद दिलाने के लिए है कि {{1}} ने {{2}} का होमवर्क अभी जमा नहीं किया है: {{3}}। जमा करने की अंतिम तारीख {{4}} है। जमा करने के लिए नीचे दिया पेज खोलें।
```

Footer: `Example School homework app`

Button (URL): text `होमवर्क खोलें`, URL `https://app.example.com/homework/{{1}}`

Variables and examples: the same as the English version.

Risk: a reminder to someone who has not acted can look like a nudge. Meta's own example of a payment reminder is utility, but Meta re-categorises templates by its own judgement. If this one comes back as marketing, do not argue it twice: keep reminders in-app only.

## Consent and opt-in wording

Needs legal review. This wording is a draft for the admin to read out or print. It is not legal advice and has not been checked against India's DPDP Act, Meta's WhatsApp Business policy, or the school's own rules. Students are children, so the person who gives consent must be the parent or guardian.

### What the admin records (stored in `student_contacts`, admin only)

| Field | Note |
|---|---|
| Guardian's name | Free text |
| Guardian's WhatsApp number | Admin only. Teachers never see it |
| WhatsApp opt-in | Yes or no |
| Consent recorded on | Date and time, taken from the server |
| How consent was given | Signed form, in person, or reply to a message |
| Language used | English or Hindi |
| Recorded by | The admin's account |
| Withdrawn on | Blank until the guardian withdraws |

### Wording, English

```
Homework messages on WhatsApp

The school would like to send homework messages about {student name} to your WhatsApp number.

What we will send: a short message when new homework is set. Each message names your child, the subject, the deadline and a button that opens the homework page. You need your child's login to see the work.

What we will not send: adverts, offers, marks, or chat messages.

Who sees your number: only school admins. Teachers cannot see it.

You can stop these messages at any time by telling the school office. We will stop them and note the date. Stopping does not affect your child's homework or marks.

I am the parent or guardian of {student name}. I agree to receive these messages at the number I have given.
```

### Wording, Hindi - needs checking by a native speaker

```
WhatsApp पर होमवर्क संदेश

स्कूल आपके WhatsApp नंबर पर {student name} के होमवर्क के संदेश भेजना चाहता है।

हम क्या भेजेंगे: नया होमवर्क मिलने पर एक छोटा संदेश। हर संदेश में आपके बच्चे का नाम, विषय, अंतिम तारीख और होमवर्क पेज खोलने का बटन होगा। काम देखने के लिए आपके बच्चे का लॉगिन चाहिए।

हम क्या नहीं भेजेंगे: विज्ञापन, ऑफर, अंक या चैट संदेश।

आपका नंबर कौन देख सकता है: केवल स्कूल के एडमिन। शिक्षक इसे नहीं देख सकते।

आप कभी भी स्कूल कार्यालय को बताकर ये संदेश बंद करवा सकते हैं। हम उन्हें बंद कर देंगे और तारीख दर्ज करेंगे। संदेश बंद करने से आपके बच्चे के होमवर्क या अंकों पर कोई असर नहीं पड़ेगा।

मैं {student name} का माता-पिता या अभिभावक हूँ। मैं दिए गए नंबर पर ये संदेश पाने के लिए सहमत हूँ।
```

Questions for the reviewer: whether consent must be written for a child's data; how long to keep the record; whether withdrawing must also work by replying on WhatsApp; whether Meta needs the opt-in text shown or only recorded.

## What was checked, and what could not be confirmed

Pages read on 13 Dec 2026:

- Message templates overview: https://developers.facebook.com/docs/whatsapp/business-management-api/message-templates/
- Template components (limits, buttons, URL variable): https://developers.facebook.com/docs/whatsapp/business-management-api/message-templates/components
- Template categorisation (utility and marketing, re-categorisation): https://developers.facebook.com/documentation/business-messaging/whatsapp/templates/template-categorization
- Utility templates: https://developers.facebook.com/documentation/business-messaging/whatsapp/templates/utility-templates/utility-templates

Could not confirm:

1. Rules on variable placement: variables next to each other, at the start or end of the body, or too many for the amount of text. The pages I read say nothing on this. I followed the older, stricter practice. Check the Template Manager's own validation when you submit.
2. The exact language codes for English and Hindi. I used `en` and `hi`. Check the supported-languages list in the Template Manager.
3. Whether the URL domain must be verified, or must match the business's domain, and whether a Vercel subdomain is accepted. The real address is not known yet (D9), so `app.example.com` is a stand-in.
4. Whether Meta accepts a homework link as utility without extra explanation. Meta decides at review time.
5. Whether `{{1}}` may be used in both the body and the button of one template. The docs describe them as separate fields, so it should be fine.
6. Current prices and any limits on how many messages can be sent. Not read.
7. Whether the opt-in text must follow Meta's own format. Not read; needs legal review as well.
8. The categorisation page says marketing or utility templates that should be authentication are rejected from 1 Dec 2026. It does not apply here: these templates carry no login code.
