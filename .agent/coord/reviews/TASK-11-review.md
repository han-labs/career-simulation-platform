# Peer Cross-Review Report — TASK-11 (Wave 6 Backend)

- **Reviewer:** DEV2 (Hydrogen XHigh)
- **Target Branch & Commit:** `jobvibe_dev1_initialization` @ `44055a7cbfd23c51656055b3da400dcb2f41a2f2` (diff against `ed771af`)
- **Reference Baseline:** `.agent/coord/tasks/TASK-11-backend-ai-ats-rubric-guards-archive.md`, `.agent/coord/BOARD.md`, và `TASK-12@516fd653`
- **Review Method:** Independent static diff audit (`git diff ed771af..44055a7c`, `git show 44055a7c:...`), đối chiếu từng trường DTO dưới Jackson `fail-on-unknown-properties: true` với code FE `TASK-12`, và kiểm tra logic SQL/bảo mật/migration/tests. (DEV2 không sửa `backend/**` và không chạy lại `.\mvnw.cmd verify` trong phiên FE review; số liệu test BE được ghi nhận theo báo cáo tại `44055a7c:.agent/coord/handoffs/TASK-11-dev1.md` và mã test `Wave6GuardrailsAndMeteringIntegrationTest`, `ApplicationEvaluationAiAdapterTest`.)

## Verdict: **APPROVE**

- **P0 (Blocker):** `0`
- **P1 (Major):** `0`
- **P2 (Minor / Observation):** `2` (không chặn merge; ghi nhận để đồng bộ hoặc cải thiện nhẹ về sau)

---

## 1. Kiểm tra Phạm vi & Migration Integrity
- **Scope Ownership:** Chỉ sửa/tạo 29 file trong `backend/**` + `.agent/coord/handoffs/TASK-11-dev1.md`; `0` thay đổi trong `frontend/**`.
- **Flyway `V1–V53`:** Nguyên vẹn tuyệt đối (`git diff` trong `db/migration/` chỉ có 1 file mới `V54__ai_usage_enterprise_metering_and_wave6.sql`).
- **`V54` Schema & Preflight:**
  - `ALTER TABLE public.ai_feature_usage_log` bổ sung `enterprise_id BIGINT REFERENCES public.enterprise(id)`, `prompt_tokens`, `completion_tokens`, `estimated_cost_usd NUMERIC(12,6)`, `provenance VARCHAR(32) NOT NULL DEFAULT 'FALLBACK'`, index `(enterprise_id, created_at DESC)` — an toàn, idempotent với `IF NOT EXISTS`.
  - `ALTER TABLE public.application_ai_evaluation` bổ sung `evaluation_details_json JSONB`.
  - `MigrationPreflightService.java` và `AgentExperienceUpgradeTest.java` đã đồng bộ expected head `54`.

---

## 2. Đối chiếu Contract JSON BE ↔ FE (`TASK-12@516fd653`)

