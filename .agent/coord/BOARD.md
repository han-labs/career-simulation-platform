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
