# BÁO CÁO BÀN GIAO TASK-35 (DEV1 — BACKEND)

## 1. Task ID & Trạng thái
- **Task ID:** `TASK-35` — *Wave 8 Gói B Round 6b — Eliminate Live 12-Turn Jobi `MALFORMED_OUTPUT` & Repeated `429` Cooldown Failures*
- **Trạng thái:** `READY_FOR_REVIEW` (Code & tests đã triển khai, Spotless 526 file sạch, `117/117` test thực thi PASS — `118` tổng gồm `1` test opt-in `isolatedBrowserFixture` skip đúng điều kiện `@EnabledIfSystemProperty` — gồm đầy đủ `StudentAgentIntegrationTest` PG `17.10` + `AgentResponseSchemaTest` + `AgentModelFailoverTest`).
- **Base commit đồng bộ:** `597a43e` (`feature/wave8-pack-b-kanban-talent-discovery` merged vào `jobvibe_dev1_initialization` tại `b68db6b`).
- **Code commit SHA:** `8465ce5` (`4 files changed, 1049 insertions(+), 24 deletions(-)`).
- **Flyway Migration:** **0 migration mới** (`V1–V55` giữ nguyên bất biến; `MigrationInventoryTest` `1/1` PASS).

## 2. Nội dung đã làm
1. **Harmless CHAT Formatting Normalization (`StudentAgentServiceImpl.normalizeChatOutput`):**
   - Chạy **duy nhất cho task `CHAT`** trước `StudentOutputValidator.validate(...)`, **không** làm suy yếu `text` safety, `requestedAction`, `report`, `planSuggestion`, `memorySuggestions`, hay `SynReplyValidator.checkEvidence(...)`.
   - **Cả Round 1 và Repair Round:**
     - `suggestions`: mặc định `[]` nếu thiếu/null; trim khoảng trắng, bỏ chuỗi rỗng, giới hạn tối đa `3` mục, cắt gọn chuỗi `> 120` ký tự về `<= 120` ký tự kèm `"..."` an toàn theo surrogate pair (`truncateWithEllipsis`).
     - `citations`: mặc định `[]` nếu thiếu/null; nếu `outcome` là `"INSUFFICIENT_EVIDENCE"` hoặc `"REFUSED"` thì dọn `citations` về `[]` để tránh crash `OUTPUT_SCHEMA_OR_LIMIT`.
   - **Chỉ khi `repairing == true`** (giữ nguyên Round 1 bắt chặt `DUPLICATE_CITATION` / `CITATION_QUOTE_MISMATCH` để kích hoạt `OUTPUT_REPAIR` như cũ):
     - Khử trùng `citations` theo `referenceId` (giữ mục đầu tiên, tối đa `10`).
     - Bỏ citation có `referenceId` không thuộc `kb` + `domain` đã giao (nếu `KB_ONLY` và không còn citation hợp lệ, `AgentOutputValidator` vẫn báo `EMPTY_EVIDENCE` chuẩn xác).
     - Với `referenceId` hợp lệ nhưng `quote` rỗng/vi phạm hoặc không là substring nguyên văn, thay thế bằng trích dẫn nguyên văn đầu tiên từ `AgentResponseSchema.citationOptions(kb, domain)` (hoặc `fallbackLiteralWindow` nếu vượt top-20).
     - Giới hạn `text` vượt `policy.maxCharacters` về `<= maxCharacters`.
2. **45s Per-Model `429` Rate-Limit Cooldown (`AgentModelFailover.java`):**
   - Bổ sung `RATE_LIMIT_COOLDOWN = Duration.ofSeconds(45)` + map bounded `ConcurrentHashMap<String, Instant>` tối đa `128` entries cùng `clearRateLimitCooldowns()`.
   - Constructor production 3-arg bật `useSharedCooldown = true` với `Clock.systemUTC()`; constructor test 5-arg mặc định `useSharedCooldown = false` (giữ nguyên `AgentModelFailoverTest` cũ); thêm constructor 7-arg hỗ trợ `Clock` giả lập để test cooldown không sleep.
   - Khi model gặp `PROVIDER_RATE_LIMITED` / HTTP `429`, ghi cooldown `45s` cho `modelKey`; các turn kế tiếp nếu `models.size() > 1` và primary đang trong cooldown sẽ bắt đầu ngay từ fallback khỏe mạnh đầu tiên (`reason = "PROVIDER_RATE_LIMITED"`), trừ khi toàn bộ chuỗi model đều đang cooldown thì vẫn thử từ `index = 0`.
