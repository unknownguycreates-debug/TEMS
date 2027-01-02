# Backend phases

The backend is built in six phases with Java 21, Spring Boot 4.2 and PostgreSQL 18. Phases 1 to 4 run fully on your own computer. Nothing moves to a server until they work there, and the live demo stays unchanged until phase 6.

Each phase covers the database tables, the Spring Boot code, its tests and the website screens that use it. To run what exists today, see [README.md](README.md).

| Phase | Where it runs | Status |
| --- | --- | --- |
| [1. Base and logins](#phase-1-base-and-logins) | Your computer | Done. Tried on your Mac |
| [2. Main records](#phase-2-main-records) | Your computer | Built and tested. Next: try it on your Mac |
| [3. Daily work](#phase-3-daily-work) | Your computer | Built and tested. Next: try it on your Mac |
| [4. Chat and emails](#phase-4-chat-and-emails) | Your computer | Not started |
| [5. Move to the server](#phase-5-move-to-the-server) | Oracle Cloud | Not started |
| [6. Trial and switch](#phase-6-trial-and-switch) | Oracle Cloud | Not started |

Table names in phases 2 to 4 are the plan and can still change.

## Rules for every phase

- The backend checks every request itself. Hiding a button on the website is not a permission check.
- The Head of Department has the same access as the Faculty Advisor, except for private chats.
- Holding a position, such as Chairperson, gives no extra access.
- Approving, closing, deleting or changing a record is written to the audit log.
- A database change is a new Flyway file in `src/main/resources/db/migration`. A file that has been used is never edited.
- Passwords and keys never go into this repository, because it is public.
- `npm run dev` keeps opening the demo with sample data.

A phase is finished when its tests pass, its screens work in a browser for each role, and you have tried it yourself.

## Phase 1: Base and logins

**Tables:** `users`, `students`, `staff`, `login_tokens`, `email_outbox`, `audit_log`, and the tables that keep people signed in.

- [x] Spring Boot project, database and test inbox on your computer
- [x] Sign in with email or college ID, and sign out
- [x] The Faculty Advisor adds a member, who gets an email to set a password. The link works once, for 7 days
- [x] Forgot password, with a link that works for 30 minutes
- [x] Change password, which signs the person out on every device
- [x] A 15 minute wait after 5 wrong passwords
- [x] Switch a member's login off and on. Their records stay
- [x] Member profiles and contact details. Students cannot see each other's college ID or IEEE number
- [x] The website's sign-in, password, member and profile screens use the backend
- [x] Tried on your Mac

**You can test:** signing in as the Faculty Advisor and as a student, each seeing only what they should.

## Phase 2: Main records

**Tables:** `files`, `positions`, `position_history`, `achievements`, `activities`, `activity_conductors`, `registrations`, `budget_lines`, `activity_feedback`, `academic_dates`, `funding`, `funding_spending`.

- [x] Profile photos, made smaller before saving
- [x] File uploads up to 25 MB, opened only by people who may see the record
- [x] Positions, their holders and earlier holders
- [x] Achievements: a student adds one with a PDF, JPG or PNG of up to 10 MB, the Faculty Advisor verifies or rejects it. A verified one can be sent back for a correction or archived, never deleted
- [x] Bills and receipts on spending, money received and activity budgets, open only to the Faculty Advisor and HOD
- [x] Activities: a student proposes, the Faculty Advisor approves or sends back with a reason, members register and give feedback
- [x] Activity budgets and reports
- [x] Academic calendar
- [x] Funding: students see posted funding and its official link. Money received and spent is for the Faculty Advisor only

**You can test:** uploading a photo, approving an activity, and a student opening posted funding.

## Phase 3: Daily work

**Tables:** `sprints`, `tasks`, `task_proofs`, `attendance_sessions`, `attendance_marks`, `events`, `event_team`, `event_tasks`, `event_updates`, `event_files`, `event_reports`, `event_report_files`, `code_tries`, `opportunities`, `applications`, `resources`.

- [x] Sprints and tasks. A student uploads proof, and the Faculty Advisor accepts it or sends it back
- [x] Attendance sessions with a code, such as weekly meetings
- [x] Event attendance with a code. After 5 wrong codes, a student waits 15 minutes
- [x] The Faculty Advisor gives students an event dashboard while approving an activity, and can change the team later
- [x] Event dashboards with tasks, updates and files, open only to the team while the event is open. Only the Faculty Advisor gives and changes tasks, and a student sets the status of their own. They also show on the Tasks page of both
- [x] Event reports that stay after the dashboard is deleted
- [x] Digital locker: verified opportunities, eligibility checks, applications and resources. An application answers questions that fit the type of opportunity and needs at least one file

**You can test:** giving a task and receiving its proof, and taking attendance from two browsers.

## Phase 4: Chat and emails

**Tables:** `messages`, `message_files`, `notifications`, `reminders`, `read_marks`.

- [x] Private chat between the Faculty Advisor and each student, with files up to 10 MB
- [x] Notifications inside the portal
- [x] Reminders, emailed as soon as they are posted
- [x] A notification and an email to every student, sent at once, when an activity opens for registration or a locker resource is published
- [x] A message in the portal and an email to every student, sent at once, when an opportunity is published
- [x] Calendar date emails, sent after the Faculty Advisor checks the draft
- [x] Automatic emails at 8 AM: a task due tomorrow, an overdue task (then every 3 days), and a registered activity tomorrow
- [x] A daily limit of 450 emails, with password emails first
- [x] A list of emails that could not be sent

All emails still go to the test inbox, so nothing reaches a real student.

**You can test:** chatting between two browsers, and reading the emails in the test inbox.

## Phase 5: Move to the server

**Needed first:** free accounts at Oracle Cloud, DuckDNS and Backblaze, and a Gmail account for the branch. Try Oracle early, because free servers can be out of stock.

- [ ] Free Oracle server with the backend and the database
- [ ] HTTPS with DuckDNS and Caddy, with only the web ports open
- [ ] The Cloudflare website passes `/api` requests to the server
- [ ] Real emails from the branch Gmail
- [ ] Encrypted backup every night, with 7 daily and 4 weekly copies
- [ ] Changes are tested on GitHub, then installed on the server automatically
- [ ] A separate test website, so the live demo is not touched

**You can test:** signing in from your phone, and getting a real email.

## Phase 6: Trial and switch

**Needed first:** the Faculty Advisor's approval to store real student details, and 3 to 5 students for the trial.

- [ ] Security check
- [ ] Practice restore from a backup
- [ ] One-week trial with the Faculty Advisor and the students
- [ ] Fix what the trial finds
- [ ] The live website changes from the demo to the real portal, which starts empty

**You can test:** the full portal.

## After the switch

- [ ] Import students from Excel
- [ ] Portal usage page for the Faculty Advisor
- [ ] IEEE top 10 email every Monday
