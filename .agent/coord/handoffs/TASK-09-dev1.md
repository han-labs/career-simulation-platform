# Handoff Report — TASK-09 (Wave 5 Backend: Inline PDF CV Preview, Token-Aware PDFBox CV–JD Match & Admin AI Functional Regions `V53`)

## 1. Task ID & Trạng thái
- **Task ID:** `TASK-09` (`[DISPATCH][WAVE-5][TASK-09]`, `TASK-09-backend-cv-inline-ai-regions.md`)
- **Owner:** DEV1 (`Hydrogen XHigh`, branch `jobvibe_dev1_initialization`, conversation `b4db6a6c-7e11-4023-9db3-a55516af2c07`)
- **Coordinator:** Neon High (`65251c69-3dfe-424e-b594-41455585e437`) — Wave 5 Contract Lock synced từ `jobvibe_refactor_plan@97b2fa1`
- **Trạng thái:** **`SELF_TESTED` / Ready for Coordinator Fast Review (`REVIEW_READY`)** (theo directive Wave 5 của PO bỏ peer cross-review để tiết kiệm quota)
- **Phạm vi tuân thủ:** CHỈ chỉnh sửa `backend/**` và `.agent/coord/handoffs/TASK-09-dev1.md`. Không đụng `frontend/**`, giữ nguyên tuyệt đối `V1–V52`, không chạy `docker compose down -v`, không chạm volume `careersimfresh`.

---

## 2. Nội dung đã làm

### 2.1 Inline PDF CV Streaming (`ProfileFileResponse`, `ApplicationEvaluationController`, `SharedSimulationController`, `CandidateProfileController`)
- Mở rộng `ProfileFileResponse.of(Download file, boolean inline)` (giữ nguyên `of(Download file)` mặc định `inline=false`):
  - Khi `inline=true` và `mimeType` là `application/pdf` (hoặc `image/png` / `image/jpeg`), trả `Content-Disposition: inline; filename*=...`, đúng `Content-Type` (`application/pdf` hoặc MIME ảnh), cùng `Cache-Control: no-store` và `X-Content-Type-Options: nosniff`.
  - Khi `inline=false` (mặc định), giữ nguyên hoàn toàn `Content-Disposition: attachment` + `application/octet-stream` cho tệp không phải ảnh.
- Bổ sung `@RequestParam(defaultValue = "false") boolean inline` trên `GET /v2/enterprise/applications/{enrollmentId}/cv`, `GET /v2/enterprise/submissions/{id}/cv` và `GET /v2/me/cvs/{id}/download`.

### 2.2 PDFBox Extraction, Token-Aware CV–JD Match, Cache Self-Healing & Work Sample Audit
- **`ApplicationEvaluationServiceImpl`:**
  - Bật `PDFTextStripper.setSortByPosition(true)`, chuẩn hóa Unicode `NFKC`, gộp khoảng trắng (`normalizeExtractedText`) và hỗ trợ bổ sung `candidateProfileSummary` khi PDF ít text (`< 40` ký tự) hoặc fallback khi PDF không đọc được; log cảnh báo rõ khi parse thất bại.
  - Tự phục hồi cache trong `getOrEvaluate(...)`: khi bản ghi `application_ai_evaluation` cũ có `cv_match_percent IS NULL` lúc `cvFileId != null`, thiếu `fitSignal`/`fitSummary`, hoặc `cv_match_percent = 0` trên `FALLBACK` trong khi kiểm tra tất định trên PDF trả `> 0`, tự tính lại và lưu mới.
- **`ApplicationEvaluationDao`:**
  - `upsert(...)` bảo toàn `hr_decision` đã chốt (`<> 'PENDING'`), `feedback_draft`, `feedback_sent_at`, `email_delivery_status` khi tự tính lại CV/AI pillars.
  - `loadEvidenceBundle(...)` gán `contentJson` vào `contentText` cho deliverable `PRACTICAL` định dạng `JSON` để `originalWorkSample` hiển thị đầy đủ dữ liệu gốc.
- **`ApplicationEvaluationAiAdapter`:**
  - Nâng cấp `containsSkillKeyword` & `resolveTargetSkills`: chuẩn hóa `NFKC`, tách kỹ năng ghép (`[&,|()]` và `/`), áp dụng stemmer có biên từ + bảng đồng nghĩa an toàn (`LLM & Prompting` ↔ `Prompt Engineering`, `RAG` ↔ `Retrieval-Augmented Generation`, `Evaluation` ↔ `Eval/Evals/Evaluate`, `FastAPI` ↔ `Fast API`, `Agentic Systems` ↔ `Multi-agent / Tool calling`, `Vector DB` ↔ `pgvector`, `Spring Boot`, `PostgreSQL` ↔ `Postgres`), bảo vệ từ ngắn 1–2 ký tự (`AI`, `Go`, `C#`) bằng word-boundary để tránh match nhầm (`email`, `good`).
  - Bổ sung bảo vệ khi chế độ `AI` trả `cvMatchPercent == 0` dù CV PDF đọc được khớp kỹ năng tất định `> 0`.

