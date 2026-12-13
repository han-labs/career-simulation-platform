# BÁO CÁO BÀN GIAO — TASK-13 (DEV1)

## 1. Task ID & Trạng thái
- **Task ID:** `TASK-13` (Wave 7 — Backend: Jobi Intelligence & Live Tools, Hybrid 3-Tier AI Recommendation Engine, Model/Key Pool + STT/TTS Config, Security/SSRF/Quota/Hygiene)
- **Owner:** DEV1 (`jobvibe_dev1_initialization`)
- **Trạng thái:** `READY FOR REVIEW (UNIT/ARCH/MVC PASS — TESTCONTAINERS INTEGRATION SUITE & DOCKER EXPORT BLOCKED BY DOCKER SERVICE STOPPED ON HOST)`

---

## 2. Nội dung đã làm

1. **Migration & Database (`V55` — V1–V54 giữ nguyên immutable):**
   - `V55__wave7_agent_reco_tts_security.sql`: mở rộng `agent_model_credential_purpose_check` để `CHAT` hỗ trợ `('openai', 'gemini', 'groq')`, `VOICE` hỗ trợ `('openai', 'groq')`, `TTS` hỗ trợ `('openai')`; tạo `uq_agent_tts_provider`, tạo bảng singleton `agent_tts_selection` (mặc định `mode = 'BROWSER'`, `model_name = 'gpt-4o-mini-tts'`, `voice = 'alloy'`), và index `idx_ai_feature_usage_actor_created`.
   - Cập nhật `MigrationPreflightService` hỗ trợ `"55"` (`V20–V55`) và cập nhật `AgentExperienceUpgradeTest` kỳ vọng schema `"55"` (`12` migrations từ V43).

2. **Bảo mật AI, SSRF, Key-Clear, Quota & Cipher Prod Guard:**
   - `AiProviderHttpClient.validateSafeBaseUrl(rawUrl, allowLoopback)`: chỉ cho phép `https://` (trừ loopback `http://` khi `app.ai.allow-local-base-url=true` cho Mock/WireMock test), chặn loopback/RFC1918/link-local/metadata/CGNAT/unique-local IPv6, `.internal`/`.local`/`.localhost`, single-label hosts, redirects (`Redirect.NEVER`), và kiểm tra DNS resolution.
   - `AdminAiFeatureRegionServiceImpl.updateConfig`: tự động xóa `api_key_ciphertext = null` khi `provider` hoặc `safeBaseUrl` thay đổi mà không truyền `apiKey` mới; giữ nguyên hành vi giữ key cũ nếu cùng `provider` và cùng `baseUrl`; áp dụng `AiQuotaGuard.checkQuota(actor)` cho `/test`.
   - `AiQuotaGuard` (`common.ai`): kiểm soát hạn mức ngày `app.ai.quota.daily-user-limit=100` và `app.ai.quota.daily-global-limit=1000` (ném `429 TOO_MANY_REQUESTS` cho `checkQuota`, trả `false` cho `tryConsume` để fallback deterministic ở `ApplicationEvaluationAiAdapter`, `GeminiExperienceDraftGenerator`, `JobRecommendationServiceImpl`).
   - `SecretCipher`: từ chối fallback sang `JWT_SIGNING_KEY` (hoặc ephemeral key) khi Spring profile `prod`/`production` active.
   - Đã bật `"app.ai.allow-local-base-url=true"` cho `Wave5AiRegionsAndCvInlineTest` và `Wave6GuardrailsAndMeteringIntegrationTest`.

