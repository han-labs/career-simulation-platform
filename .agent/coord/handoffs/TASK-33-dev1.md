# BÁO CÁO BÀN GIAO TASK-33 (DEV1 — BACKEND)

## 1. Task ID & Trạng thái
- **Task ID:** `TASK-33` — *Wave 8 Gói B Round 6 — CRITICAL Jobi 10–15 Turn Stability & Transport Fix*
- **Trạng thái:** `READY_FOR_REVIEW` (Code, cấu hình Docker JVM và bộ kiểm thử tự động đã triển khai, Spotless 526 file sạch, `102/102` tests PASS trên nhánh `jobvibe_dev1_initialization`).
- **Base commit đồng bộ:** `789257d` (`feature/wave8-pack-b-kanban-talent-discovery` + cross-review `TASK-32` tại `8c8818a`).
- **Code commit SHA:** `cc233bf` (`8 files changed, 975 insertions(+), 16 deletions(-)`).
- **Flyway Migration:** **0 migration mới** (`V1–V55` giữ nguyên bất biến; `MigrationInventoryTest` `1/1` PASS).

## 2. Nội dung đã làm
1. **Docker JVM IPv4 Stack (`backend/Dockerfile`):**
   - Thêm `-Djava.net.preferIPv4Stack=true` vào `ENTRYPOINT` trước `-jar /app/app.jar` để tránh Java `HttpClient` (`SynHttpRequests` và `ApplicationEvaluationAiAdapter`) treo đủ `connectTimeout` trên các địa chỉ IPv6 blackhole của `generativelanguage.googleapis.com` bên trong Docker container.
2. **Connect Timeout 5s & Phân loại / Retry `CONNECT_TIMEOUT` (`SynHttpRequests.java`, `NativeAgentModelProvider.java`, `AgentModelFailover.java`):**
   - Hạ `.connectTimeout(Duration.ofSeconds(10))` xuống `Duration.ofSeconds(5)` trong `SynHttpRequests.CLIENT`.
   - Cập nhật `NativeAgentModelProvider.transportFailure(String category)`: chỉ map sang `PROVIDER_TRANSPORT_DEADLINE` khi `!"CONNECT_TIMEOUT".equals(category) && (category.contains("TIMEOUT") || "TRANSPORT_DEADLINE".equals(category))`; riêng `"CONNECT_TIMEOUT"` giữ nguyên `PROVIDER_NETWORK_UNAVAILABLE` với `"networkCategory": "CONNECT_TIMEOUT"`, đồng thời giữ `"TRANSPORT_DEADLINE"` ở `PROVIDER_TRANSPORT_DEADLINE`.
   - Cập nhật `AgentModelFailover.retryable(...)`: bổ sung `"CONNECT_TIMEOUT"` vào tập `networkCategory` cho phép retry của `PROVIDER_NETWORK_UNAVAILABLE` để retry `1` lần trên primary model trước khi chuyển sang secondary.
3. **Nới trần Per-Attempt Cap & Attempt Budget (`AgentModelFailover.java`):**
   - Nâng `MAX_ATTEMPTS` từ `6` lên `8`.
   - Nâng trần thời gian từng attempt từ `Math.min(12000, left * 2 / 5)` / `Math.min(18000, left)` lên `Math.min(20000, left.toMillis() * 2 / 5)` (primary) và `Math.min(25000, left.toMillis())` (last fallback), giúp execution `55s` có tới `20s` + `25s` trong khi test phạm vi `8s` vẫn giữ `< 4s` (`3.2s`).
4. **Gemini 4 (`gemini-4-hydrogen` / `gemini-4-*`) Thinking & Structured Output (`NativeAgentModelProvider.java`) + Default Evaluation Model (`ApplicationEvaluationAiAdapter.java`):**
   - Tách helper `supportsThinkingLevelLow(String modelName)` & `supportsResponseJsonSchema(String modelName)` bao gồm `gemini-3.8-flash`, `gemini-3.6-flash`, `gemini-3.5-flash-lite` và `gemini-4-*` / `gemini-4.*` (`gemini-4-hydrogen`), áp dụng cho `gemini(...)` (`thinkingConfig: { thinkingLevel: "LOW" }` + `responseJsonSchema`) và `probe(...)` (`thinkingConfig: { thinkingLevel: "LOW" }` cho Gemini probe).
   - Cập nhật model mặc định trong `ApplicationEvaluationAiAdapter` (lines `202`, `211`, `225`) từ `"gemini-2.5-flash"` sang `"gemini-3.5-flash-lite"`.
