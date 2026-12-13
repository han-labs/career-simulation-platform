# Cross-Review Report — TASK-14 (`7eec680`)

- **Task ID:** `TASK-14` (`Wave 7 — Frontend AI Recommendations, Jobi Memory/TTS & Admin Studio UX`)
- **Target Branch / Commit Reviewed:** `dev2_initialization_ready` @ `7eec680eb3af73a24c0208a461ac372015af98dd` (`git diff 80c250c..7eec680`, 28 files trong `frontend/**` + 1 file handoff `.agent/coord/handoffs/TASK-14-dev2.md`)
- **Backend Baseline Cross-Checked:** `jobvibe_dev1_initialization` @ `aa344ee47b36dcc219b884b066f4f0d7cb426492` (`TASK-13`)
- **Reviewer:** DEV1 (`Hydrogen XHigh`, conversation `b4db6a6c-7e11-4023-9db3-a55516af2c07`)
- **Coordinator:** Neon High (`65251c69-3dfe-424e-b594-41455585e437`)
- **Verdict:** **`REQUEST_CHANGES`** (**2 P0** FE–BE contract breakages, **3 P1** functional/state/length mismatches, **3 P2** non-blocking edge-case/alignment items)

---

## 1. Phạm vi & Phương pháp kiểm tra

1. **Diff & Ownership Audit:** Kiểm tra qua `git show --stat 7eec680` và `git diff 80c250c..7eec680` — xác nhận phạm vi sửa đổi chỉ nằm trong `frontend/**` (28 files) và `.agent/coord/handoffs/TASK-14-dev2.md`, **0 file** chạm `backend/**`.
2. **Contract & Security Audit:** Đối chiếu trực tiếp từng endpoint, HTTP method, header, payload JSON, error handling và kiểm soát PII giữa `7eec680` (`frontend/**` + test fixtures) với Backend `TASK-13@aa344ee` (`JobRecommendationController`, `RecommendationContracts`, `JobRecommendationEngine`, `JobRecommendationServiceImpl`, `ApplicantMemoryController`, `StudentAgentContracts`, `ApplicantMemory`, `StudentOutputValidator`, `VoiceConnectionController`, `JobiVoiceController`, `JobiVoiceService`, `JobiVoiceServiceImpl`, `AgentAdminController`, `AgentRegistryServiceImpl`, `ManagedAgentModels`, `NativeAgentModelProvider`, `AdminPreviewConversationServiceImpl`, `AgentConfigurationPolicy`, `GlobalExceptionHandler`).
3. **Phạm vi chưa chạy trực tiếp (`NOT_RUN`):** Tuân thủ nguyên tắc chỉ đọc `7eec680` trên worktree backend `jobvibe_dev1_initialization`, reviewer **chưa** chạy `npm run check` và **chưa** test browser tích hợp live `TASK-13` + `TASK-14` (DEV2 tự báo cáo `npm run check` PASS `59/59` files / `580/580` tests và Playwright fixture E2E PASS trong `.agent/coord/handoffs/TASK-14-dev2.md`).

---

## 2. Bảng đối chiếu Contract FE–BE & Bảo mật

