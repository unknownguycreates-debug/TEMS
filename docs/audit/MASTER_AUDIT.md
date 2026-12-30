# TEMS Master Audit Report

**Audit Date:** 2026-12-30  
**Repository:** `TEMS` (`main` @ `16efa59`)  
**Primary Specifications:** [README.md](../../README.md), [TESTING.md](../../TESTING.md), [backend/PHASES.md](../../backend/PHASES.md), [backend/README.md](../../backend/README.md)  
**Audit Mode:** Strictly read-only repository, schema, automated build/test, and local baseline verification

**Related Audit Documents:**
- [REQUIREMENTS_AND_TESTING.md](REQUIREMENTS_AND_TESTING.md) — Phase 1–6 requirements, implementation vs. verification matrix, automated checks, and pending UAT scope
- [BUGS_AND_SECURITY.md](BUGS_AND_SECURITY.md) — Consolidated bug register (`BUG-001`–`BUG-022`), RBAC matrix, auth/session, file/email security, and audit log findings
- [PRODUCTION_READINESS.md](PRODUCTION_READINESS.md) — Readiness verdicts, reliability/performance improvements (`IMP-001`–`IMP-012`), DB indexing, Phase 5 deployment, backup/recovery, and Phase 6 UAT plan

---

## 1. Project Overview

TEMS (IEEE Student Branch Management Portal) manages branch members, positions, achievements, activities with registration/budgets/feedback/reports, academic calendar dates, funding records, event dashboards, session/event attendance codes, sprint/task workflows with proofs, Digital Locker opportunities/resources, private Advisor–student chat, bell notifications, reminders, and scheduled emails.

- **Local Mode (`npm run dev`):** Browser-only `localStorage`/`IndexedDB` prototype seeded with sample data (kept intentionally for public preview until Phase 6 switch).
- **Backend Mode (`npm run dev:backend`):** Full client-server portal (`VITE_BACKEND=1`) backed by Spring Boot and PostgreSQL.

---

## 2. Technology Stack & Architecture

| Layer | Verified Stack & Versions | Verified Inventory & Key Entry Points |
| --- | --- | --- |
| **Backend API** | Java 21, Spring Boot `4.2.1`, Spring Security (Stateless JWT + SPA CSRF), Spring Data JPA (`open-in-view: false`), `JdbcClient`, Bean Validation | `18` controllers (`113` REST handler mappings), `24` services, `4` DAOs, `4` JPA repositories, `6` entities, `6` config classes, `2` exception classes under [backend/src/main/java/org/tems/](../../backend/src/main/java/org/tems/) |
| **Schedulers** | Spring `@EnableScheduling` (`TemsApplication`) | `EmailSenderService.sendWaiting` (`3s`, `@ConditionalOnProperty("tems.send-emails")`), `DailyEmailService.everyMorning` (`15m`, triggers >= 08:00 `Asia/Kolkata`, not property-gated), `FileStore.removeLeftovers` (`6h`, cleans DB-unreferenced uploads > 24h old) |
| **Database** | PostgreSQL `18.6` (local) / `18.7` (`EmbeddedPostgres` tests), Flyway (`ddl-auto: validate`) | `11` applied migrations (`V1__accounts.sql`–`V11__chat_reminders_and_emails.sql`), `44` user tables |
| **File Storage** | Local directory (`tems.files-dir`) | UUID-named files via [FileStore.java](../../backend/src/main/java/org/tems/service/FileStore.java); JPEG profile resizing via [PhotoService.java](../../backend/src/main/java/org/tems/service/PhotoService.java) |
| **Frontend SPA** | React `19`, TypeScript (`strict`), Vite `8.4.6`, React Router, Tailwind CSS, shadcn/ui + Radix, Zod, React Hook Form, Recharts, `jsPDF`, `write-excel-file` | `26` page files under [frontend/src/pages/](../../frontend/src/pages/); relative `/api/*` client ([api.ts](../../frontend/src/lib/api.ts)); single in-memory store ([store.ts](../../frontend/src/store/store.ts)); local Vite dev proxy (`:5173` -> `:8090`) |
| **Automated Tests** | JUnit 5, `@SpringBootTest(RANDOM_PORT)`, `EmbeddedPostgres` `2.2.3`, Vite/TSC | `2` integration test classes (`AccountsTest`: `26`, `EventsTest`: `29` = `55` tests) + `Browser.java` test helper; `npm run typecheck` + `npm run build` |
| **Hosting Configs** | Cloudflare Workers static assets, Netlify, Vercel configs | [wrangler.jsonc](../../wrangler.jsonc), [netlify.toml](../../netlify.toml), [frontend/vercel.json](../../frontend/vercel.json), root [package.json](../../package.json) (all configured for demo static SPA only) |

---

## 3. Backend, Frontend & Database Summary

