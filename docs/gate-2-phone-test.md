# Gate 2: phone test

> **Superseded on 15 Dec 2026.** The client changed the product to a group messaging app (see `PLAN.md` and `docs/decisions.md`). Do not build from this file. It is kept for reference until phase A rewrites it.

About 20 minutes. You need a computer for the teacher, and an Android phone and an iPhone for the student. Use only the test accounts and invented work. Pick a teacher and a student who is assigned to that teacher.

Write "pass" or what you saw next to each step. A screenshot of anything odd helps.

## Teacher, on the computer

| # | Do this | You should see | Result |
|---|---|---|---|
| 1 | Sign in, open Homework and start a new one. Fill it in, add a PDF, choose the student, and set the deadline to tomorrow | The draft is saved, and it shows how many students will get it | |
| 2 | Publish it | It moves to the published list and can't be edited any more | |

## Student, on each phone

Publish one homework for each phone, because a student can hand in each one only once.

| # | Do this | You should see | Result |
|---|---|---|---|
| 3 | Sign in on the phone | The new homework is on the first page, with the right deadline in India time | |
| 4 | Open the teacher's PDF | It opens and you can read it | |
| 5 | Copy the address of the opened PDF, wait 2 minutes, then open that address in a private tab | It doesn't open any more | |
| 6 | Add a photo taken with the camera, held upright | It appears the right way up, and the writing is easy to read | |
| 7 | iPhone only: add a photo already in the library (these are usually HEIC) | It is added, or a clear message says what to do | |
| 8 | Add a PDF from the phone | It is added | |
| 9 | Start adding a photo, then turn on flight mode | A clear message, and "Try again" works once you are online | |
| 10 | Remove one file, then hand in | It asks you to confirm, then shows the time it was handed in. Nothing can be changed afterwards | |
| 11 | Look at every screen with the phone upright | Nothing runs off the side, and every button is easy to tap | |

## Teacher again

| # | Do this | You should see | Result |
|---|---|---|---|
| 12 | Open the homework | 1 of 1 handed in. Opening and marking the answer comes in Phase 3 | |

## The lead checked these on the hosted project (all passed, 15 Dec 2026)

- A download link stops working after 60 seconds, with Supabase's cache in between.
- An old upload link can't change work that was handed in.
- The hourly reminder job runs, and a stranger's request to its address doesn't start it.

Riya's list has one extra homework from these checks, "Lead check ec7f (please ignore)". Skip it.
