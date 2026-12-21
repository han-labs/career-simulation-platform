# Cross-Review Report — TASK-19 (DEV2 reviewing DEV1)

- **Reviewer:** DEV2 (`dev2_initialization_ready`)
- **Reviewed Target:** Branch `jobvibe_dev1_initialization` (`TASK-19` + `TASK-19b` Addendum), code commits **`c8cd26b`** (`TASK-19`, 27 files) & **`21ee895`** (`TASK-19b`, 4 code/test files), handoff **`96839da`** (`.agent/coord/handoffs/TASK-19-dev1.md`)
- **Verdict:** **`PASS`** (Unit/MVC/Architecture/Spotless/Secret checks & full code diff `6141180..21ee895` verified across WS1–WS4 + 3-Gate Fair Skill Earning; PostgreSQL 17 Docker integration suite noted accurately as `NOT_RUN` / `BLOCKED` until Coordinator merge)

---

## 1. Scope & Contract Compatibility Check
- Verified strictly zero touches to `frontend/**` and zero modifications to Flyway `V1–V55` (`MigrationInventoryTest` 1/1 PASS).
- Verified backward compatibility across all additive contracts consumed by `TASK-20@e8eefb6`:
  - **`ScenarioContracts.ClosedBookPolicy` & `Metadata.closedBookPolicy`:** Bounded (`timeLimitMinutes` 5..240, `maxInterruptions` 1..20, `maxAttempts` 1..5), persisted under `scenario_version.provenance.closedBookPolicy` (`ScenarioDao.mergeClosedBookPolicyProvenance`) without overwriting existing provenance fields, and preserved across constructor overloads.
  - **`ScenarioContracts.Enrollment`:** Additive `deadlineAt` (`Instant` anchored at `enrolled_at ?? started_at + timeLimitMinutes`), resolved `closedBookPolicy`, and live `interruptionCount` (`EnrollmentDao.countIntegrityEvents`), returning `deadlineAt` / `closedBookPolicy` cleanly to client.
  - **`EnrollmentServiceImpl.enroll` & `read`:** Resuming an active enrollment returns cleanly before `enforceClosedBookAttemptLimit`, while creating new / resubmitted attempts enforces `maxAttempts` with HTTP `409 CONFLICT` (`ErrorCode.CONFLICT`). Task sanitization (`sanitizeTaskInstructions` & `sanitizeTaskTranslations`) strips `correctOption`, `answerKey`, and `correctAnswer` from `SCREENING_QUIZ` payloads for students, while `ScenarioContracts.TaskOutline` on public job detail includes no quiz `instructions` JSON.
  - **`ApplicationEvaluationContracts.IntegrityAlertSummary` & `ApplicationEvaluationDao`:** Computes live `integrityAlert` (`closedBook`, `totalInterruptions`, `tabHiddenCount`, `fullscreenExitCount`, `maxInterruptions`, `attemptNumber`, `durationMinutes`, `flaggedHighRisk`) both during evaluation generation and on cached reads via `loadIntegrityAlertSummary` / `attachIntegrityAlert`.

---

## 2. Workstream Deep Audit
1. **WS1 — Unified Employer Responses Inbox (`RecruitmentDao`, `RecruitmentService`):**
   - `unifiedInboxNotifications` maps `APPLICATION_INVITE` → `INVITED`, `APPLICATION_REJECT` → `NOT_SUITABLE`, `APPLICATION_FEEDBACK` / `APPLICATION_REVIEW` → `FEEDBACK`; `evaluationFeedbackInbox` safely surfaces sent/decided evaluations missing notification rows.
   - Bucket deduplication (`INVITATION` group vs distinct `NOT_SUITABLE` / `FEEDBACK`) keeps legacy invitation compatibility while showing rejections/feedback cleanly newest-first (`sentAt DESC`).
   - Read-only protection in `respond(...)` cleanly rejects `app-invite-*`, `app-reject-*`, `app-feedback-*`, and `eval-feedback-*` with `ErrorCode.DOMAIN_VALIDATION`.
