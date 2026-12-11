# TASK-07 — Backend Wave 4: Enterprise Approval, 3-Pillar PDF-CV/Explore/Quiz AI Evaluation, Real Email + Templates + Bulk Actions, Candidate Re-apply & Notifications

- **Owner:** DEV1 (Hydrogen XHigh)
- **Independent Reviewer:** DEV2
- **Coordinator:** Neon High
- **Reference:** `.agent/coord/BOARD.md` (read ALL Wave 4 locked contracts carefully!)
- **Sync first:** Run `git merge jobvibe_refactor_plan` in `jobvibe_dev1_initialization` so you start from integrated Wave 3 (`8a31635`) + Wave 4 specs.

---

## 1. Objective & Scope

Build the complete, production-grade backend powering JobVibe's core Enterprise Recruitment & Candidate Application lifecycle:
1. **Approve `hr@jobvibe.test` (`JobVibe Demo Company`)** + seed **3 complete published jobs** (`Backend Developer Intern`, `AI Engineer Intern`, `AI Engineer Senior`) with realistic VN IT JDs, Explore tasks, Quick Screening Quizzes, and 100% Rubrics (in `V52` + `demo-participation.sql`).
2. **Job Delete / Hide-Show management:** Add `DELETE /v2/enterprise/scenarios/{scenarioId}` (deletes cleanly when 0 enrollments; returns `409 CONFLICT` when applicants exist so HR hides/closes instead).
3. **Candidate Profile `phone` + Enrollment Contact Persistence + Multiple Re-apply (`resubmit=true`):**
   - Replace rigid `uq_simulation_enrollment_student_version` with partial unique index (`WHERE status <> 'COMPLETED'`) so students can re-apply/redo completed jobs multiple times (`attempt_number`, `resubmitted_after_review`), while keeping `resubmit=false` 100% backward-compatible with all existing tests!
4. **Fix P0 SQL bug in `ApplicationEvaluationDao` (`submitted_deliverable`!) & Upgrade to 3-Pillar Fit Evaluation Engine:**
   - Extract real PDF CV text via Apache PDFBox (`org.apache.pdfbox`, already in `pom.xml`), split Practical Explore submissions (verbatim original answers!) vs Screening Quiz answers, run Gemini AI (or rich deterministic fallback when AI key absent) to produce:
     1. CV ↔ JD Match (`0–100%`, matched & gap skills),
     2. Job Explore Work Summary + takeaway + verbatim `originalWorkSample`,
     3. Quick Quiz Summary + takeaway + verbatim `quizAnswers`,
     4. Quick-scan `fitSignal` (`HIGH_FIT` | `MODERATE_FIT` | `NEEDS_REVIEW`) + `fitSummary` (strictly reference-only!).
   - Auto-transition `review_started_at` when HR opens `/evaluation` so Candidate's `/dashboard?tab=applications` updates live to `Employer reviewing`!
5. **Real Email Delivery (SMTP Gmail App Password / Resend HTTP API) + Encrypted Credentials + Reusable Templates + Single & Bulk Invite/Reject + Candidate In-App Notifications:**
   - Encrypt SMTP password / Resend API key at rest using the existing credential cipher (`AGENT_MODEL_CREDENTIAL_KEY` / existing AES-GCM cipher — check how `guidance.agent` encrypts model keys and reuse or mirror cleanly without violating ArchUnit!).
   - Send **REAL emails** when configured + ALWAYS persist **Candidate In-App Notifications** (`GET /v2/me/notifications`, `POST /v2/me/notifications/{id}/read`, `read-all`) so candidates see invites/feedback on web immediately!

---

## 2. Exclusive File Ownership (DO NOT touch `frontend/**`)

