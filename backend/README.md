# Portal backend

Java 21, Spring Boot and PostgreSQL. It runs on your own computer, with a test inbox that catches every email, so nothing reaches a real person.

What is built and what comes next is in [PHASES.md](PHASES.md).

## Run it on a Mac

Install [Docker Desktop](https://www.docker.com/products/docker-desktop/) and [Node.js](https://nodejs.org) 20.19 or newer, and open Docker Desktop once. Java is not needed.

1. In the `backend` folder, start the database, the test inbox and the backend. The first time takes a few minutes. It is ready when a line says `Started TemsApplication`.

   ```bash
   docker compose up --build
   ```

2. In a second Terminal window, in the `frontend` folder, start the website.

   ```bash
   npm install
   npm run dev:backend
   ```

3. Open http://localhost:5173. Emails show up at http://localhost:8025.

Stop either one with Ctrl+C. To start again with a clean database, run `docker compose down -v` in `backend`. That deletes every record in the local database.

## Sample logins

They are made only on your own computer, when the database is empty. The password is `tems-local-123` for all of them.

| Login | Who |
| --- | --- |
| `advisor@tems.local` | Faculty Advisor |
| `hod@tems.local` | Head of Department |
| `ishita@tems.local` or `TEMS001` | Member student |
| `aarav@tems.local` or `TEMS002` | Member student |

## What is in it now

Sign-in, invites, forgotten and changed passwords, member profiles and who may do what. Everything else (positions, activities, funding, tasks, messages and so on) starts empty and is still kept in the browser until its phase. Photos come in phase 2.

`npm run dev` in `frontend` still opens the demo with sample data, which does not need the backend.

## Work on the code

With Java 21 you can run the backend outside Docker: `docker compose up db mail`, then `./mvnw spring-boot:run`. `./mvnw test` runs the tests with their own temporary database.

Database changes are new files in `src/main/resources/db/migration`. Never edit one that has been used.

Real passwords and keys come from environment variables (see `application.yml`). Never save one in this repository, because it is public.
