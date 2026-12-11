# Cross-Review Report — TASK-07 (Wave 4 Backend: Evaluation Depth, PDF CV Parsing, Email Config & Templates, Notifications, Re-apply, Delete Empty Job, V52 Demo Seed)

- **Task ID:** `TASK-07` (`[WAVE-4][TASK-07]`)
- **Reviewed Branch / Commit:** `jobvibe_dev1_initialization` @ `5128592d5f216ec0d63f49d1d5ca264fc8463c7e` (diff against base `e9eeb84`, 49 files changed)
- **Compared Frontend Baseline:** `dev2_initialization_ready` @ `2d44a3834dd3bbe96b3ddbd57f24cef562aa6b8d`
- **Reviewer:** DEV2 (`Hydrogen XHigh`)
- **Verdict:** **`REQUEST_CHANGES`**

---

## 1. Review Scope & Verification Basis

- **What DEV2 verified directly (`PASS` / Observed via read-only `git show 5128592d:...` & `git diff e9eeb84..5128592d`):**
  - Diff boundary (`backend/**` + `.agent/coord/handoffs/TASK-07-dev1.md` only; `frontend/**` untouched; Flyway `V1–V51` untouched).
  - Full inspection of `V52__enterprise_recruitment_v4_foundation.sql`, `MigrationPreflightService.java`, `demo-participation.sql`, `SecretCipher.java`, `EnterpriseEmailSender.java`, `EnterpriseEmailController/Service/Dao/Contracts`, `ApplicationEvaluationController/Service/Dao/Adapter/Contracts`, `ScenarioAnalyticsController/Dao/Contracts`, `CandidateNotificationController/Service/Dao/Contracts`, `EnrollmentController/Service/Dao`, `ScenarioAuthoringController/Service/Dao`, `CandidateProfileDao/Contracts`, `ApplicationTrackingDao/Contracts`, `GlobalExceptionHandler.java`, `application.yml`, and DEV1's test files (`Wave4RecruitmentV4IntegrationTest`, `EnterpriseEmailControllerTest`, `EnterpriseEmailSenderAndCipherTest`, `ApplicationEvaluationControllerTest`, `CandidateNotificationControllerTest`).
  - Line-by-line BE↔FE contract audit against Wave 4 frontend code on `2d44a383`.
