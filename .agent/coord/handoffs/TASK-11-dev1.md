# Handoff Report — TASK-11 (Wave 6 Backend: Weighted ATS CV–JD Engine, Real Rubric & Quiz Evaluator, Bulk/Deadline/Archive Guardrails & Enterprise AI Metering `V54`)

## 1. Task ID & Trạng thái
- **Task ID:** `TASK-11` (`[DISPATCH][WAVE-6][TASK-11]`, `TASK-11-backend-ai-ats-rubric-guards-archive.md`)
- **Owner:** DEV1 (`Hydrogen XHigh`, branch `jobvibe_dev1_initialization`, synced onto `jobvibe_refactor_plan@ed771af`)
- **Coordinator:** Neon High (`65251c69-3dfe-424e-b594-41455585e437`)
- **Reviewer chéo (Wave 6):** DEV2 (Independent Cross-Review sau `[REVIEW_READY]`)
- **Trạng thái:** **`REVIEW_READY`**
- **Phạm vi tuân thủ:** CHỈ chỉnh sửa `backend/**` và `.agent/coord/handoffs/TASK-11-dev1.md`. Không chạm `frontend/**`, giữ nguyên tuyệt đối Flyway `V1–V53`, không chạy `docker compose down -v`.

---

## 2. Nội dung đã làm

### 2.1 Migration `V54` & Enterprise AI Metering (`/v2/admin/ai-regions`)
- **`V54__ai_usage_enterprise_metering_and_wave6.sql`** (append-only):
  - `ALTER TABLE public.ai_feature_usage_log` bổ sung `enterprise_id BIGINT REFERENCES public.enterprise(id)`, `prompt_tokens INTEGER`, `completion_tokens INTEGER`, `estimated_cost_usd NUMERIC(12,6)`, `provenance VARCHAR(32) NOT NULL DEFAULT 'FALLBACK'`, và index `idx_ai_feature_usage_enterprise_created ON (enterprise_id, created_at DESC)`.
  - `ALTER TABLE public.application_ai_evaluation` bổ sung `evaluation_details_json JSONB`.
  - Cập nhật head mong đợi sang **`54`** (`V20–V54`) tại `MigrationPreflightService.java` và `AgentExperienceUpgradeTest.java`.
- **Metering pipeline (`AiRegionUsageRecord`, `AiProviderHttpClient`, `AdminAiFeatureRegionDao`, `AdminAiFeatureRegionServiceImpl`, `AdminAiRegionContracts`):**
  - Mở rộng `AiProviderHttpClient.generateCompletion(...)` bóc tách token thực từ Gemini (`usageMetadata`) / OpenAI / Groq (`usage`), ước lượng token & tính `estimatedCostUsd` theo tier model, trả `CompletionResult(content, promptTokens, completionTokens, estimatedCostUsd)`.
  - Đấu nối `enterpriseId`, `promptTokens`, `completionTokens`, `estimatedCostUsd`, `provenance` (`AI` vs `FALLBACK`) cho `ENTERPRISE_JD_GENERATOR` (`ScenarioAuthoringServiceImpl` -> `ExperienceDraftGenerator` -> `GeminiExperienceDraftGenerator`) và `HR_FIT_EVALUATION` (`ApplicationEvaluationServiceImpl` -> `ApplicationEvaluationAiAdapter`).
  - Bổ sung `List<EnterpriseRegionUsage> enterpriseUsage` vào `AdminAiRegionContracts.RegionListResponse` (giữ tương thích constructor 2 tham số) qua query tổng hợp `AdminAiFeatureRegionDao.aggregateEnterpriseUsage(Instant since)`.

