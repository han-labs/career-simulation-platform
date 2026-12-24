# Cross-Review Report — TASK-33 (DEV1 Backend Wave 8 Pack B Round 6)

- **Reviewer:** DEV2
- **Target Branch / Commits Reviewed:** `789257d..8c02c1a` (`cc233bf` code, `8c02c1a` handoff, Coordinator integration merge noted at `597a43e`)
- **Handoff Reviewed:** `8c02c1a:.agent/coord/handoffs/TASK-33-dev1.md`
- **Verdict:** **PASS** (hợp đồng BE ↔ FE tương thích 100% với `TASK-34`, `0` Flyway migration thay đổi, xử lý lỗi & failover hợp lý cho `CONNECT_TIMEOUT` / `TRANSPORT_DEADLINE`, hỗ trợ `gemini-4-hydrogen` an toàn và đầy đủ test hồi quy 15 turn)

---

## 1. Phạm vi & Zero-Migration Compliance
- **Files Changed trong `cc233bf` (`8` files code/test + `TASK-32-review.md` + `TASK-33-dev1.md` ở `8c02c1a`):**
  - Config / Main (`5` files): `backend/Dockerfile`, `SynHttpRequests.java`, `AgentModelFailover.java`, `NativeAgentModelProvider.java`, `ApplicationEvaluationAiAdapter.java`.
  - Tests (`3` files): `AgentModelFailoverTest.java`, `NativeAgentModelProviderTest.java`, `StudentAgentServiceMultiTurnTest.java`.
- **Flyway Compliance:** Kiểm tra `git diff --name-only 789257d..cc233bf -- "*migration*"` trả về rỗng (**0 SQL migration mới hoặc chỉnh sửa**, `V1–V55` giữ nguyên bất biến).

---

## 2. Kiểm tra kỹ thuật chi tiết & Đối chiếu Contract (`TASK-34`)
1. **Transport, IPv4 & Phân loại `CONNECT_TIMEOUT` (`Dockerfile`, `SynHttpRequests.java`, `NativeAgentModelProvider.java`, `AgentModelFailover.java`):**
   - `backend/Dockerfile` thêm `-Djava.net.preferIPv4Stack=true` ngay trước `-Duser.timezone=Asia/Ho_Chi_Minh -jar /app/app.jar`, tránh Java `HttpClient` kẹt ở IPv6 blackhole trong container.
   - `SynHttpRequests.CLIENT` hạ `.connectTimeout(Duration.ofSeconds(5))` (giảm một nửa thời gian kẹt kết nối từ 10s xuống 5s), và `SynHttpRequests.networkCategory(Throwable)` kiểm tra `HttpConnectTimeoutException` **trước** `HttpTimeoutException` (do kế thừa) nên luôn trả đúng `"CONNECT_TIMEOUT"`.
   - `NativeAgentModelProvider.transportFailure(String category)` tách chính xác `"CONNECT_TIMEOUT"` sang `PROVIDER_NETWORK_UNAVAILABLE` trong khi giữ `"TRANSPORT_DEADLINE"` (và timeout stream/body khác) ở `PROVIDER_TRANSPORT_DEADLINE`, ngăn chặn trường hợp lỗi bắt tay TCP làm nhảy thẳng sang `PROVIDER_TRANSPORT_DEADLINE`.
   - `AgentModelFailover.retryable(...)` cho phép retry `1` lần trên primary (`200ms + jitter` backoff) cho `PROVIDER_NETWORK_UNAVAILABLE` + `"CONNECT_TIMEOUT"` trước khi failover sang model kế tiếp; giữ nguyên việc không retry tại primary với `PROVIDER_TRANSPORT_DEADLINE`.
   - Trần attempt đổi sang `min(20000, left * 2 / 5)` (non-last) và `min(25000, left)` (last fallback) cùng `MAX_ATTEMPTS = 8`: cân đối ngân sách trên scope `55s` (~20s primary + ~25s fallback) mà không làm phình timeout ở scope ngắn (vd scope `8s` vẫn capped `3.2s`).