- **What was NOT executed by DEV2 during this read-only cross-review (`NOT_RUN`):**
  - DEV2 did not check out `jobvibe_dev1_initialization`, modify `backend/**`, or re-run Maven / live combined FE+BE browser E2E against `5128592d`. (DEV1's `TASK-07-dev1.md` reports `.\mvnw.cmd -o spotless:apply verify` passed with `665` run, `0` failures, `7` external-env skipped, `10/10` ArchUnit `LayerDependencyTest`, and live JAR boot `/api/health` + Flyway `V52`).

---

## 2. Blocking Findings (`P0` / `P1`) — Action Required Before Merge

### [P0-1] Real Student Apply Flow Creates ZERO `consent_grant` Rows -> HR Sees 0 Applicants in `Candidates & evaluation`
- **Locations:**
  - `backend/.../simulation/service/impl/EnrollmentServiceImpl.java:53-155` (`enroll`, including `CV_ONLY` auto-completion via `completion.completeIfEligible(actor, id)` at lines `103` and `152`)
  - `backend/.../identity/dao/IdentityDao.java:144` (the only SQL `INSERT INTO public.consent_grant`)
  - `backend/.../simulation/dao/ScenarioAnalyticsDao.java:48-69, 144-160`
  - `backend/.../simulation/dao/ApplicationEvaluationDao.java:86-96, 151-160`
  - `backend/.../test/.../Wave4RecruitmentV4IntegrationTest.java:530-540` (E2E test manually invokes Java `consent.grant(...)` & `consent.grantRecruitmentContact(...)` out-of-band after `finalizeTask`)
  - Compare with FE: `frontend/src/features/simulations/components/JobApplyModal.jsx:213-235`, `CoreSimulationPage.jsx:189-246`, `CoreSimulationResultsPage.jsx:153`, `RecruitmentConsent.jsx:8-50`
- **Root Cause:**
  - `ScenarioAnalyticsDao` (`VISIBLE_PARTICIPANTS`, `programs`) and `ApplicationEvaluationDao` (`loadOwnedContext`, `requireCvFileId`) strictly filter applicants by active `public.consent_grant` rows (`COMPLETION_SHARE` or `SUBMISSION_SHARE`), and gate contact info (`applicantName`, `applicantEmail`, `applicantPhone`, `applicantNote`) and `canInvite` behind `PROFILE_SHARE` / `RECRUITMENT_CONTACT` (+ `completion_id IS NOT NULL` for `canInvite`).
  - When a Student applies to a `RECRUITMENT` or `CV_ONLY` job via `JobApplyModal` (which informs them: *"Your selected CV and Job Explore work sample will be shared with this company for this role"*), FE posts to `POST /v2/scenario-versions/{id}/enrollments`. Neither BE (`EnrollmentServiceImpl.enroll` / `CompletionServiceImpl`) nor `JobApplyModal` creates any `consent_grant` rows.
- **User Impact:** In live browser usage (especially for `CV_ONLY` jobs or right after task submission), HR opens `Candidates & evaluation` and sees **0 applicants** unless the Student separately opens Results, clicks *"Manage enterprise sharing"*, and clicks 4 individual grant buttons in `<RecruitmentConsent>`. Even if Student grants `COMPLETION_SHARE` + `SUBMISSION_SHARE` only, `applicantName`/`applicantEmail`/`applicantPhone`/`applicantNote` stay `NULL` and `canInvite` stays `false`. DEV1's test masked this by calling `consent.grant(...)` + `consent.grantRecruitmentContact(...)` directly in Java.
- **Suggested Fix (Coordinator Decision):** Keep explicit opt-in consent & `PRACTICE` privacy intact: add an explicit consent confirmation flag (e.g., `Boolean recruitmentConsentAccepted` on `EnrollInput`/`EnrollRequest`, explicitly confirmed in `JobApplyModal` for `RECRUITMENT`/`CV_ONLY` applications) and have `EnrollmentServiceImpl.enroll(...)` call `ConsentService` to grant `COMPLETION_SHARE`, `SUBMISSION_SHARE`, `PROFILE_SHARE`, and `RECRUITMENT_CONTACT` atomically on recruitment application (plus `JobApplyModal` sending it).

---

### [P0-2] Strict Jackson `fail-on-unknown-properties: true` + DTO Mismatches Break 4 Live BE↔FE Wave 4 Flows (`400 Bad Request` & Blank Quiz UI)

`backend/src/main/resources/application.yml` configures `spring.jackson.deserialization.fail-on-unknown-properties: true` globally, so every unrecognized field in FE payloads returns HTTP `400`, and response property mismatches break UI state. All 4 concrete mismatches found between `5128592d` and `2d44a383`:

1. **Email Settings (`GET/PUT /v2/enterprise/email-config`)**
   - **BE (`EnterpriseEmailContracts.java`, `EnterpriseEmailServiceImpl.java`):** Expects `provider` in `{"DISABLED", "SMTP", "RESEND"}` and `smtpTls` (boolean); returns `{ provider, fromName, fromEmail, replyTo, smtpHost, smtpPort, smtpUsername, hasSmtpPassword, smtpTls, hasResendApiKey, configured, updatedAt }`.
   - **FE (`EmailSettingsDialog.jsx:18, 35, 41-42, 65-78, 129-145, 202`):** Uses `provider: 'NONE'` (rejected by BE with `422 Unsupported email provider`), sends `smtpStartTls` (**Jackson `400` unknown property**), and reads `cfg.hasSecret` and `cfg.smtpStartTls`.

2. **Email Templates (`GET/POST/PUT /v2/enterprise/email-templates`)**
   - **BE (`EnterpriseEmailContracts.java`):** Expects `{ templateType ("INVITE"|"REJECT"), name, subjectTemplate, bodyTemplate, @JsonAlias("isDefault") defaultTemplate }`; returns `{ id, enterpriseId, templateType, name, subjectTemplate, bodyTemplate, defaultTemplate, createdAt, updatedAt }`.
   - **FE (`EmailTemplatesDialog.jsx:42, 57-61, 112` & `DecisionEmailDialog.jsx:48, 60-65, 73-78, 90-91`):** Send `{ kind, name, subject, body, isDefault }` (`kind`, `subject`, `body` trigger **Jackson `400` unknown property** + `@NotBlank` failures) and read `item.kind`, `item.subject`, `item.body`, `item.isDefault`.

3. **Single & Bulk Decision (`POST /v2/enterprise/applications/{id}/decision` & `/bulk-decision`)**
   - **BE (`ApplicationEvaluationContracts.java`):** `ApplicationDecisionRequest` & `BulkDecisionRequest` expect `decision` (`@Pattern(regexp = "SHORTLISTED|NOT_SUITABLE")`), `@NotBlank feedbackText`, `sendEmail`, `templateId`, `customSubject`, `customBody`. `BulkDecisionResponse` returns `{ total, succeededCount, failedCount, results: [{ enrollmentId, succeeded, status, emailStatus, message }] }`.
   - **FE (`DecisionEmailDialog.jsx:26, 135-155, 180, 194-196`):** Sends `decision: 'INVITE' | 'REJECT'` (fails `@Pattern`), `subject`, `body` (trigger **Jackson `400` unknown property** and omit `@NotBlank feedbackText`), and reads `result.processedCount ?? result.processed` and `result.emailSentCount` on bulk result instead of `total` / `succeededCount` / `results`.

4. **Evaluation Evidence & Screening Quiz (`GET /v2/enterprise/applications/{id}/evaluation`)**
   - **BE (`ApplicationEvaluationContracts.java`):** `SubmittedTaskEvidence` uses `position`; `DeliverableEvidence` uses `definitionName`; `QuizAnswerEvidence` is **2-level nested** `{ taskTitle, questions: [{ questionId, questionText, options, selectedAnswer }] }`.
   - **FE (`WorkSampleModal.jsx:16-26, 63-68` & `EvidenceEvaluationDrawer.jsx:328-334`):** Read `task.taskPosition` (falls back to `idx + 1`), `deliv.name` (falls back to `'Submission'`), and map `quizAnswers` as a **flat** `{ question, answer }` array — causing HR Evaluation Drawer and Work Sample Modal to display **blank quiz questions and `'—'` answers** against live BE.

- **Alignment Recommendation for Coordinator:** BE's DTO contracts (`provider: "DISABLED"`, `templateType`/`subjectTemplate`/`bodyTemplate`, `SHORTLISTED`/`NOT_SUITABLE` + `feedbackText` + `customSubject`/`customBody`, nested `QuizAnswerEvidence`) are cleanly structured and verified in `MockMvc` + PG tests. Aligning FE (`EmailSettingsDialog`, `EmailTemplatesDialog`, `DecisionEmailDialog`, `WorkSampleModal`, `EvidenceEvaluationDrawer`) to BE's canonical contracts (optionally supporting request aliases cleanly if desired) avoids churning V52/Java DAO layers and resolves bulk response + nested quiz rendering cleanly in one pass.

---

### [P1-1] Privacy / Consent Bypass in `ApplicationEvaluationDao.loadOwnedContext` (`app_users.email` Fallback & Contact Access)
- **Location:** `backend/.../simulation/dao/ApplicationEvaluationDao.java:38-96` vs `ScenarioAnalyticsDao.java:64-70`
- **Issue:**
  - `loadOwnedContext` only checks `g.purpose IN ('COMPLETION_SHARE', 'SUBMISSION_SHARE')`, yet unconditionally selects:
    ```sql
    COALESCE(NULLIF(e.applicant_name, ''), u.display_name) AS candidate_name,
    COALESCE(
        NULLIF(e.applicant_email, ''),
        CASE WHEN cp.show_contact_email THEN NULLIF(cp.contact_email, '') END,
        u.email
    ) AS candidate_email
    ```
  - When a Student grants `SUBMISSION_SHARE` or `COMPLETION_SHARE` **without** `RECRUITMENT_CONTACT` (`allow_contact = false`) and has `cp.show_contact_email = false`, calling `POST /v2/enterprise/applications/{id}/decision` (`sendEmail: true`) falls back to the student's private login email (`u.email`) and sends an external email despite `ScenarioAnalyticsDao` marking `canInvite = false` and masking `applicantEmail`.
  - Additionally, in `ApplicationEvaluationServiceImpl.decideSingleInternal`, when `completionId == null` (partial `IN_PROGRESS` submission with `SUBMISSION_SHARE`), `syncInvitationForDecision` returns early without inserting `recruitment_invitation`, yet BE still sets `hrDecision = 'SHORTLISTED'`, `INVITED` review stage, and notification — asymmetric with `ScenarioAnalyticsDao.can_invite` (`c.id IS NOT NULL AND COALESCE(e.allow_contact, false)`).
- **Fix:** Gate external contact resolution/dispatch in `loadOwnedContext` / `decideSingleInternal` on active `RECRUITMENT_CONTACT` consent (if missing, do not resolve `u.email`; downgrade dispatch to `IN_APP_ONLY` if `applicant_email` is unavailable and contact consent is absent). Clarify whether `INVITE` requires `completionId != null` or intentionally supports early-stage invites without `recruitment_invitation`.

---

### [P1-2] `NotificationBell.jsx` Decision Pill Styling Expects `item.type` Instead of `item.kind`
- **Location:** `CandidateNotificationContracts.NotificationItem` vs `frontend/src/shared/layout/NotificationBell.jsx:17-20`
- **Issue:** BE returns `kind: "APPLICATION_INVITE" | "APPLICATION_REJECT" | "APPLICATION_REVIEW"`. FE `decisionTone(item)` inspects `${item?.type || ''} ${item?.hrDecision || ''} ${item?.title || ''}`, omitting `item?.kind`. If HR edits a custom subject line without the substring `"INVIT"`/`"REJECT"`/`"NOT_SUITABLE"`, the pill loses invite/reject semantic styling.
- **Fix:** Update FE `NotificationBell.jsx:17` to include `item?.kind` cleanly alongside `item?.type`.

---

## 3. Non-Blocking Observations (`P2`)

1. **[P2] Authorization Parity Across Evaluation & Email Endpoints:**
   - `ApplicationEvaluationServiceImpl.updateStage` and `decideSingleInternal` enforce both `requireEnterpriseActor(actor, true)` and `recruitment.lockActiveMember(actor, enterpriseId)`, whereas `getOrEvaluate`, `readApplicationCv`, `draftFeedback`, `saveFeedback`, and `EnterpriseEmailServiceImpl.requireEnterprise(...)` rely on `enterprises.requireMember(...)` only. Worth aligning across HR write/sensitive endpoints (e.g., `updateConfig`, templates write, `saveFeedback`, `readApplicationCv`) per enterprise permission policy.
2. **[P2] Optional Detail Fields in `EvidenceEvaluationDrawer.jsx`:**
   - `EvidenceEvaluationDrawer.jsx:67, 75-81` checks `evaluation?.reviewStage`, `evaluation?.attemptNumber`, `evaluation?.resubmittedAfterReview`, `evaluation?.applicantEmail`, `evaluation?.applicantPhone`, `evaluation?.applicantNote`. BE `ApplicationEvaluation` DTO omits those fields, so FE safely falls back to `candidateRow.*` (from `AnalyticsParticipant`) with no error; optional if `evaluation` ever gets opened standalone without `candidateRow`.

---

## 4. Security, Flyway `V52`, Architecture & Positive Verification Checklist

- **Flyway & Migration Hygiene:** **PASS** — `V1–V51` have 0 modifications; `V52__enterprise_recruitment_v4_foundation.sql` is idempotent (`IF NOT EXISTS`, `ON CONFLICT DO NOTHING`, safe `DO $$` lookup) and `MigrationPreflightService` updated cleanly to `V20–V52`.
- **V52 Triggers (`core_version_immutable`, `core_guard_scenario_content`, `guard_learning_content`) & Delete Empty Job:** **PASS** — `DELETE` bypass applies ONLY when `current_setting('careersim.allow_empty_delete', true) = 'on'` (set with `SET LOCAL` inside `ScenarioDao.deleteEmptyScenario` transaction after `dao.root(scenario, true)` row lock and `hasEnrollments(scenario)` verification) AND PostgreSQL re-verifies `NOT EXISTS (SELECT 1 FROM public.simulation_enrollment ...)`. `ScenarioDao.deleteEmptyScenario` cleans `candidate_saved_scenario` and all version/task children cleanly.
- **V52 Demo Company & 3 Seeded Jobs:** **PASS** — Approves `JobVibe Demo Company` (`VERIFIED`/`ENABLED`) + `hr@jobvibe.test` (`ACTIVE`, `publishing_permission=true`), seeds default `INVITE`/`REJECT` templates, seeds `student@jobvibe.test` & `student01@gmail.com` default `phone` (`0908 123 456`) when empty, and seeds 3 bilingual EN+VI IT jobs (`Backend Developer Intern`, `AI Engineer Intern` with 0 submissions, `AI Engineer Senior` with 0 submissions), each with valid `2027-06-30` deadlines, `SCREENING_QUIZ` JSON schema, and 100%-weight rubrics.
- **Secret Handling & Email Transport (`SecretCipher`, `EnterpriseEmailSender`, `EmailConfigResponse`):** **PASS** — AES-256-GCM with per-enterprise AAD (`jobvibe:enterprise-email:<enterpriseId>`), explicit failure when key missing (unless `allowEphemeral=true`), zero secret returned in DTOs (`hasSmtpPassword`/`hasResendApiKey` booleans only), and `\r`/`\n`/control-char header-injection rejection enforced in both service normalization and `EnterpriseEmailSender`.
- **Candidate Privacy & Re-apply Invariants:** **PASS (with P1-1 caveat above)** — `PublicDetails` / `/v2/public/candidate-profiles/{key}` omits `phone`; `uq_simulation_enrollment_active_student_version` partial unique index prevents duplicate active attempts while enabling `resubmit: true` (`attempt_number`, `resubmitted_after_review`), and `!resubmit` keeps pinned `cv_file_id` immutable.
- **P0 Evaluation Fix & AI Governance:** **PASS** — `ApplicationEvaluationDao.loadEvidenceBundle` reads `public.submitted_deliverable` + `task_deliverable_definition` + `file_asset`; `extractCvEvidenceText` parses real PDF CVs safely with PDFBox (`15,000` char cap, clean fallback); `ApplicationEvaluationAiAdapter` strips PII before Gemini, enforces deterministic 3-pillar fallback with `provenance = "FALLBACK"`, and never assigns pass/fail hiring verdicts; `bulkDecide` isolates items with `PROPAGATION_REQUIRES_NEW`.
- **Architecture Boundary:** **PASS** — `EnterpriseEmailDispatchAccess` cleanly decouples `simulation` -> `enterprise` without cyclic package dependencies (ArchUnit `10/10` per DEV1 handoff).

---

## 5. Recommended Merge & Integration Sequence

1. **Coordinator locks decisions** on:
   - `[P0-1]` Explicit recruitment consent creation on `POST /v2/scenario-versions/{id}/enrollments` (recommendation: explicit opt-in consent flag from `JobApplyModal` -> `ConsentService` grants `COMPLETION_SHARE`, `SUBMISSION_SHARE`, `PROFILE_SHARE`, `RECRUITMENT_CONTACT` for `RECRUITMENT`/`CV_ONLY` applications).
   - `[P0-2]` & `[P1-2]` Align FE Wave 4 DTO keys/shapes (`EmailSettingsDialog`, `EmailTemplatesDialog`, `DecisionEmailDialog`, `WorkSampleModal`, `EvidenceEvaluationDrawer`, `NotificationBell`) to BE `5128592d` canonical contracts (or confirm any `@JsonAlias` compatibility needed).
2. **DEV1** fixes `[P0-1]` consent integration gap + `[P1-1]` `candidateEmail`/`RECRUITMENT_CONTACT` privacy check (plus `[P2-1]` auth parity if desired) and updates `Wave4RecruitmentV4IntegrationTest` so real recruitment flow works **without** manual Java `consent.grant(...)` backdoors.
3. **DEV2** aligns `[P0-2]` & `[P1-2]` (plus `[P0-1]` consent flag in `JobApplyModal` once locked) in `frontend/**`.
4. Run integrated FE + BE + PG17 browser QA covering all Wave 4 user flows end-to-end.
