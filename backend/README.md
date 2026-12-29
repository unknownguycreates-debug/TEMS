# Portal backend

Java 21, Spring Boot and PostgreSQL. It runs on your own computer, with a test inbox that catches every email, so nothing reaches a real person.

What is built and what comes next is in [PHASES.md](PHASES.md).

## Run it on a Mac

Install [Homebrew](https://brew.sh) and [Node.js](https://nodejs.org) 20.19 or newer. Then set these up once:

```bash
brew install openjdk@21 postgresql@18 mailpit
brew services start postgresql@18
"$(brew --prefix postgresql@18)/bin/psql" postgres -c "CREATE USER tems WITH PASSWORD 'tems-local'"
"$(brew --prefix postgresql@18)/bin/createdb" -O tems tems
```

1. Start the test inbox. Leave it running.

   ```bash
   mailpit --listen 127.0.0.1:8025 --smtp 127.0.0.1:1025
   ```

2. In a second Terminal window, in the `backend` folder, start the backend. The first time takes a few minutes. It is ready when a line says `Started TemsApplication`.

   ```bash
   export JAVA_HOME="$(brew --prefix openjdk@21)/libexec/openjdk.jdk/Contents/Home"
   ./mvnw spring-boot:run
   ```

3. In a third Terminal window, in the `frontend` folder, start the website.

   ```bash
   npm install
   npm run dev:backend
   ```

4. Open http://localhost:5173. Emails show up at http://localhost:8025.

Stop each one with Ctrl+C. To start again with a clean database, stop the backend, then run these. They delete every record in the local database.

```bash
"$(brew --prefix postgresql@18)/bin/dropdb" tems
"$(brew --prefix postgresql@18)/bin/createdb" -O tems tems
```

## Sample logins

They are made only on your own computer, when the database is empty. The password is `tems-local-123` for all of them.

| Login | Who |
| --- | --- |
| `advisor@tems.local` | Faculty Advisor |
| `hod@tems.local` | Head of Department |
| `ishita@tems.local` or `TEMS001` | Member student |
| `aarav@tems.local` or `TEMS002` | Member student |

## What is in it now

Sign-in, invites, forgotten and changed passwords, member profiles and photos, positions, achievements, activities with registration, attendance, feedback, budgets and reports, the academic calendar, funding, and event dashboards with their tasks, files, attendance codes and reports. Everything else (sprint tasks, attendance sessions, the locker, messages, reminders, notifications and emails to members) is still kept in the browser until its phase.

Uploaded files are saved in `backend/data/files`. When you clean the database, delete that folder too.

`npm run dev` in `frontend` still opens the demo with sample data, which does not need the backend.

## Work on the code

`./mvnw test` runs the tests with their own temporary database.

Database changes are new files in `src/main/resources/db/migration`. Never edit one that has been used.

Real passwords and keys come from environment variables (see `application.yml`). Never save one in this repository, because it is public.
