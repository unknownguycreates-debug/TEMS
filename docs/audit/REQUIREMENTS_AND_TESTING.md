# Requirements and Testing Report

**Audit Date:** 2026-12-30  
**Related Audit Documents:** [MASTER_AUDIT.md](MASTER_AUDIT.md) | [BUGS_AND_SECURITY.md](BUGS_AND_SECURITY.md) | [PRODUCTION_READINESS.md](PRODUCTION_READINESS.md)  
**Primary Sources:** [backend/PHASES.md](../../backend/PHASES.md), [TESTING.md](../../TESTING.md), [AccountsTest.java](../../backend/src/test/java/org/tems/AccountsTest.java), [EventsTest.java](../../backend/src/test/java/org/tems/EventsTest.java)

> **Evidence Standard:** Every feature distinguishes **Implementation Status** (from direct source inspection) from **Verification Status** (`Automated-test verified` in `EmbeddedPostgres`, `Code-inspected`, `Prior read-only browser/API check`, or `Not verified / Pending UAT`). No unexecuted mutating workflow is marked as tested.

---

## 1. Phase-by-Phase Requirements Matrix (Phases 1–6)

### Status Definitions
- **Implemented and verified:** Built in backend/frontend and verified by automated tests (`AccountsTest`/`EventsTest`).
- **Implemented but not fully tested:** Code exists, but automated edge-case tests and/or live browser + Mailpit runtime execution are incomplete.
- **Partially implemented:** Core code exists, but documented behavior or required safeguards are missing or defective.
- **Not implemented:** Functionality does not exist yet.
- **Blocked or unclear:** Cannot be verified without unblocking prerequisites or fixing earlier blockers.

### Phase 1 — Base and Logins (`PHASES.md`, `TESTING.md` 1.1–1.8)

| Requirement | Status | Verification & Notes |
| --- | --- | --- |
| Email login & case-insensitive college ID login (`login.strip()`) | **Implemented and verified** | `AccountsTest.signsInWithEmailOrCollegeIdAndSignsOut`; prior read-only browser check (`tems001`). Live UI mutating login/logout re-test pending. |
| Incorrect-login parity & CSRF enforcement on auth routes | **Implemented and verified** | `AccountsTest` checks identical `400` responses, bcrypt timing `decoyHash`, and `403` missing CSRF. |
| Logout (`revoked_tokens`), 14d JWT persistence & tampering checks | **Implemented and verified** | `AccountsTest.refusesACopiedTokenAfterSignOut`, `refusesAChangedOrExpiredToken` (`TestClock`). Sliding refresh not implemented. |
| Member invite, 7-day expiry, single-use & resend invalidation | **Implemented and verified** (code/API); **Mailpit pending** | `AccountsTest.invitesAMemberWhoSetsAPasswordOnce`, `stopsInviteLinksAfterSevenDaysOrWhenANewOneIsSent`; `tems.send-emails=false` in tests so live Mailpit delivery not tested. |
| Forgot password (30-min single-use, 2-min cooldown, preserves invite) | **Implemented and verified** (code/API); **Mailpit pending** | `AccountsTest.resetsAForgottenPasswordAndSignsOutOtherDevices`, `askingForANewPasswordDoesNotCancelAnInvite`. |
| Change password & cross-device session revocation (`token_version++`) | **Partially implemented** | Backend tested in `AccountsTest.changesThePasswordOnlyWithTheCurrentOne`; **Gap (`BUG-022`):** frontend `openPasswordForm` lacks client-side min-10 length validator (`min(1)`), and error copy says `"72 characters"` for 72 bytes. |
| Password strength rules | **Partially implemented** | Rejects `<10` chars, `>72` UTF-8 bytes, and `== email`; accepts repetitive/trivial strings (`"1111111111"`) and whitespace padding (`BUG-011`). |
| 5-attempt login brute-force 15-min lockout (concurrency safe) | **Implemented and verified** | `AccountsTest` tests 15m lockout, concurrency (`PESSIMISTIC_WRITE`), and account isolation. |
| Member create/edit, login off/on (preserve records), duplicate 409 | **Implemented and verified** | `AccountsTest.letsOnlyTheFacultyAdvisorAndHodManageMembers`, `switchingALoginOffSignsTheMemberOut`, `refusesAnEmailOrCollegeIdThatIsTaken`. |
| Self-service email change (`PUT /api/me`) | **Partially implemented** | **Defects (`BUG-005`, `BUG-013`):** No current-password prompt, no verification of new email, no session revocation, no `audit_log` row. |
| Profiles, HOD parity & private college ID / IEEE number masking | **Implemented but not fully tested** | Backend masks `enrollment`, `ieeeNo`, and `account` in `MemberService.view`; `AccountsTest` tests `enrollment`/`account` masking (explicit `ieeeNo` assertion absent); prior read-only browser check confirmed HOD parity & UI hiding. |