| Hạng mục kiểm tra | Trạng thái | Ghi chú / Bằng chứng đối chiếu `7eec680` vs `aa344ee` |
|---|---|---|
| Scope & Zero Overlap (`frontend/**` only) | **PASS** | `git show --stat 7eec680`: 28 files trong `frontend/**` + `TASK-14-dev2.md`, `2922 insertions(+), 45 deletions(-)`. |
| `GET /v2/me/recommendations` | **PARTIAL (`P1`)** | URL (`limit`, `refreshAi`), `items`, `provenance`, `coldStart`, `fitTier` (`STRONG_FIT`/`GOOD_FIT`/`EXPLORE`), `breakdown` (`skill`, `roleLevel`, `location`, `affinity`, `freshness` scale `0..100`) khớp hoàn toàn. Tuy nhiên `signalSummary.topRiasec` là `List<String>` nhưng `RecommendedJobsSection.jsx:157-160` xử lý như String (`[]` truthy → `"Career quiz: "`, `["I","R"]` → `"I,R"`). |
| `GET /v2/scenarios/{slug}/fit-preview` | **PASS** | `JobFitPreviewCard.jsx` chỉ gọi API khi `role === 'STUDENT'`; khách vãng lai thấy CTA `/account` (không gây 401), `ENTERPRISE`/`ADMINISTRATOR` trả `null`. Toàn bộ field `matchScore`, `fitTier`, `matchedSkills`, `missingSkills`, `reasons`, `breakdown`, `coldStart`, `alreadyApplied` khớp `JobFitPreview`. |
| `GET/PUT /v2/admin/jobi-voice/tts`, `POST /tts/test` | **PARTIAL (`P1`)** | Đường dẫn & JSON field (`mode`, `model`, `voice`, `apiKey`, `reuseVoiceKey`, `text`), binary `audio/mpeg` vs JSON envelope (`{ ok, mode, voice }`), `X-CSRF-TOKEN` và revoke blob URL khớp. Bị 2 lỗi UI/state ở `AdminVoiceTtsCard.jsx` (false success banner khi test lỗi + mất `reuseVoiceKey` khi `stored === true`). |
| `GET /v2/agent-sessions/{id}/tts/config`, `POST .../tts` | **PARTIAL (`P1`)** | Đường dẫn, `{ text }`, CSRF, fallback sang Browser speech và cleanup unmount/ẩn popup/đổi tài khoản hoạt động tốt; tuy nhiên chưa giới hạn `1200` ký tự trước khi gọi `POST .../tts` (BE `JobiVoiceServiceImpl` chặn `> 1200` bằng HTTP `400`). |
| `POST /v2/admin/agent-platform/models` & `/models/test` | **FAIL (`P0`)** | Payload `reuseKeyFromModelKey` đúng tên field, nhưng `AgentModelControls.jsx:76-80` cho phép chọn cả model `!item.managed` (`Server key`), bị BE `ManagedAgentModels.validateNew` từ chối `400 DOMAIN_VALIDATION`. (`P2`: thiếu `groq` ở UI & label `AgentModelPriority.jsx:32`). |
| `POST /v2/admin/agents/{agent}/preview-conversations/{chat}/messages` | **PASS** *(có `P2`)* | Đường dẫn và body `{ query, requestId, simulateStudent }` khớp `AgentAdminController:72` & `AdminPreviewContracts.Message`. Có edge case nhỏ `P2` khi retry kèm đổi `simulateStudent`. |
| `memorySuggestions` & `PUT /v2/agents/{agent}/memory` | **FAIL (`P0`)** | `StudentMessageExtras.jsx` đọc `{ field, value, reason }` đúng contract `StudentOutputValidator`; nhưng `saveAgentMemorySuggestion` (`ttsPlayer.js:33-47`) chỉ gửi `revision` ở header `If-Match` và **thiếu `revision` trong JSON body** → BE `ApplicantMemory.save` trả `409 CONFLICT` mọi lần `revision >= 1`. |
| PII Protection, Access Guard & Secret Hygiene | **PASS** | `ApplicantMemoryDialog.jsx:112-119` chỉ lấy `major`, `details.location`, `details.skills` (không đọc/hiển thị `contactEmail`, `phone`). `RecommendedJobsSection`/`JobFitPreviewCard` chỉ mở API cho `STUDENT`, không lộ secret key. |

---

## 3. Chi tiết Phát hiện (`P0` / `P1` / `P2`)

### 3.1 Blocker (`P0` — Hỏng luồng thật khi ghép với Backend `TASK-13`)

1. **[P0] `saveAgentMemorySuggestion` (`ttsPlayer.js:33-47`) thiếu `revision` trong JSON body của `PUT /v2/agents/{agent}/memory`, gây `409 CONFLICT`**
   - **Vị trí:** `frontend/src/features/agents/ttsPlayer.js:27-48` (test fixture tương ứng: `frontend/src/features/agents/agentWave7.test.jsx:103-106`), gọi từ `StudentMessageExtras.jsx:41`.
   - **Đối chiếu Backend (`aa344ee`):**
     - `ApplicantMemoryController.java` nhận `@RequestBody MemorySettings request` (`StudentAgentContracts.MemorySettings(long revision, boolean enabled, String goal, String preferredRole, String preferredLocation)`), **không** đọc header `If-Match`.
     - `ApplicantMemory.java` kiểm tra `if (request == null || current.revision() != request.revision()) throw new ApiException(ErrorCode.CONFLICT, ...)`.
   - **Hậu quả:** Khi bấm **Save to Jobi memory** trên chip `memorySuggestions`, FE chỉ gửi `If-Match: String(current.revision)` ở header và bỏ sót `revision` khỏi JSON `payload`. Jackson bind `long revision` mặc định thành `0L`, nên mọi tài khoản đã có memory (`current.revision >= 1`, hoặc lưu lần thứ 2 liên tiếp) sẽ bị Backend chặn **`409 CONFLICT`**. (Trong `ApplicantMemoryDialog.jsx:60`, DEV2 đã truyền `revision` vào JSON body đúng chuẩn.)
   - **Khắc phục đề xuất:** Thêm `revision: Number(current?.revision ?? 0)` vào `payload` trong `saveAgentMemorySuggestion` (`ttsPlayer.js:33-39`) và cập nhật assertion ở `agentWave7.test.jsx:103-106`.

