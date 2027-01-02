# IEEE TEMS AITR Management Portal

Plan. Execute. Track. Grow. A portal for a student branch: members, activities, event dashboards, attendance, achievements, funding and the academic calendar. It is not an official IEEE product.

There are two ways to open it:

- **[The full portal](#set-up-the-full-portal)** has real logins, a database and a test inbox, all on your own laptop. Use this one for testing.
- **[The demo](#open-the-demo-only)** has sample data in the browser and needs no setup beyond Node.js.

To test it as a user, set up the full portal, then follow [the test flows](#test-it-as-a-user).

## Set up the full portal

Follow the steps for your laptop. Four things run at the same time: the database, a test inbox, the backend and the website. The first setup takes about 20 to 30 minutes, mostly downloads.

### Mac

1. Install [Homebrew](https://brew.sh) if you don't have it. Then open Terminal and run this once:

   ```bash
   brew install git node openjdk@21 postgresql@18 mailpit
   brew services start postgresql@18
   "$(brew --prefix postgresql@18)/bin/psql" postgres -c "CREATE USER tems WITH PASSWORD 'tems-local'"
   "$(brew --prefix postgresql@18)/bin/createdb" -O tems tems
   ```

2. Download the code:

   ```bash
   git clone https://github.com/unknownguycreates-debug/TEMS.git
   cd TEMS
   ```

3. Start the test inbox and leave this window open:

   ```bash
   mailpit --listen 127.0.0.1:8025 --smtp 127.0.0.1:1025
   ```

4. Open a **second** Terminal window in the `TEMS` folder and start the backend. It is ready when a line says `Started TemsApplication`. Leave it open.

   ```bash
   cd backend
   export JAVA_HOME="$(brew --prefix openjdk@21)/libexec/openjdk.jdk/Contents/Home"
   ./mvnw spring-boot:run
   ```

5. Open a **third** Terminal window in the `TEMS` folder and start the website. Leave it open.

   ```bash
   cd frontend
   npm install
   npm run dev:backend
   ```

6. Open http://localhost:5173 and go to [Test it as a user](#test-it-as-a-user).

### Windows

Use **Command Prompt**, not PowerShell. Search for `cmd` in the Start menu.

1. Install the tools:

   ```bat
   winget install -e --id Git.Git
   winget install -e --id OpenJS.NodeJS.LTS
   winget install -e --id EclipseAdoptium.Temurin.21.JDK
   winget install -e --id axllent.mailpit
   ```

2. Install PostgreSQL 18 with the [installer from postgresql.org](https://www.postgresql.org/download/windows/). Keep port `5432`, and remember the password you choose. You can skip Stack Builder at the end.

3. Close Command Prompt and open it again, so it finds the new tools. Then make the database. It asks for the PostgreSQL password each time.

   ```bat
   "C:\Program Files\PostgreSQL\18\bin\psql.exe" -U postgres -c "CREATE USER tems WITH PASSWORD 'tems-local'"
   "C:\Program Files\PostgreSQL\18\bin\createdb.exe" -U postgres -O tems tems
   ```

4. Download the code:

   ```bat
   git clone https://github.com/unknownguycreates-debug/TEMS.git
   cd TEMS
   ```

5. Start the test inbox and leave this window open:

   ```bat
   mailpit --listen 127.0.0.1:8025 --smtp 127.0.0.1:1025
   ```

6. Open a **second** Command Prompt in the `TEMS` folder and start the backend. It is ready when a line says `Started TemsApplication`. Leave it open.

   ```bat
   cd backend
   mvnw.cmd spring-boot:run
   ```

7. Open a **third** Command Prompt in the `TEMS` folder and start the website. Leave it open.

   ```bat
   cd frontend
   npm install
   npm run dev:backend
   ```

8. Open http://localhost:5173 and go to [Test it as a user](#test-it-as-a-user).

### Next time

PostgreSQL keeps running by itself. Start the other three again: the test inbox, the backend and the website. Stop each one with Ctrl+C.

To get the newest version, stop the backend and the website, run `git pull` in the `TEMS` folder, then start both again. Run `npm install` in `frontend` before starting the website.

### If something does not work

| What you see | What to do |
| --- | --- |
| The page says the portal is not answering, or the website window shows `ECONNREFUSED` | The backend is not running yet. Wait for `Started TemsApplication`, then refresh |
| The sign-in page asks who you are and has no password | You started the demo. Stop it and run `npm run dev:backend` |
| `Connection to localhost:5432 refused` | PostgreSQL is not running. On a Mac run `brew services start postgresql@18`. On Windows start it in the Services app |
| `password authentication failed for user "tems"` | Another PostgreSQL may be using port 5432, or the database step was skipped. Run that step again |
| `Port 8090 was already in use` or `Port 5173 is already in use` | An older window is still running the backend or the website. Stop it with Ctrl+C |
| `release version 21 not supported` | An older Java is being used. On a Mac run the `export JAVA_HOME` line again. On Windows run `java -version`: it must say 21 or newer |
| No email arrives | Check that the test inbox is running, then open http://localhost:8025 |

To start again with an empty database, see [backend/README.md](backend/README.md#start-with-a-clean-database).

## Test it as a user

### Before you start

- **Website:** http://localhost:5173
- **Test inbox:** http://localhost:8025. Every email from the portal lands here, so nothing reaches a real person. You can use any made-up address.
- **Logins:** the sign-in page has a button for each sample login. It fills in the login and password, then you press **Sign in**.

| Login | Who | Password |
| --- | --- | --- |
| `advisor@tems.local` | Faculty Advisor | `tems-local-123` |
| `hod@tems.local` | Head of Department | `tems-local-123` |
| `ishita@tems.local` or `TEMS001` | Student | `tems-local-123` |
| `aarav@tems.local` or `TEMS002` | Student | `tems-local-123` |

**Use a separate browser for each person.** One browser holds one login. For example, use Chrome for the advisor, a Chrome incognito window for Ishita, and Edge, Firefox or Safari for Aarav. If a change does not show for someone else, refresh their page.

Do the flows in order, because later ones use records from earlier ones.

### Flow 1: Add a new member

1. **Advisor:** open **Member Profiles**, press **Add member** and fill in the form. Use the college ID `TEMS003` and the email `riya@tems.local`.
2. Open the test inbox. An invite for that email is there.
3. Open its link in another browser, set a password of at least 10 characters, and sign in with it.

**It works if** the new member reaches their dashboard. Opening the same link again must be refused.

### Flow 2: Edit a profile and give a position

1. **Ishita:** open **My Profile** and press **Edit my details**. Add a phone number and save. Then press **Add photo** and choose a picture.
2. **Advisor:** open **Member Profiles**, choose Ishita and press **Change position**. Choose Secretary and save.
3. **Aarav:** open Ishita's profile.

**It works if** Aarav sees the phone number, photo and position, but not Ishita's college ID.

### Flow 3: Verify an achievement

1. **Ishita:** open **Achievements**, press **Add achievement**, attach a PDF, JPG or PNG of up to 10 MB as evidence and submit it.
2. **Advisor:** open **Achievements** and press **Verify**. You can also press **Send back** and write what is missing. A verified one can still be sent back for a correction, or archived with a reason.

**It works if** Ishita sees it as Verified.

### Flow 4: Propose and approve an activity

1. **Ishita:** open **Activities** and press **Propose activity**. Set the date to **today**, because flow 6 needs it.
2. **Advisor:** open the activity and press **Send back**. Write what should change.
3. **Ishita:** press **Edit and resubmit**, change something and send it again.
4. **Advisor:** press **Approve activity**. Keep **Create an event dashboard** on and Ishita ticked, but not Aarav. Then confirm. Every student gets a notification and an email.
5. **Ishita and Aarav:** open the activity and press **Register**.

**It works if** Ishita sees the advisor's reason in step 3, both can register, and the test inbox has an email telling Ishita about the event team.

### Flow 5: Work on the event dashboard

1. **Ishita:** open **Event Dashboards**. The new event is there.
2. **Aarav:** open **Event Dashboards**. It must not be there, because Aarav is not on the team.
3. **Advisor:** open the event dashboard, then **Tasks**, press **Add task** and give it to Ishita.
4. **Ishita:** open **Tasks** in the main menu. The event task is there too. Open it and change its status to In progress.
5. **Ishita:** in **Updates and files**, write an update, press **Post update** and add a file.

**It works if** the advisor sees the new status, the update and the file. Ishita must not be able to add, edit or delete a task.

### Flow 6: Take attendance and close the event

1. **Advisor:** on the event dashboard, open **Attendance** and press **Start attendance**. A code appears.
2. **Aarav:** open **Attendance** in the main menu, press **Mark attendance** and enter the code.
3. **Advisor:** go to **Overview**, press **Close event** and confirm. The report opens. Try its PDF and CSV downloads.
4. **Aarav:** open the activity. Press **Download certificate**, then **Give feedback**.

**It works if** Aarav is present and Ishita, who did not enter the code, is absent in the report. Ishita can no longer open the dashboard.

### Flow 7: Post funding and a calendar date

1. **Head of Department:** open **Funding**, press **Add funding** and include a link to apply.
2. **Advisor:** open **Academic Calendar** and add a date. An email draft opens. Read it and press **Send**.
3. **Aarav:** open **Funding** and **Academic Calendar**.

**It works if** Aarav sees both, and **Apply on the official site** opens the link. Aarav must not see any money received or spent.

### Flow 8: Passwords and access

1. **Ishita:** sign out and press **Forgot password?**. Open the link in the test inbox and set a new password.
2. **Advisor:** open the member you added in flow 1 and press **Switch login off**.
3. Try to sign in as that member. Then switch the login on and try again.

**It works if** Ishita can sign in only with the new password, and the switched-off member cannot sign in until the login is on again.

### Flow 9: Chat and reminders

1. **Aarav:** open **Messages** and send a message with a file.
2. **Advisor:** open **Messages**, open Aarav and reply.
3. **Advisor:** open **Reminders**, press **New reminder**, keep **All member students** and set today as the date.
4. **Head of Department:** look for Aarav's messages.

**It works if** Aarav gets the reply without refreshing, every student gets the reminder by email and under the bell, and the Head of Department has no Messages page.

### Report a problem

Send these to Shubh:

- The flow and step, and who you were signed in as
- What you expected and what happened
- A screenshot, and the last lines of the backend window if there was an error

## Open the demo only

Needs Node.js 20.19 or newer.

```bash
cd frontend
npm install
npm run dev
```

Open the address it prints, usually http://localhost:5173. `npm run build` makes a production build, `npm run preview` serves it, and `npm run typecheck` checks the types.

The rest of this page describes the demo.

## Demo users

There are two logins on the sign-in page:

- **Faculty Advisor** manages every record: activities, event dashboards, attendance, achievements, positions (on member profiles), the calendar, reminders, funding and reports.
- **Member Student** has a profile, activities, achievements and reminders. Every member sees the same dashboard and menu, including the funding the Faculty Advisor posts. Members on an event team also see Event Dashboards. A position such as Chairperson or Treasurer shows on the profile and unlocks nothing extra.

Member Student opens one sample profile. Use the account menu to switch between the two logins or reset the demo data.

## What it covers

Profiles with photos, email, phone, GitHub and LinkedIn that every member can see, positions and responsibilities, achievements, activities conducted and attended, the academic calendar, reminders and notifications, funding, and private messages between the Faculty Advisor and each student.

## Activity flow

1. A member proposes an activity. The Faculty Advisor approves it or sends it back with a reason, and the member edits and resubmits.
2. Members register. The portal reminds them the day before.
3. The Faculty Advisor marks the activity as conducted.

An activity without an event dashboard has no attendance, and so no certificates or feedback.

## Event dashboards

A temporary workspace for one approved activity.

1. The Faculty Advisor creates it and chooses which members can open it. They use their normal login and see Event Dashboards in their menu. Other members do not.
2. The team and the Faculty Advisor manage registrations, attendance by code, event tasks, updates and files there. Members still register from the Activities page. Only the Faculty Advisor changes the team, closes the event or deletes the dashboard.
3. From the event day onwards the Faculty Advisor can close it. The team loses access, the activity is marked as conducted, members who were present get a certificate and a feedback form, and a report is saved.
4. The report stays under Event Dashboards and on the Faculty Advisor's dashboard, with PDF and CSV downloads. The event dashboard itself can then be deleted.

## Attendance by session code

The Faculty Advisor starts a session on the Attendance page at any time, for all member students or a chosen few, and tells them the code. Members open Attendance in their own login and enter the code with their college ID. Ending the session marks everyone else absent. The page also keeps past sessions and totals by member, and each member sees their own record.

## Tasks and sprints

The Faculty Advisor plans sprints and assigns tasks. Students move their cards and upload proof, which is then accepted or sent back. Both decisions are posted in the student's chat. With the backend, emails go out by themselves at 8 AM for a task due tomorrow and for an overdue task, then every 3 days. The demo only previews them.

## Messages

The Faculty Advisor and each student share a private chat, which the Head of Department cannot read. Either side can send text, links to records, and photos, videos or other files of up to 10 MB each.

## Reminder and calendar emails

With the backend, members are emailed as soon as a reminder is posted. For an approved activity reminder or a calendar date, the Faculty Advisor checks the draft and presses Send. In the demo, the draft opens in the mail app instead and nothing is sent by the portal.

## Digital locker

Opportunities stay hidden until the Faculty Advisor verifies them. Every member is then messaged, and eligible members can apply. The questions fit the type of opportunity, and every application needs at least one file, such as a proposal or a marksheet. For an opportunity on an official site, the student uploads proof of applying. The applicant list downloads as an Excel file with one column for each question. With the backend, publishing also emails every member. The demo sends no email. The Resources tab is shared by both logins.

## Funding

The Faculty Advisor posts a grant or sponsor with its deadline, eligibility and the link to apply. Students are notified, and apply on that site. Every spending entry needs a bill or receipt. Money received, spending, activity budgets and their receipts are visible to the Faculty Advisor only.

## Folder structure

```
frontend/             The website (React and Vite). `src/` below is inside it.
backend/              The server (Spring Boot and PostgreSQL)
package.json          Builds the website for Cloudflare, with wrangler.jsonc
netlify.toml          Settings for Netlify
```

```
src/
  assets/logos/     The five supplied logos
  components/ui/    shadcn/ui building blocks
  components/common/  Tables, dialogs, calendar, status badges, uploads
  components/layout/  Sidebar, top bar, search
  components/charts/  Recharts wrappers
  data/seed.ts      Sample data, dated relative to today
  lib/              Dates, metrics, reports, CSV and PDF export
  pages/            One file or folder per module
  store/store.ts    In-browser store, saved to localStorage
  types/            Shared types
```

## Limits of this version

- Messages stay in one browser. Two windows of the same browser, one for each login, show a live conversation. The WhatsApp and email buttons open those apps with the student's saved details.
- The demo has no backend. Data lives in one browser and is not shared between people.
- Sign-in has no password, and access rules only control what the interface shows.
- Profile photos are cropped and saved in that browser. Other uploads, up to 25 MB each, also stay in that browser.
- Reminders and notifications appear inside the portal. The portal itself sends no email, WhatsApp or push messages.

## Put it online

- **Cloudflare, from this repository:** in Workers & Pages, create an application from the GitHub repository. Project name `tems`, build command `npm run build`, deploy command `npx wrangler deploy`. Keep the root folder as `/`. Settings are in `wrangler.jsonc`. Every push to `main` then goes live at https://tems.unknownguycreates.workers.dev.
- **Netlify, from a repository:** keep the settings empty, because `netlify.toml` has them.
- **Vercel, from a repository:** choose `frontend` as the root directory. Page links and the no-index header are already configured.
- **Netlify, by hand:** in `frontend`, run `npm run build`, copy `../netlify.toml` into `dist`, then drag the `dist` folder onto https://app.netlify.com/drop.
