# Production Readiness and Improvements

**Audit Date:** 2026-12-30  
**Related Audit Documents:** [MASTER_AUDIT.md](MASTER_AUDIT.md) | [REQUIREMENTS_AND_TESTING.md](REQUIREMENTS_AND_TESTING.md) | [BUGS_AND_SECURITY.md](BUGS_AND_SECURITY.md)

---

## 1. Current Project Readiness Summary

| Gate | Verdict | Conditions Required to Pass |
| --- | --- | --- |
| **Development Completeness** | **PARTIAL** | Phases 1–4 implemented (`BUG-001`–`BUG-006`, `BUG-019`–`BUG-022` open); Phases 5–6 infrastructure, CI/CD, backups, and post-switch tools not built. |
| **Local Functional Testing Readiness** | **PARTIAL** | Provision isolated `tems_uat` DB (`8091` + Mailpit `1025` + separate `files-uat` + separate frontend origin `127.0.0.1:5174`) and execute the 34 pending workflows in `TESTING.md` (`1.1`–`4.6`). |
| **Security Readiness** | **FAIL** | Fix `BUG-001`, `BUG-002`, `BUG-005`, `BUG-019`, `BUG-013`/`BUG-021`; add IP rate limiting (`SEC-04`), security headers (`SEC-05`), and dependency audits (`npm audit` / OWASP). |
| **Production Deployment Readiness** | **FAIL** | Complete all Phase 5 requirements (Oracle VM, firewall, PostgreSQL hardening, DuckDNS/Caddy HTTPS, Cloudflare `/api/*` proxy, `--mode backend` build, `BUG-008` fix, encrypted backups). |
| **Real-User Trial Readiness** | **FAIL** | Complete staging deployment, timed backup restore drill, clean 1-week trial prerequisites, Faculty Advisor PII sign-off, and student privacy/consent UI. |

---

## 2. Outstanding Technical & Performance Improvements (`IMP-001`–`IMP-012`)

### Prioritized Enhancements

| ID | Priority | Area | Current Limitation | Recommended Improvement |
| --- | --- | --- | --- | --- |
| **IMP-001** | **P1** | Audit Log Viewer | `audit_log` writes 65+ actions in DB with no API or UI viewer | Add `MANAGER`-only paginated `GET /api/audit` + `/audit` viewer tab |
| **IMP-002** | **P1** | Bulk Member Import | Members created one-by-one (`PHASES.md` post-switch item) | Build Excel/CSV importer with validation preview & queued invites (depends on `BUG-002` fix) |
| **IMP-003** | **P1** | Pagination & Polling | `loadPeople()` + `loadRecords()` fetch all 17 full-table endpoints on load, focus, every write, & 15s timers (plus 4s + 15s overlapping polls on `/messages`) | Paginate historical lists (`activities`, `messages`, `event_reports`), add delta/ETag sync, batch-insert notifications, and cache `Viewer` per request |
| **IMP-004** | **P1** | Health & Queue Visibility | `/api/health` is hardcoded `"ok"`; outbox quota usage/backups invisible in UI | Add DB `SELECT 1` + disk probe to `/api/health` (`503` on fail) and expose outbox/backup status to managers |
| **IMP-010** | **P1** | PostgreSQL Indexing (`V12`) | Hot predicates/FKs lack secondary indexes (verified in `pg_indexes`) | Add migration `V12__indexes.sql` covering `email_outbox(status, sent_at)`, `email_outbox(priority, created_at)`, `*_files(file_id)`, `students(photo_id)`, `staff(photo_id)`, `files(created_at)`, `revoked_tokens(expires_at)`, `audit_log(at desc)`, `registrations(student_id)`, `attendance_marks(student_id)`, `achievements(student_id)`, `applications(student_id)`, `event_team(student_id)`, `event_tasks(event_id, student_id)` |
| **IMP-005** | **P2** | CSV/Excel Reporting | Attendance `By member`, Activity participants, & Funding spending lack CSV exports | Add one-click CSV exports (with `csvCell` formula protection) |
| **IMP-006** | **P2** | Analytics | No multi-session attendance trend or category turnout comparison | Add trend & category turnout charts on Advisor dashboard |
| **IMP-007** | **P2** | Bulk Member Actions | Login disable & re-invite operate per profile only | Add bulk actions on `/members` for batch onboarding/graduation offboarding |
| **IMP-008** | **P2** | Storage & Streaming | Full `getBytes()` / `Blob` memory loads; JVM crash mid-upload leaks disk files; 24h delayed sweep | Stream upload/download with Range support; track storage usage; reconcile disk vs `files` table |
| **IMP-009** | **P2** | Notification UX | `/reminders` lacks category filtering; `mine()` silently caps at 50 | Add category filters & accurate server-side unread count |
| **IMP-011** | **P3** | Bundle & Mobile Polish | `index-BUxZvZ9k.js` = `824.92 kB` (`> 700 kB` threshold), demo seed shipped in backend bundle, ~483 KB PNGs, 390px tab clip | Code-split vendor chunks (`recharts`, `radix`, `lucide`), exclude `seed.ts` in backend build, optimize images, fix mobile tabs (`BUG-016`) |
| **IMP-012** | **P3** | Session Visibility | Fixed 14d JWT with no active-session listing or IP rate limiter | Evaluate shorter sliding expiry/refresh tokens + Bucket4j/Caddy rate limiting |