| Endpoint / DTO | Các trường BE (`44055a7c`) | FE Consumer (`516fd653`) | Trạng thái |
|---|---|---|---|
| `ApplicationEvaluation.cvMatchDetails` | `overallScore`, `requiredSkillsScore`, `secondaryToolsScore`, `roleAlignmentScore`, `evidenceDepthScore`, `matchedKeywords`, `partialKeywords`, `missingKeywords`, `jdHighlights` (`text`, `matchedTerms`), `cvHighlights`, `methodologyNote` | `CvJdCompareModal.jsx`, `EvidenceEvaluationDrawer.jsx` | **PASS (100% match)** |
| `ApplicationEvaluation` Rubric & Summary | `rubricWeightedScore`, `workExecutiveSummary`, `rubricAssessment[]` (`criterionName`, `weightPercent`, `scoreOutOf10`, `rating` `STRONG\|ADEQUATE\|PARTIAL\|MISSING`, `evidenceQuote`, `strengthNote`, `gapNote`) | `EvidenceEvaluationDrawer.jsx` | **PASS (100% match)** |
| `ApplicationEvaluation.quizSummary` | `quickFacts[]` (`label`, `value`), `knowledgeTotal`, `knowledgePassed`, `knowledgeNotes[]` (`question`, `selectedAnswer`, `verdict`, `note`), `summary` | `EvidenceEvaluationDrawer.jsx` | **PASS (100% match)** |
| `GET /v2/enrollments/{id}/submission-summary` (`SubmissionSummary`) | `enrollmentId`, `jobTitle`, `jobSlug`, `companyName`, `status`, `attemptNumber`, `submittedAt`, `cvFileName`, `tasks[]` (`position`, `taskTitle`, `taskType`, `deliverables[]` `name`/`format`/`contentText`/`contentUrl`/`fileName`, `quizAnswers[]` `question`/`answer`) | `SubmissionSummaryModal.jsx` | **PASS (100% match)** |
| `POST /v2/enterprise/applications/bulk-decision` | `BulkDecisionRequest.skipAlreadyDecided` (mặc định `true` khi `null`), `BulkDecisionResponse.skippedCount`, item status `SKIPPED_ALREADY_DECIDED` / `SKIPPED` | `DecisionEmailDialog.jsx` | **PASS (100% match)** |
| `ScenarioContracts.AnalyticsParticipant.decisionAt` | `Instant decisionAt` (ưu tiên `feedback_sent_at`, `rev.latest_stage_at`, `eval.updated_at` khi đã quyết định) | `DecisionEmailDialog.jsx` (Single reversal soft guard) | **PASS (100% match)** |
| `ApplicationTrackingContracts.Entry.jobAvailability` | `String jobAvailability` (`AVAILABLE \| SUSPENDED \| ARCHIVED`) | `Applications.jsx` | **PASS (100% match)** |
| `AdminAiRegionContracts.RegionListResponse.enterpriseUsage` | `enterpriseId`, `enterpriseName`, `regionKey`, `totalRequests`, `aiRequests`, `fallbackRequests`, `totalTokens`, `estimatedCostUsd` | `AgentUsagePage.jsx` | **PASS (100% match)** |
| `GET /v2/me/activity` (`StudentActivityResponse`) | `summary` (`OwnActivity`), `items` (`List<StudentActivityEntry>`) | Hiện FE `CoreDashboardPage.jsx` (`Activity` tab) đọc `/v2/guidance/dashboard`; chưa có FE component gọi `/v2/me/activity` và `EnrollmentService.activity(long)` vẫn giữ nguyên kiểu trả `OwnActivity` cho `StudentEvidenceTools`. | **PASS (Không xung đột)** |

---

## 3. Đánh giá Chất lượng Thuật toán AI, Guardrails & Bảo mật
1. **Weighted 4-Factor ATS (`ApplicationEvaluationAiAdapter.computeCvMatchDetails`):**
   - Trọng số 50/15/20/15%, hỗ trợ tách kỹ năng ghép (`&` / `and`), phân biệt matched vs partial (`partialKeywords`), bảng từ đồng nghĩa và word-boundary, cộng bước đo evidence depth (`EVIDENCE_ACTION_VERBS` + `METRIC_SIGNAL_PATTERN`) giúp CV chỉ nhồi keyword không còn tự động đạt 100%.
   - Loại PII (`stripPii`) trước khi đưa vào `cvHighlights` và fallback.
2. **Rubric & Quiz Evaluation + Cache Self-Healing:**
   - Chọn câu trích dẫn `evidenceQuote` riêng cho từng tiêu chí theo điểm tương đồng và tránh lặp câu giữa các tiêu chí; chuẩn hóa `scoreOutOf10` + `rating` (`STRONG`/`ADEQUATE`/`PARTIAL`/`MISSING`) + `strengthNote` + `gapNote`.
   - Quiz tự tách logistics `quickFacts` khỏi `knowledgeNotes` (`knowledgePassed/knowledgeTotal`).
   - `ApplicationEvaluationServiceImpl.needsRefresh` tự nạp lại bản ghi cũ thiếu `cvMatchDetails`/`rubricWeightedScore`/`quizSummary`, trong khi SQL `ON CONFLICT ... DO UPDATE` trong `ApplicationEvaluationDao.upsert` bảo toàn `hr_decision` (`<> 'PENDING'`), `feedback_draft`, `feedback_sent_at`, và `email_delivery_*`.