2. **`gemini-4-*` (`gemini-4-hydrogen`) & Default Model (`NativeAgentModelProvider.java`, `ApplicationEvaluationAiAdapter.java`):**
   - `supportsThinkingLevelLow(...)` & `supportsResponseJsonSchema(...)` chuẩn hóa `strip().toLowerCase(Locale.ROOT)` với guard `null/blank`, hỗ trợ `gemini-3.8-flash`, `gemini-3.6-flash`, `gemini-3.5-flash-lite`, `gemini-4-*`, `gemini-4.*`. Áp dụng đồng bộ cả ở `gemini(...)` (bỏ `temperature` xung đột khi bật `thinkingConfig: { thinkingLevel: "LOW" }` + `responseJsonSchema`) lẫn `probe(...)`.
   - `ApplicationEvaluationAiAdapter` chuyển default model đồng nhất từ `gemini-2.5-flash` sang `gemini-3.5-flash-lite` tại `@Value` lẫn cả 2 constructor fallback khi rỗng/null, không làm thay đổi DTO `CvMatchDetails` / `Evaluation` của `EvidenceEvaluationDrawer.jsx` (`TASK-34`).
3. **Contract Alignment & 15-Turn Stability (`StudentAgentServiceMultiTurnTest.java`):**
   - Kiểm tra test 15 turn liên tiếp với chuỗi tiếng Việt dài, context compaction `<= 14_000` UTF-8 bytes, giữ nguyên `jobSlug` & `notes.size() <= 6`, mô phỏng `CONNECT_TIMEOUT` retry ở Turn 3 và tất cả 15 turn kết thúc `SUCCEEDED`. Khớp mượt với UI trạng thái `RUNNING` (`Thinking...` + `Stop`) của `StudentAgentChat.jsx` trong `TASK-34`.

---

## 3. Phát hiện (Findings)
- **P0 / P1 / P2:** Không có lỗi chặn (0 regression về security, layer boundary, failover loop hay schema/contract mismatch).
- **Ghi nhận không chặn (P3 — Verification Scope):** Theo ghi nhận trung thực trong `TASK-33-dev1.md`, `-Djava.net.preferIPv4Stack=true` chỉ có hiệu lực sau khi rebuild Backend Docker image, và payload `thinkingConfig`/`responseJsonSchema` cho `gemini-4-hydrogen` được kiểm chứng bằng wire mock interceptor (`RestClient` fixture); live smoke 12–15 turn với Gemini API key thật cần xác nhận thêm sau khi deploy stack.

---

## 4. Trạng thái kiểm chứng của Reviewer
- **Đã trực tiếp kiểm tra (`PASS`):**
  - Toàn bộ diff `git diff 789257d..cc233bf` trên `Dockerfile`, 4 file Java production và 3 file test (`AgentModelFailoverTest`, `NativeAgentModelProviderTest`, `StudentAgentServiceMultiTurnTest`), mã nguồn xung quanh tại `cc233bf`, `8c02c1a:.agent/coord/handoffs/TASK-33-dev1.md`, và `git diff --name-only 789257d..cc233bf -- "*migration*"` (`0` migrations).
- **Chưa chạy lại tại local DEV2 (`NOT_RUN`):**
  - Không chạy lại `.\mvnw.cmd test` trên worktree `dev2_initialization_ready` để giữ nhánh này tách biệt phạm vi frontend (`cc233bf` chưa nằm trên nhánh trước khi Coordinator hợp nhất) và không can thiệp worktree DEV1.
- **Kết quả do DEV1 báo cáo trong `TASK-33-dev1.md` (`8c02c1a`):**
  - `Check-NoSecrets.ps1`: PASS (`1415` files); `.\mvnw.cmd -o spotless:check`: PASS (`526` files); targeted backend suite (`13` test classes / `102` tests bao gồm `AgentModelFailoverTest` `23/23`, `NativeAgentModelProviderTest` `28/28`, `StudentAgentServiceMultiTurnTest` `1/1`, `MigrationInventoryTest` `1/1`, `LayerDependencyTest` `10/10`): `102/102` PASS. Live `localhost:8080` với `gemini-4-hydrogen` thật được DEV1 ghi nhận `NOT_RUN` chờ rebuild image.
