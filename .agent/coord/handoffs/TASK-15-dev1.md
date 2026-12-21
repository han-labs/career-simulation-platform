# BÁO CÁO BÀN GIAO — TASK-15 (DEV1)

## 1. Task ID & Trạng thái
- **Task ID:** `TASK-15` (Wave 8 Round 1 — Backend Pre-Defense Hardening)
- **Owner:** DEV1 (`b4db6a6c-7e11-4023-9db3-a55516af2c07`, branch `jobvibe_dev1_initialization`)
- **Commit code:** `379426c` (`feat(backend): harden email delivery, Jobi 4-stage ReAct gate, voice STT, AI usage metrics, and deliverable inspection (TASK-15)`)
- **Trạng thái:** `READY FOR REVIEW (UNIT/MVC/ARCH/SPOTLESS PASS — TESTCONTAINERS INTEGRATION SUITE & DOCKER COMPOSE INTERPOLATION BLOCKED ON LOCAL HOST)`

---

## 2. Nội dung đã làm

1. **Workstream 1 — Real Email Delivery Fix (`simulation` + `enterprise`):**
   - `ApplicationEvaluationServiceImpl.saveFeedback(...)`: khi `request.sendEmail()` là `true`, gọi thực tế `emailDispatch.dispatchDecisionEmail(...)` (`INVITE` cho `SHORTLISTED`, `REJECT` cho `NOT_SUITABLE`, hoặc custom subject/body trung tính khi quyết định là `PENDING`), chỉ set `feedbackSentAt = Instant.now()` khi `emailDeliveryStatus` là `"SENT"`, giữ `feedbackSentAt = null` và lưu `emailDeliveryError` nếu `"FAILED"`.
   - `EnterpriseEmailSender.java` & `EnterpriseEmailServiceImpl.java`: tăng `TIMEOUT_MS` từ `5000` lên `10000` (10s) cho cả SMTP và Resend HTTP client; tự động strip toàn bộ whitespace (`replaceAll("\\s+", "")`) khi lưu mật khẩu SMTP trong `updateConfig(...)` và khi gửi SMTP qua `normalizeSmtpPassword(...)` (hỗ trợ paste Gmail 16-char App Password dạng `abcd efgh ijkl mnop`); cấu hình `mail.smtp.ssl.protocols = "TLSv1.2 TLSv1.3"` trong `buildSmtpProperties(...)` khi bật `smtpTls` hoặc port `587`/`465`.

2. **Workstream 2 — Jobi Agent 4-Stage Bounded ReAct Engine & HTTP Transport Hardening (`guidance.agent` + `simulation.dao`):**
   - **Stage 1 (`AgentIntentRouter`):** domain router thuần (EN/VI không dấu & có dấu, case-insensitive) phân loại `PERSONAL_APPLICATIONS`, `PERSONAL_PROFILE`, `PERSONAL_ASSESSMENTS`, `JOB_RECOMMENDATIONS`, `SIMULATION_EVIDENCE`, `GENERAL`; hàm `requiresLiveTool(query, enabledTools)` kiểm tra tool tương ứng trong allowlist của agent (có fallback từ `PERSONAL_PROFILE` -> `simulation.myEvidence` nếu `profile.me` tắt).
   - **Stage 2 (Live-Freshness Gate trong `StudentAgentServiceImpl`):** mở rộng `reconsiderWithoutEvidence(...)` bên cạnh nhánh `INSUFFICIENT_EVIDENCE` (`EVIDENCE_RECONSIDERATION`) để khi vòng 0 (`calls == 0`, `kb.isEmpty() && domain.isEmpty()`) mà model trả `ANSWER` sớm cho câu hỏi live-data khớp `liveToolHint`, ép **1 vòng `LIVE_FRESHNESS_RECONSIDERATION`** chèn chỉ dẫn gọi tool read-only tương ứng (`freshnessToolHint`), không kích hoạt lại lần 2 và không chạm `REFUSED` hay chào hỏi chung.
   - **Stage 3 (Newest-First Data & Bounded Context):** thêm `EnrollmentDao.listRecent(owner, limit)` (`ORDER BY COALESCE(e.completed_at, e.started_at, e.enrolled_at) DESC, e.id DESC LIMIT ?`) và wire qua `EnrollmentService` -> `StudentEvidenceTools` (giữ nguyên cursor pagination `list(owner, after, limit)`). Trong `simulation.myEvidence` không truyền `scope`, luôn prepend `AP:recent` (top 6 applications mới nhất từ `applications`), dùng `enrollments.listRecent(owner, 5)` (fallback `list(owner, 0, 5)` cho mock cũ), ưu tiên `EN:`/`QR:` trước `SE:`, và nâng ngưỡng `boundEvidence` lên `12_000` ký tự.
   - **Stage 4 (Pinned Config Version Awareness):** thêm `Integer latestPublishedVersion` và `boolean newerConfigAvailable` vào `StudentAgentContracts.Session` (giữ constructor 13 tham số cũ); `AgentSessionDao.SELECT` join `a.published_configuration_id` và tính sẵn trong cả `list(...)` và `get(...)`, đồng thời nhận diện provider `'groq'`.
   - **HTTP Transport Hardening:** ép `HttpClient.Version.HTTP_1_1`, `connectTimeout = 10s`, và mặc định header `User-Agent: JobVibe-AI/1.0` trong `SynHttpRequests` và `AiProviderHttpClient.buildRestClient(...)`; `NativeAgentModelProvider` gửi `max_tokens` khi provider là `groq` (giữ `max_completion_tokens` cho `openai`) và gửi `User-Agent: JobVibe-AI/1.0`.

