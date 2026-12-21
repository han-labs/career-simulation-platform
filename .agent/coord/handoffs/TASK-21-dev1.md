# TASK-21 (DEV1 — Backend) Handoff Report

## 1. Task ID & Trạng thái
- **Task:** `TASK-21` — Wave 8 Round 4 (Flexible AI Usage Ranges/Sorting, 6-Tool Audit Allowlist & Natural Jobi Tone)
- **Branch:** `jobvibe_dev1_initialization` (synced from `jobvibe_refactor_plan@914c289`)
- **Code Commit SHA:** `282fe42` (`15 files changed`, strictly within `backend/**`, `0` Flyway migrations)
- **Trạng thái:** `DONE (Unit / MockMvc Controller / Architecture / Spotless / Secret Hygiene Verified — Ready for Review)` — *Docker PostgreSQL Testcontainers suite & live full-stack browser E2E = `NOT_RUN` (`com.docker.service = Stopped`).*

---

## 2. Nội dung đã làm

### 1. Sửa bug SQL Allowlist 4 → 6 Tools trong `AgentUsageDao`
- Rút hằng `NATIVE_TOOL_ALLOWLIST = "'kb.search','assessment.lookup','simulation.explore','simulation.myEvidence','profile.me','jobs.recommend'"` trong `AgentUsageDao` và áp dụng đồng nhất tại **cả** `recent(...)` (projection `tools`) lẫn `aggregate(...)` (`nativeTools` breakdown).
- Các lần gọi native `profile.me` và `jobs.recommend` không còn bị mask thành `'UNKNOWN'`; các tool không nằm trong allowlist vẫn bị mask an toàn về `'UNKNOWN'`.

### 2. Dải thời gian linh hoạt (`24h | 7d | 30d | 1y | 366d | all` + Custom `from`/`to`), Auto `month` Bucket & Keyset Sorting
- **A. `GET /v2/admin/ai-regions` (`AdminAiFeatureRegionController`, `AdminAiFeatureRegionService`, `AdminAiFeatureRegionServiceImpl`, `AdminAiFeatureRegionDao`):**
  - Mở rộng `normalizeRange` / `sinceForRange` hỗ trợ `24h`, `7d`, `30d`, `1y` (365 ngày), `366d` (366 ngày), và `all` (`Instant.EPOCH` cho toàn bộ lịch sử).
  - Bổ sung tham số query tùy chọn `from` & `to` (`Instant`):
    - Khi chỉ có 1 trong 2, hoặc `!to.isAfter(from)`, hoặc khoảng vượt `3660` ngày → ném `CoreValues.invalid(...)` (`ApiException(ErrorCode.DOMAIN_VALIDATION)` / HTTP `422`, đồng nhất toàn bộ hợp đồng `/v2/`).
    - Khi hợp lệ → trả `range = "custom"` và lọc `[from, to)` (`>= ? AND < ?`) qua overload 2 tham số `aggregateStats(since, until)` & `aggregateEnterpriseUsage(since, until)` trên cả 4 bảng nguồn (`ai_feature_usage_log`, `agent_execution`, `application_ai_evaluation`, `guidance_reports`).
  - Bảo toàn tuyệt đối signature 2 tham số `listRegions(actor, range)` (controller chỉ gọi overload 4 tham số khi `from != null || to != null`) và các method 1 tham số trên DAO.
- **B. `GET /v2/admin/agent-usage` (`AgentUsageController`, `AgentUsageContracts`, `AgentUsageQuery`, `AgentUsageDao`):**
  - Nới trần khoảng thời gian từ `366` ngày lên **`3660` ngày** (`10` năm) cho cả `dashboard(...)` và `query(...)`.
  - Auto-chọn `bucketUnit` an toàn phía service: `<= 48h` → `"hour"`, `<= 180d` → `"day"`, `> 180d` → `"month"` (`date_trunc('month', e.started_at AT TIME ZONE 'UTC') AT TIME ZONE 'UTC'`).
  - Bổ sung `@RequestParam(required = false) String sort` trên `/v2/admin/agent-usage?view=dashboard`, `String sort` trong `AgentUsageContracts.Filter` (giữ convenience constructor 9 tham số gán `"newest"`), và `sortLatency` / `sortCost` trong `Position` (giữ convenience constructor 2 tham số):
    - Hỗ trợ `newest` (mặc định khi null/blank), `oldest`, `latency_desc`, `cost_desc` (case-insensitive); từ chối giá trị lạ bằng `CoreValues.invalid("Invalid usage sort option.")`.
    - Keyset pagination deterministic trong `AgentUsageDao.recent` (`e.started_at DESC/ASC` với `<` / `>`, và `COALESCE(e.latency_ms, -1)` / `COALESCE(e.estimated_cost, -1)` cho `DESC` kèm tie-breaker `e.started_at DESC, e.id DESC`), cùng cursor encoding/decoding phân biệt sort mode & chặn cursor tampered/cross-sort/giá trị âm `< -1`.

