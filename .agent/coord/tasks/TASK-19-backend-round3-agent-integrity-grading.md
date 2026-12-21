# TASK-19 (DEV1 — Backend): Wave 8 Round 3 — Versatile Jobi Agent, Trustworthy Rubric/Quiz Grading, Server-Anchored Closed-Book & Unified Employer Responses

- **Owner:** DEV1 (`b4db6a6c-7e11-4023-9db3-a55516af2c07`, branch `jobvibe_dev1_initialization`)
- **Scope:** `backend/**` ONLY (never modify `frontend/**`; **ZERO Flyway migrations — `V1–V55` stay frozen!**)
- **Base sync:** First run `git merge jobvibe_refactor_plan` in your worktree to pull `e286269` + Wave 8 Round 3 briefs.
- **Hard Rules:**
  - Read `.agent/lessons-learned.md`, `.agent/AGENTS.md`, and `.agent/coord/BOARD.md` (Wave 8 Round 3 contracts).
  - Strictly additive, backward-compatible DTO fields (ALWAYS preserve existing constructor overloads!).
  - NEVER expose API keys, secrets, private phone/email/address, other users' data, or answer keys to candidates or Jobi!

---

## Deliverables (4 Deep Backend Workstreams)

### 1. Unified Employer Feedback & Responses Inbox (`simulation` — UAT #4)
- Expand `RecruitmentDao` / `RecruitmentService` (`GET /v2/me/recruitment/invitations` + alias `/v2/student/invitations`) so the inbox returns **ALL employer responses/feedback** — NOT just interview invitations:
  1. Legacy `recruitment_invitation` rows (`responseStatus = PENDING | ACCEPTED | DECLINED`, `source = "RECRUITMENT_INVITATION"`).
  2. `candidate_notification` rows where `student_id = ? AND kind IN ('APPLICATION_INVITE', 'APPLICATION_REJECT', 'APPLICATION_FEEDBACK')`:
     - Map `APPLICATION_INVITE` → `responseStatus = "INVITED"`, `source = "APPLICATION_INVITE"`
     - Map `APPLICATION_REJECT` → `responseStatus = "NOT_SUITABLE"`, `source = "APPLICATION_REJECT"`
     - Map `APPLICATION_FEEDBACK` → `responseStatus = "FEEDBACK"`, `source = "APPLICATION_FEEDBACK"`
  3. Also include `application_ai_evaluation` rows owned by the student where `feedback_sent_at IS NOT NULL` (or `hr_decision IN ('SHORTLISTED', 'NOT_SUITABLE')` with non-blank `feedback_draft`) if no matching `candidate_notification` already exists for that `enrollment_id`!
- Deduplicate cleanly by `(enrollmentId, responseStatus)` / `(enterprise, programTitle, responseStatus)`, sort newest-first (`sentAt DESC`), and preserve `respond(...)` for legacy numeric `recruitment_invitation` IDs only (returning `DOMAIN_VALIDATION` cleanly for non-legacy notification/feedback IDs).
- Add unit tests in `RecruitmentServiceInboxTest` proving invitations, polite rejections (`NOT_SUITABLE`), and HR feedback all appear cleanly, deduped, newest-first!

