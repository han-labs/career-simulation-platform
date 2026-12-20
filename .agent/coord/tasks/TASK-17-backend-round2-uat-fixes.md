# TASK-17 (DEV1 — Backend): Wave 8 Round 2 UAT Fixes & Intelligence Upgrade

- **Owner:** DEV1 (`b4db6a6c-7e11-4023-9db3-a55516af2c07`, branch `jobvibe_dev1_initialization`)
- **Scope:** `backend/**` ONLY (never modify `frontend/**`; **ZERO Flyway migrations — `V1–V55` stay frozen!**)
- **Base sync:** First run `git merge jobvibe_refactor_plan` in your worktree to pull the latest integrated Wave 8 Round 1 state (`0a7953c` + Wave 8 Round 2 task briefs).
- **Hard Rules:**
  - Read `.agent/lessons-learned.md`, `.agent/AGENTS.md`, and `.agent/coord/BOARD.md` (Wave 8 Round 2 contracts).
  - Strictly additive, backward-compatible DTO fields (always keep existing constructor overloads!).
  - Never expose private phone/email, API keys, or answer keys in Jobi tools or logs.

---

## Deliverables (5 Backend Workstreams)

### 1. Fix Invitation Business Contradiction (`simulation` — UAT #8)
- **Root Cause Found in Live DB:** When HR clicks **"Invite to interview"** (`ApplicationEvaluationServiceImpl.decide(...)`), it inserts into `candidate_notification (kind = 'APPLICATION_INVITE')` and `application_review_event (stage = 'INVITED')`, while `My Activity → Recruitment invitations` (`GET /v2/student/invitations` via `RecruitmentDao`) ONLY queries legacy `recruitment_invitation` — causing Notifications to show interview invitations while My Activity shows 0!
- **Fix:**
  - In `RecruitmentContracts.Received`, add additive optional fields (keep existing 8-arg constructor overload!):
    - `Instant sentAt`
    - `String source` (`"RECRUITMENT_INVITATION"` | `"APPLICATION_INVITE"`)
    - `String scenarioSlug` (nullable, allows frontend quick-navigation to the job!)
  - Update `RecruitmentDao` / `RecruitmentServiceImpl` student inbox read to **unify** BOTH legacy `recruitment_invitation` rows AND `candidate_notification WHERE student_id = ? AND kind = 'APPLICATION_INVITE'` (joining `simulation_enrollment` → `scenario_version` → `scenario` to get `slug`, `title`, `version_number` when available):
    - Map each `APPLICATION_INVITE` notification to a `Received` record with `id = "app-invite-" + notif.id`, `enterprise = notif.companyName`, `programTitle = notif.jobTitle`, `versionNumber = 1`, `title = notif.title`, `body = notif.body`, `nextStep = null`, `responseStatus = "INVITED"`, `sentAt = notif.createdAt`, `source = "APPLICATION_INVITE"`, `scenarioSlug = slug`.
    - Deduplicate cleanly if an equivalent legacy invitation exists for the same enrollment/job, and sort newest-first (`sentAt DESC`).
    - Ensure legacy `respond(...)` still works for numeric `recruitment_invitation` IDs and returns clean `DOMAIN_VALIDATION` if called on an `app-invite-*` ID.
- Add unit/integration tests proving `APPLICATION_INVITE` notifications appear in the student's invitation inbox alongside legacy `recruitment_invitation` rows!

### 2. Enrich Enrollment / Activity Payload with Company Name & Logo (`simulation` — UAT #8)
- Check the DTO returned by `GET /v2/enrollments` (`ScenarioContracts.Enrollment` or `ScenarioContracts.Summary` / `EnrollmentDao`) used by My Activity (`CoreDashboardPage.jsx`):
  - Ensure every enrollment item includes `enterpriseName` and `enterpriseLogoUrl` (and `scenarioSlug` if not already present) — strictly additive/nullable on the DTO with backward-compatible constructors!
  - Populate them via `JOIN public.enterprise e ON e.id = s.enterprise_id` in `EnrollmentDao` (check `enterprise.logo_url` / `enterprise.name` columns cleanly).
  - Verify `GET /v2/enrollments` returns enrollments newest-first OR confirm how `CoreDashboardPage` orders them so My Activity always displays the newest applications/simulations first!

### 3. Jobi Multi-Purpose Intelligence + Allowlisted Clickable `actionLinks` (`guidance.agent` — UAT #3)
- **Broaden Multi-Tool Reasoning & Live-Freshness Coverage:**
  - Review `AgentIntentRouter` and `guidance/prompts/student-actions-v7.txt` so Jobi handles ALL non-sensitive student/public intents cleanly and combines multiple read-only tools when asked holistic questions (e.g., *"Phân tích hồ sơ, kết quả quiz và các job đã ứng tuyển của tôi để gợi ý bước tiếp theo"*, *"So sánh CV/kỹ năng của tôi với job X"*, *"Tôi đã hoàn thành những bài quiz và bài trải nghiệm nào?"*, *"Xem tiến độ bài làm Job Explore"*):
    - Keep strict PII boundary: NEVER expose private phone number, email address, passwords, or other users' data.
    - Keep `AgentIntentRouter` covering `PERSONAL_APPLICATIONS`, `PERSONAL_PROFILE`, `PERSONAL_ASSESSMENTS`, `JOB_RECOMMENDATIONS`, `SIMULATION_EVIDENCE`, and `PUBLIC_JOB_LOOKUP` (when user asks about open jobs, salaries, or a `/simulations/{slug}` link).