### Phase 2 — Main Records (`PHASES.md`, `TESTING.md` 2.1–2.11)

| Requirement | Status | Verification & Notes |
| --- | --- | --- |
| Profile photo upload, <=360x450 JPEG resize, EXIF strip, removal | **Implemented and verified** | `AccountsTest.savesAPhotoSmallerAndRemovesTheOldOne`, `refusesAPhotoThatIsNotAPictureOrNotYours`. `photo.getBytes()` buffers <=25 MB before `6000px` bound check. |
| 25 MB upload limit, magic-byte check, record-level download ACL | **Partially implemented** | `FileStore` checks 5 image/PDF signatures, blocks path traversal; **gaps:** audio/video MIME fallback (`BUG-006`), no >25 MB multipart automated test, permanent uploader access (`SEC-11`), `activity_files` open to any signed-in user. |
| Positions, transfers, inactive restriction & history | **Implemented and verified** | `AccountsTest.movesAPositionAndKeepsEarlierHolders`; positions grant zero extra permissions. |
| Achievements submit, evidence privacy, verify/reject/resubmit | **Partially implemented** | Verified in `AccountsTest.verifiesAnAchievementAndKeepsItsEvidencePrivate`; **gaps:** `[null]` evidence list NPE -> `401` (`BUG-009`), `add()` omits `audit_log` (`BUG-013`), verification table omits inline evidence link (`BUG-021`). |
| Activities propose/return/resubmit/approve/withdraw, capacity, register | **Partially implemented** | Core lifecycle tested in `AccountsTest.takesAnActivityFromProposalToFeedback`; **gaps:** duplicate register returns silent `204`, seats can shrink below registered count (`BUG-012`), `conductedBy` `[null]`/bad UUID -> NPE/409 (`BUG-009`), no concurrent last-seat race test. |
| Budgets, conduct, attendance marks, reports, feedback & certificates | **Partially implemented** | Budget validation & feedback gating (`Completed` + `Present`) tested in `AccountsTest`; **defect (`BUG-003`):** client PDF reports & certificates hardcode `"Sample data."` / `"Prototype certificate..."`. `rate()` misses audit log (`BUG-013`). |
| Academic calendar create/edit/delete & role permissions | **Partially implemented** | `AccountsTest.letsOnlyTheFacultyAdvisorAndHodChangeTheCalendar`; **defect (`BUG-010`):** `end < date` silently discarded instead of `400`. |
| Funding records, official link, financial masking from students | **Implemented and verified** | `AccountsTest.hidesTheBranchMoneyFromStudents`; `received: 0`, `spending: []`, and `Closed` masking enforced server-side. Invalid `ownerId` hits FK `409`. |

### Phase 3 — Daily Work (`PHASES.md`, `TESTING.md` 3.1–3.9)

| Requirement | Status | Verification & Notes |
| --- | --- | --- |
| Event dashboard creation, team changes, open-team-only access | **Implemented and verified** | `EventsTest` tests creation on approval, inactive rejection, 1 dashboard/activity, team add/remove (`404` outsider/closed). |
| Event tasks (manager CRUD, student status on own task), cross-page sync | **Implemented and verified** | `EventsTest.sharesTasksAndUpdatesWithTheTeamOnly`; also visible in `Tasks.tsx`. `EventService.task`/`removeTask`/`post`/`addFiles`/`removeFile` miss audit entries (`BUG-013`). |
| Event attendance codes, 5-try/15-min lockout (concurrent safe) | **Implemented and verified** | `EventsTest.letsTheTeamRegisterMembersAndTakeAttendanceWithACode`, `stopsGuessingACodeAfterFiveWrongOnes` (5 threads). |
| Event closure & persistent JSONB reports surviving dashboard delete | **Implemented and verified** | `EventsTest.closesAnEventIntoAReportThatOutlivesItsDashboard`. |
| Weekly/branch attendance sessions, code rotation, member stats | **Partially implemented** | Session code masking & rotation tested in `EventsTest`; **defect (`BUG-004`):** `AttendanceService.start` includes inactive (`users.active = false`) students in whole-branch and explicit sessions. |
| Sprints, task assignment copies, proof review, reassign cleanup, progress | **Partially implemented** | Core lifecycle tested in `EventsTest`; **gaps:** HOD calling manager task APIs posts into private Advisor–student chat (`BUG-019`), `TaskService.checkStudent` omits `active` check, `end < start` silently clamped (`BUG-010`), empty sprints hide UI tabs (`BUG-016`). |
| Digital Locker opportunities, typed questions, files, resources, broadcasts | **Implemented but not fully tested** | `EventsTest` (lines 520–756) verifies all 5 opportunity forms, official-site proof, eligibility (`minYear`, `departments`), privacy, resource/activity notifications; `.xlsx` Excel export & browser file proofs pending UAT. |

