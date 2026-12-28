# IEEE Student Branch Management Portal

Plan. Execute. Track. Grow. A frontend prototype for a student branch, with sample data. It is not an official IEEE product.

## Run it

Needs Node.js 20.19 or newer.

```bash
cd frontend
npm install
npm run dev
```

Open the address it prints, usually http://localhost:5173. `npm run build` makes a production build, `npm run preview` serves it, and `npm run typecheck` checks the types.

To run it with real logins and a database on your own computer, see [backend/README.md](backend/README.md).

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

The Faculty Advisor plans sprints and assigns tasks. Students move their cards and upload proof, which is then accepted or sent back. Both decisions are posted in the student's chat. Automatic emails are only previewed. Emails written from a template open in the mail app of the Faculty Advisor.

## Messages

The Faculty Advisor and each student share a private chat. Either side can send text, links to records, and photos, videos or other files of up to 10 MB each.

## Reminder and calendar emails

Posting a reminder opens an email drafted from it, addressed to everyone the reminder is for. The same happens when an activity is approved or a date is added to the calendar, and the whole calendar can be emailed at any time. The Faculty Advisor presses send in the mail app. Sending without that step needs a backend with an email service.

## Digital locker

Opportunities stay hidden until the Faculty Advisor verifies them. Eligible members are then notified and can apply. The applicant list downloads as an Excel file. The Resources tab is shared by both logins.

## Funding

The Faculty Advisor posts a grant or sponsor with its deadline, eligibility and the link to apply. Students are notified, and apply on that site. Money received, spending and activity budgets are visible to the Faculty Advisor only.

## Folder structure

```
frontend/             The website (React and Vite). `src/` below is inside it.
backend/              The server (Spring Boot and PostgreSQL)
package.json          Builds the website for Cloudflare, with wrangler.jsonc
netlify.toml          Settings for Netlify
```

```
src/
  assets/logos/     The four supplied logos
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
