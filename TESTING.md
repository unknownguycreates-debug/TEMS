# Testing guide

Every feature of the portal, phase by phase, with what to do and what should happen. Tick a box when it works.

| Phase | What it covers | Can you test it? |
| --- | --- | --- |
| [1](#phase-1-base-and-logins) | Logins and member profiles | Yes |
| [2](#phase-2-main-records) | Photos, positions, achievements, activities, calendar, funding | Yes |
| [3](#phase-3-daily-work) | Event dashboards, attendance sessions, tasks, Digital Locker | Yes |
| [4 to 6](#phases-4-to-6) | Chat, emails, server, trial | No. Not built yet |

## Before you start

1. Set up the portal with the steps for [Mac or Windows](README.md#set-up-the-full-portal).
2. Open the website at http://localhost:5173 and the test inbox at http://localhost:8025. Every email from the portal lands in the test inbox, so you can use made-up addresses.
3. Use a **separate browser for each person**, because one browser holds one login. For example: Chrome for the advisor, a Chrome incognito window for Ishita, and another browser for Aarav.
4. After someone else changes something, **refresh your page** to see it.

The sign-in page has a button for each sample login. Press it, then press **Sign in**. The password for all of them is `tems-local-123`.

| Called here | Login |
| --- | --- |
| Advisor (Faculty Advisor) | `advisor@tems.local` |
| HOD (Head of Department) | `hod@tems.local` |
| Ishita (student) | `ishita@tems.local` or `TEMS001` |
| Aarav (student) | `aarav@tems.local` or `TEMS002` |

Do the tests in order, because later ones use records from earlier ones.

## Phase 1: Base and logins

### 1.1 Sign in and sign out

- [ ] **Ishita:** sign in with the email. Open the account menu at the top and press **Sign out**. Sign in again with `TEMS001`.
  **Expect:** both ways work, and after signing out you are on the sign-in page.

### 1.2 Add a member

- [ ] **Advisor:** open **Member Profiles**, press **Add member** and fill in the form. Use college ID `TEMS003` and email `riya@tems.local`.
  **Expect:** the member appears in the list, and an invite arrives in the test inbox.
- [ ] Before using the invite, open the new member as the **Advisor** and press **Send invite again**.
  **Expect:** a second invite arrives. Use the newest one.
- [ ] Open the link in the invite and set a password of at least 10 characters. Sign in with it. (Call this member Riya.)
  **Expect:** Riya reaches the dashboard.
- [ ] Open the same invite link again.
  **Expect:** "This link does not work".

### 1.3 Forgot password

- [ ] **Riya:** sign out, press **Forgot password?** and enter the email. Open the link in the test inbox and set a new password.
  **Expect:** only the new password works. The link cannot be used twice.

### 1.4 Change password

- [ ] Sign in as Riya in **two browsers**. In one, open the account menu, press **Change password** and save a new one.
  **Expect:** both browsers need to sign in again. In the second one, refresh the page to see this.

### 1.5 Wrong passwords

- [ ] Enter a wrong password for `riya@tems.local` 5 times. Then try the right one.
  **Expect:** the same message each time: "We could not sign you in." The right password does not work either for the next 15 minutes. Other logins still work.

### 1.6 Switch a login off and on

- [ ] **Advisor:** open Riya's profile and press **Switch login off**. Try to sign in as Riya.
  **Expect:** Riya cannot sign in, and the message is the same as for a wrong password, so it does not reveal that the login is off. The profile and records are still there.
- [ ] **Advisor:** press **Switch login on**. Sign in as Riya after the 15 minute wait from 1.5 is over.
  **Expect:** it works again.

### 1.7 Profiles and contact details

- [ ] **Ishita:** open **My Profile**, press **Edit my details**, add a phone number, GitHub name and a line about yourself, and save.
  **Expect:** the details are still there after a refresh.
- [ ] **Advisor:** open Ishita's profile, press **Edit profile** and change the year of study.
  **Expect:** Ishita sees the change.
- [ ] **Aarav:** open Ishita's profile.
  **Expect:** Aarav sees the email and phone, but **not** the college ID or IEEE member number, and no button to edit.

### 1.8 Head of Department

- [ ] **HOD:** open **Member Profiles** and one profile.
  **Expect:** the HOD sees and can change the same things as the Advisor.

## Phase 2: Main records

### 2.1 Profile photo

- [ ] **Ishita:** open **My Profile**, press **Add photo** and pick a picture.
  **Expect:** Aarav sees it on Ishita's profile.
- [ ] **Ishita:** press **Remove photo**.
  **Expect:** the photo is gone for everyone.

### 2.2 Positions

- [ ] **Advisor:** open Ishita's profile, press **Change position**, choose Secretary and save.
  **Expect:** the profile shows Secretary and its duties. Ishita gets no extra buttons or pages.
- [ ] **Advisor:** open Aarav's profile and give Aarav the same position.
  **Expect:** Aarav is now Secretary, and Ishita's profile lists it under **Earlier positions**.

### 2.3 Achievements

- [ ] **Ishita:** open **Achievements**, press **Add achievement**, attach a PDF or picture as evidence and submit.
  **Expect:** the status is Pending. Aarav cannot see it.
- [ ] **Advisor:** open **Achievements**, press **Send back** and write what is missing.
  **Expect:** Ishita sees Rejected with that reason.
- [ ] **Ishita:** press the pencil next to it, change something and press **Save and resubmit**.
- [ ] **Advisor:** press **Verify**.
  **Expect:** Ishita sees Verified, and Aarav can now see it under **All members**.
- [ ] **Ishita:** press **Ask for a correction** next to the verified achievement.
  **Expect:** Messages opens with the achievement attached. Ishita cannot edit or delete it.
- [ ] **Advisor:** press **Send back** on the verified achievement and write what to correct. **Ishita:** edit and resubmit it. **Advisor:** verify it again.
  **Expect:** Aarav cannot see it until it is verified again.
- [ ] **Advisor:** press **Archive** and write a reason. Then press **Restore**.
  **Expect:** while archived, Aarav cannot see it and it is not counted. Ishita sees it as Archived with the reason. Restoring brings it back.

### 2.4 File uploads

- [ ] **Ishita:** start another achievement and attach a Word file, then a PDF bigger than 10 MB.
  **Expect:** both are refused with the reason. Evidence is PDF, JPG or PNG, up to 10 MB each.
- [ ] Rename a text file to `test.pdf`, attach it and submit.
  **Expect:** the backend refuses it, because the content is not a PDF.
- [ ] Attach a real PDF and submit.
  **Expect:** it is accepted.
- [ ] Before verifying it, the **Advisor** opens Ishita's profile and opens the file under that achievement.
  **Expect:** the file opens. Then, as Ishita, delete this test achievement.

### 2.5 Propose and approve an activity

- [ ] **Ishita:** open **Activities** and press **Propose activity**. Name it `Workshop A`, set the date to **today** and send it.
  **Expect:** it waits for approval, and nobody can register yet.
- [ ] **Advisor:** open it, press **Send back** and write what should change.
  **Expect:** Ishita sees the reason.
- [ ] **Ishita:** press **Edit and resubmit**, change something and send it again.
- [ ] **Advisor:** press **Approve activity**. Switch **Create an event dashboard off** and confirm.
  **Expect:** the activity is approved.
- [ ] **Aarav:** propose any activity, then press **Withdraw** before the Advisor acts.
  **Expect:** it disappears.

### 2.6 Registration

- [ ] **Aarav:** open `Workshop A` and press **Register**. Press **Cancel registration**, then register again.
  **Expect:** the seat count goes up, down and up.
- [ ] **Advisor:** on `Workshop A`, press **Register member** and add Ishita.
  **Expect:** both are listed.
- [ ] **Advisor:** press **Add activity** to make one with **1 seat**, dated today. Register Aarav for it, then try to register as Ishita.
  **Expect:** "All seats are taken."

### 2.7 Budget

- [ ] **Advisor:** on `Workshop A`, press **Add line**. Add a planned amount, then edit it to add the actual amount. Attach a bill to it. Add a second line and delete it.
  **Expect:** the totals follow. **Funding**, then **Activity budgets**, shows the activity.
- [ ] **Aarav:** open `Workshop A`.
  **Expect:** no budget is visible.

### 2.8 Conduct, attendance and report

- [ ] **Advisor:** press **Mark as conducted**.
  **Expect:** the activity moves to conducted.
- [ ] **Advisor:** under **Registered members**, mark Aarav **Present** and Ishita **Absent**.
- [ ] **Advisor:** press **Write report**, add some text and a file, and save.
  **Expect:** Aarav can read the report and open the file.

### 2.9 Certificate and feedback

- [ ] **Aarav:** open `Workshop A`. Press **Download certificate**, then **Give feedback**.
  **Expect:** the certificate shows Aarav's name, and the Advisor sees the rating and comment.
- [ ] **Ishita:** open the same activity.
  **Expect:** no certificate and no feedback button, because Ishita was absent.
- [ ] **Aarav:** open **My Profile**.
  **Expect:** `Workshop A` is under **Activities attended**.

### 2.10 Academic calendar

- [ ] **Advisor:** open **Academic Calendar**, press **Add date** and give it a last day too. Close the email draft.
  **Expect:** it shows on **Month** and **College dates**, and Aarav sees it.
- [ ] **Advisor:** on **College dates**, edit the date, then delete it.
  **Expect:** Aarav sees each change.
- [ ] **Aarav:** open the calendar.
  **Expect:** no buttons to add, edit or delete.

### 2.11 Funding

- [ ] **HOD:** open **Funding**, press **Add funding** with a future deadline and a link to apply.
- [ ] **Aarav:** open it.
  **Expect:** **Apply on the official site** opens the link. No money received or spent is shown.
- [ ] **Advisor:** open it and press **Mark as applied**, then **Mark approved**.
  **Expect:** Aarav now sees it as Closed.
- [ ] **Advisor:** press **Record money received** and attach a payment confirmation if you have one. Press **Add spending** and save it without a file, then attach a bill and save again. Delete one spending line, then add it again. Press **Close account**.
  **Expect:** spending needs a bill. The used amount is right, the HOD can open the bill, and Aarav still sees no money and no files.
- [ ] **Advisor:** add a second funding record and press **Mark as applied**, then **Mark rejected**. Delete it from the list.
  **Expect:** it is gone for everyone.

## Phase 3: Daily work

### 3.1 Create a dashboard

- [ ] **Ishita:** propose `Workshop B`, dated **today**.
- [ ] **Advisor:** press **Approve activity**, keep **Create an event dashboard** on with Ishita ticked and Aarav not, and confirm.
  **Expect:** an email about the event team arrives for Ishita.
- [ ] **Ishita** and **Aarav:** open **Event Dashboards**.
  **Expect:** Ishita sees `Workshop B`. Aarav does not.
- [ ] **Advisor:** on the dashboard, press **Change team**, add Aarav and save. Then remove Aarav again.
  **Expect:** Aarav's access comes and goes (refresh to see it).

### 3.2 Event tasks

- [ ] **Advisor:** open the dashboard, then **Tasks**, press **Add task** and give it to Ishita. Edit it.
- [ ] **Ishita:** open **Tasks** in the main menu, open the event task and set it to In progress.
  **Expect:** the Advisor sees the new status. Ishita cannot add, edit or delete a task.

### 3.3 Updates and files

- [ ] **Ishita:** in **Updates and files**, write an update, press **Post update** and add a file.
  **Expect:** the Advisor sees both.

### 3.4 Attendance with a code

- [ ] **Aarav:** open `Workshop B` under **Activities** and press **Register**.
- [ ] **Advisor:** on the dashboard, open **Attendance** and press **Start attendance**.
  **Expect:** a code appears.
- [ ] **Aarav:** open **Attendance** in the main menu, press **Mark attendance** and enter the code with the college ID `TEMS002`.
  **Expect:** Aarav shows as Present.

To test the lock: register Ishita too and have Ishita enter a wrong code 5 times. Ishita must then wait 15 minutes.

### 3.5 Close the event

- [ ] **Advisor:** open the dashboard **Overview**, press **Close event** and confirm.
  **Expect:** a report opens, with Aarav present and anyone who did not mark attendance absent. **PDF** and **CSV** download.
- [ ] **Ishita:** open **Event Dashboards**.
  **Expect:** `Workshop B` is no longer open to Ishita.
- [ ] **Aarav:** open `Workshop B`.
  **Expect:** **Download certificate** and **Give feedback** appear.
- [ ] **Advisor:** open the dashboard again and press **Delete dashboard**.
  **Expect:** the report is still under **Event Dashboards**, then **Reports**.

### 3.6 Attendance sessions

- [ ] **Advisor:** open **Attendance**, press **Start session**, name it `Weekly meeting` and start it without choosing anyone.
  **Expect:** a code appears, and everyone is expected.
- [ ] **Aarav:** open **Attendance**.
  **Expect:** no code is visible.
- [ ] **Aarav:** press **Mark attendance** and enter the code with `TEMS002`.
  **Expect:** Aarav is present. The Advisor's count goes up within 15 seconds.
- [ ] **Advisor:** press **New code**. **Ishita:** try the old code.
  **Expect:** it is refused.
- [ ] **Advisor:** press **End session**, then open it under **Past sessions** and change Ishita to **Present**.
  **Expect:** Ishita was marked absent, and now shows Present. **By member** shows the totals.
- [ ] **Advisor:** delete the session.
  **Expect:** it is gone for everyone.

### 3.7 Sprints and tasks

- [ ] **Advisor:** open **Tasks**, press **New sprint** (today to two weeks ahead), then **Add task** and choose Ishita and Aarav.
  **Expect:** each gets their own copy.
- [ ] **Aarav:** open **Tasks**.
  **Expect:** only Aarav's own task.
- [ ] **Ishita:** move the task to **In progress**, then try to move it to **Done**.
  **Expect:** In progress works. Done is refused.
- [ ] **Ishita:** open the task, press **Upload proof**, add a photo or link and press **Send for review**.
  **Expect:** it is In review, and the Advisor can open the file.
- [ ] **Advisor:** press **Send back** with a reason.
  **Expect:** Ishita sees the reason on the task.
- [ ] **Ishita:** upload proof again. **Advisor:** press **Accept**.
  **Expect:** the task is Done, and **Student progress** counts it.
- [ ] **Advisor:** edit Aarav's task, then delete the whole sprint.
  **Expect:** Aarav sees the edit, and then the tasks are gone.

### 3.8 Digital Locker

- [ ] **Ishita:** open **Digital Locker**, press **Suggest opportunity** and fill it in.
  **Expect:** Aarav cannot see it yet.
- [ ] **Advisor:** open it, press **Verify** and confirm.
  **Expect:** Aarav can see it. Every student, also one who cannot apply, gets one email in the test inbox and one message from the Faculty Advisor under **Messages**, with a link to it. The bell shows the message within 15 seconds.
- [ ] **Advisor:** edit the opportunity and save.
  **Expect:** nobody is emailed or messaged again.
- [ ] **Aarav:** press **Apply now**, then **Send application** with everything empty.
  **Expect:** the form stays open and says what is missing, including the file. The questions fit the type: a grant asks for the project, the spending and the amount, and a scholarship asks for the CGPA.
- [ ] **Aarav:** answer the questions, attach a file and send it.
  **Expect:** Aarav and the Advisor see the answers and can open the file. Ishita cannot see Aarav's application.
- [ ] **Advisor:** change Aarav's status to **Selected** and press **Download Excel**.
  **Expect:** Aarav sees Selected, and the file lists Aarav with one column for each question.
- [ ] **Advisor:** press **Add opportunity**, set **Open to** as year 4 and above, then verify it.
  **Expect:** a student in a lower year is told they cannot apply.
- [ ] **Advisor:** add another, set **Students apply on** to the official site, and verify it. **Ishita:** press **I have applied** and save without a file, then attach a receipt or screenshot and save again.
  **Expect:** it is refused without a file. After that, the Advisor sees Ishita in the applicants and can open the proof.
- [ ] **Advisor:** open **Resources**, press **Add resource** and attach a file.
  **Expect:** students can open the file, and cannot add or delete resources.

### 3.9 Telling students

- [ ] **Advisor:** add a resource in the Digital Locker while **Ishita** has the portal open.
  **Expect:** within 15 seconds Ishita's bell shows it, and every student gets an email in the test inbox. Clicking the notification opens **Resources**.
- [ ] **Advisor:** approve a proposed activity, or add one with a date from today onwards.
  **Expect:** every student gets a notification and an email that registration is open.
- [ ] **Ishita:** open the bell and click a notification, then refresh.
  **Expect:** it stays read.

## Phase 4: Chat and emails

Restart the backend first, so it can add its new tables.

### 4.1 Private chat

- [ ] **Advisor:** on the dashboard, press **Choose a student to message**, search for Ishita and choose Ishita.
  **Expect:** the conversation with Ishita opens, also if you have never written to each other. Recent conversations stay listed below the dropdown.
- [ ] **Aarav:** open **Messages** and send a message with a photo or file.
  **Expect:** the Advisor sees it under **Messages** and can open the file.
- [ ] **Advisor:** reply while Aarav has the chat open.
  **Expect:** the reply appears within 5 seconds, without refreshing.
- [ ] **Head of Department:** look for **Messages** in the menu, then open http://localhost:5173/messages.
  **Expect:** there is no menu entry, and the page shows no conversations.
- [ ] **Ishita:** open **Messages**.
  **Expect:** none of Aarav's messages are there.
- [ ] **Aarav:** attach a file larger than 10 MB.
  **Expect:** it is refused.

### 4.2 Notifications

- [ ] **Aarav:** add an achievement. **Advisor:** open the bell.
  **Expect:** it says there is an achievement to verify.
- [ ] **Advisor:** verify it. **Aarav:** open the bell.
  **Expect:** it says the achievement was verified, and stays read after you click it and refresh.
- [ ] **Advisor:** give Aarav a task, then accept or send back the proof.
  **Expect:** Aarav sees the task under the bell, and the decision as a message in the chat.

### 4.3 Reminders

- [ ] **Advisor:** open **Reminders**, press **New reminder** and set today as the date.
  **Expect:** each student it is for gets an email in the test inbox at once, and sees it under the bell.
- [ ] **Aarav:** press **Mark all as read**, then refresh.
  **Expect:** it stays read, and there is no **New reminder** button.
- [ ] **Advisor:** edit the reminder.
  **Expect:** it is unread again, and no second email is sent.

### 4.4 Calendar date emails

- [ ] **Advisor:** add a date in the **Academic Calendar**, read the draft that opens and press **Send**.
  **Expect:** the chosen students get the email in the test inbox. Closing the draft instead sends nothing.

### 4.5 Emails at 8 AM

The backend must be running. It looks every 15 minutes after 8 AM.

- [ ] **Advisor:** give Aarav a task due tomorrow, and register Aarav for an activity that is tomorrow. Check the test inbox after 8 AM, or restart the backend if it is already later.
  **Expect:** one "Due tomorrow" email and one "Tomorrow" email. Restarting again sends no second copy.
- [ ] An unfinished task is also emailed the day after its date, then every 3 days.

### 4.6 Emails that could not be sent

- [ ] **Advisor:** open **Reminders** and scroll to the bottom.
  **Expect:** a list headed **Emails that could not be sent**. It stays empty while the test inbox is running. An email is listed only after 8 tries, about 2 hours.

The daily limit of 450 emails is checked by the automated tests, so there is nothing to try by hand.

## Phases 5 and 6

Nothing to test yet.

| Phase | Will add |
| --- | --- |
| 5. Move to the server | The portal online, real emails and backups |
| 6. Trial and switch | A one-week trial, then the live portal |

## Report a problem

Send these to Shubh:

- The test number, such as 2.6, and who you were signed in as
- What you did, what you expected and what happened
- A screenshot, and the last lines of the backend window if there was an error