3. **Truyền `liveToolHint` khi Reconsider `INSUFFICIENT_EVIDENCE` (`StudentAgentServiceImpl.java`):**
   - Tại `reconsiderWithoutEvidence(...)`, thay `freshnessToolHint = null;` bằng `freshnessToolHint = liveToolHint.orElse(null);` để các câu hỏi ý định live-data (ví dụ `"là từ chối hay được nhận vậy"` -> `simulation.myEvidence`) được nhắc gọi thẳng live tool ở lượt reconsider thay vì abstain tiếp.
4. **Kiểm thử bổ sung:**
   - `AgentModelFailoverTest.sharedRateLimitCooldownSkipsPrimaryAcrossExecutionsUntilCooldownExpires()`: kiểm tra `429` ở Turn 1 đẩy Turn 2 (trong `45s`) nhảy thẳng sang fallback và Turn 3 (sau `45s`) quay lại primary.
   - `StudentAgentServiceMultiTurnTest.normalizeChatOutputHandlesSuggestionsAbstentionsAndRepairQuotesWithoutWeakeningRound1()`: kiểm tra đủ `>120`-char tiếng Việt, `INSUFFICIENT_EVIDENCE` + citations, Round 1 vẫn fail `DUPLICATE_CITATION`, Repair Round khử trùng + snap quote + drop ref sai + `KB_ONLY` `EMPTY_EVIDENCE`.
   - `StudentAgentServiceMultiTurnTest.insufficientEvidenceReconsiderationPassesLiveToolHintAndRecoversOnRetry()`: kiểm tra end-to-end câu hỏi `"là từ chối hay được nhận vậy"` truyền `"Call the live read-only tool (simulation.myEvidence)"`, gọi tool và cắt suggestion dài `<= 120` ký tự -> `SUCCEEDED`.