- `backend/pom.xml` (only if adding `spring-boot-starter-mail` — verify `mvnw verify` resolves cleanly offline/online!)
- `backend/src/main/resources/db/migration/V52__enterprise_recruitment_v4_foundation.sql` (NEW, append-only; **NEVER modify V1–V51**)
- `backend/src/test/resources/jobvibe/demo-participation.sql`
- `backend/src/main/java/edu/hcmute/careersim/identity/**` (add `phone` to `CandidateProfileContracts`, `CandidateProfileDao`, `CandidateProfileServiceImpl`)
- `backend/src/main/java/edu/hcmute/careersim/enterprise/**` (Email config, Email templates, Real mail sender adapter, Enterprise approval helpers)
- `backend/src/main/java/edu/hcmute/careersim/simulation/**` (Scenario delete, Enrollment contact+reapply, Analytics participants enriched + `size` + `totalCount` + `OLDEST` default, 3-Pillar `ApplicationEvaluation*` + PDFBox CV extraction + auto-reviewing + stage update + single/bulk decision, Candidate notifications)
- `backend/src/main/java/edu/hcmute/careersim/system/migration/MigrationPreflightService.java` (bump to `V52`)
- `backend/src/test/java/edu/hcmute/careersim/**` (`AgentExperienceUpgradeTest` -> `9`, `"52"` + comprehensive new unit, web, integration & privacy tests!)

> **Pre-code Audit Check:** Check `LayerDependencyTest` (ArchUnit rules!) before placing Email Sender / Cipher / Notification classes so `enterprise`, `simulation`, `identity`, `guidance`, `common` package rules stay **10/10 PASS**! If placing a shared AES-GCM cipher or mail sender in `common` avoids cross-domain ArchUnit violations, propose/confirm in `[ACK]`!

---

## 3. Detailed Technical Specifications

### 3.1 `V52__enterprise_recruitment_v4_foundation.sql` (+ `demo-participation.sql`)
1. **Approve `JobVibe Demo Company` (`hr@jobvibe.test`):**
   - If `enterprise` `JobVibe Demo Company` exists: set `verification_status = 'VERIFIED'`, `publishing_status = 'ENABLED'`.
   - If `enterprise_representative` for `hr@jobvibe.test` exists: set `membership_status = 'ACTIVE'`, `publishing_permission = true`.
   - Mirror in `demo-participation.sql` so fresh Compose bootstraps also start approved!
2. **Candidate Profile `phone`:**
   - `ALTER TABLE public.candidate_profile ADD COLUMN IF NOT EXISTS phone varchar(40) NOT NULL DEFAULT '';`
   - For demo student (`student@jobvibe.test` / `student01@gmail.com`): populate `'0908 123 456'` ONLY when `phone = ''`.
3. **Enrollment Contact & Multiple Re-apply:**
   - `ALTER TABLE public.simulation_enrollment DROP CONSTRAINT IF EXISTS uq_simulation_enrollment_student_version;`
   - `CREATE UNIQUE INDEX IF NOT EXISTS uq_simulation_enrollment_active_student_version ON public.simulation_enrollment(student_id, scenario_version_id) WHERE status <> 'COMPLETED';`
   - Add columns on `public.simulation_enrollment`:
     - `attempt_number integer NOT NULL DEFAULT 1 CHECK (attempt_number >= 1)`
     - `resubmitted_after_review boolean NOT NULL DEFAULT false`
     - `applicant_name varchar(150)`
     - `applicant_email varchar(254)`
     - `applicant_phone varchar(40)`
     - `applicant_note varchar(1000)`
4. **3-Pillar Evaluation Columns on `public.application_ai_evaluation`:**
   - Add `fit_signal varchar(24) NOT NULL DEFAULT 'NEEDS_REVIEW' CHECK (fit_signal IN ('HIGH_FIT', 'MODERATE_FIT', 'NEEDS_REVIEW'))`
   - Add `fit_summary text`
   - Add `work_takeaway text`
   - Add `quiz_takeaway text`
   - Add `quiz_summary_json jsonb NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(quiz_summary_json) = 'array')`
   - Add `email_delivery_status varchar(24)` (`'SENT'`, `'IN_APP_ONLY'`, `'FAILED'`)
   - Add `email_delivery_error varchar(500)`
