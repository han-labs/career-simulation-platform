# TASK-19 + TASK-19b (DEV1 — Backend) Handoff Report

## 1. Task ID & Trạng thái
- **Task:** `TASK-19` + `TASK-19b` (Addendum) — Wave 8 Round 3 (Unified Employer Responses, Versatile Jobi Agent, Non-Answer / Quiz Answer-Key Grading, Server-Anchored Closed-Book & 3-Gate Fair/Anti-Farm Practiced Skill Earning)
- **Branch:** `jobvibe_dev1_initialization` (synced from `jobvibe_refactor_plan@6141180`)
- **Code Commit SHAs:**
  - `TASK-19` (WS1–WS4): `c8cd26b`
  - `TASK-19b` (3-Gate Fair & Anti-Farm Skill Earning): `21ee895`
- **Trạng thái:** `DONE (Backend Unit/Architecture/Format/Secrets Verified — Ready for Cross-Review)` — *Docker PostgreSQL integration suite & live browser E2E = `NOT_RUN` (local `com.docker.service = Stopped`, frontend `TASK-20` developed in parallel by DEV2).*

---

## 2. Nội dung đã làm

### WS1 — Unified Employer Feedback & Responses Inbox (`simulation`)
- **`RecruitmentDao`:** Mở rộng `applicationInviteInbox` (delegate sang `unifiedInboxNotifications`) để truy vấn tất cả phản hồi trong `candidate_notification` với `kind IN ('APPLICATION_INVITE', 'APPLICATION_REJECT', 'APPLICATION_FEEDBACK', 'APPLICATION_REVIEW')`, map sang:
  - `APPLICATION_INVITE` → id `app-invite-<id>`, `responseStatus = "INVITED"`, `source = "APPLICATION_INVITE"`
  - `APPLICATION_REJECT` → id `app-reject-<id>`, `responseStatus = "NOT_SUITABLE"`, `source = "APPLICATION_REJECT"`
  - `APPLICATION_FEEDBACK` / `APPLICATION_REVIEW` → id `app-feedback-<id>`, `responseStatus = "FEEDBACK"`
- Thêm `evaluationFeedbackInbox(long student)` đọc các dòng `application_ai_evaluation` thuộc student có `feedback_sent_at IS NOT NULL` hoặc `(hr_decision IN ('SHORTLISTED', 'NOT_SUITABLE') AND non-blank feedback_draft)` khi chưa có `candidate_notification` tương ứng cho `enrollment_id`.
- **`RecruitmentService`:** Merge theo thứ tự ưu tiên `legacyInboxItems` > `applicationInviteInbox` > `evaluationFeedbackInbox`, dedup theo `(enrollmentId, responseBucket(responseStatus))` / `(inviteKey, responseBucket)` (nhóm `PENDING|ACCEPTED|DECLINED|INVITED` vào bucket `INVITATION` để giữ backward-compat dedup với legacy invite, đồng thời vẫn hiển thị song song `FEEDBACK` và `NOT_SUITABLE`/`INVITED`), sort `sentAt DESC`, và khóa `respond(...)` với `ErrorCode.DOMAIN_VALIDATION` cho toàn bộ ID không phải legacy (`app-invite-*`, `app-reject-*`, `app-feedback-*`, `eval-feedback-*`).

