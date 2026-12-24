# Cross-Review Report — TASK-35 (DEV1 Backend Wave 8 Pack B Round 6b)

- **Reviewer:** DEV2
- **Target Branch / Commits Reviewed:** `597a43e..2b6e6b0` (`8465ce5` code, `2b6e6b0` handoff)
- **Handoff Reviewed:** `2b6e6b0:.agent/coord/handoffs/TASK-35-dev1.md`
- **Verdict:** **PASS** (bảo toàn 100% grounding & `OUTPUT_REPAIR`, `0` Flyway migration thay đổi, cooldown `45s` theo `modelKey` bounded & an toàn đa luồng, tương thích hoàn toàn với `TASK-34`)

---

## 1. Phạm vi & Zero-Migration Compliance
- **Files Changed trong `8465ce5` (`4` files code/test + `TASK-34-review.md` + `TASK-35-dev1.md` ở `2b6e6b0`):**
  - Main (`2` files): `AgentModelFailover.java`, `StudentAgentServiceImpl.java`.
  - Tests (`2` files): `AgentModelFailoverTest.java`, `StudentAgentServiceMultiTurnTest.java`.
- **Flyway Compliance:** `git diff --name-only 597a43e..8465ce5 -- "*migration*"` trả về rỗng (**0 SQL migration mới hoặc sửa**, `V1–V55` giữ nguyên bất biến).

---

## 2. Kiểm tra kỹ thuật, Grounding/Safety & Contract Alignment
1. **Normalization chỉ cho `CHAT` (`StudentAgentServiceImpl.normalizeChatOutput`):**
   - Áp dụng **chỉ** cho `taskType == "CHAT"` và chạy **ngay trước** `StudentOutputValidator.validate(...)`, do đó mọi kiểm tra BiDi/control character, `requestedAction`, `planSuggestion`, `report`, `memorySuggestions` và `SynReplyValidator.checkEvidence(...)` vẫn giữ nguyên ràng buộc.
   - **Round 1 (`repairing == false`):** chỉ trim/lọc rỗng/`<= 3` mục/`<= 120` ký tự (`truncateWithEllipsis` xử lý an toàn surrogate pairs) cho `suggestions`, và đặt `citations = []` cho outcome `INSUFFICIENT_EVIDENCE` / `REFUSED` hoặc khi null. Không che giấu `DUPLICATE_CITATION`, `CITATION_QUOTE_MISMATCH` hay `text > maxCharacters` ở Round 1 -> luồng `OUTPUT_REPAIR` giữ nguyên hiệu lực.
   - **Repair Round (`repairing == true`):** khử trùng `citations` theo `referenceId` (`<= 10`), loại bỏ `referenceId` không nằm trong `kb`/`domain` đã giao (`KB_ONLY` vẫn trả `EMPTY_EVIDENCE` nếu không còn citation thật nào), và với `referenceId` hợp lệ có quote lệch hoặc rỗng thì đưa về trích dẫn nguyên văn từ `AgentResponseSchema.citationOptions(kb, domain)` hoặc `fallbackLiteralWindow(source)` sau khi qua `isSafeCitationText(...)`. Đảm bảo không bao giờ bịa trích dẫn từ nguồn chưa được tool/KB cung cấp.
2. **Bảo toàn `liveToolHint` khi `INSUFFICIENT_EVIDENCE` (`StudentAgentServiceImpl.reconsiderWithoutEvidence`):**
   - Đổi `freshnessToolHint = liveToolHint.orElse(null)` khi `outcome == INSUFFICIENT_EVIDENCE`, giúp câu hỏi dữ liệu live (như `"là từ chối hay được nhận vậy"` -> `simulation.myEvidence`) được gợi ý đúng read-only tool thay vì abstain lặp lại.
3. **Cooldown `45s` cho `429` (`AgentModelFailover.java`):**
   - `RATE_LIMIT_COOLDOWN = Duration.ofSeconds(45)`, bounded `ConcurrentHashMap<String, Instant>` (`MAX_COOLDOWN_ENTRIES = 128`, dọn các entry hết hạn trước khi evict entry cũ nhất), tự động kích hoạt ở constructor production 3-arg (`Clock.systemUTC()`) và tắt mặc định ở constructor test 5-arg để không ảnh hưởng bài test hiện hữu.
   - Chỉ nhảy sang fallback khỏe mạnh khi `models.size() > 1` và tìm thấy model không cooldown; nếu toàn bộ chuỗi đều đang cooldown thì vẫn thử lại từ `index = 0`, tránh lỗi rỗng.
   - Khớp tốt với `StudentAgentChat.jsx` (`TASK-34`): không đẩy người dùng vào vòng lặp `429` kéo dài qua nhiều turn liên tiếp.

---

## 3. Phát hiện (Findings)
- **P0 / P1 / P2:** Không có lỗi chặn (0 suy yếu grounding, 0 rò dữ liệu, 0 thay đổi schema/migration).
- **Ghi nhận không chặn (P3):**
  1. `RATE_LIMIT_COOLDOWNS` là state in-memory per JVM (phù hợp mô hình single-instance modular monolith hiện tại; nếu mở rộng multi-instance sau này có thể chia sẻ qua cache phân tán).
  2. Live 12-turn stress test trên `localhost:8080` cần chạy lại sau khi rebuild Docker backend từ `8465ce5` (giống ghi nhận `NOT_RUN` trong `TASK-35-dev1.md`).

---

## 4. Trạng thái kiểm chứng của Reviewer
- **Đã trực tiếp kiểm tra (`PASS`):**
  - Toàn bộ diff `git diff 597a43e..8465ce5` trên `AgentModelFailover.java`, `StudentAgentServiceImpl.java`, `AgentModelFailoverTest.java`, `StudentAgentServiceMultiTurnTest.java`, ngữ cảnh `reconsiderWithoutEvidence` & `liveToolHint`, handoff `2b6e6b0:.agent/coord/handoffs/TASK-35-dev1.md`, và `git diff --name-only 597a43e..8465ce5 -- "*migration*"` (`0` migrations).
- **Chưa chạy lại tại local DEV2 (`NOT_RUN`):**
  - Không chạy lại `.\mvnw.cmd test` trên worktree `dev2_initialization_ready` để giữ nhánh tách biệt phạm vi frontend (`8465ce5` chưa merge vào nhánh này) và không đụng worktree DEV1.
- **Kết quả do DEV1 báo cáo trong `TASK-35-dev1.md` (`2b6e6b0`):**
  - `Check-NoSecrets.ps1`: PASS (`1420` files); `.\mvnw.cmd -o spotless:check`: PASS (`526` files); Targeted + PG `17.10` Integration Suite (`11` test classes): `Tests run: 118, Failures: 0, Errors: 0, Skipped: 1` (`117` PASS gồm `StudentAgentIntegrationTest` `32/32` trên PG `17.10`, `AgentResponseSchemaTest` `6/6`, `AgentModelFailoverTest` `24/24`, `StudentAgentServiceMultiTurnTest` `3/3`, `MigrationInventoryTest` `1/1`, `LayerDependencyTest` `10/10`; `1` opt-in `isolatedBrowserFixture` skip đúng điều kiện). Live `localhost:8080` 12-turn test ghi nhận `NOT_RUN` chờ rebuild backend image.