5. **Enterprise Email Config (`public.enterprise_email_config`):**
   - `enterprise_id bigint PRIMARY KEY REFERENCES public.enterprise(id) ON DELETE CASCADE`
   - `provider varchar(16) NOT NULL DEFAULT 'NONE' CHECK (provider IN ('NONE', 'SMTP', 'RESEND'))`
   - `from_name varchar(120) NOT NULL DEFAULT ''`
   - `from_email varchar(254) NOT NULL DEFAULT ''`
   - `smtp_host varchar(160) NOT NULL DEFAULT ''`
   - `smtp_port integer NOT NULL DEFAULT 587`
   - `smtp_username varchar(254) NOT NULL DEFAULT ''`
   - `smtp_starttls boolean NOT NULL DEFAULT true`
   - `encrypted_secret text` (encrypted SMTP password or Resend API key via AES-GCM — NEVER plaintext!)
   - `updated_at timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP`
6. **Enterprise Email Templates (`public.enterprise_email_template`):**
   - `id bigint GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY`
   - `enterprise_id bigint NOT NULL REFERENCES public.enterprise(id) ON DELETE CASCADE`
   - `kind varchar(16) NOT NULL CHECK (kind IN ('INVITE', 'REJECT'))`
   - `name varchar(120) NOT NULL`
   - `subject varchar(240) NOT NULL`
   - `body text NOT NULL`
   - `is_default boolean NOT NULL DEFAULT false`
   - `updated_at timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP`
7. **Candidate In-App Notifications (`public.candidate_notification`):**
   - `id bigint GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY`
   - `student_id bigint NOT NULL REFERENCES public.app_users(id) ON DELETE CASCADE`
   - `enterprise_id bigint REFERENCES public.enterprise(id) ON DELETE SET NULL`
   - `enrollment_id bigint REFERENCES public.simulation_enrollment(id) ON DELETE SET NULL`
   - `kind varchar(24) NOT NULL CHECK (kind IN ('INVITE', 'FEEDBACK', 'REJECT', 'STATUS'))`
   - `title varchar(200) NOT NULL`
   - `message text NOT NULL`
   - `company_name varchar(160) NOT NULL DEFAULT ''`
   - `job_title varchar(180) NOT NULL DEFAULT ''`
   - `job_slug varchar(160) NOT NULL DEFAULT ''`
   - `email_delivered boolean NOT NULL DEFAULT false`
   - `read_at timestamptz`
   - `created_at timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP`
   - Index on `(student_id, created_at DESC, id DESC)`.
8. **Seed 3 Complete Published Jobs for `JobVibe Demo Company` (`hr@jobvibe.test`) (both in `V52` if `JobVibe Demo Company` exists AND in `demo-participation.sql` for fresh Compose!):**
   - Only insert if slug doesn't exist (100% idempotent!):
     1. **`jobvibe-demo-backend-developer-intern`** — **Backend Developer Intern** (TP. Hồ Chí Minh, Hybrid, Intern, `8M–12M VND`, `90` min / 1.5h, `RECRUITMENT`, full structured EN+VI JD, skills `["Java", "Spring Boot", "PostgreSQL", "REST API", "Git"]`, 2 practical Explore tasks + 1 `SCREENING_QUIZ` task with 3 quick HR questions + 100% Rubric).
     2. **`jobvibe-demo-ai-engineer-intern`** — **AI Engineer Intern** (TP. Hồ Chí Minh, Hybrid, Intern, `10M–15M VND`, `90` min / 1.5h, `RECRUITMENT`, full structured EN+VI JD, skills `["Python", "LLM & Prompting", "RAG", "FastAPI", "Evaluation"]`, 2 practical Explore tasks + 1 `SCREENING_QUIZ` task + 100% Rubric — **0 submissions**).
     3. **`jobvibe-demo-ai-engineer-senior`** — **AI Engineer Senior** (TP. Hồ Chí Minh, Hybrid, Senior, `$2,500–$4,000 USD`, `120` min / 2h, `RECRUITMENT`, full structured EN+VI JD, skills `["Python", "Agentic Systems", "RAG & Vector DB", "MLOps", "System Design"]`, 2 practical Explore tasks + 1 `SCREENING_QUIZ` task + 100% Rubric — **0 submissions**).
   - Also seed default Invite & Reject email templates for `JobVibe Demo Company` if it has 0 templates.