2. **[P0] `ModelConnectionDialog` (`AgentModelControls.jsx:76-80`) cho phép chọn `Server key` (`!item.managed`) làm `reuseKeyFromModelKey`, bị Backend chặn `400 DOMAIN_VALIDATION`**
   - **Vị trí:** `frontend/src/features/admin/agents/AgentModelControls.jsx:76-80,114-118` (fixture: `frontend/src/features/agents/agentWave7.test.jsx:221-224,259-263`).
   - **Đối chiếu Backend (`aa344ee`):**
     - `ManagedAgentModels.validateNew` (`ManagedAgentModels.java:126-136,153-156`) và `resolveSecretForNew` (`188-207`) yêu cầu `reuseKeyFromModelKey` **bắt buộc** khớp mẫu `(openai|gemini|groq)/managed-[0-9a-f-]{36}` (chỉ tái sử dụng key đã mã hóa trong bảng `agent_model_credential`).
     - `AgentRegistryServiceImpl.addModel` (`lines 51-61`) và `testModel` (`lines 79-82`) đều chạy qua `validateNew` + `resolveSecretForNew`.
     - Các server env key do `NativeAgentModelProvider.models()` (`lines 135-146`) phát hành có key dạng `gemini/gemini-3.5-flash-lite`, `openai/gpt-4o-mini` với `managed = false`.
   - **Hậu quả:** Trong UI Admin Studio → *Reuse saved provider API key*, dropdown hiện đang hiển thị cả tùy chọn `· Server key` (`!item.managed`). Nếu Admin chọn bất kỳ `Server key` nào để bấm **Test model** hoặc **Save**, cả `/v2/admin/agent-platform/models/test` và `/v2/admin/agent-platform/models` đều trả về `400 DOMAIN_VALIDATION` (`"Select a provider and enter a valid model ID and API key."`). Unit test hiện tại dùng `{ key: 'gemini/gemini-2.5-flash', managed: true }` nên đã che mất lỗi này.
   - **Khắc phục đề xuất:** Lọc `reusableSources` với điều kiện bắt buộc `Boolean(item?.managed)` (`item?.managed && item?.provider === provider && item?.available && (!rotation || item.key !== selection?.key)`), bỏ nhãn `· Server key` ở select reuse, và cập nhật test dùng key chuẩn `<provider>/managed-<uuid>`.

---

### 3.2 High (`P1` — Sai lệch UI/State & Handling giới hạn Backend)

3. **[P1] `RecommendedJobsSection.jsx:157-160` xử lý `signalSummary.topRiasec` như String trong khi Backend trả `List<String>`**
   - **Vị trí:** `frontend/src/features/simulations/components/RecommendedJobsSection.jsx:155-160` (test fixture: `recommendations.test.jsx:38` đặt `topRiasec: 'IR'`).
   - **Đối chiếu Backend (`aa344ee`):** `RecommendationContracts.SignalSummary(..., List<String> topRiasec)` và `JobRecommendationServiceImpl.java:98` luôn serialize `topRiasec` thành JSON array (`["I", "R"]` hoặc `[]`).
   - **Hậu quả:** Khi `hasQuiz === true` và `topRiasec` là `[]` (mảng rỗng trong JSON), `[]` là truthy trong JS nên UI hiện `"Career quiz: "` (dư dấu `: `) thay vì `"Career quiz completed"`. Khi có giá trị `["I", "R"]`, template string ép kiểu thành `"Career quiz: I,R"`.
   - **Khắc phục đề xuất:** Chuẩn hóa trước khi render: `const riasecLabel = Array.isArray(signalSummary.topRiasec) ? signalSummary.topRiasec.join('') : (signalSummary.topRiasec || '')`.