## 3. File thay đổi (`4` files trong commit `8465ce5`)
- [StudentAgentServiceImpl.java](file:///C:/Users/huynh/.gemini/antigravity/worktrees/career-simulation-platform/jobvibe_dev1_initialization/backend/src/main/java/edu/hcmute/careersim/guidance/agent/service/impl/StudentAgentServiceImpl.java)
- [AgentModelFailover.java](file:///C:/Users/huynh/.gemini/antigravity/worktrees/career-simulation-platform/jobvibe_dev1_initialization/backend/src/main/java/edu/hcmute/careersim/guidance/agent/domain/AgentModelFailover.java)
- [AgentModelFailoverTest.java](file:///C:/Users/huynh/.gemini/antigravity/worktrees/career-simulation-platform/jobvibe_dev1_initialization/backend/src/test/java/edu/hcmute/careersim/guidance/agent/AgentModelFailoverTest.java)
- [StudentAgentServiceMultiTurnTest.java](file:///C:/Users/huynh/.gemini/antigravity/worktrees/career-simulation-platform/jobvibe_dev1_initialization/backend/src/test/java/edu/hcmute/careersim/guidance/agent/service/impl/StudentAgentServiceMultiTurnTest.java)

## 4. AC đã đáp ứng
- Chuẩn hóa `CHAT` suggestions (`<= 3`, `<= 120` chars `...`) & dọn `citations` trên `INSUFFICIENT_EVIDENCE` / `REFUSED`: Đạt (`StudentAgentServiceMultiTurnTest` `3/3` + `AgentResponseSchemaTest` `6/6`).
- Bảo toàn Round 1 strict `DUPLICATE_CITATION` / `CITATION_QUOTE_MISMATCH` cho `OUTPUT_REPAIR`, đồng thời deduplicate + snap literal excerpt + clamp `text` khi `repairing == true`: Đạt (`StudentAgentIntegrationTest` PG `17.10` + `StudentAgentServiceMultiTurnTest`).
- Cooldown `45s` theo `modelKey` cho `429` (`useSharedCooldown = true` trên production, `false` trên 5-arg test): Đạt (`AgentModelFailoverTest` `24/24`).
- `reconsiderWithoutEvidence` truyền `liveToolHint.orElse(null)` thay `null`: Đạt (`StudentAgentServiceMultiTurnTest` + `StudentAgentIntegrationTest` đều xanh).

## 5. Lệnh & bài test đã chạy
```powershell
.\scripts\Check-NoSecrets.ps1
cd backend
.\mvnw.cmd spotless:apply
.\mvnw.cmd -o spotless:check test "-Dtest=StudentAgentIntegrationTest,AgentResponseSchemaTest,AgentModelFailoverTest,StudentAgentServiceMultiTurnTest,Wave7AgentOverhaulUnitTest,NativeAgentModelProviderTest,NativeGeminiCompatibilityTest,StudentAgentCoreferenceTest,AgentContextBudgetTest,LayerDependencyTest,MigrationInventoryTest"
```

## 6. Kết quả & Evidence
- `.\scripts\Check-NoSecrets.ps1`: **PASS** (`Check-NoSecrets PASSED: zero real secrets or .env files found across 1420 files.`).
- `.\mvnw.cmd -o spotless:check`: **PASS** (`Spotless.Java is keeping 526 files clean`).
- Targeted Suite + PG 17.10 Integration Test (`task-6775`): **BUILD SUCCESS** — `Tests run: 118, Failures: 0, Errors: 0, Skipped: 1`:
  - `AgentContextBudgetTest`: `1/1` PASS
  - `AgentModelFailoverTest`: `24/24` PASS
  - `AgentResponseSchemaTest`: `6/6` PASS
  - `NativeAgentModelProviderTest`: `28/28` PASS
  - `NativeGeminiCompatibilityTest`: `6/6` PASS
  - `StudentAgentCoreferenceTest`: `2/2` PASS
  - `StudentAgentServiceMultiTurnTest`: `3/3` PASS
  - `StudentAgentIntegrationTest`: `33` (`32` PASS trên PG `17.10` + `1` opt-in `isolatedBrowserFixture` skipped theo `@EnabledIfSystemProperty(named = "careersim.browser-fixture", matches = "true")`)
  - `Wave7AgentOverhaulUnitTest`: `4/4` PASS
  - `MigrationInventoryTest`: `1/1` PASS
  - `LayerDependencyTest`: `10/10` PASS
- **Live 12-turn test trên `localhost:8080`:** `NOT_RUN` tại DEV1 worktree — sẵn sàng để Coordinator rebuild backend Docker image từ `8465ce5` và chạy lại live 12-turn test.

## 7. Phần chưa chạy (`NOT_RUN`)
- Toàn bộ suite `.\mvnw.cmd verify` đầy đủ và các module test khác ngoài agent/arch/migration: `NOT_RUN`.
- Live Docker `localhost:8080` 12-turn stress test: `NOT_RUN` tại worktree DEV1.

## 8. Known issues / Rủi ro
- `RATE_LIMIT_COOLDOWNS` nằm trong bộ nhớ JVM của backend instance (hoàn toàn phù hợp kiến trúc modular monolith single-container hiện tại của JobVibe; nếu cần scale đa instance về sau mới cần đồng bộ qua Redis).
- Các turn đầu gặp `429` trong lượt **đầu tiên** vẫn thực hiện `1` lần retry `225ms` trước khi chuyển fallback (giữ đúng contract `AgentModelFailoverTest`), sau đó ghi nhận cooldown `45s` để các turn kế tiếp bỏ qua primary bị limit ngay lập tức.

## 9. Ảnh hưởng module liên quan
- `guidance/agent`: `StudentAgentServiceImpl`, `AgentModelFailover`.
- Không thay đổi frontend, DB/Flyway (`V1–V55`), chấm điểm khách quan hay security/grounding policy.

## 10. Đề xuất tiếp theo
1. Coordinator review `8465ce5`, merge vào nhánh tích hợp và rebuild Docker service `backend`.
2. Chạy lại bài test live **12 turn liên tiếp** trên `localhost:8080` để xác nhận hết `MALFORMED_OUTPUT` (`suggestions > 120`, `DUPLICATE_CITATION`, `CITATION_QUOTE_MISMATCH`), hết lặp `429` liên tiếp giữa các turn, và Turn `"là từ chối hay được nhận vậy"` gọi đúng `simulation.myEvidence`.