3. **Flexible Model Key Reuse, Cross-Provider Failover & TTS Endpoints:**
   - `AgentModelContracts.ModelInput`: thêm field tùy chọn `reuseKeyFromModelKey` (giữ compat constructor 4 tham số). `ManagedAgentModels` + `AgentRegistryServiceImpl` cho phép thêm/test model ID tự do (`openai`, `gemini`, `groq`) bằng key riêng hoặc tái sử dụng key đã mã hóa cùng provider, trả `409` sạch khi trùng `(provider, model)`.
   - `NativeAgentModelProvider` + `SynUsagePricing`: hỗ trợ `groq` (`https://api.groq.com/openai/v1`), ghi usage đúng `model.provider()`, map `profile_me`/`jobs_recommend` về `profile.me`/`jobs.recommend`.
   - `AgentConfigurationPolicy` + `AgentModelFailover` + `StudentAgentServiceImpl`: gỡ ràng buộc fallback cùng provider (giữ nguyên check allowlist + tối đa 3 fallback), mở rộng `SynExecutionScope.open` kiểm tra provider hợp lệ từ primary + `fallbackModelKeys` đã cấu hình.
   - **TTS Subsystem (`AgentTtsConfigDao`, `TtsSpeechSynthesizer`, `OpenAiTtsSpeechSynthesizer`, `JobiVoiceService`, `JobiVoiceServiceImpl`, `VoiceConnectionController`, `JobiVoiceController`):**
     - `GET/PUT /v2/admin/jobi-voice/tts`, `POST /v2/admin/jobi-voice/tts/test` (`audio/mpeg` khi `OPENAI`, JSON `{ok: true, mode: "BROWSER", voice}` khi `BROWSER`, cho phép `reuseVoiceKey` tái dùng OpenAI Voice/Chat key).
     - `GET /v2/agent-sessions/{id}/tts/config`, `POST /v2/agent-sessions/{id}/tts` (`409` khi mode khác `OPENAI`, giới hạn 1200 ký tự, timeout 10s, không lưu cache).

4. **Hybrid 3-Tier AI Recommendation Engine (`edu.hcmute.careersim.guidance.recommendation.*`):**
   - `JobRecommendationEngine`: chấm điểm 5 thành phần (`Skill & CV 40%`, `Role/Track/Level 20%`, `Location/Work Mode 15%`, `Behavior & RIASEC 15%`, `Freshness & Explore 10%`), tự cân bằng trọng số khi thiếu tín hiệu (`coldStart`), chuẩn hóa canonical IT skill aliases + tên thành phố VN, loại job hết hạn (`application_deadline < now`), xếp job `alreadyApplied=true` xuống sau.
   - `RecommendationEvidenceDao`: đọc Profile, Default PDF CV (PDFBox + PII redaction), latest RIASEC `topDimensions`/`dimensions`, `agent_applicant_memory` (`owner_user_id`, `enabled=true`), company follows, saved jobs, enrollments/completed tracks.
   - `JobRecommendationServiceImpl` & `JobRecommendationController`: `GET /v2/me/recommendations?limit=6&refreshAi=false` (`RecommendationFeed`) và `GET /v2/scenarios/{slug}/fit-preview` (`JobFitPreview`), `STUDENT` only, tier-3 coaching `aiReason`/`exploreTip` PII-minimized qua `CAREER_GUIDANCE` khi `refreshAi=true` + có `EXTERNAL_AI` consent (fallback deterministic sạch nếu thiếu consent/key/quota).

5. **Jobi Agent Live Tools, Prompt v7, Memory Suggestions & Admin Preview Sandbox:**
   - `StudentEvidenceTools`: thêm `profile.me` (không lộ `phone`/`contact_email`/email/secret) và `jobs.recommend` (tổng tool allowlist = `6`, `AgentConfigurationPolicy` nâng max tools `4 -> 6` giữ tương thích cấu hình cũ); sửa `simulation.myEvidence(scope=APPLICATIONS)` truy vấn toàn bộ applications của candidate mới nhất trước (`COALESCE(completed_at, started_at, enrolled_at) DESC`, limit 10, bao gồm `CV_ONLY`, `NOT_SUITABLE`, chưa share); làm giàu `simulation.explore` (`NEWEST`, thêm `location`, `workMode`, `experienceMode`, `experienceLevel`, `skills`, `salary*`, `publishedAt`, `applicationDeadline`, cập nhật `WF:apply`).
   - Prompt `student-actions-v7.txt` (giữ nguyên `v1`, `v2`, `v6`), mở rộng `AgentResponseSchema` (`STUDENT_CHAT`) thêm `memorySuggestions` (giữ closed 5-field cho Admin `CHAT`), validate & redact trong `StudentOutputValidator` (`PM:`/`JR:` refs + `memorySuggestions` max 3 items `goal|preferredRole|preferredLocation`, không tự lưu). Mở rộng `ApplicantMemory.relevant(...)` với các truy vấn job/profile/CV/skill EN/VI.
   - `AdminPreviewContracts`, `AdminPreviewConversationServiceImpl`, `ExecutionServiceImpl`: thêm `boolean simulateStudent` (mặc định `false`), khi `true` dùng `StudentEvidenceTools.previewSandbox(...)` (`SANDBOX_DEMO_STUDENT` + live public jobs) trong khi mặc định `false` giữ nguyên chặn dữ liệu Student.