### 2. Truly Versatile, Smart, Context-Aware Jobi Agent (`guidance.agent` + `simulation` — UAT #5)
- **Fix ALL 5 Root Causes Found in Live UAT Transcript:**
  1. **Full JD Requirements + Salary + Company Filter + Typo-Tolerant Search in `simulation.explore` (`StudentEvidenceTools.java` + `ScenarioDao.java`):**
     - Add optional `company` filter parameter to `simulation.explore` (`argumentKeys` + `parameters` + `arguments`).
     - Include **`jobDescription`** (sanitized plain text, capped ~1,600 chars) + `salaryMin/Max/Currency/Negotiable` + `applicationDeadline` + `researchAllowed` in `publicScenario(...)` so Jobi can answer *"Công việc này yêu cầu những gì và được trả bao nhiêu tiền?"* accurately without inventing anything!
     - Upgrade `simulation.explore` search matching: match `query` and `company` across `enterprise.name`, `title`, `targetRole`, `summary`, `jobDescription`, AND `skills`.
     - **Typo-Tolerant Fuzzy Fallback (handles STT typos like `"JobVide Demo Company"` → `"JobVibe Demo Company"`!):** If exact substring/search returns **0 results** when `query` or `company` was provided, load active published summaries (capped e.g. 40) and run token/Levenshtein similarity (edit distance <= 2 for tokens length >= 4, or prefix/normalized match on company name & job title). If matches are found, return them! If still 0 matches, return a compact `OPEN_CATALOG_DIRECTORY` evidence entry listing active companies and their open job titles + slugs so Jobi can ALWAYS assist the user intelligently instead of claiming *"I don't know"*!
  2. **Conversational Coreference Entity Context (`StudentAgentServiceImpl.java`):**
     - When building `context(owner, e, c)` for a follow-up turn, scan the last 3 succeeded assistant executions' `toolStepsAndSources` in the same session and extract compact non-sensitive discussed entities into `recentDiscussedEntitiesNotVerifiedEvidence`:
       `{ "recentJobs": [{ "slug": "...", "title": "...", "company": "..." }], "recentCompanies": ["..."] }` (max 5 jobs, max 5 companies).
     - Update `student-actions-v7.txt` so Jobi uses `recentDiscussedEntitiesNotVerifiedEvidence` to resolve follow-up references like *"Công việc này yêu cầu gì và lương bao nhiêu?"* or *"Công ty đó còn tuyển vị trí nào khác không?"* directly via `simulation.explore({"slug": "..."})` or `simulation.explore({"company": "..."})`!
  3. **Richer Non-Sensitive Personal Knowledge (`StudentEvidenceTools.java`):**
     - In `simulation.myEvidence` (`APPLICATIONS` and compact default `AP:recent`): include `feedbackText` (sanitized HR feedback excerpt up to 400 chars when `feedback_sent_at IS NOT NULL`) so Jobi can explain HR's feedback to the candidate!
     - In `assessment.lookup` (`PERSONAL`): ensure `resultSummary` (readable conclusion from `AssessmentEvaluatorRegistry.summarizeResult`) is included so Jobi explains all 4 Career Quizzes clearly!
     - Keep strict PII boundary ironclad: ZERO phone numbers, ZERO personal emails, ZERO street addresses, ZERO passwords/API keys/secrets, ZERO other users' data, ZERO task answer keys!
  4. **Smarter Proactive `AgentIntentRouter` & `student-actions-v7.txt`:**
     - Expand `AgentIntentRouter` to also catch:
       - Job-search difficulty / internship help (*"khó khăn tìm việc"*, *"tìm thực tập"*, *"tìm việc mới"*, *"muốn tìm job"*, *"looking for an internship"*, *"struggling to find a job"*) → route to `jobs.recommend` (or `simulation.explore` if `jobs.recommend` is disabled)!
       - Follow-up job detail / salary / requirements questions (*"yêu cầu những gì"*, *"yêu cầu gì"*, *"lương bao nhiêu"*, *"trả bao nhiêu"*, *"mức lương"*, *"công việc này"*, *"vị trí này"*, *"công ty"*, *"tất cả vị trí"*, *"đang tuyển"*, *"requirements"*, *"salary"*, *"how much does it pay"*) → route to `simulation.explore`!
       - Employer feedback questions (*"phản hồi"*, *"nhận xét"*, *"feedback"*, *"mời phỏng vấn"*, *"từ chối"*) → route to `simulation.myEvidence`!
     - Update `student-actions-v7.txt` with clear, natural multi-tool guidance (combine `profile.me` + `jobs.recommend` + `simulation.explore` + `simulation.myEvidence` + `assessment.lookup` naturally when helpful; NEVER lecture or ask users for a URL slug when you can search by title/company or resolve from `recentDiscussedEntitiesNotVerifiedEvidence`!).
- Add unit tests in `AgentIntentRouterTest`, `StudentEvidenceToolsTest` (fuzzy `"JobVide Demo Company"` → `"JobVibe Demo Company"`, `jobDescription` returned in `publicScenario`, `company` filter, `feedbackText` in applications), and `StudentAgentServiceImpl` coreference context tests!