---

## 3. Phase 5 — Server Deployment Requirements

All items below are currently **Not implemented** in the repository:
1. **Compute & Process Management:** Provision Oracle Cloud VM, configure `systemd` service executing packaged `java -jar tems-backend.jar` (with `-Xmx` tuned for free-tier RAM), and remove default `<profile>local</profile>` from [pom.xml](../../backend/pom.xml) (`BUG-008`).
2. **Network, TLS & Security Headers:** Close all ingress except `80`/`443` (and CIDR/key-restricted SSH); bind PostgreSQL (`5432`) and Spring Boot (`8090`) to `127.0.0.1` only; configure DuckDNS + Caddy TLS reverse proxy emitting `HSTS`, `CSP`, `Referrer-Policy`, `Permissions-Policy`, and IP rate limits (`SEC-04`, `SEC-05`).
3. **Cloudflare & Frontend Backend Build (`BUG-007`):** Configure Cloudflare Worker / route proxying `/api/*` to the Oracle HTTPS origin (forwarding cookies + `X-Forwarded-*` with `server.forward-headers-strategy=framework`) and add an explicit `vite build --mode backend` target so production deploys connect to the backend while the public demo remains separate until Phase 6.
4. **PostgreSQL & Email Config:** Deploy dedicated PostgreSQL 18 instance with least-privilege DB role and environment-injected credentials (`application.yml`); configure Branch Gmail SMTP (`STARTTLS` port `587`, App Password) respecting daily limits; add `FOR UPDATE SKIP LOCKED` if scaling beyond 1 instance.
5. **CI/CD, Staging Separation & Rollback:** Add `.github/workflows/` running `.\mvnw.cmd test`, `npm run typecheck`, `npm run build`, and `npm audit` on every PR/push; establish a separate staging/test site; keep Flyway migrations backward-compatible alongside previous-JAR rollback steps.

---

## 4. Backup and Recovery Requirements

- **Atomicity & Scope:** Backups MUST capture **both** PostgreSQL (`pg_dump` custom format) and `FILES_DIR` (`backend/data/files`) in sync; database records reference UUID filenames on disk.
- **Retention & Encryption:** Automated nightly encrypted backups (e.g., `restic` / `borg` -> Backblaze B2) retaining **7 daily + 4 weekly** snapshots, encrypted client-side before upload.
- **Verification Drill:** Zero backup or restore scripts exist yet. Before admitting real user data, execute and time a full restore (`pg_restore` + `FILES_DIR` extraction + Flyway/file-hash verification) onto a clean target environment.

---

## 5. Phase 6 — UAT & Launch Requirements

1. **Controlled Local / Staging UAT:** Execute all 34 mutating workflows from [TESTING.md](../../TESTING.md) (`1.1`–`4.6`) using synthetic accounts against an isolated DB + Mailpit, verifying email links, audio/video playback, reports/certificates, concurrency, and 8 AM scheduler triggers.
2. **Governance & Privacy Readiness:** Obtain formal Faculty Advisor approval for storing student PII (`email`, `phone`, `enrollment`, `ieee_no`, `photo`), add visible privacy/consent text on `/set-password`/`/login`, and verify `X-Robots-Tag: noindex`.
3. **One-Week Live Trial & Clean Switch:** Run a 1-week trial with Faculty Advisor + 3–5 students on a separate test environment, resolve defects, build production cleanly with empty database initialized solely via `FirstAdvisorInitializer` (`ADVISOR_EMAIL`/`ADVISOR_NAME` with `@Profile("local")` disabled), and then transition from the demo site.
4. **Post-Switch Roadmap (`PHASES.md`):** Member Excel import (`IMP-002`), Advisor usage analytics, and Monday IEEE Top-10 email digest.

---

## 6. Prioritized Next Steps

1. **Phase A (Controlled UAT Validation):** Stand up an isolated `tems_uat` PostgreSQL DB + `8091` backend + separate `files-uat` dir + `127.0.0.1:5174` frontend proxy (keeping `tems` untouched) to execute `TESTING.md` `1.1`–`4.6` and live-reproduce `BUG-001`–`BUG-006`.
2. **Phase B (Core Security & Correctness Fixes):** Fix `BUG-001`, `BUG-002`, `BUG-004`, `BUG-005`, `BUG-019`, `BUG-003`, `BUG-006`, `BUG-009`–`BUG-013`, `BUG-020`–`BUG-022`, add regression tests in `AccountsTest`/`EventsTest`, and add `V12__indexes.sql` (`IMP-010`).
3. **Phase C (Docs Sync & Hygiene):** Reconcile stale Phase 4 status tables in `backend/PHASES.md` and `TESTING.md` (`BUG-014`).
4. **Phase D (Phase 5 Infrastructure & Backups):** Implement Cloudflare `/api/*` routing (`BUG-007`), `pom.xml`/`/api/health` hardening (`BUG-008`), Caddy/DuckDNS HTTPS, CI/CD, and encrypted 7d/4w backups + restore drill.
5. **Phase E (Phase 6 Trial & Launch):** Run 1-week controlled trial, obtain Faculty Advisor PII sign-off, initialize empty production DB via `FirstAdvisorInitializer`, and cut over.
