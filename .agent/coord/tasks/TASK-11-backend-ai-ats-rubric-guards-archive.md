# TASK-11 — Wave 6 Backend: Weighted ATS CV–JD Engine, Real Rubric & Quiz Evaluator, Bulk/Deadline/Archive Guardrails & Enterprise AI Metering (V54)

- **Owner:** DEV1 (`backend/**`)
- **Branch / Worktree:** `jobvibe_dev1_initialization`
- **Base Commit:** Merge latest `jobvibe_refactor_plan` (Wave 6 contract lock)
- **Exclusive Ownership:** `backend/**` and `.agent/coord/handoffs/TASK-11-dev1.md` ONLY. **Do NOT touch `frontend/**` or modify `V1–V53`.**
- **Review Process:** Full standard process restored for Wave 6 (Independent Cross-Review with DEV2 after `[REVIEW_READY]`).

---

## 1. Objectives & Locked Contracts

### A. Weighted 4-Factor ATS CV–JD Match + Highlight Evidence (`ApplicationEvaluationAiAdapter.java`, `ApplicationEvaluationContracts.java`)
1. Replace the simplistic `matched / 5 = 100%` tag ratio with a **Weighted 4-Factor Hybrid ATS Scorer (0–100)**:
   - **Required Core Skills (50%):** Matches JD's explicit skills (`jdSkills` + required items parsed from JD Requirements section) using NFKC normalization, synonyms, and token-boundary matching.
   - **Secondary Stack & Tools from Full JD (15%):** Extracts additional technical terms/tools mentioned anywhere in `jobDescription` (e.g., `Docker`, `Git`, `pgvector`, `PyTorch`, `CI/CD`, `JUnit`, `Redis`, `SQL`, `Linux`, `REST`, `Prompt`, `Chunking`, `Reranking`, `Pydantic`, etc.) outside `jdSkills` and scores overlap against CV.
   - **Role & Seniority Alignment (20%):** Compares JD role level/title keywords (`Intern`, `Fresher`, `Junior`, `Mid`, `Senior`, `Lead`, `AI`, `Backend`, `Frontend`, `Fullstack`, `Data`, `QA`, `DevOps`) and education/experience signals (`B.Sc.`, `University`, `GPA`, years of experience) against CV text.
   - **Evidence Depth & Anti-Keyword-Stuffing (15%):** Checks whether matched skills appear inside project/experience sentences with concrete action/impact verbs (`built`, `designed`, `implemented`, `engineered`, `reduced`, `measured`, `deployed`, `pipeline`, `benchmark`, metrics/numbers) rather than only a bare keyword list.
2. Add additive DTO **`CvMatchDetails`** on `ApplicationEvaluationContracts.ApplicationEvaluation` (keep existing compatibility constructors intact!):
   ```java
   public record HighlightSnippet(String text, List<String> matchedTerms) {}
   public record CvMatchDetails(
       int overallScore,
       int requiredSkillsScore,
       int secondaryToolsScore,
       int roleAlignmentScore,
       int evidenceDepthScore,
       List<String> matchedKeywords,
       List<String> partialKeywords,
       List<String> missingKeywords,
       List<HighlightSnippet> jdHighlights,
       List<HighlightSnippet> cvHighlights,
       String methodologyNote) {}
   ```
   - `jdHighlights` (up to 6 concise snippets from JD lines containing matched/required terms) and `cvHighlights` (up to 6 concise snippets from CV lines containing matched terms, PII-redacted if needed or clean project/skill lines) power the HR **JD ↔ CV Side-by-Side Comparison Modal**!