### 2.2 Weighted 4-Factor ATS CV–JD Match (`ApplicationEvaluationAiAdapter`, `ApplicationEvaluationContracts`)
- Thay phép chia đơn giản `matched / N = 100%` bằng **4-Factor Weighted Hybrid ATS Scorer (0–100)**:
  - **Required Core Skills (50%):** Hỗ trợ kỹ năng ghép `&` / `and` phân biệt matched (`1.0`) vs partial (`0.6`, ghi vào `partialKeywords`) và bảng đồng nghĩa + word-boundary.
  - **Secondary Stack & Tools (15%):** Quét công nghệ phụ trong toàn JD ngoài `jdSkills`.
  - **Role & Seniority Alignment (20%):** Đối chiếu cấp bậc (`Intern`, `Fresher`, `Junior`, `Mid`, `Senior`, ...) và tín hiệu học vấn/kinh nghiệm (`B.Sc.`, `University`, `GPA`, ...) với CV.
  - **Evidence Depth & Anti-Keyword-Stuffing (15%):** Đo hành động kỹ thuật (`built`, `designed`, `implemented`, `reduced`, `evaluated`, ...), số liệu định lượng (`150 benchmark queries`, `38%`, ...) và mức chứng minh trong câu hoàn chỉnh; CV dạng danh sách keyword ngắn không còn bị chấm `100%` mù quáng.
- Bổ sung `CvMatchDetails` (`overallScore`, `requiredSkillsScore`, `secondaryToolsScore`, `roleAlignmentScore`, `evidenceDepthScore`, `matchedKeywords`, `partialKeywords`, `missingKeywords`, `jdHighlights`, `cvHighlights`, `methodologyNote`) và `HighlightSnippet(text, matchedTerms)` tối đa 6 snippet JD/CV.

### 2.3 Sentence-Level Rubric Evaluator, Quiz Classification & Cache Self-Healing
- **Rubric (`RubricAssessmentItem`, `rubricWeightedScore`, `workExecutiveSummary`):**
  - Chấm độc lập từng tiêu chí theo câu/mệnh đề từ `originalWorkSample` / `workSampleText` với từ khóa tiêu chí + từ đồng nghĩa miền, ưu tiên chọn câu minh chứng **khác nhau giữa các tiêu chí** (`evidenceQuote` không lặp lại dòng đầu Task 1, không phát `"Verify in work sample"`).
  - Bổ sung `scoreOutOf10` (`0..10`), `rating` (`STRONG | ADEQUATE | PARTIAL | MISSING`), `strengthNote`, `rubricWeightedScore` (`0..100`) và `workExecutiveSummary`.
  - Cập nhật prompt LLM khi `HR_FIT_EVALUATION` bật API key để sinh JSON đầy đủ các trường mới, đồng thời backfill an toàn các trường thiếu (đã sửa lỗi unboxing `Integer` từ JSON legacy thiếu `scoreOutOf10`).
- **Quiz Summary (`QuizEvaluationSummary`, `QuizQuickFact`, `QuizKnowledgeItem`):**
  - Tự tách câu hỏi logistics/mở (`Availability`, `Work Mode`, `Compensation / Allowance`, `Location`, `Interview Slot`, `Portfolio / Profile`, `Candidate Questions`) thành `quickFacts` và chấm câu hỏi kiến thức kỹ thuật (`ALIGNED | NEEDS_VERIFY | MISALIGNED`, `knowledgePassed / knowledgeTotal`).
- **Cache Self-Healing (`ApplicationEvaluationDao`, `ApplicationEvaluationServiceImpl`):**
  - Lưu/đọc `evaluation_details_json`; trong `getOrEvaluate(...)`, tự tính lại các bản ghi Wave 4/5 cũ thiếu `cvMatchDetails`, thiếu `rubricWeightedScore` (khi có rubric) hoặc thiếu `quizSummary` (khi có quiz), đồng thời **bảo toàn** `hr_decision`, `feedback_draft`, `feedback_sent_at`, `email_delivery_status`.

### 2.4 Student Submission Summary & `/v2/me/activity`
- Thêm **`GET /v2/enrollments/{id}/submission-summary`** (chỉ `STUDENT` sở hữu, trả `404` nếu không sở hữu hoặc bị `SUSPENDED`, vẫn đọc được khi job `ARCHIVED`): trả `ScenarioContracts.SubmissionSummary` gồm `enrollmentId`, `jobTitle`, `jobSlug`, `companyName`, `status`, `attemptNumber`, `submittedAt`, `cvFileName`, và `tasks[]` (`deliverables[]` + `quizAnswers[]`).
- Thêm **`GET /v2/me/activity`** trả `ScenarioContracts.StudentActivityResponse(summary, items)` liệt kê lịch sử ứng tuyển/trải nghiệm (kể cả `RECRUITMENT`, `CV_ONLY`, `ARCHIVED`) kèm `cvFileName`, `attemptNumber`, `completionId`, `completedAt`.

