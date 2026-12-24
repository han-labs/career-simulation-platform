# JobVibe Revision — Coordination Board

- **Branch:** `jobvibe_refactor_plan` (base: `main@70c35ed`, PR #39)
- **Coordinator:** Gemini 4 Neon (High)
- **DEV1:** Hydrogen XHigh (`b4db6a6c-7e11-4023-9db3-a55516af2c07`, branch `jobvibe_dev1_initialization`)
- **DEV2:** Hydrogen XHigh (`5bea377b-3036-4fb5-94e9-0e99b48c5218`, branch `dev2_initialization_ready`)
- **Reference branch (DO NOT TOUCH):** `feature/jobvibe-job-discovery`

---

## Completed Waves

| Wave | Tasks | Status | Final Commit |
|---|---|---|---|
| Wave 1 | `TASK-01` (DEV1), `TASK-02` (DEV2) | `DONE` | `43433b8` |
| Wave 2 | `TASK-03` (DEV1), `TASK-04` (DEV2) | `DONE` | `c824594` |
| Wave 3 | `TASK-05` (DEV1), `TASK-06` (DEV2) | `DONE` | `8a31635` |

---

## Wave 4 — Enterprise Recruitment Overhaul, 3-Pillar Fit Evaluation, Real Email & Templates, Candidate Re-apply & Notifications

### Locked Shared API Contracts (Wave 4 — DEV1 produces, DEV2 consumes)

#### 1. Enterprise Approval & Job Management
- `V52__enterprise_recruitment_v4_foundation.sql` (+ `demo-participation.sql`):
  - Approves `JobVibe Demo Company` (`hr@jobvibe.test`): `verification_status='VERIFIED'`, `publishing_status='ENABLED'`, `publishing_permission=true`.
  - Seeds 3 complete, realistic, published jobs for `JobVibe Demo Company` (`hr@jobvibe.test`):
    1. `jobvibe-demo-backend-developer-intern` (`Backend Developer Intern`, `RECRUITMENT`, 2 Explore tasks + Quick Quiz + Rubric)
    2. `jobvibe-demo-ai-engineer-intern` (`AI Engineer Intern`, `RECRUITMENT`, 2 Explore tasks + Quick Quiz + Rubric, 0 submissions)
    3. `jobvibe-demo-ai-engineer-senior` (`AI Engineer Senior`, `RECRUITMENT`, 2 Explore tasks + Quick Quiz + Rubric, 0 submissions)
- **`DELETE /v2/enterprise/scenarios/{scenarioId}`** (`ENTERPRISE` owner only):
  - Deletes a scenario (and its draft/published versions) if it has **0 enrollments**; returns `409 CONFLICT` with clear message (`"Cannot delete a job that already has applicants. Hide/close it instead."`) if enrollments exist.
- **`POST /v2/enterprise/scenarios/{scenarioId}/availability`** (existing): toggles `AVAILABLE` (Open/Visible) ↔ `ARCHIVED` (Hidden/Closed).

#### 2. Candidate Profile Phone + Pre-fill + Re-apply
- **`CandidateProfileContracts`**: add `String phone` (max 40 chars, default `""`) to `Edit`, `Details`, `Owner` (backward-compatible constructors!). NEVER leaked on public `/v2/public/candidate-profiles/{key}` unless explicitly shared (keep private on public share!).
- **`POST /v2/enrollments`** (additive optional fields, backward-compatible!):
  ```json
  {
    "scenarioVersionId": "123",
    "cvSubmissionId": "45",
    "applicantName": "Nguyen Van A",
    "applicantEmail": "student@jobvibe.test",
    "applicantPhone": "0901234567",
    "applicantNote": "Optional note",
    "resubmit": false
  }
  ```
  - `resubmit: false` (default): backward-compatible — returns existing enrollment if present.
  - `resubmit: true`: allowed when existing enrollment is `COMPLETED`; creates a new enrollment (`attempt_number = max + 1`, `resubmitted_after_review = true` if any previous attempt had review/evaluation), persists contact fields + CV, and returns the new enrollment!

#### 3. Enterprise Applicants Table (`GET /v2/enterprises/{id}/analytics/participants`)
- Query params: existing `scenarioId`, `status`, `from`, `to`, `q`, `sort` (`OLDEST` | `RECENT` | `NAME` | `PROGRESS`), `page`, **NEW `size`** (`10` or `20`, default `20`).
- **`ScenarioContracts.AnalyticsParticipant`** (additive fields, backward-compatible constructor!):
  - Existing: `reference` (enrollmentId), `displayName`, `versionNumber`, `status`, `enrolledAt`, `completedAt`, `finalizedTasks`, `requiredTasks`, `cvSubmissionId`, `completionReference`, `canInvite`, `invitation`, `researchAllowed`
  - **NEW additive fields:** `applicantName`, `applicantEmail`, `applicantPhone`, `applicantNote`, `attemptNumber` (int), `resubmittedAfterReview` (boolean), `reviewStage` (`SHARED` | `REVIEWING` | `REVIEWED` | `INVITED` | `NOT_SUITABLE`), `cvMatchPercent` (Integer nullable), `fitSignal` (`HIGH_FIT` | `MODERATE_FIT` | `NEEDS_REVIEW` | `NOT_EVALUATED`), `hrDecision` (`PENDING` | `SHORTLISTED` | `NOT_SUITABLE`), `hasExploreWork` (boolean), `emailDeliveryStatus` (`SENT` | `IN_APP_ONLY` | `FAILED` | `null`).
- **`ScenarioContracts.AnalyticsParticipantsPage`**: keep `items`, `hasNext`, add `long totalCount` (backward-compatible 2-arg constructor!).

#### 4. 3-Pillar Fit Evaluation Drawer (`GET /v2/enterprise/applications/{enrollmentId}/evaluation`)
- **Side effect on open:** Automatically marks `review_started_at = CURRENT_TIMESTAMP` if not yet recorded (syncing candidate's `/dashboard?tab=applications` tracker to `Employer reviewing`!).
- **`ApplicationEvaluationContracts.ApplicationEvaluation`** (additive fields, backward-compatible!):
  - Existing: `enrollmentId`, `cvMatchPercent`, `cvMatchBreakdown` (`matchedOnCv`, `missingOnCvOrVerifyInWorkSample`), `objectiveWorkSummary`, `rubricAssessment`, `suggestedInterviewQuestions`, `feedbackDraft`, `hrDecision`, `feedbackSentAt`, `provenance`, `updatedAt`.
  - **NEW additive fields:**
    - `fitSignal`: `"HIGH_FIT"` | `"MODERATE_FIT"` | `"NEEDS_REVIEW"`
    - `fitSummary`: concise 1–2 sentence quick-scan overview combining all 3 pillars (reference-only, NOT pass/fail!)
    - `workTakeaway`: concise conclusion on Job Explore work sample
    - `originalWorkSample`: `List<SubmittedTaskEvidence>` (`{ taskPosition, taskTitle, deliverables: [{ name, format, contentText, contentUrl, fileAssetId, fileName }] }`)
    - `quizTakeaway`: concise conclusion comparing Quick Screening Quiz to JD
    - `quizAnswers`: `List<QuizAnswerEvidence>` (`{ question, answer }`)
    - `reviewStage`: `"SHARED"` | `"REVIEWING"` | `"REVIEWED"` | `"INVITED"` | `"NOT_SUITABLE"`
    - `attemptNumber`: `int`
    - `resubmittedAfterReview`: `boolean`
    - `applicantName`, `applicantEmail`, `applicantPhone`, `applicantNote`
- **`PATCH /v2/enterprise/applications/{enrollmentId}/stage`**: quick manual stage update (`REVIEWING` | `REVIEWED` | `INVITED` | `NOT_SUITABLE`) synced to Candidate tracker!

#### 5. Real Email Config, Reusable Templates, Single & Bulk Decision (`INVITE` / `REJECT`), Candidate In-App Notifications
- **`GET /v2/enterprise/email-config`** & **`PUT /v2/enterprise/email-config`**:
  - Supports `provider`: `"NONE"` | `"SMTP"` | `"RESEND"`
  - Fields on PUT: `provider`, `fromName`, `fromEmail`, `smtpHost`, `smtpPort`, `smtpUsername`, `smtpPassword` (optional on update — blank preserves existing encrypted secret!), `smtpStartTls` (boolean), `resendApiKey` (optional on update — blank preserves existing!).
  - GET returns masked/safe metadata (`configured`, `provider`, `fromName`, `fromEmail`, `smtpHost`, `smtpPort`, `smtpUsername`, `smtpStartTls`, `hasSecret`, `updatedAt`) — **NEVER returns raw password or API key!**
- **`POST /v2/enterprise/email-config/test`**: body `{ "toEmail": "real@example.com" }` → sends a real test email via saved config and returns `{ "sent": true/false, "message": "..." }`.
- **`GET/POST/PUT/DELETE /v2/enterprise/email-templates`**:
  - Fields: `id`, `kind` (`"INVITE"` | `"REJECT"`), `name`, `subject`, `body`, `isDefault`, `updatedAt`.
  - Auto-seeded starter EN/VI Invite & Reject templates if enterprise has none.
- **`POST /v2/enterprise/applications/{enrollmentId}/decision`** & **`POST /v2/enterprise/applications/bulk-decision`**:
  - Single body: `{ "decision": "INVITE" | "REJECT", "subject": "...", "body": "...", "templateId": null, "sendEmail": true }`
  - Bulk body: `{ "enrollmentIds": ["1","2"], "decision": "INVITE" | "REJECT", "subject": "...", "body": "...", "templateId": null, "sendEmail": true }` (up to 50 per batch)
  - Resolves placeholders (`{{candidateName}}`, `{{jobTitle}}`, `{{companyName}}`, `{{feedback}}`), updates `hr_decision` + `reviewed_at` (+ `invited_at` for `INVITE`), creates a **Candidate In-App Notification** (`candidate_notification`), attempts **REAL email delivery** when `sendEmail=true` & email config enabled, and returns exact honest status (`emailStatus: "SENT" | "IN_APP_ONLY" | "FAILED"`, `emailError`, `notifiedInApp: true`).
- **Candidate In-App Notifications (`STUDENT` only):**
  - `GET /v2/me/notifications` → `{ "unreadCount": 2, "items": [{ "id", "kind", "title", "message", "companyName", "jobTitle", "jobSlug", "enrollmentId", "emailDelivered", "read", "createdAt" }] }`
  - `POST /v2/me/notifications/{id}/read` & `POST /v2/me/notifications/read-all` → marks read!

---

## Wave 4 Task Status & Strict File Ownership

| Task ID | Owner | Reviewer | Status | Exclusive File Ownership |
|---|---|---|---|---|
| [TASK-07](tasks/TASK-07-backend-enterprise-eval-email-reapply.md) | DEV1 | DEV2 | `DONE` | `backend/**` (`pom.xml` with `org.eclipse.angus:jakarta.mail`, `V52__*.sql`, `demo-participation.sql`, enterprise email/template/approval/delete, enrollment contact+consent+reapply, 3-pillar evaluation+PDFBox, candidate notifications, backend tests — merged via `ef5f488` + Coordinator feedback interpolation polish) |
| [TASK-08](tasks/TASK-08-frontend-enterprise-wizard-eval-email-reapply.md) | DEV2 | DEV1 | `DONE` | `frontend/**` (Enterprise 3-tab sidebar, Job Wizard autosave+JD toolbar+Explore templates+Quiz presets, Recruitment Management clickable+Delete/Hide, Candidates & Evaluation 2-level table+3-pillar Fit Drawer+Email Settings/Templates+Bulk Invite/Reject, Candidate Profile phone+Apply pre-fill+Consent+Re-apply+Notification Bell, frontend tests & i18n — merged via `7c50ba7` + Coordinator breadcrumb/Italic/in-place row patch polish) |

> **ZERO OVERLAP RULE:** DEV1 touches ONLY `backend/**` (+ `.agent/coord/handoffs/TASK-07-dev1.md`). DEV2 touches ONLY `frontend/**` (+ `.agent/coord/handoffs/TASK-08-dev2.md`).

---

## Wave 4 Contract Lock Addendum (Post-Critique Alignment — DEV1 & DEV2)

1. **Apply / Enroll Routes & Payload:**
   - Backend supports **BOTH** `POST /v2/scenario-versions/{id}/enrollments` AND `POST /v2/enrollments`.
   - Accepted JSON body fields (all optional except `scenarioVersionId` on `/v2/enrollments`): `{ "scenarioVersionId", "cvId", "cvSubmissionId", "applicantName", "applicantEmail", "applicantPhone", "applicantNote", "resubmit" }`. `cvId` resolves `candidate_cv.id` (falling back to `cvSubmissionId` if `cvId` is null); `resubmit` defaults to `false`.
   - Frontend calls `POST /v2/scenario-versions/{id}/enrollments` with `{ cvId, applicantName, applicantEmail, applicantPhone, applicantNote, resubmit }`.
2. **Existing Enrollment Lookup (`GET /v2/enrollments`):**
   - Accepts optional `@RequestParam(required = false) String scenarioVersionId`. When provided, filters to that version ordered newest first (`ORDER BY attempt_number DESC, id DESC`).
   - `ScenarioContracts.Enrollment` adds additive fields (keeping legacy constructor): `attemptNumber` (`int`), `resubmittedAfterReview` (`boolean`), `applicantName`, `applicantEmail`, `applicantPhone`.
3. **Stage Update (`PATCH /v2/enterprise/applications/{enrollmentId}/stage`):**
   - Exact JSON body: `{ "stage": "REVIEWING" | "REVIEWED" | "INVITED" | "NOT_SUITABLE" }`.
   - `V52` expands `application_review_event` CHECK to `('REVIEWING', 'REVIEWED', 'INVITED', 'NOT_SUITABLE')`.
   - Opening `GET /v2/enterprise/applications/{enrollmentId}/evaluation` auto-records `REVIEWING` (`ON CONFLICT DO NOTHING`) if not yet recorded.
4. **1-Click CV Download for ALL Jobs (`RECRUITMENT` & `CV_ONLY`):**
   - Add `GET /v2/enterprise/applications/{enrollmentId}/cv` (authorizes enterprise ownership + active student + CV attached / consent) in addition to keeping legacy `/v2/enterprise/submissions/{cvSubmissionId}/cv`.
   - `AnalyticsParticipant` includes `hasCv` (`boolean`), `cvFileName` (`String`), `applicantName`, `applicantEmail`, `applicantPhone`, `applicantNote`, `attemptNumber`, `resubmittedAfterReview`, `reviewStage`, `hrDecision`, `fitSignal`, `cvMatchPercent`, `appliedAt` (preserving `CASE WHEN e.share_profile THEN ... END` for privacy tests).
5. **Analytics Level 1 & Level 2 Additive Contracts:**
   - `AnalyticsProgram` adds additive fields (keeping legacy constructor): `applicantsCount` (`long`), `applicationDeadline` (`Instant`), `companyName` (`String`), `status` (`String`), `createdAt` (`Instant`).
   - `ScenarioAnalyticsController.participants` defaults `sort = OLDEST`, supports `size` (`10` or `20`, default `20`), and `AnalyticsParticipantsPage` adds `totalCount` (`long`, keeping 2-arg constructor).
6. **Candidate Applications Tracker (`ApplicationTrackingContracts.Entry`):**
   - Adds 5 additive fields (keeping 9/19/21-arg legacy constructors): `enrollmentId`, `hrDecision`, `hrFeedback`, `attemptNumber`, `resubmittedAfterReview`.
   - `invitedAt` uses `COALESCE(invitation.delivered_at, invited_ev.occurred_at)`.
7. **Backend Technical Decisions Locked (DEV1):**
   - Mail dependency: `org.eclipse.angus:jakarta.mail` (`2.0.5` from Boot BOM `3.5.14`, cached offline in `~/.m2`) + Java 17 `HttpClient` for Resend API.
   - Credential encryption: `SecretCipher` in `common.security` (uses `app.email.encryption-key` / `app.agent-model-credential-key` if present, else derives deterministic AES-256 key via `SHA-256("jobvibe:enterprise-email-secret:" + jwtSigningKey)`).
   - Safe `DELETE /v2/enterprise/scenarios/{scenarioId}`: `V52` updates `core_version_immutable` / `core_guard_scenario_content` to allow `DELETE` only when `current_setting('careersim.allow_empty_delete', true) = 'on'` AND `0` enrollments exist; service locks scenario `FOR UPDATE`, returns `409 CONFLICT` if enrollments `> 0`, else sets `SET LOCAL careersim.allow_empty_delete = 'on'` and deletes children in reverse FK order.
8. **Frontend Deliverable JSON Schema (DEV2):**
   - Wizard Step 2 supplies valid default JSON Schema (`{ "type": "object", "properties": { "summary": { "type": "string" } }, "required": ["summary"], "additionalProperties": false }`) when HR selects `JSON` deliverable format.

---

# Wave 5 — Enterprise UX Polish, Inline PDF CV & 3-Pillar Toggles, Email Preview & Admin Studio / AI Regions

- **Special Process Directive (PO-approved for Wave 5 ONLY):** Skip peer cross-review (`DEV1 ↔ DEV2`) this round to conserve quota. Both devs perform full self-tests (+ real browser tests for DEV2) and report `[REVIEW_READY]` directly to Coordinator for fast integration & verification.
- **Locked Wave 5 API Contracts (Jackson `fail-on-unknown-properties: true`):**
  1. **Inline PDF CV Preview:** `GET /v2/enterprise/applications/{enrollmentId}/cv?inline=true` returns `Content-Disposition: inline` + `Content-Type: application/pdf` (`inline=false` preserves attachment download).
  2. **Admin AI Functional Regions (`ADMIN` only, `V53__ai_feature_regions_and_wave5_polish.sql`):**
     - `GET /v2/admin/ai-regions?range=24h|7d|30d|366d` → `{ range, items: [{ regionKey, displayName, description, provider, modelName, baseUrl, enabled, hasApiKey, timeoutMs, managedBy, requests, succeeded, fallback, failed, avgLatencyMs, lastUsedAt, updatedAt }] }`
     - `GET /v2/admin/ai-regions/{regionKey}/logs?limit=25` → `{ regionKey, items: [{ id, regionKey, provider, modelName, outcome, latencyMs, referenceId, summary, createdAt }] }`
     - `PUT /v2/admin/ai-regions/{regionKey}/config` → body `{ provider, modelName, baseUrl, apiKey, clearApiKey, enabled, timeoutMs }` (`provider`: `SYSTEM_DEFAULT | GEMINI | OPENAI | GROQ | DISABLED`; returns updated region summary, NEVER raw key!)
     - `POST /v2/admin/ai-regions/{regionKey}/test` → optional `{ samplePrompt }` → `{ ok, provider, modelName, latencyMs, message }`
     - 5 seeded regions: `JOBI_AGENT`, `ENTERPRISE_JD_GENERATOR`, `HR_FIT_EVALUATION`, `JOBI_VOICE`, `CAREER_GUIDANCE`.

## Wave 5 Task Status & Strict File Ownership

| Task ID | Owner | Review Mode | Status | Exclusive File Ownership |
|---|---|---|---|---|
| [TASK-09](tasks/TASK-09-backend-cv-inline-ai-regions.md) | DEV1 | Coordinator Fast Review (PO Wave 5 directive) | `DONE` | `backend/**` (`V53__*.sql`, `ProfileFileResponse`, CV inline streaming, PDFBox token-aware CV–JD match, `ai_feature_region_config` + `ai_feature_usage_log`, `/v2/admin/ai-regions*`, runtime wiring + tests — merged via `3971df2`) |
| [TASK-10](tasks/TASK-10-frontend-enterprise-admin-overhaul.md) | DEV2 | Coordinator Fast Review (PO Wave 5 directive) | `DONE` | `frontend/**` (`Job Posts` table & icon actions, Wizard 4-step stepper + persistent CV/Explore toggle + rubric polish + Save vs Publish, Level 1 table + Level 2 2-row toolbar + `CvPreviewModal`, 3-pillar circular SVG & `<details>` toggles + separate AI feedback box, Email Templates default/formatting + Live-Preview Decision Dialog, Admin Studio header/breadcrumb/black titles/icon reload + Jobi Preview auto-start fix + AI Usage full-width responsive & AI Functional Regions UI — merged via `335ee46` + Coordinator nginx same-origin CV CSP fix) |

> **ZERO OVERLAP RULE:** DEV1 touches ONLY `backend/**` (+ `.agent/coord/handoffs/TASK-09-dev1.md`). DEV2 touches ONLY `frontend/**` (+ `.agent/coord/handoffs/TASK-10-dev2.md`). `V1–V52` immutable!

---

# Wave 6 — Student Quiz/Completion UX, Weighted ATS & Real Rubric/Quiz AI, HR Guardrails (Bulk/Re-send/Expired/Archive) & Enterprise AI Metering

- **Process Mode:** Full standard process restored (Independent Cross-Review `DEV1 ↔ DEV2` after `[REVIEW_READY]`).
- **Locked Wave 6 API Contracts (Jackson `fail-on-unknown-properties: true`, `V54__ai_usage_enterprise_metering_and_wave6.sql`, `V1–V53` immutable):**
  1. **`ApplicationEvaluation` (additive fields):**
     - `cvMatchDetails`: `{ overallScore, requiredSkillsScore, secondaryToolsScore, roleAlignmentScore, evidenceDepthScore, matchedKeywords, partialKeywords, missingKeywords, jdHighlights: [{ text, matchedTerms }], cvHighlights: [{ text, matchedTerms }], methodologyNote }`
     - `rubricAssessment[]`: adds `scoreOutOf10` (`Integer`), `rating` (`STRONG|ADEQUATE|PARTIAL|MISSING`), `strengthNote` (`String`)
     - `rubricWeightedScore` (`Integer`), `workExecutiveSummary` (`String`)
     - `quizSummary`: `{ quickFacts: [{ label, value }], knowledgeTotal, knowledgePassed, knowledgeNotes: [{ question, selectedAnswer, verdict, note }], summary }`
  2. **Student Submission Summary (`STUDENT` owner only):**
     - `GET /v2/enrollments/{id}/submission-summary` → `{ enrollmentId, jobTitle, jobSlug, companyName, status, attemptNumber, submittedAt, cvFileName, tasks: [{ position, taskTitle, taskType, deliverables: [{ name, format, contentText, contentUrl, fileName }], quizAnswers: [{ question, answer }] }] }`
  3. **Bulk Safe-Skip & Single Decision History:**
     - `POST /v2/enterprise/applications/bulk-decision`: adds optional `skipAlreadyDecided` (`Boolean`, default `true`) to request; adds `skippedCount` (`int`) to `BulkDecisionResponse` (skipped item status: `"SKIPPED_ALREADY_DECIDED"`, emailStatus: `"SKIPPED"`).
     - `AnalyticsParticipant`: adds `decisionAt` (`Instant`).
  4. **Expired Deadline & Archive Preservation:**
     - `EnrollmentServiceImpl.enroll`: rejects new apply / re-apply with `409 CONFLICT` when `applicationDeadline < today (Asia/Ho_Chi_Minh)`.
     - `ApplicationTrackingContracts.Entry`: adds `jobAvailability` (`AVAILABLE | SUSPENDED | ARCHIVED`).
  5. **Enterprise AI Metering (`GET /v2/admin/ai-regions?range=...`):**
     - Adds `enterpriseUsage`: `[{ enterpriseId, enterpriseName, regionKey, totalRequests, aiRequests, fallbackRequests, totalTokens, estimatedCostUsd }]`.

## Wave 6 Task Status & Strict File Ownership

| Task ID | Owner | Reviewer | Status | Exclusive File Ownership |
|---|---|---|---|---|
| [TASK-11](tasks/TASK-11-backend-ai-ats-rubric-guards-archive.md) | DEV1 | DEV2 | `DONE` | `backend/**` (`V54__*.sql`, weighted 4-factor ATS + highlights, sentence-level & LLM rubric scoring, quiz logistics vs knowledge summary, student `submission-summary`, bulk `skipAlreadyDecided`, expired deadline 409, archive tracking `jobAvailability`, enterprise AI metering + tests — merged via `978b0d6`) |
| [TASK-12](tasks/TASK-12-frontend-student-hr-ai-guards-polish.md) | DEV2 | DEV1 | `DONE` | `frontend/**` (Quick Quiz radio cards, Completion screen redesign + in-app Submission Summary modal + Activity link + tucked sharing disclosure, `CvJdCompareModal` + 4-bar ATS + Rubric score/rating cards + Quiz Quick Facts + hide generic AI feedback draft, Bulk safe-skip & Single reversal guard, Expired job UI, Archive tab & friendly Delete-with-applicants modal, Admin Enterprise AI Metering table + i18n & tests — merged via `4268e3c` + Coordinator `deriveJobStatus` archived-with-draft fix) |

> **ZERO OVERLAP RULE:** DEV1 touches ONLY `backend/**` (+ `.agent/coord/handoffs/TASK-11-dev1.md`). DEV2 touches ONLY `frontend/**` (+ `.agent/coord/handoffs/TASK-12-dev2.md`). `V1–V53` immutable!


---

## Wave 7 — Jobi Agent Intelligence & Memory Overhaul, Hybrid 3-Tier AI Recommendation Engine, Model/Key Pool + STT/TTS Config, and SSRF/Secret/Quota Security

- **Base commit:** `main@9efcf72` (synced onto `jobvibe_refactor_plan`)
- **Immutable migrations:** `V1–V54` MUST NOT BE MODIFIED. Wave 7 adds append-only `V55__wave7_agent_reco_tts_security.sql` (if schema updates needed, e.g., TTS config table/columns + `agent_model_credential` key reuse metadata).

### Locked Shared API Contracts (Wave 7 — DEV1 produces, DEV2 consumes)

#### 1. Jobi Agent Live Tools, Natural Prompt, Memory & Admin Preview Sandbox
- **Fix `simulation.myEvidence(scope=APPLICATIONS)`:**
  - Queries ALL candidate enrollments/applications newest-first (`ORDER BY COALESCE(e.completed_at, e.started_at, e.created_at) DESC, e.id DESC`, limit 10), including CV-only & newly submitted applications even without legacy `COMPLETION_SHARE` consent.
  - Each entry includes: `enrollmentId`, `slug`, `title`, `company`, `experienceMode`, `attemptNumber`, `resubmittedAfterReview`, `appliedAt`, `completedAt`, `jobAvailability`, `status` (`INVITED` | `NOT_SUITABLE` | `REVIEWED` | `REVIEWING` | `SUBMITTED` | `IN_PROGRESS` | `ENROLLED`), `hrDecision`, `hasFeedback`, `currentlyShared`.
- **Enrich `simulation.explore` & `WF:apply`:**
  - `publicScenario()` / `publicJobExperience()` include `location`, `workMode`, `experienceLevel`, `experienceMode`, `salaryMin`, `salaryMax`, `salaryCurrency`, `salaryNegotiable`, `applicationDeadline`, `skills`, `publishedAt` (ordered newest-first).
  - Supports additive optional filters: `location`, `workMode`, `experienceMode`, `experienceLevel`.
  - Updates `WF:apply` copy to match live JobVibe (CV-only vs CV + Job Explore, pre-filled CV, 4-stage live Application Tracker + Notification Bell, evidence-first 3-pillar HR review).
- **2 New Read-Only Tools (total allowlist = 6: `kb.search`, `assessment.lookup`, `simulation.explore`, `simulation.myEvidence`, `profile.me`, `jobs.recommend`):**
  - `profile.me` (owner-only `STUDENT`, NEVER exposes private `phone`/`email`/passwords): `headline`, `about`, `location`, `skills`, `projectTitles`, `schoolName`, `major`, `educationLevel`, `graduationYear`, `careerGoal`, `declaredInterests`, `defaultCvTitle`, `hasDefaultCv`, `savedJobsCount`, `followedCompanies`.
  - `jobs.recommend` (optional args `query`, `limit` 1..6): calls `JobRecommendationService` returning top ranked open unexpired IT jobs with `matchScore`, `fitTier`, `matchedSkills`, `missingSkills`, `reasons`, `slug`, `title`, `company`, `location`, `workMode`, `experienceLevel`, `experienceMode`, `salarySummary`.
  - `AgentConfigurationPolicy` allows up to 6 enabled tools (backward-compatible with existing 4-tool configs!).
- **Natural Host Prompt (`student-actions-v7.txt`) & Proactive `memorySuggestions`:**
  - Keep `agent-platform-v1.txt`, `agent-platform-v2.txt`, `student-actions-v6.txt` untouched for historical compatibility!
  - Optional additive output field on chat response JSON (`content.memorySuggestions`): `[{ "field": "goal"|"preferredRole"|"preferredLocation", "value": "...", "reason": "..." }]` (validated, max 3 items, sanitized plain text, never persisted automatically until user clicks Save!).
- **Admin Preview Sandbox Mode:**
  - `POST /v2/admin/agents/{agent}/preview-conversations/{chat}/messages`: additive optional `boolean simulateStudent` (defaults `false` — preserves existing strict `"No Student context exists in Admin preview."` tests!).
  - When `simulateStudent: true`, `StudentEvidenceTools.previewSandbox(...)` supplies clearly labeled synthetic demo student fixtures (`SANDBOX_DEMO_STUDENT`) + live public IT catalog/recommendations so Admin can preview the complete candidate experience cleanly.

#### 2. Hybrid 3-Tier AI Recommendation Engine
- **`GET /v2/me/recommendations?limit=6&refreshAi=false`** (`STUDENT` only):
  - Response `RecommendationContracts.RecommendationFeed`:
    ```json
    {
      "coldStart": false,
      "provenance": "DETERMINISTIC",
      "signalSummary": { "profileSkillsCount": 8, "hasCv": true, "hasQuiz": true, "hasMemory": false, "topRiasec": ["I","C"] },
      "items": [
        {
          "scenarioId": "12", "scenarioVersionId": "34", "slug": "...", "title": "...", "company": "...", "companyId": "5",
          "location": "TP. Hồ Chí Minh", "workMode": "HYBRID", "experienceLevel": "Intern", "experienceMode": "RECRUITMENT",
          "salaryMin": 10000000, "salaryMax": 15000000, "salaryCurrency": "VND", "salaryNegotiable": false,
          "estimatedMinutes": 90, "applicationDeadline": "2027-06-30T16:59:59Z",
          "matchScore": 84, "fitTier": "STRONG_FIT",
          "matchedSkills": ["Python","RAG"], "missingSkills": ["Evaluation"],
          "reasons": ["..."], "aiReason": null, "exploreTip": null, "alreadyApplied": false,
          "breakdown": { "skill": 80, "roleLevel": 90, "location": 100, "affinity": 75, "freshness": 85 },
          "translations": { "vi": { "title": "...", "location": "..." } }
        }
      ]
    }
    ```
- **`GET /v2/scenarios/{slug}/fit-preview`** (`STUDENT` only):
  - Response `RecommendationContracts.JobFitPreview`: `{ "slug", "matchScore", "fitTier", "matchedSkills", "missingSkills", "reasons", "breakdown", "coldStart", "alreadyApplied" }`.

#### 3. Flexible Model & Shared/Individual API Key Pool + STT/TTS Config
- **Model Key Sharing (`AgentModelContracts.ModelInput`):**
  - Additive optional field `String reuseKeyFromModelKey` on `POST /v2/admin/agent-platform/models` and `POST /v2/admin/agent-platform/models/test`!
  - When `reuseKeyFromModelKey` is set (matching an existing managed connection of the same provider) and `apiKey` is blank, backend reuses that connection's encrypted secret for the newly added free-text `model` ID without re-entering the key!
  - Allow free-text `model` IDs for `gemini`, `openai`, and `groq` (if supported by `NativeAgentModelProvider` OpenAI-compatible path; otherwise keep `gemini`/`openai` clean and well-tested).
  - Support cross-provider fallback models cleanly (relax `startsWith(provider)` check in `AgentConfigurationPolicy` ONLY if `AgentModelFailover` & `NativeAgentModelProvider` dispatch per-key cleanly; verify all existing `AgentModelFailoverTest` & `AgentPlatformIntegrationTest` pass!).
- **TTS (Text-to-Speech) Endpoints alongside STT:**
  - `GET /v2/admin/jobi-voice/tts` → `{ "mode": "BROWSER" | "OPENAI" | "DISABLED", "model": "gpt-4o-mini-tts", "voice": "alloy", "stored": false, "canReuseOpenAiKey": true }`
  - `PUT /v2/admin/jobi-voice/tts` → body `{ "mode", "model", "voice", "apiKey", "reuseVoiceKey" }`
  - `POST /v2/admin/jobi-voice/tts/test` → body `{ "mode", "model", "voice", "apiKey", "reuseVoiceKey", "text" }` → returns `audio/mpeg` (for `OPENAI`) or JSON `{ "ok": true, "mode": "BROWSER" }`.
  - Student endpoints:
    - `GET /v2/agent-sessions/{id}/tts/config` → `{ "mode": "BROWSER" | "OPENAI" | "DISABLED", "voice": "alloy" }`
    - `POST /v2/agent-sessions/{id}/tts` → `{ "text": "..." }` (max 1200 chars) → `audio/mpeg` when `OPENAI` enabled (`409` if not `OPENAI`).

#### 4. Security, SSRF/Key Exfiltration Guard, Daily Quota & Sanitized Export
- **SSRF & Key Exfiltration Fix:**
  - `AiProviderHttpClient.validateSafeBaseUrl(rawUrl, allowLoopback)` blocks non-HTTPS, loopback/private/link-local IPs (`127.*`, `10.*`, `172.16-31.*`, `192.168.*`, `169.254.*`, `::1`, `.internal`, `.local`), controlled by `app.ai.allow-local-base-url` (default `false`; `true` in WireMock tests).
  - `AdminAiFeatureRegionServiceImpl.updateConfig`: if `baseUrl` OR `provider` changes without a newly supplied `apiKey`, **clear `api_key_ciphertext = NULL`**!
- **Daily AI Quota Guard (`AiQuotaGuard`):** `app.ai.quota.daily-user-limit` (default `100`), `app.ai.quota.daily-global-limit` (default `1000`); returns clean `429` + deterministic fallback.
- **Prod `SecretCipher` Strict Key Check:** refuses `JWT_SIGNING_KEY` fallback when `prod`/`production` profile is active.
- **Scripts:** `scripts/Export-SanitizedSeed.ps1` (scrubs all secret columns before SQL export) & `scripts/Check-NoSecrets.ps1` (pre-push secret scanner).

## Wave 7 Task Status & Strict File Ownership

| Task ID | Owner | Reviewer | Status | Exclusive File Ownership |
|---|---|---|---|---|
| [TASK-13](tasks/TASK-13-backend-agent-reco-security.md) | DEV1 | DEV2 | `READY` | `backend/**`, `scripts/Export-SanitizedSeed.ps1`, `scripts/Check-NoSecrets.ps1`, `.agent/coord/handoffs/TASK-13-dev1.md` |
| [TASK-14](tasks/TASK-14-frontend-agent-reco-ux.md) | DEV2 | DEV1 | `READY` | `frontend/**`, `.agent/coord/handoffs/TASK-14-dev2.md` |

> **ZERO OVERLAP RULE:** DEV1 touches ONLY `backend/**` + the two new PowerShell hygiene scripts. DEV2 touches ONLY `frontend/**`. `V1–V54` are immutable!


---

## Wave 8 — Round 1 Pre-Defense Hardening & UX Polish (0 DB Migrations, `V1–V55` Frozen)

- **Tasks:**
  - `TASK-15` (DEV1 — `backend/**`): `.agent/coord/tasks/TASK-15-backend-round1-predefense-hardening.md`
  - `TASK-16` (DEV2 — `frontend/**`): `.agent/coord/tasks/TASK-16-frontend-round1-predefense-ux.md`
- **Locked Product Owner Decisions (2026-12-16):**
  - **Agent Architecture (F1):** Standardize **4-Stage Bounded ReAct Engine** (`AgentIntentRouter` Live-Freshness Gate → Bounded Tool Loop with newest-first tools → Grounded Output/Citation Validator + Repair → Multi-Model Failover). Keep Port/Adapter clean for Phase 2 KLTN (`LangGraph` / `Spring AI`).
  - **Closed-Book (CB-1):** Web Soft-Lockdown (`window.blur` → `TAB_HIDDEN`, block external paste / right-click / DevTools shortcuts in restricted workspace, pre-start commitment & visible interruption count; 0 migrations).
  - **Pinned Agent Config (3a):** Notify candidate via gentle banner when a newer published version exists (`latestPublishedVersion`, `newerConfigAvailable`), preserving audit immutability.
  - **Staging-First Deployment:** Merge & verify 100% on local Docker (`http://localhost:8080`) before syncing to `origin/main` & `https://jobvibe.cv`.

### Locked Shared API Contracts (Wave 8 — Strictly Additive, Backward-Compatible)

1. **`POST /v2/enterprise/applications/{enrollmentId}/feedback`:**
   - When `sendEmail == true`, backend dispatches real email via `EnterpriseEmailDispatchAccess` and returns accurate `emailDeliveryStatus` (`SENT` | `FAILED` | `IN_APP_ONLY`) and `emailDeliveryError`.
2. **`GET /v2/agent-sessions/{id}` & `GET /v2/agent-sessions` (`StudentAgentContracts.Session`):**
   - Additive fields: `latestPublishedVersion` (`Integer`, nullable), `newerConfigAvailable` (`boolean`, default `false`).
3. **`POST /v2/admin/jobi-voice/transcribe` (`ADMINISTRATOR`, `multipart/form-data`):**
   - Parts/params: `audio` (`MultipartFile`), optional `provider`, `model`, `apiKey` (uses unsaved form input when `provider`+`model` supplied, else active saved voice connection).
   - Response: `ApiResponse<{ text: string }>`.
   - Candidate & Admin STT accept `audio/webm`, `video/webm`, `audio/mp4`, `audio/m4a`, `audio/ogg`, `audio/wav`, `audio/mpeg`.
4. **`GET /v2/admin/ai-regions?range=...` (`AdminAiRegionContracts`):**
   - `RegionSummary` additive fields: `totalTokens` (`long`), `estimatedCostUsd` (`BigDecimal`).
   - `RegionListResponse` additive field: `summary` (`{ totalRequests, succeeded, fallback, failed, avgLatencyMs, totalTokens, estimatedCostUsd }`).
   - `GET /v2/admin/ai-regions/{regionKey}/logs?limit=25&outcome=SUCCEEDED|FALLBACK|FAILED|REFUSED` (optional `outcome` filter).
5. **`ApplicationEvaluationContracts.DeliverableEvidence`:**
   - Additive field: `inspectionStatus` (`"TEXT_INLINE"` | `"EXTRACTED_TEXT"` | `"BINARY_MANUAL_REVIEW"` | `"URL_REFERENCE"`).


---

## Wave 8 Round 2 — Comprehensive UAT Polish & Bug Fixes (0 DB Migrations, `V1–V55` Frozen)

- **Tasks:**
  - `TASK-17` (DEV1 — `backend/**`): `.agent/coord/tasks/TASK-17-backend-round2-uat-fixes.md`
  - `TASK-18` (DEV2 — `frontend/**`): `.agent/coord/tasks/TASK-18-frontend-round2-uat-polish.md`

### Locked Shared API Contracts (Wave 8 Round 2 — Strictly Additive, Backward-Compatible)

1. **Unified Student Recruitment Invitations (`GET /v2/student/invitations` — `RecruitmentContracts.Received`):**
   - Additive optional fields: `sentAt` (`Instant`), `source` (`"RECRUITMENT_INVITATION"` | `"APPLICATION_INVITE"`), `scenarioSlug` (`String`, nullable).
   - Unifies legacy `recruitment_invitation` rows AND `candidate_notification WHERE kind = 'APPLICATION_INVITE'` (ordered newest-first) so My Activity never contradicts Notifications.
2. **Enrollment Company Metadata (`GET /v2/enrollments`):**
   - Additive optional fields on enrollment response: `enterpriseName` (`String`), `enterpriseLogoUrl` (`String`, nullable), `scenarioSlug` (`String`, nullable).
3. **Jobi Agent Clickable `actionLinks` (`STUDENT_CHAT` response JSON):**
   - Additive optional field: `actionLinks: [{ "label": string, "route": string }]` (max 3 items).
   - Strictly validated server-side against allowlist `^/(simulations(/[a-z0-9-]+)?|dashboard(\?tab=[a-z]+)?|profile(\?tab=[a-z]+)?|assessments(/[a-z0-9-]+)?|how-it-works)$` + deterministic server-side fallback enrichment from delivered tool evidence.
4. **Voice Availability Reason (`GET /v2/admin/jobi-voice` & `GET /v2/agent-sessions/{id}/voice`):**
   - Additive optional field on `JobiVoiceController.Availability`: `reason` (`null` | `"NOT_CONFIGURED"` | `"REGION_DISABLED"`).
5. **Historical Quiz Results (`GET /v2/assessment-attempts/{id}/result`):**
   - Confirmed accessible for ANY owned historical submitted attempt (not just latest) to power interactive Quiz History viewing.


---

## Wave 8 Round 3 — Versatile Jobi Agent, Trustworthy Rubric/Quiz Grading, Server-Anchored Closed-Book & Unified Employer Responses (0 DB Migrations, `V1–V55` Frozen)

- **Tasks:**
  - `TASK-19` (DEV1 — `backend/**`): `.agent/coord/tasks/TASK-19-backend-round3-agent-integrity-grading.md`
  - `TASK-20` (DEV2 — `frontend/**`): `.agent/coord/tasks/TASK-20-frontend-round3-ux-closedbook-quiz.md`

### Locked Shared API Contracts (Wave 8 Round 3 — Strictly Additive, Backward-Compatible)

1. **Unified Employer Responses (`GET /v2/me/recruitment/invitations` & `/v2/student/invitations`):**
   - Returns ALL employer responses: legacy `recruitment_invitation` + `candidate_notification` (`APPLICATION_INVITE`, `APPLICATION_REJECT`, `APPLICATION_FEEDBACK`) + HR evaluations with sent feedback.
   - `responseStatus`: `"INVITED"` | `"NOT_SUITABLE"` | `"FEEDBACK"` | `"PENDING"` | `"ACCEPTED"` | `"DECLINED"`.
2. **Closed-Book Policy (`ScenarioContracts.ClosedBookPolicy` stored in `scenario_version.provenance` JSONB — 0 migration):**
   - `ClosedBookPolicy { Integer timeLimitMinutes, Integer maxInterruptions, Integer maxAttempts }` (defaults when `researchAllowed == false`: `45`, `3`, `1`).
   - Additive fields on `ScenarioContracts.Enrollment`: `Instant deadlineAt`, `ClosedBookPolicy closedBookPolicy`, `int interruptionCount`.
   - Additive field on `ScenarioContracts.Metadata` (authoring + read): `ClosedBookPolicy closedBookPolicy`.
3. **HR Evaluation Top Integrity Alert (`ApplicationEvaluationContracts.ApplicationEvaluation`):**
   - Additive record `IntegrityAlertSummary(boolean closedBook, int totalInterruptions, int tabHiddenCount, int fullscreenExitCount, int maxInterruptions, int attemptNumber, Integer durationMinutes, boolean flaggedHighRisk)` as field `integrityAlert`.
4. **Screening Quiz Optional Answer Key (`quiz_json` JSONB — 0 migration):**
   - Optional `correctOption` (`String`, nullable) persisted in `quiz_json` (HR authoring + evaluation ONLY; NEVER returned to students during attempt).
   - `QuizKnowledgeItem.verdict`: `"CORRECT"` | `"INCORRECT"` | `"HR_REVIEW"` (removes false `ALIGNED` on >=10 char options).
5. **Jobi Versatile Tools & Coreference (`StudentEvidenceTools` & `StudentAgentServiceImpl`):**
   - `simulation.explore` accepts optional `company` filter, returns `jobDescription` (bounded ~1,600 chars) + salary/deadline, and applies typo-tolerant fuzzy + catalog-directory fallback on empty search.
   - `simulation.myEvidence` (`APPLICATIONS`) includes sanitized `feedbackText` (<=400 chars when sent).
   - `StudentAgentServiceImpl` passes `recentDiscussedEntitiesNotVerifiedEvidence` (`recentJobs`, `recentCompanies`) from recent session turns for natural follow-up resolution.

---

## Wave 8 — Round 4 Contracts (Locked 2026-12-21; 0 DB Migrations, `V1–V55` Frozen)

- **Tasks:**
  - `TASK-21` (DEV1 Backend): `.agent/coord/tasks/TASK-21-backend-round4-ai-usage-and-jobi-tone.md`
  - `TASK-22` (DEV2 Frontend): `.agent/coord/tasks/TASK-22-frontend-round4-ui-mascot-tools-usage.md`
- **API & UI Contracts:**
  1. `GET /v2/admin/ai-regions`: `range` accepts `24h|7d|30d|1y|366d|all`; optional custom `from` & `to` ISO instants (both required if custom, `to > from`, max `3660d`, returns `range = "custom"`). Keep existing 2-arg service signature backward-compatible.
  2. `GET /v2/admin/agent-usage?view=dashboard`: relax max span from `366d` to `3660d`; auto-select `bucketUnit` (`hour` `<= 48h`, `day` `<= 180d`, `month` `> 180d`); add optional `sort` (`newest|oldest|latency_desc|cost_desc`, invalid → `400`).
  3. `AgentUsageDao.java`: expand native tool SQL allowlist to all 6 tools (`kb.search`, `assessment.lookup`, `simulation.explore`, `simulation.myEvidence`, `profile.me`, `jobs.recommend`).
  4. `student-actions-v7.txt`: warm, natural, proactive multi-tool mentor tone while preserving grounding, privacy, anti-cheating, `actionLinks`, `memorySuggestions`, and verbatim `citations[]`.
  5. Frontend: uniform `Jobs & applications` rows (`Submitted work` / `Bài đã nộp` + slim inline status chip on metadata line), compact scrollable `Recommended for you` (2–3 items) & smaller `Self-reported skills` pills on Overview, dead-center circular Notification Bell badge, cute round SVG `JobiMascot` (launcher + header + message mini-avatar) with sharp brand header & smooth open/close transitions, all 6 tools in compact 2-col grid in Admin Agent Studio, unified AI Usage Dashboard (remove duplicate bottom 4 KPIs, `24h|7d|30d|1Y|All time|Custom`, delete `View trend values`, colorful stacked trend chart + compact segmented `Outcome health` bar, `Jobi Agent Execution Audit` with `sort`, plus `Print report` `@media print` & safe `Export CSV`).

---

## Wave 8 — Gói B Contracts (Locked 2026-12-21; Branch `feature/wave8-pack-b-kanban-talent-discovery`; PR → CI Green → Merge; 0 DB Migrations, `V1–V55` Frozen)

- **PO-Approved Scope:** `#A` Compact HR Pipeline Kanban + `#C` Spacious 2-Mode Opt-in Talent Discovery & Public Profile Shared CVs upgrade. (`#B` Funnel/SLA explicitly deferred by PO.)
- **Tasks:**
  - `TASK-23` (DEV1 Backend): `.agent/coord/tasks/TASK-23-backend-pack-b-talent-discovery.md`
  - `TASK-24` (DEV2 Frontend): `.agent/coord/tasks/TASK-24-frontend-pack-b-kanban-talent-discovery.md`
- **API & UI Contracts:**
  1. `GET /v2/public/candidate-profiles/{key}/cvs/{id}?inline=true|false`: additive `inline` query param (`defaultValue = "false"`).
  2. `GET /v2/enterprise/talent-discovery`: active `ENTERPRISE` only; strictly opt-in (`cp.public_key IS NOT NULL`, `u.active = true`, `u.role = 'STUDENT'`, ZERO private PII); supports Mode 1 Free Discovery (`q`, `skill`, `educationLevel`, `hasCv`, `hasPracticedSkills`, `sort=relevance|match_desc|practiced_desc|recent|name_asc`, `page`, `size`) and Mode 2 JD Match (`scenarioId` owned by enterprise → deterministic explainable `matchPercent`, `fitTier`, `matchedSkills`, `missingSkills`, `reasons`).
  3. `POST /v2/enterprise/talent-discovery/{publicKey}/invite`: active `ENTERPRISE` only; sends `APPLICATION_INVITE` in-app notification for enterprise-owned published `scenarioId` + optional `message` (`<=500` chars); deduplicates within 7 days (`409 CONFLICT`); zero private PII exposed.
  4. Frontend `#A`: compact `Table | Kanban` segmented icon toggle on `CandidateParticipants` (default `Table`, 4 columns: Submitted / Reviewing / Reviewed & Not Suitable / Invited).
  5. Frontend `#C`: `Applicants & Pipeline | Talent Discovery` sub-tabs inside *Candidates & evaluation* (no new sidebar item), spacious 2-mode Talent Discovery (`Browse candidates` + `Match to a Job Post`), and `/profiles/:key` `Shared CVs` promoted directly above `Self-reported skills` with compact icon-only Preview (`Eye`) & Download (`Download`) buttons.

### Wave 8 — Gói B Round 2 UAT Polish (Locked 2026-12-23; `TASK-25` DEV1 + `TASK-26` DEV2; 0 DB Migrations)
- `TASK-25` (DEV1): Return `openJobs` (published, available, unexpired only) on `/v2/enterprise/talent-discovery`, reject closed/expired jobs (`409`) on JD Match & Invite, allow `InviteRequest.message` up to `1500` chars for templates, add bidirectional synonym expansion in `TalentDiscoveryMatcher.matchesQuery(...)`, and expose transparent `MatchSummary.breakdown` (`skillScore/skillMax`, `contextScore/contextMax`, `readinessScore/readinessMax`).
- `TASK-26` (DEV2): Prominent Job Title header in `EnterpriseAnalyticsPage`, remove `Waiting for delivery` clutter in `CandidateParticipants` Actions column, fix `Shared CVs` CSS Grid overflow & heading alignment + add `Copy profile link` & Enterprise Bookmark on `/profiles/:key`, compact Talent Discovery cards (`Invite` label + grouped buttons + enterprise-scoped Saved Candidates drawer), `Verified Job Explore` label, Searchable Job Picker (unexpired `openJobs` only), and reuse `GET /v2/enterprise/email-templates` (`INVITE`) in Talent Discovery Invite Dialog.

### Wave 8 — Gói B Round 3 UAT Polish (Locked 2026-12-23; `TASK-27` DEV1 + `TASK-28` DEV2; 0 DB Migrations)
- `TASK-27` (DEV1): Zero-migration customizable IT `links` (`ProfileLink(label, url, platform)`, max 8, strict `http/https` validation, stored in reserved `extra_sections` element `{"kind":"PROFILE_LINKS","items":[...]}` hidden from `extraSections`), real public `quizHighlights` (`QuizHighlight(typeCode, headline, summary, calculatedAt)`) on `/v2/public/candidate-profiles/{key}`, and Profile Skills + Default/Visible Shared CV text as primary Talent Discovery filter/JD-match basis (with Job Explore `practicedSkills` as supplementary bonus badge only).
- `TASK-28` (DEV2): Reusable `ProfileLinksCard` + Candidate customizable IT links editor (LinkedIn/GitHub presets + custom) directly under `Shared CVs` on BOTH Candidate Overview (`/dashboard`) & Public Profile (`/profiles/:key`), move `Experience and practiced skills` & `Career quiz highlights` (with real conclusions) INSIDE the right column of `.profile-summary-grid` (zero full-width overflow), unify filter label fonts, and redesign Talent Discovery cards for crisp space utilization (showing top profile skills on low-JD-match cards, no blank whitespace chasm, `Job Explore badge` supplementary chip).

### Wave 8 — Gói B Final Polish (Locked 2026-12-24; `TASK-29` DEV1 + `TASK-30` DEV2; 0 DB Migrations)
- `TASK-29` (DEV1): CV-First ATS Hybrid Matching Engine (0 LLM calls per search, bounded in-memory CV text cache by `(fileAssetId, checksum)`): Pillar 1 CV↔JD Core Fit (`70`: `45` required skills verified in CV / `0.65×` fallback profile-only + `25` full JD↔CV lexical/TF-IDF similarity), Pillar 2 Non-Duplicated Profile & Projects Complement (`15`), Pillar 3 Professionalism/CV Readiness/Job Explore Badge (`15`); additive `MatchSummary` fields (`cvAnalyzed`, `matchedFromCv`, `matchedFromProfileOnly`, `summaryLine`); plus symmetric CV-first alignment in `JobRecommendationEngine.java` (40% Skill & CV pillar).
- `TASK-30` (DEV2): Minimalist Talent Discovery cards (remove external link icons, project counts, and quiz tags from card face; keep concise highlights + `Match details` button opening a clean 3-pillar ATS breakdown modal showing CV-verified vs profile-only vs missing skills) + airy flat minimalist right-column cards (`Shared CVs`, `Links`, `Career quiz highlights`, `Experience and practiced skills` — remove nested multi-layer boxed wrappers) on BOTH Candidate Overview and Public Profile.

### Wave 8 — Gói B Round 5 Polish (Locked 2026-12-24; `TASK-31` DEV1 + `TASK-32` DEV2; 0 DB Migrations; `main`/Prod Untouched)
- `TASK-31` (DEV1): Zero-migration `Credential(title, issuer, year, kind, url)` stored in reserved `extra_sections` slot `{"kind":"PROFILE_CREDENTIALS","items":[...]}` (projected on `Details`/`Published`, hidden from `extraSections`, max 10 items); HR-grade holistic 4-dimension CV-first matcher (`50` Core Capability & Skills + `25` Projects/Experience/Nice-to-Have + `15` Education & GPA + `10` Certifications/Awards/Badges = `100`, strictly summing to `matchPercent`); plus PII-scrubbed visual side-by-side `jdHighlights` & `cvHighlights` (`CompareSnippet(text, matchedTerms)`), `niceToHaveMatched`, and `standoutSignals` on `MatchSummary`.
- `TASK-32` (DEV2): Top blue accent bar symmetry (`Shared CVs` right == `About me` left), rename `Self-reported skills` → `Skills` (`Kỹ năng`), new minimalist `ProfileCredentialsCard` (`Certifications & Awards`, editable on Overview, shown on Public Profile), and upgrade `TalentMatchDetailsDialog` with 2 crisp tabs (`Match breakdown` 4 HR bars + standout signals & `Compare CV & JD` visual highlighted side-by-side snippets).