### WS2 — Versatile, Context-Aware Jobi Agent (`guidance.agent` + `simulation`)
- **`ScenarioReadDao.search`:** Bổ sung `COALESCE(v.job_description, '')` và `COALESCE(v.translations->'vi'->>'jobDescription', '')` vào biểu thức tìm kiếm PostgreSQL.
- **`StudentEvidenceTools`:**
  - Thêm filter tùy chọn `company` (max 120 chars) vào `simulation.explore` (`argumentKeys`, `argumentLimit`, tool definition).
  - Thêm `jobDescription` (sanitized plaintext qua `jobExcerpt(..., 1600)`) và `researchAllowed` vào `publicScenario(...)` (nên cả search và lookup theo `slug` đều có đủ thông tin JD, salary, deadline, closed-book status mà không lộ email/PII).
  - Thêm fallback tìm kiếm **typo-tolerant fuzzy match** (Vietnamese folding + substring/prefix + Levenshtein edit distance `<= 2` cho token dài `>= 4`, xử lý được lỗi STT như `"JobVide Demo Company"` → `"JobVibe Demo Company"`) trên catalog tối đa 40 job; nếu vẫn `0` kết quả trả về evidence `CD:open-jobs` (`OPEN_CATALOG_DIRECTORY`) liệt kê tối đa 15 job đang mở.
  - **`simulation.myEvidence` (`APPLICATIONS` / `AP:recent`):** trả thêm `feedbackText` (tối đa 400 chars qua `jobExcerpt`, **chỉ** khi `feedback_sent_at IS NOT NULL` hoặc `hr_decision IN ('SHORTLISTED', 'NOT_SUITABLE')`, giữ nháp `PENDING` chưa gửi hoàn toàn riêng tư).
  - **`assessment.lookup` (`PERSONAL`):** bổ sung `resultSummary` từ `AssessmentEvaluatorRegistry.summarizeResult(...)` vào mỗi `ASSESSMENT_RESULT`.
- **`StudentAgentServiceImpl.context(...)`:** Trích xuất `recentDiscussedEntitiesNotVerifiedEvidence` (`recentJobs` max 5 `[{slug, title, company}]`, `recentCompanies` max 5) từ tối đa 3 lượt `ASSISTANT` `SUCCEEDED` gần nhất trong session (`PUBLISHED_JOB_EXPERIENCE`, `PUBLISHED_SCENARIO`, `JOB_RECOMMENDATIONS`, `OWN_APPLICATION_HISTORY`).
- **`AgentIntentRouter` & `student-actions-v7.txt`:** Mở rộng nhận diện EN/VI cho tìm việc/thực tập (`JOB_RECOMMENDATIONS`, fallback sang `simulation.explore` khi `jobs.recommend` tắt), câu hỏi follow-up chi tiết JD/lương/công ty (`PUBLIC_JOB_LOOKUP`), và phản hồi/từ chối (`PERSONAL_APPLICATIONS`, trừ khi nhắc tới RIASEC/trắc nghiệm); hướng dẫn prompt giải quyết coreference từ `recentDiscussedEntitiesNotVerifiedEvidence`.

### WS3 — Non-Answer Guard + Quiz `correctOption` & Answer-Key Redaction (`simulation`)
- **Non-Answer & Task-Title Leakage Fix (`ApplicationEvaluationAiAdapter` & `ApplicationEvaluationServiceImpl`):**
  - Tách biệt hoàn toàn `candidateBody` khỏi `taskTitle` & `definitionName`; **chỉ** chạy keyword matching & sentence splitting trên nội dung thí sinh nộp (`del.contentText()` / `extractCandidateBodyOnly`).
  - Bổ sung `isNonAnswerOrLowEffort(rawBody, taskTitle)` phát hiện blank, `< 20` ký tự chữ/số có nghĩa, các cụm filler EN/VI (`i don't know`, `i dont know`, `idk`, `n/a`, `không biết`, `ko biết`, `k biết`, `test`, `asdf`, v.v.), từ lặp lại, hoặc chép `>= 70%` từ tiêu đề task.
  - Khi tất cả câu trả lời thực hành là non-answer/rỗng: chấm `0/10` (nếu rỗng) hoặc `1/10` (`MISSING`, trọng số `<= 15/100`), giữ `evidenceQuote` trung thực (`"i dont know"`), note rõ ràng, kẹp `fitSignal = "NEEDS_REVIEW"`, và tăng cường prompt Gemini + post-validation ceiling `applyNonAnswerCeiling` cũng như guard zero-match CV fallback.
  - `ApplicationEvaluationServiceImpl.needsRecompute`: tự động recompute bản ghi cache cũ nếu toàn bộ bài làm là non-answer nhưng rubric từng bị chấm cao hoặc còn verdict quiz cũ (`ALIGNED` / `MISALIGNED` / `NEEDS_VERIFY`).