### 2.5 4 Guardrails (Bulk Safe-Skip, `decisionAt`, Expired Deadline `409`, Archive Tracking)
- **Bulk Conflict Safe-Skip (`BulkDecisionRequest`, `BulkDecisionResponse`, `ApplicationEvaluationServiceImpl.bulkDecide`):**
  - Thêm `Boolean skipAlreadyDecided` (mặc định **`true`** khi `null`) và `int skippedCount` (giữ đủ constructor tương thích).
  - Bỏ qua các hồ sơ đã có `hr_decision IN ('SHORTLISTED', 'NOT_SUITABLE')` và không phải lượt nộp lại mới (`!resubmittedAfterReview`), trả `BulkDecisionItemResult(id, true, "SKIPPED_ALREADY_DECIDED", "SKIPPED", "Already decided earlier (skipped by safe mode)")`; khi `skipAlreadyDecided=false` cho phép ghi đè. Xóa cờ `resubmitted_after_review = false` sau khi HR ra quyết định, và dùng key allowlisted của `AuditWriter` (`status`, `count`, `reason`).
- **Single Decision History (`ScenarioContracts.AnalyticsParticipant`, `ScenarioAnalyticsDao`):**
  - Bổ sung `Instant decisionAt` lấy từ `COALESCE(eval.feedback_sent_at, rev.latest_stage_at, eval.updated_at)` khi đã có quyết định (`SHORTLISTED`/`NOT_SUITABLE`/`INVITED`).
- **Expired Deadline `409` (`EnrollmentServiceImpl.enroll`):**
  - Chặn cả apply mới và re-apply (`resubmit=true`) với `409 CONFLICT` (`"This job posting has passed its application deadline."`) theo múi giờ `Asia/Ho_Chi_Minh` (xử lý chuẩn cả deadline lưu dạng `YYYY-MM-DDT23:59:59Z` từ FE wizard lẫn cuối ngày VN), vẫn cho phép đọc `GET /v2/enrollments/{id}`, `results` và `submission-summary`.
- **Archive Support (`ApplicationTrackingContracts.Entry`, `ApplicationTrackingDao`):**
  - Bổ sung `String jobAvailability` (`AVAILABLE | SUSPENDED | ARCHIVED`, giữ đủ constructor tương thích 9/19/21/26 tham số). Job `ARCHIVED` ẩn khỏi catalog công khai nhưng giữ nguyên `/v2/me/applications` và `/submission-summary` cho ứng viên; `DELETE` khi đã có ứng viên giữ `409 CONFLICT`.

---

## 3. File thay đổi

| Loại | Đường dẫn | Tóm tắt thay đổi |
|---|---|---|
| Added | `backend/src/main/resources/db/migration/V54__ai_usage_enterprise_metering_and_wave6.sql` | Migration append-only Wave 6 (`ai_feature_usage_log` metering columns/index & `evaluation_details_json`) |
| Modified | `backend/src/main/java/edu/hcmute/careersim/common/ai/` (`AiRegionUsageRecord.java`, `AiProviderHttpClient.java`) | Bổ sung token/cost/enterprise/provenance fields & `generateCompletion` |
| Modified | `backend/src/main/java/edu/hcmute/careersim/guidance/agent/` (`AdminAiRegionContracts.java`, `AdminAiFeatureRegionDao.java`, `AdminAiFeatureRegionServiceImpl.java`) | Ghi log metering & endpoint `enterpriseUsage` trên `/v2/admin/ai-regions` |
| Modified | `backend/src/main/java/edu/hcmute/careersim/simulation/service/ExperienceDraftGenerator.java`, `adapter/GeminiExperienceDraftGenerator.java`, `service/impl/ScenarioAuthoringServiceImpl.java` | Overload `generate(req, enterpriseId)` & ghi token/cost/provenance |
| Modified | `backend/src/main/java/edu/hcmute/careersim/simulation/dto/ApplicationEvaluationContracts.java`, `dao/ApplicationEvaluationDao.java`, `adapter/ApplicationEvaluationAiAdapter.java`, `service/impl/ApplicationEvaluationServiceImpl.java` | 4-factor ATS, sentence rubric, quiz classifier, cache self-healing & bulk safe-skip |
| Modified | `backend/src/main/java/edu/hcmute/careersim/simulation/dto/ScenarioContracts.java`, `dto/ApplicationTrackingContracts.java`, `dao/ScenarioAnalyticsDao.java`, `dao/ApplicationTrackingDao.java`, `dao/EnrollmentDao.java`, `service/EnrollmentService.java`, `service/impl/EnrollmentServiceImpl.java`, `controller/EnrollmentController.java` | `decisionAt`, `jobAvailability`, expired deadline `409`, `/enrollments/{id}/submission-summary`, `/me/activity` |
| Modified | `backend/src/main/java/edu/hcmute/careersim/system/migration/MigrationPreflightService.java` | Cập nhật head `54` (`V20–V54`) |
| Added / Modified | `Wave6GuardrailsAndMeteringIntegrationTest.java`, `ApplicationEvaluationAiAdapterTest.java`, `ApplicationEvaluationControllerTest.java`, `AdminAiFeatureRegionControllerTest.java`, `AgentExperienceUpgradeTest.java`, `Wave4RecruitmentV4IntegrationTest.java`, `Wave5AiRegionsAndCvInlineTest.java`, `AgentPlatformIntegrationTest.java` | Unit + MockMvc + PG17 E2E tests Wave 6 & đồng bộ regression |