3. **Workstream 3 — Voice STT End-to-End & TTS Telemetry (`guidance.agent`):**
   - `JobiVoiceServiceImpl.validateAndReadAudio(...)`: hỗ trợ `audio/webm`, `video/webm` (chuẩn hóa thành `audio/webm` / `webm`), `audio/mp4`, `audio/m4a`, `audio/x-m4a`, `audio/ogg`, `audio/wav`, `audio/x-wav`, `audio/wave`, `audio/mpeg`, `audio/mp3` kèm kiểm tra magic bytes (WebM `1A 45 DF A3`, MP4 `ftyp` ở offset `4` hoặc `8`, Ogg `OggS`, WAV `RIFF`+`WAVE`, MP3 `ID3` hoặc sync `0xFF 0xE0`) với thông báo lỗi rõ ràng.
   - `VoiceConnectionController` + `JobiVoiceService`: thêm `POST /v2/admin/jobi-voice/transcribe` (`ADMINISTRATOR`, `multipart/form-data`, `Cache-Control: no-store`), nhận `audio` + optional `provider`, `model`, `apiKey` (test override hoặc dùng active saved connection khi xem Admin Preview).
   - `JobiVoiceServiceImpl.synthesizeStudentTts(...)`: ghi `AiRegionUsageRecord` cho region `JOBI_VOICE` (`SUCCEEDED`/`FAILED`).

4. **Workstream 4 — AI Usage Dashboard Upgrade (`guidance.agent`):**
   - `AdminAiRegionContracts`: thêm `long totalTokens` và `BigDecimal estimatedCostUsd` vào `RegionSummary` (giữ constructor 17 tham số); thêm `GlobalRegionSummary(totalRequests, succeeded, fallback, failed, avgLatencyMs, totalTokens, estimatedCostUsd)` và trường `summary` trong `RegionListResponse` (giữ constructor 2 và 3 tham số).
   - `AdminAiFeatureRegionDao` & `AdminAiFeatureRegionServiceImpl`: cập nhật `RegionStats` (giữ overload 6 tham số) và `aggregateStats(...)` để cộng gộp tokens & chi phí từ `ai_feature_usage_log` (`prompt_tokens + completion_tokens`, `estimated_cost_usd`) và `agent_execution` (`input_tokens + output_tokens`, `estimated_cost`); tính `GlobalRegionSummary` (trung bình latency theo trọng số request); thêm filter `@RequestParam(required = false) String outcome` vào `GET /v2/admin/ai-regions/{regionKey}/logs` (`ALL`/null/blank = không lọc; outcome ngoài `ALLOWED_OUTCOMES` trả `DOMAIN_VALIDATION`, controller giữ gọi overload 3 tham số khi không truyền `outcome` để tương thích mock hiện hữu).