- **Quiz `correctOption` & Redaction (`ExperienceGeneratorContracts`, `GeminiExperienceDraftGenerator`, `ApplicationEvaluationContracts`, `ApplicationEvaluationDao`, `EnrollmentServiceImpl`, `ApplicationEvaluationAiAdapter`):**
  - Thêm field `String correctOption` (optional/nullable, giữ nguyên constructor overload cũ) vào `ScreeningQuestion` và `QuizQuestionAnswer`; parse optional `correctOption` (hoặc `answerKey`) trong `GeminiExperienceDraftGenerator` và `ApplicationEvaluationDao.parseQuizEvidence`.
  - **`EnrollmentServiceImpl.read`:** Strip sạch `correctOption`, `answerKey`, `correctAnswer` khỏi `instructions` (và `translations`) của task loại `SCREENING_QUIZ` trước khi trả về cho ứng viên.
  - **`ApplicationEvaluationAiAdapter.evaluateQuiz` & `parseAiQuizSummary`:** Chấm deterministic `CORRECT` / `INCORRECT` khi `correctOption` non-blank; câu không có `correctOption` đi vào `quickFacts` (nếu là logistics/open) hoặc `knowledgeNotes` với verdict `HR_REVIEW` (`"No answer key set — informational response for HR review"`), không tăng `knowledgePassed` hay `knowledgeTotal`; giữ kết quả quiz deterministic làm nguồn chuẩn khi parse AI response.

### WS4 — Server-Anchored Closed-Book Policy, Retake Guard & HR Integrity Alert (`simulation`, 0 DB Migrations)
- **`ScenarioContracts`:** Thêm `ClosedBookPolicy(Integer timeLimitMinutes, Integer maxInterruptions, Integer maxAttempts)` + `resolve`/`fromProvenance` defaults (`timeLimitMinutes` `5..240` fallback `estimatedMinutes` hoặc `45`; `maxInterruptions` `1..20` fallback `3`; `maxAttempts` `1..5` fallback `1`); thêm field additive `closedBookPolicy` trên `Metadata` và `deadlineAt`, `closedBookPolicy`, `interruptionCount` trên `Enrollment` (giữ toàn bộ constructor overloads cũ).
- **`ScenarioDao` & `ScenarioAuthoringServiceImpl`:** Lưu/đọc `closedBookPolicy` trong JSONB `scenario_version.provenance` hiện có (0 migration), cho phép key `closedBookPolicy` trong provenance whitelist khi validate/publish, kiểm tra range `5..240` / `1..20` / `1..5`, và giữ `publicMetadata` chỉ lộ `closedBookPolicy` (khi `researchAllowed == false`) trong khi vẫn xóa trắng private author `provenance`.
- **`EnrollmentDao` & `EnrollmentServiceImpl`:**
  - Anchor `deadlineAt = (enrolledAt != null ? enrolledAt : startedAt) + timeLimitMinutes` (không bị xê dịch khi `started_at` được ghi lúc mở/nộp task lần đầu); đọc live `interruptionCount` từ `simulation_integrity_event`; giữ nộp `FINAL` vẫn hợp lệ ở `00:00`.
  - Chặn vượt `maxAttempts` trên job Closed-Book (`researchAllowed == false`) bằng `ApiException(ErrorCode.CONFLICT, "This Closed-Book assessment allows at most " + maxAttempts + " attempt(s).")`.