---

## 4. AC đã đáp ứng

| AC trong `TASK-11` & `BOARD.md` | Trạng thái | Bằng chứng |
|---|---|---|
| Weighted 4-factor ATS + `cvMatchDetails` (`jdHighlights`, `cvHighlights`, không chấm 100% CV tag thô) | **PASS** | `ApplicationEvaluationAiAdapterTest#tokenAwareMatchingSupportsAiEngineerInternCompoundSkillsAndSynonyms`, `Wave6GuardrailsAndMeteringIntegrationTest` |
| Rubric câu cụ thể từng tiêu chí (`scoreOutOf10`, `rating`, `strengthNote`, `rubricWeightedScore`, `workExecutiveSummary`) + cache self-healing bảo toàn `hr_decision` | **PASS** | `ApplicationEvaluationAiAdapterTest#sentenceLevelRubricScorerSelectsDistinctQuotesAndHonestRatings`, `Wave6GuardrailsAndMeteringIntegrationTest` |
| Quiz `quizSummary` tách `quickFacts` vs `knowledgeTotal / knowledgePassed` | **PASS** | `ApplicationEvaluationAiAdapterTest#quizSummarySeparatesQuickFactsFromKnowledgeChecks`, `Wave6GuardrailsAndMeteringIntegrationTest` |
| `GET /v2/enrollments/{id}/submission-summary` & `GET /v2/me/activity` (`404` người khác, đọc được khi `ARCHIVED`) | **PASS** | `Wave6GuardrailsAndMeteringIntegrationTest` |
| Bulk safe-skip (`skipAlreadyDecided` mặc định `true`, `skippedCount`), `AnalyticsParticipant.decisionAt`, Expired deadline `409`, Archive `jobAvailability` & Delete `409` | **PASS** | `ApplicationEvaluationControllerTest`, `Wave6GuardrailsAndMeteringIntegrationTest`, `Wave4RecruitmentV4IntegrationTest` |
| `V54__ai_usage_enterprise_metering_and_wave6.sql` (`V1–V53` bất biến) + `enterpriseUsage` trong `GET /v2/admin/ai-regions` | **PASS** | `AdminAiFeatureRegionControllerTest`, `AgentExperienceUpgradeTest`, `Wave6GuardrailsAndMeteringIntegrationTest#v53ToV54UpgradeAddsMeteringAndEvaluationDetailsColumnsIdempotently` |
| `cd backend; .\mvnw.cmd -o spotless:apply verify` & `docker compose config --quiet` | **PASS** | `Tests run: 679, Failures: 0, Errors: 0, Skipped: 7`; `spotless:check` 481 files clean |

---

## 5. Lệnh & bài test đã chạy