### 3. Tinh chỉnh Prompt cố vấn nghề nghiệp Jobi (`student-actions-v7.txt`)
- Nâng cấp giọng điệu thành mentor nghề nghiệp IT gần gũi, tự nhiên, khuyến khích đúng mực (tránh câu từ máy móc kiểu `"Hệ thống chưa ghi nhận..."`), kết hợp gợi ý 1–2 bước tiếp theo thiết thực.
- Nhấn mạnh **Proactive multi-tool chaining** (`profile.me` + `jobs.recommend` + `simulation.myEvidence` + `assessment.lookup` hoặc `profile.me` + `simulation.explore`) cho câu hỏi mở/đa chiều và **Warm empty-state mentoring** khi ứng viên chưa có lịch sử quiz/ứng tuyển.
- Bảo toàn 100% nguyên tắc read-only, không bịa số liệu/lương/quyết định, allowlist internal `actionLinks`, `citations[]` nguyên văn, `memorySuggestions`, và rule bảo mật/PII.

---

## 3. File thay đổi
Tổng **15 files** strictly trong `backend/**` (`0` file `frontend/**`, `0` Flyway migration mới):

- `backend/src/main/java/edu/hcmute/careersim/guidance/agent/dao/AgentUsageDao.java`
- `backend/src/main/java/edu/hcmute/careersim/guidance/agent/dto/AgentUsageContracts.java`
- `backend/src/main/java/edu/hcmute/careersim/guidance/agent/service/AgentUsageQuery.java`
- `backend/src/main/java/edu/hcmute/careersim/guidance/agent/controller/AgentUsageController.java`
- `backend/src/main/java/edu/hcmute/careersim/guidance/agent/service/AdminAiFeatureRegionService.java`
- `backend/src/main/java/edu/hcmute/careersim/guidance/agent/controller/AdminAiFeatureRegionController.java`
- `backend/src/main/java/edu/hcmute/careersim/guidance/agent/service/impl/AdminAiFeatureRegionServiceImpl.java`
- `backend/src/main/java/edu/hcmute/careersim/guidance/agent/dao/AdminAiFeatureRegionDao.java`
- `backend/src/main/resources/guidance/prompts/student-actions-v7.txt`
- `backend/src/test/java/edu/hcmute/careersim/guidance/agent/controller/AdminAiFeatureRegionControllerTest.java`
- `backend/src/test/java/edu/hcmute/careersim/guidance/agent/service/impl/AdminAiFeatureRegionServiceImplTest.java`
- `backend/src/test/java/edu/hcmute/careersim/guidance/agent/controller/AgentUsageControllerTest.java` *(mới)*
- `backend/src/test/java/edu/hcmute/careersim/guidance/agent/service/AgentUsageQueryTest.java` *(mới)*
- `backend/src/test/java/edu/hcmute/careersim/guidance/agent/AgentUsageDashboardTest.java` *(cập nhật boundary 3660d, bucket `month`, và thêm IT cho sorting + 6 tools)*
- `backend/src/test/java/edu/hcmute/careersim/guidance/agent/AgentConfigurationPolicyTest.java`

---

## 4. AC đã đáp ứng
- `AgentUsageDao` nhận diện đủ 6 tool (`kb.search`, `assessment.lookup`, `simulation.explore`, `simulation.myEvidence`, `profile.me`, `jobs.recommend`) ở cả `recent(...)` và `aggregate(...)`.
- `/v2/admin/ai-regions` hỗ trợ `24h`, `7d`, `30d`, `1y`, `366d`, `all` và `from`/`to` (`custom`), từ chối bound sai bằng `CoreValues.invalid(...)`.
- `/v2/admin/agent-usage` cho phép tối đa `3660d`, auto `month` khi `> 180d`, hỗ trợ `sort=newest|oldest|latency_desc|cost_desc` + keyset pagination chặt chẽ, giữ tương thích constructor cũ.
- `student-actions-v7.txt` giữ nguyên mọi guardrail an toàn và nâng cao tông mentor + multi-tool chaining.

---