### 2.3 Flyway `V53`, ArchUnit-Clean `common.ai` SPI & Admin AI Functional Regions (`/v2/admin/ai-regions*`)
- **`V53__ai_feature_regions_and_wave5_polish.sql`:** Append-only tạo `public.ai_feature_region_config`, `public.ai_feature_usage_log` (kèm indexes & check constraints), seed idempotent **5 AI Functional Regions**: `JOBI_AGENT`, `ENTERPRISE_JD_GENERATOR`, `HR_FIT_EVALUATION`, `JOBI_VOICE`, `CAREER_GUIDANCE`. Cập nhật `MigrationPreflightService` (`V20–V53`) & `AgentExperienceUpgradeTest` (`10` migrations, `"53"`).
- **`common.ai` (`AiRegionKey`, `AiRegionRuntimeConfig`, `AiRegionUsageRecord`, `AiFeatureRegionAccess`, `AiProviderHttpClient`):** Tách boundary sạch sẽ để `simulation` và `guidance` dùng chung SPI mà không vi phạm ArchUnit `LayerDependencyTest` (`10/10`); dùng chung SSRF/protocol validator (`http://` / `https://`, chặn metadata host `169.254.169.254` / `0.0.0.0` / schema lạ) và caller HTTP cho `GEMINI`, `OPENAI`, `GROQ`.
- **`AdminAiFeatureRegionController`, `AdminAiFeatureRegionServiceImpl`, `AdminAiFeatureRegionDao`, `AdminAiRegionContracts`:**
  - Bảo vệ bằng `ADMIN` role (`401`/`403` cho anonymous/Student/Enterprise), khớp từng field JSON theo locked contract (`fail-on-unknown-properties: true`):
    - `GET /v2/admin/ai-regions?range=24h|7d|30d|366d`
    - `GET /v2/admin/ai-regions/{regionKey}/logs?limit=25` (kết hợp `agent_execution` cho `JOBI_AGENT`, `ai_feature_usage_log` + `application_ai_evaluation` chống trùng cho `HR_FIT_EVALUATION`, `ai_feature_usage_log` + `guidance_reports` cho `CAREER_GUIDANCE`, và `ai_feature_usage_log` cho các region còn lại; fix SQL JDBC dùng `NULLIF(to_jsonb(g)->>'generation_ms', '')::integer` tránh toán tử JSONB `?` đụng placeholder).
    - `PUT /v2/admin/ai-regions/{regionKey}/config` — mã hóa `apiKey` bằng `SecretCipher` AAD `"ai-region:" + regionKey`, không bao giờ trả raw key hay ciphertext, giữ nguyên key khi `apiKey` trống và xóa khi `clearApiKey=true`.
    - `POST /v2/admin/ai-regions/{regionKey}/test` — kiểm tra `DISABLED`, `SYSTEM_DEFAULT`, thiếu API key (`"API key is required for custom provider."`), và probe HTTP có timeout thật tới `GEMINI` / `OPENAI` / `GROQ` (riêng `JOBI_VOICE` kiểm tra `/models`).
- **Tích hợp runtime & telemetry (`ai_feature_usage_log`):**
  - Đã đấu nối `GeminiExperienceDraftGenerator` (`ENTERPRISE_JD_GENERATOR`), `ApplicationEvaluationAiAdapter` (`HR_FIT_EVALUATION`), `GuidanceServiceImpl` (`CAREER_GUIDANCE`), và `JobiVoiceServiceImpl` (`JOBI_VOICE`) qua `AiFeatureRegionAccess` (null-safe với constructor test cũ).
- **`GlobalExceptionHandler`:** Ghi log `log.warn` cụ thể SQL cause khi gặp `DataIntegrityViolationException`.

---

## 3. File thay đổi