### 3.2 Real 3-Pillar Fit Evaluation Engine (`ApplicationEvaluationDao`, `ApplicationEvaluationAiAdapter`, `ApplicationEvaluationServiceImpl`)
1. **Fix broken SQL (`submitted_deliverable`!):**
   - Query `public.task_submission s JOIN public.simulation_task t ON t.id = s.task_id LEFT JOIN public.task_learning_policy p ON p.task_id = t.id JOIN public.submitted_deliverable d ON d.submission_id = s.id JOIN public.task_deliverable_definition def ON def.id = d.definition_id LEFT JOIN public.file_asset fa ON fa.id = d.file_asset_id`.
   - Separate `p.task_type = 'SCREENING_QUIZ'` → parse JSON Q&A into `List<QuizAnswerEvidence>` (matching question prompts from `t.instructions` JSON array!), and all non-quiz tasks → `List<SubmittedTaskEvidence>` (verbatim `contentText`, `contentUrl`, `fileAssetId`, `fileName`!).
2. **Real PDF CV Text Extraction:**
   - Look up the candidate's CV file (`candidate_cv` / `enrollment_cv_submission` → `file_asset` → read bytes from `PrivateAssetStorage` / local storage root → extract text safely with Apache PDFBox `Loader.loadPDF(bytes)` + `PDFTextStripper`, bounded to max 15,000 chars, stripping PII before sending to LLM, graceful fallback if CV missing or unreadable!).
3. **3-Pillar AI + Smart Deterministic Fallback Evaluation:**
   - If Gemini AI is enabled (`app.ai.provider=gemini` + non-blank key): send PII-stripped CV text + JD + Rubric + Explore work sample + Quiz answers → validate JSON schema strictly → persist with `provenance = 'AI'`.
   - If AI is disabled/unavailable/timeout/malformed: run a **smart deterministic evidence analyzer** (`provenance = 'FALLBACK'`) that:
     - Computes genuine **CV ↔ JD skill/keyword overlap %** (`0–100%`) using `skills_json` + JD technical keywords against extracted PDF CV text (and candidate profile skills fallback if CV text empty!) — listing real matched skills & missing/to-verify skills!
     - Summarizes each submitted Explore task (word count, key excerpt, rubric criteria coverage) into `objectiveWorkSummary`, `rubricAssessment`, and `workTakeaway`!
     - Summarizes submitted `quizAnswers` against JD expectations into `quizTakeaway`!
     - Derives `fitSignal` (`HIGH_FIT` / `MODERATE_FIT` / `NEEDS_REVIEW`) + concise `fitSummary` (clearly labeled reference-only, never a hiring verdict!).
4. **Auto-Status Sync (`REVIEWING` on open + `PATCH /stage`):**
   - Inside `getOrEvaluate`, if `application_review_event` has no `review_started_at` yet for this enrollment, insert/record `REVIEW_STARTED` automatically so Candidate's `/dashboard?tab=applications` transitions immediately to `Employer reviewing`!
   - Also allow re-evaluation when a candidate submits new work (`refresh=true` optional query param or stale check!).