3. **Expired Deadline, Archive & Access Control:**
   - `EnrollmentServiceImpl.isDeadlineExpired` chặn cả `enroll` (`resubmit=true` lẫn mới) và `submitCvOnly` với HTTP `409 CONFLICT` theo ngày lịch `Asia/Ho_Chi_Minh` (xử lý tốt ranh giới `utcHour >= 22`), nhưng vẫn giữ nguyên khả năng xem `/results`, `/submission-summary` cho hồ sơ cũ.
   - `EnrollmentController.submissionSummary` khóa `ActorAccess.requireRole(..., "STUDENT")` và `EnrollmentDao` ràng buộc `WHERE e.id = ? AND e.student_id = ?`, trả `404` nếu khác user hoặc job bị `SUSPENDED`, cho phép đọc khi job `ARCHIVED`.
   - `ScenarioAuthoringServiceImpl.availability` cho phép chuyển `AVAILABLE` / `ARCHIVED` / `SUSPENDED` cho enterprise sở hữu; `DELETE` vẫn chặn `409` khi có ứng viên.
4. **Enterprise AI Metering (`AiProviderHttpClient` & `AdminAiFeatureRegionDao`):**
   - Bóc tách token thực từ Gemini (`usageMetadata`) / OpenAI / Groq (`usage`) kèm fallback ước lượng và tính `estimatedCostUsd`; query `aggregateEnterpriseUsage` truyền `enterprise_id` parameterized, gom đúng tổng request, `ai_requests`, `fallback_requests`, `total_tokens`, `estimated_cost_usd`.

---

## 4. Findings Mức P2 (Minor / Non-blocking)
- **[P2-1] `SubmissionSummary.jobTitle` ưu tiên `v.title` thay vì `targetRole`:**
  - *Vị trí:* `EnrollmentDao.java` trong `submissionSummary(...)` (`v.title AS job_title`).
  - *Chi tiết:* Khi HR tạo tin từ Job Wizard mà `targetRole` (ví dụ `"Backend Java Engineer"`) khác tên bài trải nghiệm `v.title` (`"Backend Webhook Experience"`), modal tóm tắt bài nộp sẽ hiện `v.title` thay vì tên vị trí tuyển dụng. Không ảnh hưởng hoạt động hay schema JSON, có thể ưu tiên `COALESCE(NULLIF(v.metadata_json->>'targetRole', ''), v.title)` ở đợt polish sau nếu muốn đồng nhất với `JobDetailView`.
- **[P2-2] FE `CoreDashboardPage.jsx` đang tiêu thụ `/v2/guidance/dashboard` thay vì `/v2/me/activity`:**
  - *Vị trí:* `EnrollmentController.java:136` (`GET /v2/me/activity`) vs `frontend/src/features/guidance/pages/CoreDashboardPage.jsx`.
  - *Chi tiết:* Endpoint mới `/v2/me/activity` (`StudentActivityResponse`) được thiết kế đúng chuẩn và có test integration đầy đủ trong `Wave6GuardrailsAndMeteringIntegrationTest`; `CoreDashboardPage.jsx` giữ nguyên `/v2/guidance/dashboard` nên không gây mismatch. Nếu sau này chuẩn hóa Student Activity sang `/v2/me/activity`, contract hiện tại đã sẵn sàng.

---

## 5. Kết luận
Toàn bộ diff `TASK-11@44055a7cbfd23c51656055b3da400dcb2f41a2f2` sạch sẽ, tuân thủ kiến trúc modular monolith, khóa chặt phân quyền STUDENT/ENTERPRISE/ADMIN, bất biến `V1–V53`, bổ sung `V54` chuẩn mực và khớp 100% contract JSON với `TASK-12@516fd653`. Đề xuất **APPROVE** để merge cùng `TASK-12` và chạy smoke E2E FE–BE hợp nhất.