6. **Hygiene PowerShell Scripts:**
   - `scripts/Check-NoSecrets.ps1`: quét tracked/staged files phát hiện `.env*` và Google/OpenAI/Groq/Resend/Private Key secrets (case-sensitive word-boundary).
   - `scripts/Export-SanitizedSeed.ps1`: xuất SQL dữ liệu từ PostgreSQL container (`careersimfresh`, chỉ đọc) với toàn bộ secret columns scrubbed sang `NULL` và tự kiểm tra không lọt key trước khi ghi xong.

---

## 3. File thay đổi
- **Backend Modified:**
  - `backend/src/main/resources/application.yml`
  - `backend/src/main/java/edu/hcmute/careersim/common/ai/AiProviderHttpClient.java`
  - `backend/src/main/java/edu/hcmute/careersim/common/security/SecretCipher.java`
  - `backend/src/main/java/edu/hcmute/careersim/guidance/agent/controller/JobiVoiceController.java`
  - `backend/src/main/java/edu/hcmute/careersim/guidance/agent/controller/VoiceConnectionController.java`
  - `backend/src/main/java/edu/hcmute/careersim/guidance/agent/domain/AgentConfigurationPolicy.java`
  - `backend/src/main/java/edu/hcmute/careersim/guidance/agent/domain/AgentModelFailover.java`
  - `backend/src/main/java/edu/hcmute/careersim/guidance/agent/domain/AgentResponseSchema.java`
  - `backend/src/main/java/edu/hcmute/careersim/guidance/agent/domain/StudentOutputValidator.java`
  - `backend/src/main/java/edu/hcmute/careersim/guidance/agent/dto/AdminPreviewContracts.java`
  - `backend/src/main/java/edu/hcmute/careersim/guidance/agent/dto/AgentModelContracts.java`
  - `backend/src/main/java/edu/hcmute/careersim/guidance/agent/infrastructure/NativeAgentModelProvider.java`
  - `backend/src/main/java/edu/hcmute/careersim/guidance/agent/service/ApplicantMemory.java`
  - `backend/src/main/java/edu/hcmute/careersim/guidance/agent/service/JobiVoiceService.java`
  - `backend/src/main/java/edu/hcmute/careersim/guidance/agent/service/ManagedAgentModels.java`
  - `backend/src/main/java/edu/hcmute/careersim/guidance/agent/service/StudentEvidenceTools.java`
  - `backend/src/main/java/edu/hcmute/careersim/guidance/agent/service/impl/AdminAiFeatureRegionServiceImpl.java`
  - `backend/src/main/java/edu/hcmute/careersim/guidance/agent/service/impl/AdminPreviewConversationServiceImpl.java`
  - `backend/src/main/java/edu/hcmute/careersim/guidance/agent/service/impl/AgentRegistryServiceImpl.java`
  - `backend/src/main/java/edu/hcmute/careersim/guidance/agent/service/impl/ExecutionServiceImpl.java`
  - `backend/src/main/java/edu/hcmute/careersim/guidance/agent/service/impl/JobiVoiceServiceImpl.java`
  - `backend/src/main/java/edu/hcmute/careersim/guidance/agent/service/impl/StudentAgentServiceImpl.java`
  - `backend/src/main/java/edu/hcmute/careersim/guidance/service/SynUsagePricing.java`
  - `backend/src/main/java/edu/hcmute/careersim/simulation/adapter/ApplicationEvaluationAiAdapter.java`
  - `backend/src/main/java/edu/hcmute/careersim/simulation/adapter/GeminiExperienceDraftGenerator.java`
  - `backend/src/main/java/edu/hcmute/careersim/system/migration/MigrationPreflightService.java`