- **Allowlisted Clickable Quick-Jump `actionLinks` (Safe Internal Routes ONLY):**
  - Update `AgentResponseSchema` (`STUDENT_CHAT`) and `student-actions-v7.txt` to allow an optional array `actionLinks` (max 3 items, each `{ "label": string (1..60), "route": string (1..160) }`).
  - In `StudentOutputValidator`: validate every `actionLinks` item strictly against a **hardcoded internal route allowlist regex**:
    `^/(simulations(/[a-z0-9-]+)?|dashboard(\?tab=[a-z]+)?|profile(\?tab=[a-z]+)?|assessments(/[a-z0-9-]+)?|how-it-works)$`
    - Reject or strip any external URL (`http://`, `https://`, `//`), `javascript:`, or non-allowlisted path! (Prefer silently stripping invalid LLM-generated `actionLinks` rather than failing the whole answer, while rejecting dangerous HTML/links in `text` as before.)
  - **Deterministic Enrichment in `StudentAgentServiceImpl`:** After output validation succeeds on `STUDENT_CHAT` (`outcome == "ANSWER"`), if `actionLinks` is empty/missing, deterministically attach up to 3 relevant safe `actionLinks` based on the delivered `DomainEvidence` in that run:
    - If `AP:recent` (`OWN_APPLICATION_HISTORY`) was used → add `{ "label": "View My Applications", "route": "/profile?tab=applications" }`
    - If `PM:profile` (`OWN_CANDIDATE_PROFILE`) was used → add `{ "label": "Open My Profile", "route": "/profile" }`
    - If `AR:*` or `OV:assessment:*` was used → add `{ "label": "View Career Quizzes", "route": "/assessments" }`
    - If `JE:*` (`PUBLISHED_JOB_EXPERIENCE`) or `JR:feed` (`JOB_RECOMMENDATIONS`) was used → add up to 2 direct links `{ "label": "View " + shortTitle, "route": "/simulations/" + slug }` (strictly validating slug `[a-z0-9-]+`)
    - If `OV:simulations` / `EN:*` was used → add `{ "label": "Open My Activity", "route": "/dashboard" }`
  - Add unit tests in `StudentOutputValidatorTest` / `StudentAgentServiceImpl` tests verifying valid allowlisted routes pass, external/XSS routes are blocked/stripped, and deterministic fallback `actionLinks` attach cleanly!

### 4. Voice Availability Reason & Clear Unconfigured Error (`guidance.agent` — UAT #1 & #2)
- In `JobiVoiceController.Availability`: add additive optional field `String reason` (`null` when available, `"NOT_CONFIGURED"` when no voice API key is saved, `"REGION_DISABLED"` when `JOBI_VOICE` region is disabled) — keep the 2-arg constructor overload!
- In `JobiVoiceService.availabilityReason()` / `JobiVoiceServiceImpl`:
  - Return `"REGION_DISABLED"` if `isRegionDisabled()`, `"NOT_CONFIGURED"` if `transcriber.activeProvider() == null`, else `null`.
  - When `transcribeAdmin(...)` (without explicit unsaved key) or `requireConnection()` finds no active voice connection, throw `ApiException(ErrorCode.SERVICE_UNAVAILABLE, "Voice STT is not configured yet. Save a Groq or OpenAI API key in Admin → Voice Settings first.")` so Admin/logs immediately know why instead of seeing a generic 503.

### 5. Verify Assessment History Result Endpoint (`assessment` — UAT #9)
- Verify `GET /v2/assessment-attempts` (`VersionedAssessmentService.history`) returns ALL owned submitted/in-progress attempts ordered newest-first with `attemptId`, `assessmentTypeCode`, `assessmentTitle`, `versionNumber`, `status`, `submittedAt`, and summary/top-signal metadata.
- Verify `GET /v2/assessment-attempts/{id}/result` works cleanly for ANY historical submitted attempt owned by the student (not only the latest attempt!) — add a unit/controller test confirming older submitted attempts return their full historical result payload!

---

## Verification & Handoff Protocol
1. Run `cd backend && .\mvnw.cmd spotless:check test` (and full `.\mvnw.cmd verify` if Docker is up).
2. Run `.\scripts\Check-NoSecrets.ps1` — `0` leaks.
3. Commit cleanly on `jobvibe_dev1_initialization`, write `.agent/coord/handoffs/TASK-17-dev1.md`, and send `[REVIEW_READY]` with commit SHA to DEV2 (`5bea377b-3036-4fb5-94e9-0e99b48c5218`) and Coordinator (`65251c69-3dfe-424e-b594-41455585e437`).