### 3. Fix Critical Evaluation Grading Bugs — Non-Answer Guard + Real Quiz Answer Keys (`simulation` — UAT #6 / Image 4)
- **A. Fix `"i dont know" -> 9/10 Strong` Bug (`ApplicationEvaluationAiAdapter.java` & `ApplicationEvaluationServiceImpl.java`):**
  - **Root Cause:** `evaluateRubric` matched rubric keywords against concatenated `taskTitle + " (" + definitionName + "): " + candidateAnswer`, so `"Design grounding & schema validation guardrails: i dont know"` matched 3/3 keywords from the **task title** and scored `9/10 · Strong`!
  - **Fix:**
    1. Keep `candidateAnswerBody` strictly SEPARATE from `taskTitle` and `definitionName`! Run ALL keyword matching, sentence splitting, evidence depth checks, and quote selection **ONLY on `candidateAnswerBody`** (NEVER match rubric keywords against `taskTitle`, `definitionName`, or `questionText`!).
    2. Implement a strict `isNonAnswerOrLowEffort(String rawBody)` detector: returns `true` when blank, `< 20` meaningful characters, matches non-answer phrases (EN/VI: `i don't know`, `i dont know`, `idk`, `no idea`, `n/a`, `none`, `nothing`, `skip`, `pass`, `không biết`, `chưa biết`, `em không biết`, `ko biết`, `k biết`, `test`, `asdf`, `...`, single repeated word), or is mostly copied verbatim from the task title/prompt.
    3. When ALL candidate text answers are non-answers/low-effort (or for any criterion whose only candidate text is a non-answer):
       - Score strictly **`0/10` or `1/10` (`MISSING`)** — NEVER `3/10`, `8/10`, or `9/10`!
       - `strengthNote`: `"No substantive technical evidence provided in candidate response."`
       - `gapNote`: `"Candidate submitted a placeholder/non-answer response; probe fundamentals thoroughly or treat as incomplete."`
       - `evidenceQuote`: show actual brief candidate text (e.g. `"i dont know"`) honestly so HR sees WHY it scored `0–1/10`!
    4. **AI Prompt + Post-Validation Guardrail:** Strengthen the Gemini evaluation prompt to strictly score `0–1/10` for `"i dont know"` / empty / filler answers, AND enforce a deterministic post-validation ceiling (`scoreOutOf10 <= 2`, `rating = "MISSING"`) if `allDeliverablesAreNonAnswers` so even an overly lenient LLM cannot hallucinate high scores!
- **B. Real Quick Screening Quiz Grading with Optional `correctOption` (`ApplicationEvaluationAiAdapter.java` + `ScenarioDao` / `Wizard` DTOs — ZERO DB Migration!):**
  - In `ScenarioContracts` / task `quiz_json` handling (check how `screeningQuestions` / `QuizQuestion` are persisted in `quiz_json` JSONB): preserve optional `String correctOption` (nullable!) on quiz questions when HR creates/updates a job in the Wizard — **NEVER expose `correctOption` to candidates on public/student attempt endpoints** (server-side only + HR authoring/evaluation only!).
  - In `ApplicationEvaluationAiAdapter.evaluateQuiz(...)`:
    - If a question has a non-blank `correctOption`: grade **strict deterministic match** (`normalize(selectedAnswer).equals(normalize(correctOption))` → `verdict = "CORRECT"`, `knowledgePassed++`; else `verdict = "INCORRECT"`).
    - If a question has NO `correctOption` (logistics, availability, salary expectation, or open opinion question): classify cleanly as **HR Info / Quick Fact** (or `verdict = "HR_REVIEW"` with note `"No answer key set — informational response for HR review"`). **DELETE the broken heuristic that marked any option >= 10 chars as `ALIGNED / Passed`!**
- Add comprehensive unit tests in `ApplicationEvaluationAiAdapterTest` proving:
  - `"i dont know"` across 2 tasks with rubric `"Grounding & validation rigor"` scores `<= 1/10 (MISSING)` and overall weighted rubric score `<= 15/100` (NOT `9/10` or `54/100`!).
  - Quiz question with `correctOption` grades `CORRECT` vs `INCORRECT` accurately; quiz question without `correctOption` does NOT inflate `knowledgePassed`!