| Loại | Đường dẫn | Tóm tắt thay đổi |
|---|---|---|
| Added | `backend/src/main/resources/db/migration/V53__ai_feature_regions_and_wave5_polish.sql` | Migration append-only Wave 5 (`ai_feature_region_config`, `ai_feature_usage_log`, seed 5 region) |
| Added | `backend/src/main/java/edu/hcmute/careersim/common/ai/` (`AiRegionKey`, `AiRegionRuntimeConfig`, `AiRegionUsageRecord`, `AiFeatureRegionAccess`, `AiProviderHttpClient`) | SPI & helper dùng chung cho AI region runtime, validate URL & gọi Gemini/OpenAI/Groq |
| Added | `backend/src/main/java/edu/hcmute/careersim/guidance/agent/dto/AdminAiRegionContracts.java`, `dao/AdminAiFeatureRegionDao.java`, `service/AdminAiFeatureRegionService.java`, `service/impl/AdminAiFeatureRegionServiceImpl.java`, `controller/AdminAiFeatureRegionController.java` | REST API `/v2/admin/ai-regions*`, aggregate telemetry, encrypted config & live test probe |
| Modified | `backend/src/main/java/edu/hcmute/careersim/common/storage/ProfileFileResponse.java`, `simulation/controller/ApplicationEvaluationController.java`, `SharedSimulationController.java`, `identity/controller/CandidateProfileController.java` | Hỗ trợ `?inline=true` trả `Content-Disposition: inline` + MIME PDF/ảnh |
| Modified | `backend/src/main/java/edu/hcmute/careersim/simulation/service/impl/ApplicationEvaluationServiceImpl.java`, `dao/ApplicationEvaluationDao.java`, `adapter/ApplicationEvaluationAiAdapter.java` | PDFBox `sortByPosition`, token/synonym matching, tự hồi phục cache & preserve `hr_decision` |
| Modified | `backend/src/main/java/edu/hcmute/careersim/simulation/adapter/GeminiExperienceDraftGenerator.java`, `guidance/service/impl/GuidanceServiceImpl.java`, `guidance/agent/service/impl/JobiVoiceServiceImpl.java` | Tích hợp `AiFeatureRegionAccess` (`DISABLED`, custom provider & telemetry best-effort) |
| Modified | `backend/src/main/java/edu/hcmute/careersim/system/migration/MigrationPreflightService.java`, `common/exception/GlobalExceptionHandler.java` | Cập nhật `V20–V53` & log `DataIntegrityViolationException` |
| Added / Modified | `AdminAiFeatureRegionControllerTest.java`, `Wave5AiRegionsAndCvInlineTest.java`, `ApplicationEvaluationControllerTest.java`, `ApplicationEvaluationAiAdapterTest.java`, `GeminiExperienceDraftGeneratorTest.java`, `AgentExperienceUpgradeTest.java` | Unit tests, `@WebMvcTest`, PG17 upgrade `V52->V53` & full E2E API test |

---

## 4. AC đã đáp ứng

| AC trong `TASK-09` & `BOARD.md` | Trạng thái | Bằng chứng |
|---|---|---|
| `?inline=true` trả `Content-Disposition: inline` + `Content-Type: application/pdf` (`nosniff`, `no-store`); `?inline=false` giữ `attachment` | **PASS** | `ApplicationEvaluationControllerTest#downloadApplicationCvSetsSafeHeaders` & `Wave5AiRegionsAndCvInlineTest#inlineCvPdfBoxAiEngineerInternAndAdminAiRegionsEndToEnd` |
| PDFBox + token-aware CV–JD match (kỹ năng phức hợp `AI Engineer Intern`: `Python`, `LLM & Prompting`, `RAG`, `FastAPI`, `Evaluation`) & tự phục hồi cache `cv_match_percent IS NULL` bảo toàn `hr_decision` | **PASS** | `ApplicationEvaluationAiAdapterTest` (`6/6`) + `Wave5AiRegionsAndCvInlineTest` (`100%`, `HIGH_FIT`, `SHORTLISTED` preserved, `originalWorkSample=2`, `quizAnswers=1`) |
| `V53__ai_feature_regions_and_wave5_polish.sql` append-only (`V1–V52` nguyên vẹn), seed 5 region, update `MigrationPreflightService` & `AgentExperienceUpgradeTest` | **PASS** | `Wave5AiRegionsAndCvInlineTest#v52ToV53UpgradeSeedsAll5AiFeatureRegionsIdempotently` + `AgentExperienceUpgradeTest` (`1/1`) |
| Exact JSON contracts `/v2/admin/ai-regions*` (`fail-on-unknown-properties: true`), RBAC `ADMIN` (`401`/`403`), `SecretCipher` AAD `"ai-region:" + regionKey`, không lộ raw key, SSRF URL guard, live test & logs cả 5 region | **PASS** | `AdminAiFeatureRegionControllerTest` (`2/2`) + `Wave5AiRegionsAndCvInlineTest` (`PUT`, `GET /logs` cho đủ 5 region, mock OpenAI `POST /test` & runtime `SUCCEEDED`) |
| Runtime integration (`ENTERPRISE_JD_GENERATOR`, `HR_FIT_EVALUATION`, `CAREER_GUIDANCE`, `JOBI_VOICE`) + `LayerDependencyTest` `10/10` | **PASS** | `GeminiExperienceDraftGeneratorTest` (`8/8`), `ApplicationEvaluationAiAdapterTest` (`6/6`), `LayerDependencyTest` (`10/10`) |
| `.\mvnw.cmd -o spotless:apply verify` & `docker compose config --quiet` | **PASS** | `Tests run: 675, Failures: 0, Errors: 0, Skipped: 7`; `spotless:check` `480` files clean; Compose exit `0` |