5. **Kiểm toán 10–15 Turn liên tiếp & Thêm bộ test hồi quy (`StudentAgentServiceImpl`, `AgentContextBudget`, `StudentAgentServiceMultiTurnTest`):**
   - Kiểm toán toàn bộ luồng `submit` → `context` → `AgentContextBudget.fit` → `compact` → `extractRecentDiscussedEntities` → `BoundedNativeExecution`: xác nhận giới hạn UTF-8 `<= 14_000` bytes (`NARRATIVE_BYTES`), `compact()` giữ `<= 6` notes cùng `jobSlug`, `usableRecent` + `sourceIds` tự reset nếu vượt `256`, và `recentDiscussedEntities` giới hạn `5` jobs / `5` companies.
   - Bổ sung unit test ở `AgentModelFailoverTest`, `NativeAgentModelProviderTest` và tạo mới `StudentAgentServiceMultiTurnTest` mô phỏng **15 turn liên tiếp** trên cùng 1 session với tiếng Việt dài + tool calls + 1 lỗi `CONNECT_TIMEOUT` ở Turn 3.

## 3. File thay đổi (`8` files trong commit `cc233bf`)
- [Dockerfile](file:///C:/Users/huynh/.gemini/antigravity/worktrees/career-simulation-platform/jobvibe_dev1_initialization/backend/Dockerfile)
- [SynHttpRequests.java](file:///C:/Users/huynh/.gemini/antigravity/worktrees/career-simulation-platform/jobvibe_dev1_initialization/backend/src/main/java/edu/hcmute/careersim/guidance/infrastructure/SynHttpRequests.java)
- [AgentModelFailover.java](file:///C:/Users/huynh/.gemini/antigravity/worktrees/career-simulation-platform/jobvibe_dev1_initialization/backend/src/main/java/edu/hcmute/careersim/guidance/agent/domain/AgentModelFailover.java)
- [NativeAgentModelProvider.java](file:///C:/Users/huynh/.gemini/antigravity/worktrees/career-simulation-platform/jobvibe_dev1_initialization/backend/src/main/java/edu/hcmute/careersim/guidance/agent/infrastructure/NativeAgentModelProvider.java)
- [ApplicationEvaluationAiAdapter.java](file:///C:/Users/huynh/.gemini/antigravity/worktrees/career-simulation-platform/jobvibe_dev1_initialization/backend/src/main/java/edu/hcmute/careersim/simulation/adapter/ApplicationEvaluationAiAdapter.java)
- [AgentModelFailoverTest.java](file:///C:/Users/huynh/.gemini/antigravity/worktrees/career-simulation-platform/jobvibe_dev1_initialization/backend/src/test/java/edu/hcmute/careersim/guidance/agent/AgentModelFailoverTest.java)
- [NativeAgentModelProviderTest.java](file:///C:/Users/huynh/.gemini/antigravity/worktrees/career-simulation-platform/jobvibe_dev1_initialization/backend/src/test/java/edu/hcmute/careersim/guidance/agent/NativeAgentModelProviderTest.java)
- [StudentAgentServiceMultiTurnTest.java](file:///C:/Users/huynh/.gemini/antigravity/worktrees/career-simulation-platform/jobvibe_dev1_initialization/backend/src/test/java/edu/hcmute/careersim/guidance/agent/service/impl/StudentAgentServiceMultiTurnTest.java) *(mới)*

## 4. AC đã đáp ứng
- `-Djava.net.preferIPv4Stack=true` trong `backend/Dockerfile`: Đạt.
- `.connectTimeout(Duration.ofSeconds(5))` trong `SynHttpRequests`: Đạt.
- `CONNECT_TIMEOUT` → `PROVIDER_NETWORK_UNAVAILABLE` (retry 1 lần trên primary trước failover) trong khi `TRANSPORT_DEADLINE` giữ nguyên `PROVIDER_TRANSPORT_DEADLINE`: Đạt (`NativeAgentModelProviderTest` `28/28` + `AgentModelFailoverTest` `23/23`).
- `AgentModelFailover` nâng cap `20s` / `25s` & `MAX_ATTEMPTS = 8` không phá vỡ phạm vi 8s: Đạt.
- `gemini-4-hydrogen` nhận `thinkingConfig: { thinkingLevel: "LOW" }` & `responseJsonSchema`: Đạt (`NativeAgentModelProviderTest` + `NativeGeminiCompatibilityTest` `6/6`).
- `ApplicationEvaluationAiAdapter` đổi default `gemini-2.5-flash` → `gemini-3.5-flash-lite`: Đạt (`ApplicationEvaluationAiAdapterTest` `11/11` + Controller/Service `10/10`).
- 15 turn liên tiếp trên cùng 1 session qua `StudentAgentServiceImpl`: Đạt (`StudentAgentServiceMultiTurnTest` `1/1`, toàn bộ 15 turn `SUCCEEDED`, context `<= 14_000` bytes).

## 5. Lệnh & bài test đã chạy
```powershell
.\scripts\Check-NoSecrets.ps1
cd backend
.\mvnw.cmd spotless:apply
.\mvnw.cmd -o spotless:check test "-Dtest=AgentModelFailoverTest,NativeAgentModelProviderTest,NativeGeminiCompatibilityTest,SynHttpRequestsTest,StudentAgentService*Test,StudentAgentCoreferenceTest,AgentContextBudgetTest,Wave7AgentOverhaulUnitTest,ApplicationEvaluation*Test,LayerDependencyTest,MigrationInventoryTest"
```

## 6. Kết quả & Evidence
- `.\scripts\Check-NoSecrets.ps1`: **PASS** (`Check-NoSecrets PASSED: zero real secrets or .env files found across 1415 files.`).
- `.\mvnw.cmd -o spotless:check`: **PASS** (`Spotless.Java is keeping 526 files clean`).
- Targeted Backend Suite (`task-6672`): **PASS** — `Tests run: 102, Failures: 0, Errors: 0, Skipped: 0` (`BUILD SUCCESS`), chi tiết từng class:
  - `AgentContextBudgetTest`: `1/1` PASS
  - `AgentModelFailoverTest`: `23/23` PASS
  - `NativeAgentModelProviderTest`: `28/28` PASS
  - `NativeGeminiCompatibilityTest`: `6/6` PASS
  - `StudentAgentCoreferenceTest`: `2/2` PASS
  - `StudentAgentServiceMultiTurnTest`: `1/1` PASS
  - `Wave7AgentOverhaulUnitTest`: `4/4` PASS
  - `SynHttpRequestsTest`: `5/5` PASS
  - `ApplicationEvaluationAiAdapterTest`: `11/11` PASS
  - `ApplicationEvaluationControllerTest`: `5/5` PASS
  - `ApplicationEvaluationServiceImplTest`: `5/5` PASS
  - `MigrationInventoryTest`: `1/1` PASS
  - `LayerDependencyTest`: `10/10` PASS (ArchUnit `10/10`)
- **Browser / Live `localhost:8080` User-Test:** `NOT_RUN` — cần build lại Docker backend image với `backend/Dockerfile` mới và có Gemini API key live để xác thực thực tế `gemini-4-hydrogen` trên 12–15 turn liên tiếp.

## 7. Phần chưa chạy (`NOT_RUN`)
- Toàn bộ suite `.\mvnw.cmd verify` (`~545` unit tests + PG17 Integration Tests khác): `NOT_RUN` ngoài phạm vi targeted list ở trên.
- `docker compose config --quiet`: gặp lỗi thiếu biến môi trường `.env` trong worktree (`required variable JWT_SIGNING_KEY is missing a value`), chưa kiểm tra trong stack có `.env`.
- **Live-model verification (`gemini-4-hydrogen`) trên Docker `localhost:8080`:** `NOT_RUN` — không có live API key / container runtime trong bước unit-test; cần Coordinator / deployment host build lại backend image và chạy kiểm chứng live 12 turn.

## 8. Known issues / Rủi ro
- **Lưu ý Live Verification:** Thay đổi `-Djava.net.preferIPv4Stack=true` nằm trong `backend/Dockerfile`, do đó chỉ có hiệu lực sau khi **rebuild backend Docker container**. Ngoài ra `thinkingConfig: { thinkingLevel: "LOW" }` + `responseJsonSchema` trên `gemini-4-hydrogen` đã được kiểm bằng fixture wire HTTP và cần xác thực thêm 1 lượt live model đối với payload schema thực tế của Google Gemini 4 API.
- Các caller ngoài phạm vi `TASK-33` (`AiProviderHttpClient`, `GeminiExperienceDraftGenerator`, `JobRecommendationServiceImpl`, và seed `V53`) vẫn giữ fallback mặc định cũ `"gemini-2.5-flash"` — cố ý giữ nguyên để không vượt file ownership.

## 9. Ảnh hưởng module liên quan
- `guidance/infrastructure` & `guidance/agent`: hạ connect timeout HTTP, cho phép retry `CONNECT_TIMEOUT`, nâng per-attempt timeout cap `20s/25s` & `MAX_ATTEMPTS = 8`, bật `thinkingLevel: LOW` + `responseJsonSchema` cho `gemini-4-*`.
- `simulation/adapter`: đổi fallback default model của `ApplicationEvaluationAiAdapter` sang `gemini-3.5-flash-lite`.
- `backend/Dockerfile`: ép JVM ưu tiên IPv4 trong container.

## 10. Đề xuất tiếp theo
1. Coordinator review `cc233bf`, merge vào nhánh tích hợp và rebuild Docker service `backend` để áp dụng `-Djava.net.preferIPv4Stack=true`.
2. Thực hiện bài test live 12–15 turn liên tiếp với `gemini-4-hydrogen` trên `localhost:8080`, kiểm tra `latencyMs` & `tool_steps_and_sources` không còn `PROVIDER_TRANSPORT_DEADLINE` hay `CONNECT_TIMEOUT` chặn failover.