### B. Real Criterion-Specific Rubric Work Sample Evaluator (`ApplicationEvaluationAiAdapter.java`, `ApplicationEvaluationContracts.java`)
3. **Eliminate the Screenshot 5 bug** where every rubric criterion copied the exact same first 120 characters of Task 1 and output `"Verify in work sample"`:
   - Extend `RubricAssessmentItem` with additive fields (keeping 5-arg constructor for existing tests!):
     - `Integer scoreOutOf10` (`0..10`)
     - `String rating` (`"STRONG" | "ADEQUATE" | "PARTIAL" | "MISSING"`)
     - `String strengthNote` (concise criterion-specific strength)
   - Add additive fields on `ApplicationEvaluation`:
     - `Integer rubricWeightedScore` (`0..100`, weighted average of `scoreOutOf10 * 10 * weightPercent / totalWeight`)
     - `String workExecutiveSummary` (concise 2–3 sentence HR executive takeaway synthesizing strengths, gaps, and rubric score)
   - **Deterministic Sentence-Level Criterion Scorer (Fallback):**
     - Split all practical task answers into sentences/bullet clauses.
     - For EACH rubric criterion independently, extract meaningful keywords from `criterionName` + `criterionDescription` (plus domain synonyms) and score each sentence in the candidate's practical answers (TF/overlap + length/specificity bonus, preferring sentences NOT already picked by another criterion unless only 1 exists!).
     - Select the **best matching sentence for THAT specific criterion** as `evidenceQuote` (never repeating Task 1's header across unrelated criteria!).
     - Compute honest `scoreOutOf10` (`0..10`), `rating` (`>=8 STRONG`, `6..7 ADEQUATE`, `4..5 PARTIAL`, `<=3 MISSING`), specific `strengthNote`, and actionable `gapNote`!
   - **LLM Mode (when `HR_FIT_EVALUATION` region has an active API key):**
     - Prompt requests strict JSON matching all new fields (`cvMatchDetails`, per-criterion `scoreOutOf10`, `rating`, `evidenceQuote`, `strengthNote`, `gapNote`, `workExecutiveSummary`, `quizSummary`, `suggestedInterviewQuestions`), parses safely with schema validation, and falls back to the upgraded deterministic scorer on any error/timeout.
   - **Cache Self-Healing:** In `ApplicationEvaluationServiceImpl.getOrEvaluate`, if an existing cached evaluation row lacks `cvMatchDetails` or `rubricWeightedScore` (legacy Wave 4/5 row), recompute and persist cleanly while preserving `hr_decision`, `feedback_draft`, and `feedback_sent_at`!

### C. Quick Screening Quiz: Separate Logistics Quick Facts vs Knowledge Checks (`ApplicationEvaluationContracts.java`, `ApplicationEvaluationAiAdapter.java`)
4. Add additive DTO **`QuizEvaluationSummary`** (`quizSummary` on `ApplicationEvaluation`):
   ```java
   public record QuizQuickFact(String label, String value) {}
   public record QuizKnowledgeItem(String question, String selectedAnswer, String verdict, String note) {}
   public record QuizEvaluationSummary(
       List<QuizQuickFact> quickFacts,
       int knowledgeTotal,
       int knowledgePassed,
       List<QuizKnowledgeItem> knowledgeNotes,
       String summary) {}
   ```
   - Classify each quiz question automatically:
     - **Logistics / Open Screening Questions** (availability, start date, work mode/onsite/hybrid/remote, expected salary/allowance, location, portfolio/GitHub link, questions for HR, motivation/preferences, free-text without technical concept options) → summarize into crisp `quickFacts` (`label`, `value`) for 3-second HR scanning!
     - **Technical / Knowledge Questions** (questions testing engineering/domain concepts with multiple choices or rubric keywords) → evaluate alignment (`ALIGNED` / `NEEDS_VERIFY` / `MISALIGNED`), tally `knowledgePassed / knowledgeTotal`, and provide concise `note`!

### D. Student In-App Submission Summary Endpoint (`EnrollmentController.java`, `EnrollmentService.java`)
5. Add **`GET /v2/enrollments/{id}/submission-summary`** (STUDENT owner only, `403/404` for other users):
   - Returns `ScenarioContracts.SubmissionSummary`:
     ```json
     {
       "enrollmentId": "12",
       "jobTitle": "AI Engineer Intern",
       "jobSlug": "jobvibe-demo-ai-engineer-intern",
       "companyName": "JobVibe Demo Company",
       "status": "COMPLETED",
       "attemptNumber": 1,
       "submittedAt": "2026-12-11T08:47:39Z",
       "cvFileName": "Nguyen-Minh-Khoi-AI-Engineer-Intern-CV.pdf",
       "tasks": [
         {
           "position": 1,
           "taskTitle": "Improve RAG Grounding & Citation Reliability",
           "taskType": "PRACTICAL",
           "deliverables": [
             { "name": "RAG Grounding Design", "format": "TEXT", "contentText": "...", "contentUrl": null, "fileName": null }
           ],
           "quizAnswers": []
         }
       ]
     }
     ```
   - Also verify `GET /v2/me/activity` (`EnrollmentDao.activity`) includes ALL completed enrollments (including `RECRUITMENT` & `CV_ONLY` applications) with `enrollmentId`, `slug`, `title`, `company`, `completedAt`, `attemptNumber` so Student's `Activity` tab shows completed job experiences cleanly!

### E. 4 Edge-Case & Fallback Guardrails (PO-Approved!)
6. **Guardrail #1 — Bulk Conflict Safe-Skip (`BulkDecisionRequest` & `BulkDecisionResponse`):**
   - Add optional `Boolean skipAlreadyDecided` (defaults to **`true`** when null!) to `ApplicationEvaluationContracts.BulkDecisionRequest` (keep compatibility constructor!).
   - Add `int skippedCount` to `BulkDecisionResponse` (keep 4-arg compatibility constructor!).
   - In `ApplicationEvaluationServiceImpl.bulkDecide(...)`: when `skipAlreadyDecided` is `true` and the enrollment already has `hr_decision IN ('SHORTLISTED', 'NOT_SUITABLE')` on its current attempt (i.e. NOT a fresh `resubmitted_after_review` attempt waiting for new review), DO NOT overwrite or email it; record `BulkDecisionItemResult(id, true, "SKIPPED_ALREADY_DECIDED", "SKIPPED", "Already decided earlier (skipped by safe mode)")` and increment `skippedCount`!
   - When `skipAlreadyDecided` is `false`, explicitly allow overriding/re-sending and record audit trail.
7. **Guardrail #2 — Single Decision History Metadata (`AnalyticsParticipant`):**
   - Add additive `Instant decisionAt` (from `feedback_sent_at` / latest `INVITED`/`NOT_SUITABLE` review event) to `ScenarioContracts.AnalyticsParticipant` (keep existing constructors!) so FE accurately displays `"Already invited/rejected on <date>"` in the Soft Guard warning banner and requires explicit confirmation on reversal (`SHORTLISTED ↔ NOT_SUITABLE`)!
8. **Guardrail #3 — Expired Job Deadline Enforcement (`EnrollmentServiceImpl.java`):**
   - Check `applicationDeadline` on `ScenarioVersion` (using `LocalDate.now(ZoneId.of("Asia/Ho_Chi_Minh"))`). If `applicationDeadline != null && applicationDeadline.isBefore(today)` on ANY new enroll OR re-apply (`resubmit=true`), throw `ApiException(ErrorCode.CONFLICT, "This job posting has passed its application deadline.")` (HTTP `409`)!
   - Preserve access to existing enrollments (`GET /v2/enrollments/{id}`, results, submission-summary) even after deadline passes.
9. **Guardrail #4 — Archive Job Support & Student History Preservation (`ScenarioAuthoringServiceImpl.java`, `ApplicationTrackingDao.java`):**
   - Verify `POST /v2/enterprise/scenarios/{id}/availability` cleanly transitions between `AVAILABLE`, `SUSPENDED` (Closed/Hidden), and `ARCHIVED` for the owning enterprise.
   - Ensure `ARCHIVED` and `SUSPENDED` scenarios are excluded from public catalog (`GET /v2/scenarios`) and blocked from new enrollments, while existing candidates' `/v2/me/applications` rows remain 100% readable!
   - Add additive `String jobAvailability` (`"AVAILABLE" | "SUSPENDED" | "ARCHIVED"`) to `ApplicationTrackingContracts.Entry` (keep all legacy constructors!) so Candidate sees `"Job closed"` or `"Job archived"` cleanly.
   - Keep `DELETE /v2/enterprise/scenarios/{id}` strictly returning `409 CONFLICT` when `applicants > 0` (hard delete allowed ONLY when `0` applicants).

### F. Enterprise AI Usage Metering (`V54__ai_usage_enterprise_metering_and_wave6.sql`)
10. **Append-Only Migration `V54__ai_usage_enterprise_metering_and_wave6.sql`** (`V1–V53` immutable!):
    - Alter `public.ai_feature_usage_log` adding:
      - `enterprise_id BIGINT REFERENCES public.enterprise(id)`
      - `prompt_tokens INTEGER`
      - `completion_tokens INTEGER`
      - `estimated_cost_usd NUMERIC(12,6)`
      - `provenance VARCHAR(32) NOT NULL DEFAULT 'FALLBACK'`
    - Index `idx_ai_feature_usage_enterprise_created ON public.ai_feature_usage_log (enterprise_id, created_at DESC)`.
    - Alter `public.application_ai_evaluation` adding `evaluation_details_json JSONB` (stores `cvMatchDetails`, `quizSummary`, `rubricWeightedScore`, `workExecutiveSummary`, enriched `rubricAssessment` cleanly without breaking any existing column!).
    - Update `MigrationPreflightService.java` and `AgentExperienceUpgradeTest.java` to expected head **`54`**.
11. **Metering Telemetry & Admin API (`AdminAiRegionContracts.java`, `AdminAiFeatureRegionDao.java`, `AiRegionUsageRecord.java`):**
    - Populate `enterpriseId`, `promptTokens`, `completionTokens`, `estimatedCostUsd`, `provenance` (`"AI"` vs `"FALLBACK"`) when recording `ENTERPRISE_JD_GENERATOR` and `HR_FIT_EVALUATION` usage logs!
    - Add additive `List<EnterpriseRegionUsage> enterpriseUsage` to `AdminAiRegionContracts.RegionListResponse` (keep 2-arg compatibility constructor!):
      ```java
      public record EnterpriseRegionUsage(
          String enterpriseId,
          String enterpriseName,
          String regionKey,
          long totalRequests,
          long aiRequests,
          long fallbackRequests,
          long totalTokens,
          BigDecimal estimatedCostUsd) {}
      ```

---

## 2. Verification & Deliverables (DoD)
- Add/update tests:
  - `ApplicationEvaluationAiAdapterTest`: verify 4-factor ATS scoring does NOT blindly give 100% on partial CV, verifies `cvMatchDetails` snippets/highlights, verifies distinct criterion-specific `evidenceQuote` & `scoreOutOf10` / `rating` across 3 rubric criteria, verifies `quizSummary` splits `quickFacts` (logistics) vs `knowledgePassed/knowledgeTotal`!
  - `Wave6GuardrailsAndMeteringIntegrationTest` (PG17): verify `V53 -> V54`, expired job deadline blocks apply (`409`), `ARCHIVED` preserves candidate `/v2/me/applications` with `jobAvailability="ARCHIVED"`, `bulkDecide` skips already-decided by default (`skippedCount=1`) and overrides when `skipAlreadyDecided=false`, `GET /v2/enrollments/{id}/submission-summary`, and `GET /v2/admin/ai-regions` returns `enterpriseUsage` metering rows!
- Run `cd backend; .\mvnw.cmd -o spotless:apply verify` — **100% PASS** (`0` failures, `0` errors, `LayerDependencyTest` `10/10`, Spotless clean).
- Commit cleanly on `jobvibe_dev1_initialization`, write `.agent/coord/handoffs/TASK-11-dev1.md`, and send `[REVIEW_READY][TASK-11]` with commit SHA + test results to Coordinator (`65251c69-3dfe-424e-b594-41455585e437`).