5. **Workstream 5 — Non-Text Deliverable Evaluation Lite (`simulation`):**
   - `ApplicationEvaluationContracts.DeliverableEvidence`: thêm trường `String inspectionStatus` (giữ constructor 7 tham số).
   - `ApplicationEvaluationServiceImpl.enrichWorkSample(...)`: đọc nội dung file đính kèm qua `fileAssets.readAssociated(...)`: file text/code (`text/*`, JSON/XML/YAML/SQL hoặc `.txt,.md,.py,.java,.js,.ts,.jsx,.tsx,.sql,.json,.csv,.yml,.yaml,.xml,.html,.css,.sh,.go,.rs,.kt,.c,.cpp,.h`) và PDF text qua PDFBox (`Loader.loadPDF` + `PDFTextStripper`) được làm sạch control chars, giới hạn `6_000` ký tự và gắn `EXTRACTED_TEXT` vào `workSampleText` + `originalWorkSample`; PDF scan không có text hoặc file nhị phân (`.png`, `.zip`, ...) gắn `BINARY_MANUAL_REVIEW` kèm note hướng dẫn HR kiểm tra thủ công; `URL` -> `URL_REFERENCE`, text inline -> `TEXT_INLINE`.
   - `ApplicationEvaluationAiAdapter.draftFeedback(...)`: giữ overload 2 tham số và thêm overload 3 tham số nhận `ApplicationEvaluation`, trích xuất điểm mạnh (`scoreOutOf10 >= 7` / `STRONG` / `ADEQUATE`), điểm cần cải thiện (`scoreOutOf10 <= 6` / `PARTIAL` / `MISSING` / `gapNote`) và `workTakeaway` vào thư draft cho cả `SHORTLISTED` và `NOT_SUITABLE`.

6. **Workstream 6 — Closed-Book Integrity Verification (`simulation`):**
   - Đã audit luồng `EnrollmentController` -> `EnrollmentServiceImpl.recordIntegrityEvent` -> `EnrollmentDao.recordIntegrityEvent` (`ON CONFLICT (enrollment_id, request_id) DO NOTHING`, giữ 200 dòng) -> `ScenarioAnalyticsDao.integrityEvents` (`NOT v.research_allowed`) xác nhận hỗ trợ đầy đủ `TAB_HIDDEN` (bao gồm sự kiện `window.blur` từ frontend map sang) và `FULLSCREEN_EXIT` mà **không cần DB migration**; bổ sung unit test xác minh rule phân quyền và restricted-version.

---

## 3. File thay đổi (Commit `379426c`)
- **Backend Main Modified (23 files):**
  - `backend/src/main/java/edu/hcmute/careersim/common/ai/AiProviderHttpClient.java`
  - `backend/src/main/java/edu/hcmute/careersim/enterprise/service/impl/EnterpriseEmailSender.java`
  - `backend/src/main/java/edu/hcmute/careersim/enterprise/service/impl/EnterpriseEmailServiceImpl.java`
  - `backend/src/main/java/edu/hcmute/careersim/guidance/agent/controller/AdminAiFeatureRegionController.java`
  - `backend/src/main/java/edu/hcmute/careersim/guidance/agent/controller/VoiceConnectionController.java`
  - `backend/src/main/java/edu/hcmute/careersim/guidance/agent/dao/AdminAiFeatureRegionDao.java`
  - `backend/src/main/java/edu/hcmute/careersim/guidance/agent/dao/AgentSessionDao.java`
  - `backend/src/main/java/edu/hcmute/careersim/guidance/agent/dto/AdminAiRegionContracts.java`
  - `backend/src/main/java/edu/hcmute/careersim/guidance/agent/dto/StudentAgentContracts.java`
  - `backend/src/main/java/edu/hcmute/careersim/guidance/agent/infrastructure/NativeAgentModelProvider.java`
  - `backend/src/main/java/edu/hcmute/careersim/guidance/agent/service/AdminAiFeatureRegionService.java`
  - `backend/src/main/java/edu/hcmute/careersim/guidance/agent/service/JobiVoiceService.java`
  - `backend/src/main/java/edu/hcmute/careersim/guidance/agent/service/StudentEvidenceTools.java`
  - `backend/src/main/java/edu/hcmute/careersim/guidance/agent/service/impl/AdminAiFeatureRegionServiceImpl.java`
  - `backend/src/main/java/edu/hcmute/careersim/guidance/agent/service/impl/JobiVoiceServiceImpl.java`
  - `backend/src/main/java/edu/hcmute/careersim/guidance/agent/service/impl/StudentAgentServiceImpl.java`
  - `backend/src/main/java/edu/hcmute/careersim/guidance/infrastructure/SynHttpRequests.java`
  - `backend/src/main/java/edu/hcmute/careersim/simulation/adapter/ApplicationEvaluationAiAdapter.java`
  - `backend/src/main/java/edu/hcmute/careersim/simulation/dao/EnrollmentDao.java`
  - `backend/src/main/java/edu/hcmute/careersim/simulation/dto/ApplicationEvaluationContracts.java`
  - `backend/src/main/java/edu/hcmute/careersim/simulation/service/EnrollmentService.java`
  - `backend/src/main/java/edu/hcmute/careersim/simulation/service/impl/ApplicationEvaluationServiceImpl.java`
  - `backend/src/main/java/edu/hcmute/careersim/simulation/service/impl/EnrollmentServiceImpl.java`