### Backend
- Authentication uses HTTP-only JWT cookies validated per request in [JwtAuthenticationFilter.java](../../backend/src/main/java/org/tems/config/JwtAuthenticationFilter.java) against `revoked_tokens`, `users.token_version`, and `users.active`. Role authorities come from the database (`ROLE_FACULTY`/`ROLE_HOD` -> `ROLE_MANAGER`, `ROLE_STUDENT`).
- Concurrency-critical paths (`UserRepository.findForLogin`, `LoginTokenRepository.findByTokenHash`, `AttendanceService.markPresent`, `PositionDao.lockAll`, and record updates) enforce PostgreSQL row locks (`FOR UPDATE` / `FOR NO KEY UPDATE` / `FOR SHARE`).
- Key architectural risks: incomplete exception coverage in [GlobalExceptionHandler.java](../../backend/src/main/java/org/tems/exception/GlobalExceptionHandler.java) causes `401` auto-logouts (`BUG-001`), daily outbox cap blocks password/invite emails (`BUG-002`), HOD task edits leak messages into Advisor–student private chats (`BUG-019`), and endpoints lack pagination.

### Frontend
- In backend mode, `store.ts` clears demo collections and fetches all 17 server endpoints via `loadPeople()` and `loadRecords()` with no silent fallback to seed data.
- Production build succeeds cleanly (`tsc --noEmit` exit `0`, `vite build` `3.02 s`), but the main JS chunk (`824.92 kB`) exceeds the `700 kB` threshold (`BUG-018`), PDF/certificate generators emit demo `"Sample data"` text (`BUG-003`), and notification `markAll` contains a stale-closure bug (`BUG-020`).

### Database (`V1`–`V11`)
- All 11 Flyway migrations apply cleanly from scratch and match live local PostgreSQL `18.6` (`44` domain tables, `4` baseline accounts, `5` seeded positions).
- Integrity strengths: case-insensitive unique indexes on `users(lower(email))` and `students(lower(enrollment))`, partial unique active attendance-code indexes, `event_reports` JSONB snapshots (`on delete set null`) surviving dashboard/activity deletion, and SHA-256 hashed single-use tokens.
- Integrity gaps: missing secondary indexes on hot join/query predicates (see [PRODUCTION_READINESS.md](PRODUCTION_READINESS.md)), unindexed `*_files(file_id)` checks on every download/cleanup, and theoretical orphan disk files if the JVM crashes mid-upload before DB rollback hooks run.

---

## 4. Overall Implementation Status & Documentation Reconciliation

- **Documentation Contradiction Resolved:** Both [backend/PHASES.md](../../backend/PHASES.md#L12) (`Not started`) and [TESTING.md](../../TESTING.md#L10) (`No. Not built yet`) contain stale summary table rows claiming Phase 4 is unbuilt, contradicting Phase 4 checkboxes in `PHASES.md` (`9/9` checked), Phase 4 test steps (`4.1`–`4.6`) in `TESTING.md`, and commit `096c7a0`, which implemented V11, chat/reminder/email controllers, services, schedulers, frontend views, and 6 integration tests (`BUG-014`).
- **Actual Status by Phase:**
  - **Phases 1–4 (Core Application):** Implemented in code and covered by `55/55` `EmbeddedPostgres` backend integration tests, but **not yet runtime-verified end-to-end** against a real browser + Mailpit stack (`34` mutating workflows pending isolated UAT DB execution) and blocked by high-severity defects (`BUG-001`–`BUG-005`, `BUG-019`).
  - **Phase 5 (Server Deployment) & Phase 6 (Trial & Switch):** Not implemented (`0%` deployment automation, no `/api/*` reverse proxy, no Caddy/TLS, no CI/CD, no encrypted backups/restore drills).

---

## 5. Audit Summary & Verdicts

| Audit Dimension | Verdict | Primary Reasons |
| --- | --- | --- |
| **Development Completeness** | **PARTIAL** | Phases 1–4 implemented (with `BUG-001`–`BUG-006`, `BUG-019`–`BUG-022`); Phases 5–6 infrastructure, CI/CD, backups, and post-switch tools not built. |
| **Local Functional Testing Readiness** | **PARTIAL** | Embedded JUnit suite (`55/55`) passes; live stack (`8090`/`5173`/`8025`/`5432`) is healthy read-only, **but** mutating E2E tests require an isolated `tems_uat` DB before execution. |
| **Security Readiness** | **FAIL** | Strong crypto/CSRF/locking foundation undermined by `BUG-001` (`401` on error dispatch), `BUG-002` (auth-email quota lock), `BUG-005` (unverified self-email change), `BUG-019` (HOD->chat leak), missing audit entries (`BUG-013`), missing IP rate limits/security headers, and unrun dependency audit. |
| **Production Deployment Readiness** | **FAIL** | Zero Phase 5 infra; `wrangler.jsonc`/`netlify.toml`/`vercel.json` lack `/api/*` (`BUG-007`), root build outputs demo mode, `pom.xml` activates `local` for `spring-boot:run` (`BUG-008`), `/api/health` lacks DB probe, and zero backups exist. |
| **Real-User Trial Readiness** | **FAIL** | Blocked on fixing `BUG-001`–`BUG-006`/`BUG-019`, executing the 34 mutating UAT flows via Mailpit, Phase 5 staging deployment, backup restore drill, and Faculty Advisor PII approval. |