### Phase 4 — Chat and Emails (`PHASES.md`, `TESTING.md` 4.1–4.6)

| Requirement | Status | Verification & Notes |
| --- | --- | --- |
| Private Advisor–student chat, peer & HOD isolation | **Implemented and verified** (API); **UI boundary gap** | `EventsTest.keepsAChatBetweenTheStudentAndTheAdvisorOnly` verifies HOD gets `[]` / `404`; **defect (`BUG-019`):** HOD task updates/decisions still inject `'faculty'` messages into private chat; `db.staff[0]` crashes if staff list empty. |
| Chat attachments (10 MB cap) & video/audio playback | **Partially implemented** | `10 MB` cap tested in `EventsTest`; **defect (`BUG-006`):** `FileStore.typeOf` lacks audio/video MIME detection so `ChatFiles` inline players fail. |
| Portal bell notifications, reminders, mark-read state | **Partially implemented** | Tested in `EventsTest.ringsTheBellAndPostsTaskDecisionsInTheChat`, `emailsAReminderAtOnceAndRemembersWhoReadIt`; **defect (`BUG-020`):** frontend `markAll()` loses earlier optimistic updates via stale closure and collides React keys; `read_marks` lacks item-existence check. |
| Immediate emails (activity open, resource, opportunity, calendar draft, reminder) | **Implemented but not fully tested** | Queueing & HOD `post=true -> 403` verified in `EventsTest`; live SMTP delivery (`EmailSenderService`) never run in automated tests (`tems.send-emails=false`). |
| Scheduled 8 AM emails (task due tomorrow, overdue 3d, registered activity) | **Implemented but not fully tested** | `EventsTest.sendsTheEightOClockEmailsOnceEach` calls `daily.queue()` directly; live 8 AM cron timing & UI table relies on client-side `emailPlan()` preview (`tasks/emails`). |
| Daily cap of 450, priority-0 password emails first, failed email retries/list | **Partially implemented** | **Defect (`BUG-002`):** `EmailOutboxDao.findWaiting` enforces `LIMIT 0` when `sent >= 450`, starving `priority=0` invite/reset emails; `MAX_ATTEMPTS=8` erases `body=''` with no retry UI; `SKIP LOCKED` absent. |

### Phases 5 & 6 — Deployment, Trial & Launch (`PHASES.md`)

- **Phase 5 (`Oracle Cloud`, `Caddy/DuckDNS TLS`, `Cloudflare /api/* proxy`, `--mode backend build`, `Gmail SMTP`, `Encrypted 7d/4w Backups`, `Restore Script`, `CI/CD`, `Test Website`, `DB Health Probe`):** **Not implemented** (`application.yml` env placeholders and static SPA hosting configs exist, but `/api/*` routing fails — `BUG-007` — and `pom.xml` activates `local` for `spring-boot:run` — `BUG-008`).
- **Phase 6 (`Security Check`, `Restore Drill`, `1-Week Trial`, `Advisor PII Approval`, `Consent UI`, `Demo-to-Prod Switch`, `Excel Member Import`, `Usage Analytics`, `Monday IEEE Digest`):** **Not implemented / Blocked** pending Phase 5 and defect resolution.

---

## 2. Automated Test Results (Executed 2026-12-30)

| Check | Exact Command | Outcome | Counts & Timing | Limitations & Warnings |
| --- | --- | --- | --- | --- |
| **Backend Tests (Sandboxed)** | `Set-Location backend; .\mvnw.cmd test` (`BypassSandbox: false`) | **Blocked** | Terminated | Windows sandbox denied named pipe `\\.\pipe\javatool-*` (`Access Denied (5)`) on Mockito dynamic attach, corrupting Surefire stream (`dumpstream`). |
| **Backend Tests (Unsandboxed)** | `Set-Location backend; .\mvnw.cmd test` (`BypassSandbox: true`) | **PASS** (`BUILD SUCCESS`) | **55/55 passed**, 0 failures, 0 errors, 0 skipped (`AccountsTest`: `26` in `53.60 s`; `EventsTest`: `29` in `53.63 s`; total `01:54 min`) | Runs with `EmbeddedPostgres` `18.7` and **`tems.send-emails=false`** (never tests SMTP delivery/Mailpit); emits JDK dynamic agent warning; **no unit/controller tests cover** `BUG-001`..`BUG-006`, `>25 MB` multipart, `HOD` on `TaskController`, or concurrent activity seat limits. |
| **Frontend Typecheck** | `Set-Location frontend; npm run typecheck` | **PASS** (exit `0`) | 0 TS errors | Type check only (`tsc --noEmit`). No ESLint or frontend unit/E2E runner (`Vitest`/`Playwright`) exists. |
| **Frontend Build** | `Set-Location frontend; npm run build` | **PASS** (exit `0`) | `3,764` modules (`3.02 s`); largest chunk `index-BUxZvZ9k.js` = `824.92 kB` | Vite reporter **warning** for chunk > `700 kB` (`BUG-018`). Outputs **demo bundle** unless built with `--mode backend`. |