- **Backend Main Added (1 file):**
  - `backend/src/main/java/edu/hcmute/careersim/guidance/agent/domain/AgentIntentRouter.java`
- **Backend Tests Modified (8 files):**
  - `backend/src/test/java/edu/hcmute/careersim/enterprise/service/impl/EnterpriseEmailSenderAndCipherTest.java`
  - `backend/src/test/java/edu/hcmute/careersim/guidance/agent/BoundedNativeExecutionTest.java`
  - `backend/src/test/java/edu/hcmute/careersim/guidance/agent/JobiVoiceServiceTest.java`
  - `backend/src/test/java/edu/hcmute/careersim/guidance/agent/NativeAgentModelProviderTest.java`
  - `backend/src/test/java/edu/hcmute/careersim/guidance/agent/StudentEvidenceToolsTest.java`
  - `backend/src/test/java/edu/hcmute/careersim/guidance/agent/controller/AdminAiFeatureRegionControllerTest.java`
  - `backend/src/test/java/edu/hcmute/careersim/guidance/agent/controller/JobiVoiceControllerTest.java`
  - `backend/src/test/java/edu/hcmute/careersim/simulation/adapter/ApplicationEvaluationAiAdapterTest.java`
- **Backend Tests Added (4 files):**
  - `backend/src/test/java/edu/hcmute/careersim/guidance/agent/AgentIntentRouterTest.java`
  - `backend/src/test/java/edu/hcmute/careersim/guidance/agent/service/impl/AdminAiFeatureRegionServiceImplTest.java`
  - `backend/src/test/java/edu/hcmute/careersim/simulation/service/impl/ApplicationEvaluationServiceImplTest.java`
  - `backend/src/test/java/edu/hcmute/careersim/simulation/service/impl/EnrollmentServiceIntegrityTest.java`
- **Ownership compliance:** Zero chạm `frontend/**`, zero sửa/thêm Flyway migrations (`V1–V55` giữ nguyên 100%).

---

## 4. AC đã đáp ứng
- WS1 Email delivery (`saveFeedback` dispatch `SENT`/`FAILED`, timeout 10s, strip space Gmail App Password, TLSv1.2/1.3): `PASS` (unit/mock tests).
- WS2 Jobi 4-stage ReAct engine (`AgentIntentRouter`, Live-Freshness Gate, `listRecent` + `AP:recent`/`12k` cap, `latestPublishedVersion`/`newerConfigAvailable`, HTTP/1.1 + `User-Agent` + Groq `max_tokens`): `PASS` (unit/HTTP mock tests; SQL DAO Testcontainers `BLOCKED` do Docker service dừng).
- WS3 Voice STT (`video/webm`, Ogg/WAV/MP3 magic bytes, `POST /v2/admin/jobi-voice/transcribe`, TTS usage telemetry): `PASS` (unit/WebMvcTest).
- WS4 AI Usage Dashboard (`RegionSummary` & `RegionStats` tokens/cost, `GlobalRegionSummary`, `?outcome=` filter): `PASS` (unit/WebMvcTest; SQL DAO Testcontainers `BLOCKED` do Docker service dừng).
- WS5 Deliverable Evaluation Lite (`inspectionStatus`, text/code & PDFBox extraction 6k cap, binary manual review note, enriched `draftFeedback`): `PASS` (unit tests).
- WS6 Closed-Book Integrity Audit (`TAB_HIDDEN` & `FULLSCREEN_EXIT` cho restricted simulation): `PASS` (service unit tests + code audit; E2E PG17 `CorePackageAIntegrationTest` `BLOCKED` do Docker service dừng).

---

## 5. Lệnh & bài test đã chạy
1. `.\scripts\Check-NoSecrets.ps1` (repo root)
2. `cd backend; .\mvnw.cmd -o spotless:apply spotless:check test "-Dtest=EnterpriseEmailSenderAndCipherTest,AgentIntentRouterTest,BoundedNativeExecutionTest,NativeAgentModelProviderTest,StudentEvidenceToolsTest,Wave7AgentOverhaulUnitTest,JobiVoiceServiceTest,JobiVoiceControllerTest,ProviderVoiceTranscriberTest,AdminAiFeatureRegionControllerTest,AdminAiFeatureRegionServiceImplTest,ApplicationEvaluationAiAdapterTest,ApplicationEvaluationControllerTest,ApplicationEvaluationServiceImplTest,EnrollmentServiceIntegrityTest"`
3. `cd backend; .\mvnw.cmd -o spotless:check test "-Dtest=!*IntegrationTest,!*UpgradeTest,!*CvInlineTest,!AgentUsageDashboardTest,!AuthenticationContractTest,!AgentExperienceUpgradeTest,!CareerSimulationApplicationTests,!LocalCareerQuizBootstrapTest"` (chạy **sau bản sửa code cuối cùng**)
4. `Get-Service com.docker.service | Select-Object Name,Status; docker info --format '{{.ServerVersion}}'`
5. `docker compose config --quiet`