- **`ApplicationEvaluationContracts` & `ApplicationEvaluationDao`:** Thêm `IntegrityAlertSummary(closedBook, totalInterruptions, tabHiddenCount, fullscreenExitCount, maxInterruptions, attemptNumber, durationMinutes, flaggedHighRisk)` vào `ApplicationEvaluation` (`flaggedHighRisk = closedBook && totalInterruptions > maxInterruptions`), query live từ DB trong `ApplicationEvaluationDao.loadIntegrityAlertSummary` (và gắn lại trong `ApplicationEvaluationServiceImpl` khi dùng cached evaluation).

### TASK-19b Addendum — 3-Gate Fair & Anti-Farm Practiced Skill Earning (`simulation`, 0 DB Migration)
- **`SubstantiveSubmissionPolicy` (domain helper dùng chung với `ApplicationEvaluationAiAdapter`):** Chuẩn hóa rule kiểm tra non-answer (`isNonAnswerOrLowEffort`, `isSubstantivePracticedText` yêu cầu `>= 12` ký tự trimmed, `>= 8` alphanumeric và không thuộc non-answer/repeated word/copied prompt), `matchesQuizAnswerKey`, `isSubstantiveScreeningQuiz` (chỉ pass khi `SCREENING_QUIZ` có ít nhất 1 câu keyed đúng nếu có answer key, hoặc có câu trả lời thực chất khi không có key), và `passesEvaluationAndIntegrityGate`.
- **`EnrollmentDao.practicedSkills(long enrollment)` & `EnrollmentDao.participation(long owner, int limit)`:**
  - **Gate 1:** Chỉ ghi nhận skill từ `task_submission` `FINAL` có ít nhất 1 deliverable hợp lệ (`FILE` asset, `URL` >= 8 chars, `SCREENING_QUIZ` không bị all-incorrect/blank, hoặc `TEXT` đạt `isSubstantivePracticedText`).
  - **Gate 2:** Chặn toàn bộ skill của enrollment khi `hr_decision = 'NOT_SUITABLE'`, `rubricWeightedScore < 50`, hoặc Closed-Book có `interruptionCount > maxInterruptions`. Bảo vệ các bảng mới (`task_learning_policy`, `application_ai_evaluation`, `simulation_integrity_event`) qua `to_regclass(...)` và `to_jsonb(...)` để tương thích tuyệt đối nâng cấp schema `V18–V22` (`SecurityCoreUpgradeIntegrationTest`).
  - **Gate 3 (Anti-Farm):** Deduplicate theo `(scenario_id, skill_code)` theo thứ tự mới nhất trước (`ORDER BY s.submitted_at DESC`) nên lặp lại cùng một scenario Open-Book nhiều lần chỉ tính tối đa 1 skill entry per `(scenario_id, skill_code)`.

---

## 3. File thay đổi
Tổng **29 files** strictly trong `backend/**` (`0` file `frontend/**`, `0` Flyway migration mới):