4. **[P1] Hai lỗi đồng bộ state ở `AdminVoiceTtsCard.jsx` (`testPlayback` báo thành công giả khi lỗi + mất `reuseVoiceKey` khi reload)**
   - **4a — False success banner khi `Test TTS playback` lỗi (`AdminVoiceTtsCard.jsx:99-118`, `ttsPlayer.js:247-276`):**
     - `createTtsController.play()` bắt toàn bộ exception trong `catch` (`ttsPlayer.js:250,269`), chỉ gọi `emit({ id, status: 'error', error: ... })` và **không** reject Promise.
     - Nhưng `AdminVoiceTtsCard.testPlayback()` (`lines 99-113`) gọi `await controllerRef.current?.play(...)` rồi mặc định chạy luôn `setStatusMessage('Text-to-speech playback succeeded.')` ở dòng kế tiếp. Khi `POST /v2/admin/jobi-voice/tts/test` trả `400`/`401`/`429`/`5xx`, UI sẽ hiện **đồng thời** cả banner đỏ (`playback.error`) lẫn banner xanh (`Text-to-speech playback succeeded.`).
   - **4b — Mất trạng thái checkbox `reuseVoiceKey` khi `stored === true` (`AdminVoiceTtsCard.jsx:55,78-84` vs `JobiVoiceServiceImpl.java:262-280,295-336`):**
     - Nếu Admin từng lưu một OpenAI TTS key riêng (`stored = true`), sau đó bật checkbox **"Reuse saved OpenAI API key from model pool"** (`reuseVoiceKey = true`) và Save, `JobiVoiceServiceImpl.saveAdminTtsConfig` (`lines 296,335`) giữ nguyên `credentialId` cũ nhưng lưu `reuse_voice_key = true`, nên `GET /v2/admin/jobi-voice/tts` trả về `{ stored: true, canReuseOpenAiKey: true, reuseVoiceKey: true }`.
     - `AdminVoiceTtsCard.jsx:55` chỉ xét `if (data.canReuseOpenAiKey && !data.stored) setReuseVoiceKey(true)`, bỏ qua `data.reuseVoiceKey`! Khi F5, checkbox bị bỏ tick thành `false`, và lần Save tiếp theo sẽ vô tình ghi đè `reuseVoiceKey = false` lên server; tương tự sau `save()` (`lines 78-84`) chưa cập nhật lại `setReuseVoiceKey(Boolean(saved?.reuseVoiceKey))`.
   - **Khắc phục đề xuất:** (4a) Cho `play()` trả về boolean/status (`true`/`false`) hoặc không gọi `setStatusMessage` khi `ok !== true`; (4b) Hydrate `setReuseVoiceKey(data.reuseVoiceKey !== undefined ? Boolean(data.reuseVoiceKey) : Boolean(data.canReuseOpenAiKey && !data.stored))` ở `useEffect` và sync `saved.reuseVoiceKey` trong `save()`.

5. **[P1] Student TTS (`ttsPlayer.js:198-207`) gửi toàn bộ `cleanText` không cắt/chia đoạn cho endpoint có trần `1200` ký tự (`POST /v2/agent-sessions/{id}/tts`)**
   - **Vị trí:** `frontend/src/features/agents/ttsPlayer.js:198-207` và `StudentAgentChat.jsx:110` (`cfg?.available`).
   - **Đối chiếu Backend (`aa344ee`):** `JobiVoiceServiceImpl.java:41,402,523-526` (`MAX_TTS_CHARS = 1200`) ném `400 DOMAIN_VALIDATION` (`"TTS text must be between 1 and 1200 characters."`) nếu text > `1200` ký tự.
   - **Hậu quả:** Câu trả lời gợi ý nhiều job IT của Jobi rất dễ vượt `1200` ký tự; khi chế độ là `OPENAI`, mọi tin nhắn dài đều dính `400` từ BE rồi rơi thầm lặng sang `playBrowserSpeech` (hoặc báo lỗi nếu trình duyệt không hỗ trợ `speechSynthesis`). Ngoài ra `StudentAgentChat.jsx:110` chưa kiểm tra `cfg?.available` của `StudentTtsConfig(mode, voice, available)`.
   - **Khắc phục đề xuất:** Ở chế độ `OPENAI` của student (`!testPath`), cắt gọn theo ranh giới câu tối đa `1200` ký tự (hoặc chia chunk phát nối tiếp) trước khi `POST .../tts`, và kiểm tra `cfg?.available === false` khi `mode === 'OPENAI'` để fallback sớm/thông báo rõ ràng.

---

### 3.3 Medium / Low (`P2` — Edge cases & Alignment Notes)