## 5. Lệnh & bài test đã chạy
1. **Targeted TASK-21 + Architecture Suite (`task-5344`):**
   `cd backend; .\mvnw.cmd -o spotless:apply spotless:check test "-Dtest=AdminAiFeatureRegionControllerTest,AdminAiFeatureRegionServiceImplTest,AgentUsageControllerTest,AgentUsageQueryTest,AgentConfigurationPolicyTest,AgentIntentRouterTest,StudentEvidenceToolsTest,StudentAgentCoreferenceTest,Wave7AgentOverhaulUnitTest,LayerDependencyTest,MigrationInventoryTest"`
2. **Full Non-Docker Regression + Spotless Check (`task-5349`):**
   `cd backend; .\mvnw.cmd -o spotless:check test "-Dtest=!*IntegrationTest,!*UpgradeTest,!*CvInlineTest,!AgentUsageDashboardTest,!AuthenticationContractTest,!AgentExperienceUpgradeTest,!CareerSimulationApplicationTests,!LocalCareerQuizBootstrapTest"`
3. **Secret Hygiene Scan:**
   `.\scripts\Check-NoSecrets.ps1`

---

## 6. Kết quả & evidence (gồm browser user-test)
- **Targeted Suite (`task-5344`):** `55 run, 0 failures, 0 errors, 0 skipped` (`BUILD SUCCESS`), `spotless:check` giữ `512` file sạch.
- **Full Non-Docker Suite (`task-5349`):** `spotless:check` PASSED (`512` files); Surefire `537 run, 0 failures, 0 errors, 4 skipped` (`BUILD SUCCESS`; `4` skipped là live-API tests thiếu key: `GeminiEmbeddingProviderTest` 1 skipped, `GeminiSynGuidanceLiveTest` 2 skipped, `OpenAiSynGuidanceLiveTest` 1 skipped).
- **Check-NoSecrets:** `PASS` — zero real secrets or `.env` files across `1355` files.
- **PG17 Testcontainers IT (`AgentUsageDashboardTest`) & Browser User-Test:** `NOT_RUN` (`com.docker.service = Stopped` trên host; frontend `TASK-22` được triển khai song song bởi DEV2).

---

## 7. Phần chưa chạy (nếu có)
- `AgentUsageDashboardTest` và các Testcontainers PG17 `*IntegrationTest` / `*UpgradeTest` / `Wave5AiRegionsAndCvInlineTest` (cần khởi động Docker Desktop để chạy PG17 container).
- Full-stack browser E2E sau khi Coordinator ghép `TASK-21` + `TASK-22`.

---

## 8. Known issues / rủi ro
- **Mã HTTP cho lỗi validation `CoreValues.invalid(...)`:** Theo `ErrorCode.DOMAIN_VALIDATION` và `GlobalExceptionHandler` hiện hữu (và được khẳng định bởi `Wave5AiRegionsAndCvInlineTest` / `AgentUsageDashboardTest`), `CoreValues.invalid(...)` trả HTTP **`422 Unprocessable Entity`** (`"code": "DOMAIN_VALIDATION"`), thay vì `400`.
- **Tương thích `AgentUsageDashboardTest`:** Bài test PG17 trước đây assert `366d + 1ns` ném lỗi và `366d` trả bucket `day`; cả hai đã được cập nhật trong commit `282fe42` để khớp rule mới (`>180d -> month`, trần `3660d`), biên dịch sạch với `-Dtest=...` nhưng chưa chạy qua Docker PG17 trên máy DEV1 do Docker `Stopped`.

---

## 9. Ảnh hưởng module liên quan
- `TASK-22` (Frontend / DEV2): sử dụng trực tiếp `range=1y|all` và `from`/`to` trên `/v2/admin/ai-regions`, cửa sổ `<=3660d` + `bucketUnit="month"` + `sort=newest|oldest|latency_desc|cost_desc` trên `/v2/admin/agent-usage?view=dashboard`, và 6 tools đã fix trong `recent`/`aggregate`.
- Tương thích ngược 100% cho các caller Java cũ qua overload `listRegions(actor, range)`, `Filter` 9 tham số, và `Position` 2 tham số.

---

## 10. Đề xuất tiếp theo
1. Coordinator (`65251c69-3dfe-424e-b594-41455585e437`) review `jobvibe_dev1_initialization@282fe42` (cộng docs commit handoff), chạy `AgentUsageDashboardTest` và `Wave5AiRegionsAndCvInlineTest` trên môi trường có Docker/PG17, rồi tích hợp với `TASK-22` để E2E UI dashboard AI Usage & Jobi Mentor.