- `backend/src/main/java/edu/hcmute/careersim/simulation/dao/RecruitmentDao.java`
- `backend/src/main/java/edu/hcmute/careersim/simulation/service/RecruitmentService.java`
- `backend/src/main/java/edu/hcmute/careersim/simulation/dao/ScenarioReadDao.java`
- `backend/src/main/java/edu/hcmute/careersim/simulation/dao/ScenarioDao.java`
- `backend/src/main/java/edu/hcmute/careersim/simulation/dao/EnrollmentDao.java`
- `backend/src/main/java/edu/hcmute/careersim/simulation/dao/ApplicationEvaluationDao.java`
- `backend/src/main/java/edu/hcmute/careersim/simulation/dto/ScenarioContracts.java`
- `backend/src/main/java/edu/hcmute/careersim/simulation/dto/ExperienceGeneratorContracts.java`
- `backend/src/main/java/edu/hcmute/careersim/simulation/domain/SubstantiveSubmissionPolicy.java` *(mới — TASK-19b)*
- `backend/src/main/java/edu/hcmute/careersim/simulation/dto/ApplicationEvaluationContracts.java`
- `backend/src/main/java/edu/hcmute/careersim/simulation/adapter/GeminiExperienceDraftGenerator.java`
- `backend/src/main/java/edu/hcmute/careersim/simulation/adapter/ApplicationEvaluationAiAdapter.java`
- `backend/src/main/java/edu/hcmute/careersim/simulation/service/impl/EnrollmentServiceImpl.java`
- `backend/src/main/java/edu/hcmute/careersim/simulation/service/impl/ScenarioAuthoringServiceImpl.java`
- `backend/src/main/java/edu/hcmute/careersim/simulation/service/impl/ApplicationEvaluationServiceImpl.java`
- `backend/src/main/java/edu/hcmute/careersim/guidance/agent/domain/AgentIntentRouter.java`
- `backend/src/main/java/edu/hcmute/careersim/guidance/agent/service/StudentEvidenceTools.java`
- `backend/src/main/java/edu/hcmute/careersim/guidance/agent/service/impl/StudentAgentServiceImpl.java`
- `backend/src/main/resources/guidance/prompts/student-actions-v7.txt`
- `backend/src/test/java/edu/hcmute/careersim/simulation/service/RecruitmentServiceInboxTest.java`
- `backend/src/test/java/edu/hcmute/careersim/guidance/agent/AgentIntentRouterTest.java`
- `backend/src/test/java/edu/hcmute/careersim/guidance/agent/StudentEvidenceToolsTest.java`
- `backend/src/test/java/edu/hcmute/careersim/guidance/agent/service/impl/StudentAgentCoreferenceTest.java` *(mới)*
- `backend/src/test/java/edu/hcmute/careersim/simulation/adapter/ApplicationEvaluationAiAdapterTest.java`
- `backend/src/test/java/edu/hcmute/careersim/simulation/service/impl/ApplicationEvaluationServiceImplTest.java`
- `backend/src/test/java/edu/hcmute/careersim/simulation/service/impl/EnrollmentServiceIntegrityTest.java`
- `backend/src/test/java/edu/hcmute/careersim/simulation/dao/EnrollmentDaoSkillEarningTest.java` *(mới — TASK-19b)*
- `backend/src/test/java/edu/hcmute/careersim/simulation/service/impl/ScenarioClosedBookPolicyTest.java` *(mới)*
- `backend/src/test/java/edu/hcmute/careersim/system/migration/Wave6GuardrailsAndMeteringIntegrationTest.java` *(cập nhật fixture quiz `correctOption`/`CORRECT`)*

---