### 3.3 Real Email Delivery + Templates + Bulk Decision + In-App Notifications
1. **Email Sender Service (`EnterpriseEmailSender`):**
   - Provider `SMTP`: uses `JavaMailSenderImpl` (from `spring-boot-starter-mail`) with configured `smtpHost`, `smtpPort`, `smtpUsername`, decrypted `password`, `STARTTLS`, 10s connect/read timeouts.
   - Provider `RESEND`: uses Java 17 `HttpClient` POST to `https://api.resend.com/emails` with `Authorization: Bearer <decryptedKey>`, 10s timeout.
   - Provider `NONE` (or unconfigured): does NOT fail the HR decision — cleanly returns `emailStatus = "IN_APP_ONLY"` while persisting the HR decision, review milestones, and **Candidate In-App Notification**!
   - **Honesty & Security:** NEVER fake `"SENT"` when mail wasn't actually delivered; catch & sanitize SMTP/HTTP errors without leaking credentials; validate `fromEmail`/`toEmail` format and reject header injection (`\r`/`\n` in subject/email!).
2. **Decision & Bulk Decision Endpoints:**
   - `POST /v2/enterprise/applications/{enrollmentId}/decision` and `POST /v2/enterprise/applications/bulk-decision`:
     - Enforce enterprise ownership of EVERY enrollment ID (`403/404` if not owned).
     - Record `REVIEWED` (+ `INVITED` if `INVITE`), update `application_ai_evaluation` (`hr_decision`, `feedback_draft`, `feedback_sent_at`, `email_delivery_status`, `email_delivery_error`), insert `candidate_notification`, and attempt real email if `sendEmail=true`!
3. **Candidate Notifications API (`STUDENT` only):**
   - `GET /v2/me/notifications` (`Cache-Control: no-store`), `POST /v2/me/notifications/{id}/read`, `POST /v2/me/notifications/read-all`.

---

## 4. Acceptance Criteria & Definition of Done

- [ ] `V52__enterprise_recruitment_v4_foundation.sql` is append-only (`V1–V51` untouched), idempotent on fresh DB AND upgrade from V51 (`jobvibe-refactor:18580` & `careersimfresh:8080`).
- [ ] `hr@jobvibe.test` (`JobVibe Demo Company`) has `VERIFIED` + `ENABLED` + `publishing_permission=true` and 3 published jobs (`Backend Developer Intern`, `AI Engineer Intern`, `AI Engineer Senior`).
- [ ] `DELETE /v2/enterprise/scenarios/{id}` deletes 0-enrollment jobs and returns `409` when enrollments exist.
- [ ] `CandidateProfile` supports `phone`; `POST /v2/enrollments` persists contact details and supports `resubmit=true` (`attempt_number++`, `resubmitted_after_review` flag) while keeping `resubmit=false` 100% backward-compatible.
- [ ] `ApplicationEvaluationDao` reads real `submitted_deliverable` (fixing the P0 `task_submission_item` bug!), extracts PDF CV text via PDFBox, returns all 3 pillars + verbatim original work + quiz answers, and auto-marks `REVIEWING` on open.
- [ ] Encrypted Email Config (`SMTP` / `RESEND`), Test Send, Email Templates CRUD, Single & Bulk Invite/Reject decision, and Candidate In-App Notifications all work end-to-end with strict ownership & security checks (no raw secret leakage, no header injection).
- [ ] `cd backend; .\mvnw.cmd spotless:apply verify` passes 100% (`0` failures, `0` errors, ArchUnit `10/10`, Spotless clean).
- [ ] Live PG17 + HTTP runtime verification covering `V51 → V52` upgrade, `Backend Developer Intern` full E2E (Student apply with PDF CV + complete tasks + quiz → HR participants table → Fit Drawer 3 pillars + auto-Reviewing → HR decision + In-App Notification → Student re-apply `resubmit=true` showing Attempt #2!).
- [ ] Handoff written to `.agent/coord/handoffs/TASK-07-dev1.md`, committed to `jobvibe_dev1_initialization`, and `[REVIEW_READY][TASK-07]` sent to Coordinator (`65251c69-3dfe-424e-b594-41455585e437`).