---

## 5. Lệnh & bài test đã chạy

1. `cd backend; .\mvnw.cmd -o spotless:apply verify` → Exit `0` (`08:31 min`):
   - **Tổng kết Surefire:** `Tests run: 675, Failures: 0, Errors: 0, Skipped: 7`
   - `AdminAiFeatureRegionControllerTest`: `2/2` PASS
   - `ApplicationEvaluationControllerTest`: `5/5` PASS
   - `ApplicationEvaluationAiAdapterTest`: `6/6` PASS
   - `GeminiExperienceDraftGeneratorTest`: `8/8` PASS
   - `AgentExperienceUpgradeTest`: `1/1` PASS
   - `CorePackageAIntegrationTest`: `45/45` PASS
   - `Wave5AiRegionsAndCvInlineTest`: `2/2` PASS
   - `LayerDependencyTest` (ArchUnit): `10/10` PASS
   - `spotless:check`: `480` files clean (`0` violations)
   - `jacoco:report`: `607` classes analyzed; built `backend/target/career-simulation-platform-0.1.0-SNAPSHOT.jar`.
2. `$env:JWT_SIGNING_KEY = "test-compose-config-only-placeholder-key-0001"; docker compose config --quiet` → Exit `0`.

---

## 6. Kết quả & Evidence
- **Maven full gate:** `675` tests executed, **0 failures, 0 errors**. **7 tests skipped** là các test `@EnabledIf` tùy biến môi trường/API ngoài (`LocalCareerQuizBootstrapTest`: 2, `StudentAgentIntegrationTest`: 1, `GeminiEmbeddingProviderTest`: 1, `GeminiSynGuidanceLiveTest`: 2, `OpenAiSynGuidanceLiveTest`: 1).
- **ArchUnit (`LayerDependencyTest`):** `10/10` PASS — SPI `common.ai` tuân thủ ranh giới module giữa `common`, `simulation`, `guidance`, `controller`, và `dao`.
- **Spotless & Compose:** `480` Java files sạch; `docker compose config --quiet` exit `0`.

---

## 7. Phần chưa chạy (nếu có)
- **Browser E2E qua Frontend Wave 5 (`TASK-10`):** Thuộc phạm vi DEV2 (`dev2_initialization_ready`); DEV1 chưa gộp UI Wave 5 và chưa kiểm thử trình duyệt trực tiếp qua React UI (`PdfPreviewModal`, `AiRegionConfigDialog`, `AiRegionLogsDialog`). Toàn bộ API backend đã được xác minh qua HTTP thực tới embedded Tomcat + PostgreSQL 17 và `@WebMvcTest` với Jackson `fail-on-unknown-properties: true`.
- **External live internet API (`GEMINI`/`OPENAI`/`GROQ` thật):** Đã kiểm chứng HTTP `POST /chat/completions` + `Authorization: Bearer` thật qua `com.sun.net.httpserver.HttpServer` cục bộ; chưa gọi tới endpoint internet bên ngoài bằng API key thương mại.

---

## 8. Known issues / Rủi ro
- `GET /v2/admin/ai-regions?range=...` chấp nhận 4 giá trị `24h`, `7d`, `30d`, `366d` (mặc định `7d`; giá trị khác trả `422`).
- `AiRegionKey.JOBI_VOICE` trong `POST /test` gọi `GET {baseUrl}/models` khi provider là `OPENAI` hoặc `GROQ` (vì model STT như Whisper không nhận `/chat/completions`); nếu admin dùng endpoint không chuẩn `/models`, nên để `SYSTEM_DEFAULT` hoặc quản lý qua `/v2/admin/jobi-voice`.

---

## 9. Ảnh hưởng module liên quan
- `common.ai` (SPI mới), `common.storage` (`ProfileFileResponse`), `common.exception` (`GlobalExceptionHandler`), `identity` (`CandidateProfileController` param tùy chọn), `simulation` (`ApplicationEvaluation*`, `SharedSimulationController`, `GeminiExperienceDraftGenerator`), `guidance` (`AdminAiFeatureRegion*`, `GuidanceServiceImpl`, `JobiVoiceServiceImpl`), `system` (`MigrationPreflightService`, Flyway `V53`).
- Tất cả constructor và API cũ đều giữ nguyên tương thích ngược (`675/675` test toàn repo xanh).

---

## 10. Đề xuất tiếp theo
- Coordinator tích hợp nhánh `jobvibe_dev1_initialization` (`TASK-09`) cùng `TASK-10` từ DEV2 và thực hiện Browser QA trọn vòng cho cả Inline CV Preview, 3-Pillar Toggle, và Admin AI Functional Regions trên stack Docker Compose.