## 4. AC đã đáp ứng
- **UAT #4 / WS1:** Inbox hợp nhất trả về `INVITED`, `NOT_SUITABLE`, `FEEDBACK` từ `recruitment_invitation`, `candidate_notification`, và `application_ai_evaluation` đã gửi/quyết định, dedup giữ ưu tiên legacy > notif > eval theo từng bucket phản hồi, sort mới nhất trước, read-only reject `DOMAIN_VALIDATION` trên ID thông báo/feedback.
- **UAT #5 / WS2:** Jobi trả đầy đủ JD (`jobDescription` ~1,600 ký tự sạch PII), `researchAllowed`, `company` filter, fuzzy typo fallback + `CD:open-jobs` catalog directory fallback, coreference context từ 3 execution gần nhất (`recentDiscussedEntitiesNotVerifiedEvidence`), `feedbackText` (chỉ khi đã gửi/quyết định), `resultSummary` quiz, và intent routing mở rộng.
- **UAT #6 / WS3:** Dứt điểm bug `"i dont know" -> 9/10` (`<= 1/10 MISSING`, không ghép tiêu đề task/định nghĩa khi match rubric, AI ceiling, recompute cache cũ); chấm `SCREENING_QUIZ` nghiêm ngặt `CORRECT`/`INCORRECT`/`HR_REVIEW`, xóa heuristic `>= 10 chars -> ALIGNED`, và ẩn tuyệt đối `correctOption`/`answerKey`/`correctAnswer` khỏi payload của ứng viên.
- **UAT #6 / WS4:** `ClosedBookPolicy` lưu trong `provenance` JSONB (0 DB migration), `deadlineAt` neo cố định trên server, `interruptionCount` giữ bền vững sau reload, retake guard trả `409 CONFLICT`, `IntegrityAlertSummary` cảnh báo `flaggedHighRisk` khi vượt `maxInterruptions`.
- **Backward Compatibility & Architecture:** Toàn bộ constructor overloads cũ của `Metadata`, `Enrollment`, `ScreeningQuestion`, `QuizQuestionAnswer`, `EnrollmentContext`, `ApplicationEvaluation` được giữ nguyên; `LayerDependencyTest` 10/10 PASSED.
- **TASK-19b (3-Gate Fair Skill Earning):**
  - Gate 1: Non-answer (`"i dont know"`), dots/blank, và `SCREENING_QUIZ` sai hết không kiếm được practiced skill; submission `TEXT` thực chất, `FILE` hoặc `SCREENING_QUIZ` đúng vẫn ghi nhận đúng.
  - Gate 2: `hr_decision = 'NOT_SUITABLE'`, `rubricWeightedScore < 50`, hoặc Closed-Book vượt `maxInterruptions` trả `0` practiced skill; query an toàn trên `V18–V22` nhờ `to_regclass(...)`.
  - Gate 3: Lặp lại cùng `scenario_id` nhiều lần chỉ trả tối đa 1 skill entry per `(scenario_id, skill_code)`.

---

## 5. Lệnh & bài test đã chạy
1. **TASK-19 Targeted WS1–WS4 + Architecture Suite:**
   `cd backend; .\mvnw.cmd -o spotless:apply test "-Dtest=RecruitmentServiceInboxTest,AgentIntentRouterTest,StudentEvidenceToolsTest,StudentAgentCoreferenceTest,ApplicationEvaluationAiAdapterTest,ApplicationEvaluationServiceImplTest,EnrollmentServiceIntegrityTest,EnrollmentServiceCompanyMetadataTest,ScenarioClosedBookPolicyTest,LayerDependencyTest"`
2. **Full Non-Docker Regression + Format Check (sau commit cuối `TASK-19b`):**
   `cd backend; .\mvnw.cmd -o spotless:apply spotless:check test "-Dtest=!*IntegrationTest,!*UpgradeTest,!*CvInlineTest,!AgentUsageDashboardTest,!AuthenticationContractTest,!AgentExperienceUpgradeTest,!CareerSimulationApplicationTests,!LocalCareerQuizBootstrapTest"`
3. **Secret Hygiene Scan (sau `TASK-19b`):**
   `.\scripts\Check-NoSecrets.ps1`
4. **Docker / Compose Check:**
   `Get-Service com.docker.service` → `Stopped`; `docker compose config --quiet` → exit `15` (worktree không chứa `.env` với `JWT_SIGNING_KEY`).

---

## 6. Kết quả & evidence (gồm browser user-test)
- **TASK-19 Targeted WS1–WS4 + Architecture Suite:** `62 run, 0 failed, 0 errors, 0 skipped` (`PASS`).
- **TASK-19b Full Non-Docker Suite + `spotless:check`:** `spotless:check` PASSED trên `510` file Java; Surefire `530 run, 0 failures, 0 errors, 4 skipped` (`PASS` cho toàn bộ 526 bài non-live, gồm `EnrollmentDaoSkillEarningTest` 4/4, `SimulationWorkflowTest` 17/17, `ApplicationEvaluationAiAdapterTest` 11/11, `EnrollmentServiceIntegrityTest` 4/4, `LayerDependencyTest` 10/10, `MigrationInventoryTest` 1/1; 4 bài skip do thiếu live API keys: `GeminiEmbeddingProviderTest` 1 skipped, `GeminiSynGuidanceLiveTest` 2 skipped, `OpenAiSynGuidanceLiveTest` 1 skipped).
- **Check-NoSecrets:** `PASS` — zero real secrets or `.env` files across `1347` files.
- **Docker Testcontainers ITs & Browser User-Test:** `NOT_RUN` (Docker Desktop daemon `Stopped` trên host và phần frontend `TASK-20` thuộc phạm vi song song của DEV2).