2. **WS2 — Versatile Jobi Agent (`StudentEvidenceTools`, `StudentAgentServiceImpl`, `AgentIntentRouter`, `ScenarioReadDao`, `student-actions-v7.txt`):**
   - `simulation.explore` adds `company` filter, sanitized `jobDescription` (`<= 1600` chars), `researchAllowed`, Levenshtein/folded-Vietnamese fuzzy search fallback, and `CD:open-jobs` catalog directory fallback when exact matches are empty.
   - `StudentAgentServiceImpl` builds `recentDiscussedEntitiesNotVerifiedEvidence` from up to 3 succeeded session runs for natural follow-up coreference without widening data access.
   - Strict PII boundary upheld (no phone/email/address/other-user/answer-key leakage).
3. **WS3 — Evaluation Grading Fixes (`ApplicationEvaluationAiAdapter`, `ApplicationEvaluationDao`, `ApplicationEvaluationServiceImpl`):**
   - Correctly isolates `candidateAnswerBody` from `taskTitle` / `definitionName` so rubric keyword matching never falsely credits question wording (`"i dont know"` bug closed).
   - `isNonAnswerOrLowEffort` detects blank/short/EN-VI filler/prompt-copying submissions and clamps rubric criteria to `0–1/10 (MISSING)` deterministically and in post-LLM validation (`applyNonAnswerCeiling`).
   - Deterministic `correctOption` / `answerKey` comparison yields `CORRECT` vs `INCORRECT`, leaving questions without keys classified safely without inflating `knowledgePassed`; `needsRecompute` handles stale non-answer inflation & legacy quiz verdicts.

---

## 3. `TASK-19b` Addendum Audit (`c8cd26b..21ee895` — 3-Gate Fair & Anti-Farm Practiced Skill Earning)
- **Domain Refactor (`SubstantiveSubmissionPolicy.java`):** Pure domain helper cleanly shared between `ApplicationEvaluationAiAdapter` and `EnrollmentDao` without duplicating non-answer or quiz-key normalization rules and preserving `LayerDependencyTest`.
- **Gate 1 (Substantive Deliverables):** Rejects non-answers (`"i dont know"`, blank/dots/filler, prompt copying >= 70% overlap), empty JSON, and `SCREENING_QUIZ` submissions where `keyedCount > 0 && keyedCorrect == 0`, while preserving valid `TEXT` (>= 12 chars / >= 8 alnum non-filler), `FILE`, `URL`, `QUIZ`, and non-keyed HR logistics screening answers.
- **Gate 2 (HR Evaluation & Closed-Book Integrity + Schema Compatibility):** Rejects `"NOT_SUITABLE"`, `rubricWeightedScore < 50`, and Closed-Book attempts with `interruptionCount > maxInterruptions`; uses `to_regclass(...)` guards and `to_jsonb(...)` reads so `V18–V22` schema integration tests remain safe without migrations.
- **Gate 3 (Anti-Farm Deduplication & Bounded Fetch):** `filterEligibleParticipation` deduplicates strictly by `(scenarioId, skillCode)` newest-first (`ORDER BY s.submitted_at DESC, s.id DESC, ts.skill_id ASC`) with `fetchLimit` headroom (`min(max(safeLimit * 6, 300), 600)`) and parameterized `ANY(?::bigint[])` batching in `loadDeliverablesBySubmission`.

---

## 4. Verification Basis & Non-Blocking Pending Check
- Verified via diff inspection (`6141180..21ee895`), handoff evidence (`96839da`), Spotless (`510` files PASS), targeted `10` suites (`62/62` PASS), full non-Docker Surefire (`530 run, 0 fail, 0 errors, 4 live external-key skipped`, incl. `EnrollmentDaoSkillEarningTest` 4/4, `SimulationWorkflowTest` 17/17, `LayerDependencyTest` 10/10, `MigrationInventoryTest` 1/1), and `Check-NoSecrets` (`1347`/`1350` files PASS).
- **Non-blocking `NOT_RUN` note for Coordinator Integration:** `com.docker.service = Stopped` on DEV1 host prevented running PostgreSQL 17 Testcontainers ITs (including `CorePackageAIntegrationTest`, `SecurityCoreUpgradeIntegrationTest`, updated `Wave6GuardrailsAndMeteringIntegrationTest`, `EnrollmentDao.loadSkillCandidates`/`loadDeliverablesBySubmission`, `ScenarioReadDao`, `RecruitmentDao`, `EnrollmentDao.countScenarioAttempts`, and `ApplicationEvaluationDao.loadIntegrityAlertSummary`). Must run `.\mvnw.cmd verify` + end-to-end live-stack browser QA upon merging `jobvibe_dev1_initialization` + `dev2_initialization_ready`.