1. `cd backend; .\mvnw.cmd -o spotless:apply verify` → **Exit `0`** (`09:03 min`):
   - **Tổng kết Surefire:** `Tests run: 679, Failures: 0, Errors: 0, Skipped: 7`
   - `Wave6GuardrailsAndMeteringIntegrationTest`: `2/2` PASS (`0` skipped)
   - `Wave5AiRegionsAndCvInlineTest`: `2/2` PASS (`0` skipped)
   - `Wave4RecruitmentV4IntegrationTest`: `3/3` PASS (`0` skipped)
   - `ApplicationEvaluationAiAdapterTest`: `8/8` PASS (`0` skipped)
   - `ApplicationEvaluationControllerTest`: `5/5` PASS (`0` skipped)
   - `AdminAiFeatureRegionControllerTest`: `2/2` PASS (`0` skipped)
   - `AgentExperienceUpgradeTest`: `1/1` PASS (`0` skipped)
   - `LayerDependencyTest` (ArchUnit): `10/10` PASS (`0` skipped)
   - `spotless:check`: 481 Java files clean (`0` violations); `jacoco:report`: 629 classes analyzed.
2. `$env:JWT_SIGNING_KEY = "test-compose-config-only-placeholder-key-0001"; docker compose config --quiet` → **Exit `0`**.

---

## 6. Kết quả & Evidence
- **679/679** bài test khả dụng pass (**0 failures, 0 errors**). **7 tests skipped** là các test `@EnabledIf` tùy biến môi trường/API ngoài có sẵn từ trước (`LocalCareerQuizBootstrapTest`: 2, `StudentAgentIntegrationTest`: 1, `GeminiEmbeddingProviderTest`: 1, `GeminiSynGuidanceLiveTest`: 2, `OpenAiSynGuidanceLiveTest`: 1).
- Toàn bộ API contracts Wave 6 khớp Jackson `fail-on-unknown-properties: true` và vượt qua PG17 Testcontainers thật.

---

## 7. Phần chưa chạy (nếu có)
- **Browser E2E qua UI Wave 6 (`TASK-12`):** UI thuộc phạm vi DEV2 (`dev2_initialization_ready`); việc kiểm thử tích hợp FE–BE trên trình duyệt thật sẽ do Coordinator / DEV1–DEV2 cross-review thực hiện khi ghép cặp.
- **External live internet LLM (`GEMINI`/`OPENAI`/`GROQ` thật):** Đã kiểm chứng HTTP `POST /v1/chat/completions` với header `Authorization` và `usage` JSON thật qua `com.sun.net.httpserver.HttpServer` nội bộ; chưa gọi tới key thương mại ngoài internet.

---

## 8. Known issues / Rủi ro
- **Ghi chú tương thích trong `AgentPlatformIntegrationTest#realProductionGatewayKbBuilderAssignmentAndIsolatedBackupRestore`:** `frontend/nginx.conf` dòng 26 (từ Wave 5) cấu hình `proxy_pass http://backend:8080;` (không có `/` cuối), nên đoạn `.replace("http://backend:8080/", ...)` cũ trong `AgentPlatformIntegrationTest.java:2565` không replace dòng 26 khiến nginx Testcontainers thoát lỗi host lookup `backend`. Đã chỉnh thành `.replace("http://backend:8080", "http://host.testcontainers.internal:" + port)` để `verify` toàn repo xanh sạch mà vẫn giữ nguyên `frontend/**`.
- **Worktree `.env`:** `docker compose config --quiet` không có tham số mặc định trong worktree chưa chạy `Initialize-LocalEnvironment.ps1` sẽ yêu cầu biến `JWT_SIGNING_KEY` (đã xác nhận cú pháp hợp lệ với placeholder key).

---

## 9. Ảnh hưởng module liên quan
- `common.ai`, `simulation` (`dto`, `dao`, `adapter`, `service`, `controller`), `guidance.agent` (`AdminAiRegion*`), `system.migration`, Flyway `V54`. Tất cả DTO/service constructor cũ được bảo toàn tương thích ngược.

---

## 10. Đề xuất tiếp theo
- DEV2 thực hiện cross-review nhánh `jobvibe_dev1_initialization` (`TASK-11`) đối chiếu JSON contracts với `TASK-12`; Coordinator tổng hợp và chạy full Browser QA vòng Wave 6 sau khi merge cả hai nhánh.