### Critical Automated Coverage Gaps
1. Zero SMTP / `EmailSenderService` execution (`tems.send-emails=false` hides `BUG-002` at cap and retry backoff behavior).
2. Zero unhandled MVC error-dispatch tests (`405`, bad UUID, missing multipart part -> `BUG-001`).
3. Zero `> 25 MB` / `0`-byte / oversized-dimension image upload tests.
4. Zero test for inactive students in `AttendanceService.start` (`BUG-004`) or `TaskService.checkStudent`.
5. Zero test for `PUT /api/me` email-change verification, session revocation, or `audit_log` completeness (`BUG-005`, `BUG-013`).
6. Zero concurrent seat-race test on `POST /api/activities/{id}/participants` or application submissions.
7. Zero automated frontend unit or Playwright E2E coverage (forms, certificates, PDFs, `.xlsx`, polling).

---

## 3. API, Mailpit & Browser Testing Status

### Executed Safely (Read-Only)
- **Live Baseline Probes (2026-12-30):** `GET http://localhost:8090/api/health` -> `200 {"status":"ok"}`, `GET http://localhost:5173` -> `200`, Mailpit `http://localhost:8025/api/v1/messages` -> `0` messages, PostgreSQL `tems` `V1`–`V11` verified read-only (`4` users, `5` positions, `44` tables).
- **Prior Pre-Consolidation Read-Only Audit (2026-12-30):** Inspected route rendering & desktop (`1280x800`) / tablet (`768x1024`) / mobile (`390x844`) layouts across `FACULTY`, `HOD`, `STUDENT 1 (TEMS001)`, `STUDENT 2 (aarav@tems.local)` with 0 console errors, verified 20 unauthenticated GET gates (`200` health/me, `401` on 18 protected endpoints), verified peer ID hiding and HOD chat exclusion (`[]`), and observed live `GET /api/events/not-a-uuid` -> `401 {"error":"Please sign in."}` (`BUG-001`). *Note: Those read-only browser/API sessions were from the pre-consolidation audit on this same commit (`16efa59`); zero authenticated mutating requests were executed in either pass.*

### Manual Testing Still Pending (`NOT TESTED` — Requires Isolated UAT DB)
All **34 mutating end-to-end user workflows** documented in [TESTING.md](../../TESTING.md) (`1.1`–`4.6`) remain **untested** against a live browser + backend + Mailpit stack:
- **Phase 1 (`1.1`–`1.8`):** Invite creation (`TEMS003`), Mailpit link consumption & reuse refusal, Forgot/Change password multi-browser invalidation, 5-fail lockout, login off/on toggle, photo upload/crop/remove, self-email edits.
- **Phase 2 (`2.1`–`2.11`):** Position transfer + history, 20–25 MB and `>25 MB` file uploads, achievement reject/resubmit/verify, activity lifecycle (`Workshop A`), registration limits/cancellation, budget CRUD, conduct + PDF/CSV/certificate export, feedback, calendar CRUD + email draft, full funding receipt/spending workflow.
- **Phase 3 (`3.1`–`3.9`):** `Workshop B` dashboard team changes, event task status/updates/files, two-browser live attendance codes + 5-wrong-code lockout, event closure + dashboard delete + persistent report download, attendance session code rotation, sprint/task/proof rejection/acceptance, Digital Locker verification/eligibility/applications/proof upload/`.xlsx` download/resource broadcasts.
- **Phase 4 (`4.1`–`4.6`):** Real-time 4s Advisor <-> Student chat + <=10 MB / >10 MB attachments (audio/video preview), bell mark-read persistence, reminder immediate email + Mailpit delivery + edit unread reset, calendar draft email sending, 8 AM scheduled email triggers, and failed email table UI after 8 retry failures.