---

## 7. Phần chưa chạy (nếu có)
- Bộ Testcontainers PostgreSQL `*IntegrationTest` / `*UpgradeTest` / `*CvInlineTest` / `Wave6GuardrailsAndMeteringIntegrationTest` / `CareerSimulationApplicationTests` / `LocalCareerQuizBootstrapTest`.
- Live LLM calls (`GeminiSynGuidanceLiveTest`, `OpenAiSynGuidanceLiveTest`, `GeminiEmbeddingProviderTest` live checks).
- Full-stack browser E2E sau khi merge `TASK-19` (backend) + `TASK-20` (frontend).

---

## 8. Known issues / rủi ro
- **Ràng buộc DB `V39` cho `simulation_integrity_event`:** Schema `V39` chỉ cho phép `kind IN ('TAB_HIDDEN', 'FULLSCREEN_EXIT')` — giữ nguyên không đổi migration; frontend cần map mọi vi phạm focus/PrintScreen/blur/contextmenu thành `TAB_HIDDEN` (đã gửi note xác nhận trong `[ACK]`).
- **`Wave6GuardrailsAndMeteringIntegrationTest`:** Fixture câu `q2` đã được cập nhật thêm `"correctOption"` và verdict `"CORRECT"` theo logic mới, nhưng bài integration test Docker này chưa được chạy trực tiếp vì Docker `Stopped`.
- **Cache cũ trong PostgreSQL thật:** Đã thêm `hasStaleNonAnswerInflation` và `hasStaleQuizVerdicts` trong `ApplicationEvaluationServiceImpl.needsRecompute`, tuy nhiên các dòng eval cũ có `integrityAlert` sẽ được làm giàu live mỗi lần đọc từ `ApplicationEvaluationDao.findByEnrollment` và tự tính lại điểm nếu phát hiện lạm phát non-answer/legacy verdict.

---

## 9. Ảnh hưởng module liên quan
- `TASK-20` (Frontend / DEV2): sử dụng trực tiếp các field additive mới (`Metadata.closedBookPolicy`, `Enrollment.deadlineAt`, `Enrollment.closedBookPolicy`, `Enrollment.interruptionCount`, `IntegrityAlertSummary`, `ScreeningQuestion.correctOption` trong Wizard HR, và verdict quiz `CORRECT | INCORRECT | HR_REVIEW`, inbox statuses `INVITED | NOT_SUITABLE | FEEDBACK`).
- Toàn bộ endpoint và caller cũ của `Enrollment`, `Metadata`, `ApplicationEvaluation`, `ScreeningQuestion`, `QuizQuestionAnswer` tiếp tục tương thích ngược qua constructor overloads.

---

## 10. Đề xuất tiếp theo
1. DEV2 (`5bea377b-3036-4fb5-94e9-0e99b48c5218`) rà soát thêm phần `TASK-19b` (`21ee895`, đã PASS phần `TASK-19@c8cd26b` tại review `2e14f89`).
2. Coordinator (`65251c69-3dfe-424e-b594-41455585e437`) tích hợp `TASK-19` + `TASK-19b` (`jobvibe_dev1_initialization@21ee895`) cùng `TASK-20` (`dev2_initialization_ready`), bật PostgreSQL/Docker stack để chạy Testcontainers `verify` (bao gồm `CorePackageAIntegrationTest`, `SecurityCoreUpgradeIntegrationTest`, `Wave6GuardrailsAndMeteringIntegrationTest`) và user-test browser thật cho cả 4 luồng UAT #4–#6.