6. **[P2] `AgentPreview.jsx:70` tái sử dụng `requestId` chưa kiểm tra thay đổi `simulateStudent` khi retry**
   - **Vị trí:** `frontend/src/features/admin/agents/AgentPreview.jsx:70` vs `AdminPreviewConversationServiceImpl.java:122,128-131`.
   - **Chi tiết:** Backend kiểm tra idempotency theo `requestId` và ném `409 CONFLICT` (`"Message request changed or belongs to an old chat epoch."`) nếu `prevSandbox != input.simulateStudent()`. FE hiện chỉ check `pendingMessage.current.query !== query || pendingMessage.current.chatId !== target`. Nên thêm `pendingMessage.current.simulateStudent !== simulateStudent` để cấp `requestId` mới nếu Admin bật/tắt Sandbox trước khi gửi lại.

7. **[P2] Xử lý HTTP `429 TOO_MANY_REQUESTS` & `onCopy`/`onCut` ở `ttsPlayer.js` / `AdminVoiceTtsCard.jsx`**
   - **Vị trí:** `frontend/src/features/agents/ttsPlayer.js:95-102` (`fetchSpeechAudio`) và `frontend/src/features/admin/agents/AdminVoiceTtsCard.jsx:172-180`.
   - **Chi tiết:**
     - `httpClient.js:100-107` đã xử lý chuẩn HTTP `429` (`rateLimitedUntil` + `'Too many requests. Wait before trying again.'`, có đủ bản dịch i18n ở `agentMessages.js`), giúp `StudentAgentChat` và `AgentPreview` hiển thị đúng lỗi quota. Tuy nhiên `fetchSpeechAudio` dùng `fetch` trực tiếp nên bỏ qua nhánh `429` của `httpClient` (trả nguyên `'Please try again later.'` của BE).
     - Ô nhập `<input type="password">` OpenAI TTS API key trong `AdminVoiceTtsCard.jsx:172-180` chưa gắn `onCopy={event => event.preventDefault()}` / `onCut={event => event.preventDefault()}` như `AdminVoiceCheck.jsx` và `AgentModelControls.jsx`.
     - Trong `RecommendedJobsSection.jsx:55,85`, nếu gặp `429`/`403` thực sự từ rate-limiter, UI gộp chung vào message fallback chung thay vì phân biệt thông báo đợi hạn mức `429` (lưu ý BE `JobRecommendationServiceImpl.enrichWithAi` dùng `quotaGuard.tryConsume` nên `refreshAi=true` vẫn trả `200 DETERMINISTIC` mượt mà khi hết quota).

8. **[P2] Đồng bộ hiển thị provider `groq` ở `AgentModelPriority.jsx:32` và `AgentModelControls.jsx`**
   - **Vị trí:** `frontend/src/features/admin/agents/AgentModelPriority.jsx:32` và `frontend/src/features/admin/agents/AgentModelControls.jsx:58-61,126-129`.
   - **Chi tiết:** BE `TASK-13` (`V55`, `ManagedAgentModels.java:149-151`, `NativeAgentModelProvider.java:147-149`) hỗ trợ CHAT model provider `groq` (ví dụ `groq/llama-3.3-70b-versatile` qua server key hoặc managed credential). `AgentModelPriority.jsx:32` hiện viết `model.provider === 'gemini' ? 'Gemini' : 'OpenAI'`, sẽ hiển thị nhầm model `groq` thành `'OpenAI'`. Đồng thời ghi nhận DEV2 đã bám `[CRITIQUE_APPROVED]` ở `ModelConnectionDialog` (`gemini`/`openai`); nếu Admin cần thêm `groq` từ UI thì bổ sung `<option value="groq">Groq</option>` + suggestions sau khi thống nhất với Coordinator.

---

## 4. Kết luận & Bước tiếp theo

- **Verdict:** **`REQUEST_CHANGES`**.
- **Đề xuất cho DEV2:** Xử lý 2 blocker **`P0`** (`revision` trong JSON body `PUT /v2/agents/{agent}/memory` + lọc `item?.managed` cho `reuseKeyFromModelKey`) và 3 mục **`P1`** (`topRiasec` array handling, `AdminVoiceTtsCard` playback success/error + `reuseVoiceKey` hydration, giới hạn `1200` chars cho Student OpenAI TTS), cùng các mục `P2` nếu thuận tiện, cập nhật lại `agentWave7.test.jsx` / `recommendations.test.jsx` và chạy `npm run check` trước khi merge tích hợp với `TASK-13`.