- **Backend Added:**
  - `backend/src/main/resources/db/migration/V55__wave7_agent_reco_tts_security.sql`
  - `backend/src/main/resources/guidance/prompts/student-actions-v7.txt`
  - `backend/src/main/java/edu/hcmute/careersim/common/ai/AiQuotaGuard.java`
  - `backend/src/main/java/edu/hcmute/careersim/guidance/agent/dao/AgentTtsConfigDao.java`
  - `backend/src/main/java/edu/hcmute/careersim/guidance/agent/infrastructure/OpenAiTtsSpeechSynthesizer.java`
  - `backend/src/main/java/edu/hcmute/careersim/guidance/agent/service/TtsSpeechSynthesizer.java`
  - `backend/src/main/java/edu/hcmute/careersim/guidance/recommendation/{controller,dao,domain,dto,service,service/impl}/*`
- **Tests Modified & Added:**
  - Modified: `AgentExperienceUpgradeTest.java`, `AgentFallbackConfigurationTest.java`, `AgentResponseSchemaTest.java`, `AgentUatEvaluationTest.java`, `JobiVoiceControllerTest.java`, `Wave5AiRegionsAndCvInlineTest.java`, `Wave6GuardrailsAndMeteringIntegrationTest.java`.
  - Added: `Wave7SecurityGuardsTest.java`, `JobRecommendationEngineTest.java`, `JobRecommendationControllerTest.java`, `Wave7AgentOverhaulUnitTest.java`, `Wave7IntegrationTest.java`.
- **Scripts Added:**
  - `scripts/Check-NoSecrets.ps1`
  - `scripts/Export-SanitizedSeed.ps1`
- **Ownership compliance:** Zero chạm `frontend/**`, zero sửa `V1–V54`.

---

## 4. AC đã đáp ứng
- `GET /v2/me/recommendations`, `GET /v2/scenarios/{slug}/fit-preview`: `PASS` (unit/engine/MVC security tests; E2E PG17 `BLOCKED` do Docker service chưa chạy).
- `StudentEvidenceTools` (`profile.me`, `jobs.recommend`, sửa `myEvidence(APPLICATIONS)`, lọc `explore`, `previewSandbox`, `WF:apply`): `PASS` (unit/mock tests; E2E PG17 `BLOCKED` do Docker).
- `student-actions-v7.txt`, `memorySuggestions`, `ApplicantMemory.relevant`: `PASS` (unit/schema/validator tests).
- Model key pool (`reuseKeyFromModelKey`, `groq`, cross-provider fallback) & Admin/Student TTS (`V55`, `VoiceConnectionController`, `JobiVoiceController`): `PASS` (unit/MVC controller/validation tests; E2E PG17 `BLOCKED` do Docker).
- SSRF guard, key clearing trên `baseUrl`/`provider` change, `AiQuotaGuard`, `SecretCipher` prod profile, `Check-NoSecrets.ps1`: `PASS`.

---

## 5. Lệnh & bài test đã chạy
1. `.\scripts\Check-NoSecrets.ps1` — kiểm tra 1,277 file tracked.
2. `cd backend; .\mvnw.cmd -o spotless:apply test -Dtest="Wave7SecurityGuardsTest,JobRecommendationEngineTest,JobRecommendationControllerTest,Wave7AgentOverhaulUnitTest,JobiVoiceControllerTest,AgentResponseSchemaTest,AgentFallbackConfigurationTest,AgentConfigurationPolicyTest,LayerDependencyTest"` — 37 tests.
3. `cd backend; .\mvnw.cmd -o spotless:apply spotless:check test -Dtest="!*IntegrationTest,!*UpgradeTest,!*CvInlineTest,!AgentEvaluationTest,!AgentUsageDashboardTest,!AuthenticationContractTest,!AgentExperienceUpgradeTest"` (chạy **sau bản sửa code cuối cùng**) — **465 tests** gồm tất cả unit/domain/controller/policy/ArchUnit suites.
4. `cd backend; .\mvnw.cmd -o test -Dtest="Wave7IntegrationTest,AgentExperienceUpgradeTest,Wave5AiRegionsAndCvInlineTest,Wave6GuardrailsAndMeteringIntegrationTest,AgentPlatformIntegrationTest,StudentAgentIntegrationTest"` — lỗi `Testcontainers: Could not find a valid Docker environment` (`com.docker.service` đang `Stopped` / `Manual`).