---

## 6. Kết quả & Evidence
- `Check-NoSecrets.ps1`: **PASS** (`exit 0`, zero secrets or `.env` across 1313 files).
- Spotless Google Java Format (`spotless:check`): **PASS** (`501` files clean, exit 0).
- Targeted Suite (15 test classes, WS1–WS6): **PASS** (`Tests run: 104, Failures: 0, Errors: 0, Skipped: 0`).
- Full Non-Docker Backend Test Suite (`task-4209`, chạy sau bản edit code cuối cùng): **PASS** (`Tests run: 500, Failures: 0, Errors: 0, Skipped: 4`; trong đó 4 skipped là test có sẵn cần live API key ngoài: `GeminiEmbeddingProviderTest` 1, `GeminiSynGuidanceLiveTest` 2, `OpenAiSynGuidanceLiveTest` 1; `LayerDependencyTest` 10/10 PASS; `MigrationInventoryTest` 1/1 PASS).
- Browser User-Test: `NOT_RUN` (TASK-15 chỉ phạm vi `backend/**`; sẽ kiểm thử tích hợp E2E sau khi ghép UI `TASK-16` của DEV2).

---

## 7. Phần chưa chạy (nếu có)
- **BLOCKED (`com.docker.service` trạng thái `Stopped`, pipe `//./pipe/dockerDesktopLinuxEngine` không tồn tại trên máy):**
  - `.\mvnw.cmd verify` và toàn bộ 28 test classes `@SpringBootTest` / Testcontainers PostgreSQL 17 (`*IntegrationTest`, `*UpgradeTest`, `*CvInlineTest`, `AgentUsageDashboardTest`, `AuthenticationContractTest`, `AgentExperienceUpgradeTest`, `CareerSimulationApplicationTests`, `LocalCareerQuizBootstrapTest`).
  - `docker compose config --quiet`: exit `15` do worktree chưa có file `.env` cục bộ chứa `JWT_SIGNING_KEY`.

---

## 8. Known issues / Rủi ro
- Các truy vấn SQL vừa cập nhật (`AgentSessionDao.SELECT` join `published_configuration_id`, `EnrollmentDao.listRecent`, `AdminAiFeatureRegionDao.aggregateStats` / `logsForRegion` với filter `outcome`) đã được kiểm tra kỹ theo schema V1–V55 và unit test DAO/service, nhưng **chưa chạy qua Testcontainers PG17 thật** do `com.docker.service` chưa khởi động.
- Ở `JobiVoiceControllerTest`, mock test dùng `MockMultipartFile` và magic bytes WAV/WebM/MP3/Ogg tổng hợp; cần verify thêm luồng thu âm thực tế trên trình duyệt Chrome/Edge sau khi ghép với `TASK-16`.

---

## 9. Ảnh hưởng module liên quan
- Khớp hoàn toàn contract Frontend `TASK-16` của DEV2: `emailDeliveryStatus`/`emailDeliveryError`/`feedbackSentAt`, `latestPublishedVersion`/`newerConfigAvailable`, `POST /v2/admin/jobi-voice/transcribe`, `GET /v2/admin/ai-regions` (`summary` + `totalTokens`/`estimatedCostUsd`) & `GET /v2/admin/ai-regions/{regionKey}/logs?outcome=...`, `DeliverableEvidence.inspectionStatus`.
- Giữ toàn bộ overload constructor/method cũ ở contracts, service và DAO nên tương thích ngược hoàn toàn.

---

## 10. Đề xuất tiếp theo
1. DEV1 và DEV2 cross-review diff của nhau (`TASK-15` <-> `TASK-16`).
2. Sau khi hợp nhất nhánh DEV1 + DEV2 trên máy có Docker Desktop chạy (`com.docker.service Running`), chạy `cd backend; .\mvnw.cmd verify` để nghiệm thu toàn bộ Testcontainers PG17 + live backend/frontend E2E browser user-test.