### 4. Server-Anchored Closed-Book Policy, Retake Guard & Top HR Integrity Alert (`simulation` — UAT #6, ZERO DB Migration!)
- **A. Store Optional `ClosedBookPolicy` in existing `scenario_version.provenance` JSONB (0 DB Migration!):**
  - Additive record `ClosedBookPolicy(Integer timeLimitMinutes, Integer maxInterruptions, Integer maxAttempts)` (optional on `ScenarioContracts.Metadata` / authoring draft & version detail, with safe defaults when `researchAllowed == false`:
    - `timeLimitMinutes`: HR-configured value (5..240) → else `estimatedMinutes` if `> 0` → else `45`
    - `maxInterruptions`: HR-configured value (1..20) → else `3`
    - `maxAttempts`: HR-configured value (1..5) → else `1`
  - Persist cleanly under key `"closedBookPolicy"` inside existing `scenario_version.provenance` JSONB (without clobbering any existing `provenance` keys!).
- **B. Server-Anchored Countdown Deadline (`ScenarioContracts.Enrollment`):**
  - Add additive optional fields on `Enrollment` (keep existing constructor overloads!):
    - `Instant deadlineAt` (for Closed-Book `researchAllowed == false`, computed from `COALESCE(started_at, enrolled_at) + timeLimitMinutes`!)
    - `ClosedBookPolicy closedBookPolicy` (for Closed-Book attempts, null/optional for Open-Book)
    - `int interruptionCount` (current persisted count of `simulation_integrity_event` rows for this enrollment, so page reload keeps the exact count!)
  - Ensure `started_at` is set on enrollment start (already set!) so exiting and re-entering NEVER resets the timer!
- **C. Closed-Book Retake Guard (`EnrollmentServiceImpl.java`):**
  - When enrolling in a **Closed-Book** (`researchAllowed == false`) job: count existing enrollments by `(studentId, scenarioId)` (or completed attempts for that scenario). If count >= `policy.maxAttempts()` (default `1`), throw `ApiException(ErrorCode.CONFLICT, "This Closed-Book assessment allows at most " + maxAttempts + " attempt(s).")`!
  - Open-Book (`researchAllowed == true`) keeps existing re-apply behavior untouched!
- **D. HR Evaluation Top Integrity Alert Summary (`ApplicationEvaluationContracts.ApplicationEvaluation`):**
  - Add additive record `IntegrityAlertSummary(boolean closedBook, int totalInterruptions, int tabHiddenCount, int fullscreenExitCount, int maxInterruptions, int attemptNumber, Integer durationMinutes, boolean flaggedHighRisk)` as an additive field `integrityAlert` on `ApplicationEvaluation` (keep existing constructor overloads!).
  - Populate from existing `simulation_integrity_event` + `simulation_enrollment` (`started_at`, `completed_at`, `attempt_number`) + `scenario_version` (`research_allowed`, `closedBookPolicy`) — **0 DB migration**! `flaggedHighRisk = closedBook && totalInterruptions > maxInterruptions`.
- Add unit tests in `EnrollmentServiceIntegrityTest` and `ApplicationEvaluationServiceImplTest` verifying Closed-Book retake limit (`maxAttempts=1`), server-anchored `deadlineAt`, and `IntegrityAlertSummary` (`flaggedHighRisk = true` when interruptions > `maxInterruptions`)!

---

## Verification & Handoff Protocol
1. Run `cd backend && .\mvnw.cmd spotless:check test` (and full `verify` if Docker is available).
2. Run `.\scripts\Check-NoSecrets.ps1` — `0` leaks.
3. Commit cleanly on `jobvibe_dev1_initialization`, write `.agent/coord/handoffs/TASK-19-dev1.md`, and send `[REVIEW_READY]` with commit SHA to DEV2 (`5bea377b-3036-4fb5-94e9-0e99b48c5218`) and Coordinator (`65251c69-3dfe-424e-b594-41455585e437`).