---

## 6. Kết quả & Evidence
- `Check-NoSecrets.ps1`: **PASS** (`exit 0`, zero secrets or `.env` across 1,277 tracked files).
- Spotless Google Java Format (`spotless:check`): **PASS** (496 Java files clean).
- Backend Non-Docker Test Suite (`task-3604`, sau edit cuối): **PASS** (`Tests run: 465, Failures: 0, Errors: 0, Skipped: 6`; `LayerDependencyTest` 10/10 PASS; `Wave7SecurityGuardsTest`, `JobRecommendationEngineTest`, `JobRecommendationControllerTest`, `Wave7AgentOverhaulUnitTest`, `JobiVoiceControllerTest` 5/5, `AgentResponseSchemaTest`, `AgentFallbackConfigurationTest`, `AgentConfigurationPolicyTest`, `AgentUatEvaluationTest`, `StudentEvidenceToolsTest`, `MigrationInventoryTest` đều PASS 100%).
  *(6 skipped thuộc test có sẵn cần live API key ngoài như `OpenAiSynGuidanceLiveTest`, không phải Wave 7).*
- Browser User-Test: `NOT_RUN` (TASK-13 chỉ thuộc `backend/**`; frontend thuộc DEV2 `TASK-14` sẽ ghép E2E ở bước tích hợp).

---

## 7. Phần chưa chạy (nếu có)
- **BLOCKED (`com.docker.service Stopped` / không có quyền elevated khởi động Docker service trong session):**
  - Toàn bộ Testcontainers PostgreSQL 17 integration tests (`Wave7IntegrationTest`, `AgentExperienceUpgradeTest`, `Wave5AiRegionsAndCvInlineTest`, `Wave6GuardrailsAndMeteringIntegrationTest`, `AgentPlatformIntegrationTest`, `StudentAgentIntegrationTest` và full `.\mvnw.cmd verify`).
  - Thực thi trực tiếp `scripts/Export-SanitizedSeed.ps1` với container `careersim-postgres-1`.
  - `docker compose config --quiet` thất bại trên worktree vì thiếu file `.env` cục bộ (`JWT_SIGNING_KEY` chưa được nạp).

---

## 8. Known issues / Rủi ro
- Môi trường chạy hiện tại tắt `com.docker.service`, dẫn tới các truy vấn SQL mới trên PostgreSQL (`V55`, `RecommendationEvidenceDao`, `AgentTtsConfigDao`, `readAllCandidateApplications`) mới được kiểm chứng kỹ bằng đối chiếu schema V1–V54 và biên dịch Java, **chưa** chạy qua Testcontainers PG17 thật. Coordinator / DEV2 / CI cần bật Docker Desktop trước khi chạy `cd backend; .\mvnw.cmd verify`.

---

## 9. Ảnh hưởng module liên quan
- `TASK-14` (DEV2 Frontend): có thể tiêu thụ ngay toàn bộ endpoint mới (`/v2/me/recommendations`, `/v2/scenarios/{slug}/fit-preview`, `/v2/admin/jobi-voice/tts*`, `/v2/agent-sessions/{id}/tts*`, `ModelInput.reuseKeyFromModelKey`, `AdminPreviewContracts.Message.simulateStudent`, `memorySuggestions`).
- `guidance/agent`: nâng trần tool lên 6 và cho phép cross-provider fallback; cấu hình cũ 4 tools và `student-actions-v6.txt` vẫn tương thích.

---

## 10. Đề xuất tiếp theo
1. Mở Docker Desktop (hoặc start `com.docker.service` với quyền Administrator) và chạy `cd backend; .\mvnw.cmd verify` để nghiệm thu toàn bộ Testcontainers (`Wave7IntegrationTest`, `AgentExperienceUpgradeTest`, `Wave5`, `Wave6`, `AgentPlatformIntegrationTest`, `StudentAgentIntegrationTest`) + `Export-SanitizedSeed.ps1`.
2. DEV2 ghép UI Wave 7 (`TASK-14`) và Coordinator tích hợp nhánh DEV1 + DEV2 để E2E user-test trên browser thật.
