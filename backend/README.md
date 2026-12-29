# Portal backend

Java 21, Spring Boot and PostgreSQL. It runs on your own computer, with a test inbox that catches every email, so nothing reaches a real person.

What is built and what comes next is in [PHASES.md](PHASES.md).

## Run it

The steps for Mac and Windows, the sample logins and the test flows are in the [main README](../README.md#set-up-the-full-portal).

## Start with a clean database

Stop the backend first. These commands delete every record in the local database. The sample logins are made again at the next start.

On a Mac:

```bash
"$(brew --prefix postgresql@18)/bin/dropdb" tems
"$(brew --prefix postgresql@18)/bin/createdb" -O tems tems
```

On Windows, in Command Prompt:

```bat
"C:\Program Files\PostgreSQL\18\bin\dropdb.exe" -U postgres tems
"C:\Program Files\PostgreSQL\18\bin\createdb.exe" -U postgres -O tems tems
```

Uploaded files are saved in `backend/data/files`. Delete that folder too.

## What is in it now

Sign-in, invites, forgotten and changed passwords, member profiles and photos, positions, achievements, activities with registration, attendance, feedback, budgets and reports, the academic calendar, funding, event dashboards with their tasks, files, attendance codes and reports, sprints and tasks with proof, attendance sessions, and the digital locker. Students also get a notification and an email when an activity opens for registration or a locker resource is published, and a message and an email when an opportunity is published. Chat between people, reminders and other notifications and emails wait for phase 4.

`npm run dev` in `frontend` still opens the demo with sample data, which does not need the backend.

## Work on the code

`./mvnw test` runs the tests with their own temporary database.

Database changes are new files in `src/main/resources/db/migration`. Never edit one that has been used.

Real passwords and keys come from environment variables (see `application.yml`). Never save one in this repository, because it is public.
