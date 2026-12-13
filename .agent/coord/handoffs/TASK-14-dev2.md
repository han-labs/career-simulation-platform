# TASK-14 Handoff Report — Frontend AI Recommendations, Jobi Memory/TTS & Admin Studio UX (DEV2)

## 1. Task ID & Trạng thái
- **Task ID:** `TASK-14` (`Wave 7 — TASK-14-frontend-agent-reco-ux.md`)
- **Người thực hiện:** DEV2
- **Nhánh:** `dev2_initialization_ready` (tách từ `jobvibe_refactor_plan@80c250c`)
- **Trạng thái:** **DONE — FIX_READY FOR INTEGRATION** (đã fix toàn bộ 2 P0 + 3 P1 + 3 P2 sau cross-review DEV1/Coordinator; frontend `npm run check` + Chromium E2E pass 100%)

## 2. Nội dung đã triển khai
### Part 1 — AI Job Recommendations & Job Fit Preview
- Tạo `frontend/src/features/simulations/utils/recommendationFormat.js` & `frontend/src/features/simulations/components/recommendations.css`.
- Tạo `RecommendedJobsSection.jsx`:
  - Gọi `GET /v2/me/recommendations?limit=...&refreshAi=false` cho `STUDENT`, hiển thị top 3–4 thẻ gợi ý với điểm `%`, huy hiệu `fitTier` (`Strong match` / `Good fit` / `Worth exploring` kèm icon & text, không chỉ dựa vào màu), matched skills, `aiReason ?? reasons[0]`, nút mở rộng **Why this job?** (hiện `matchedSkills`, `missingSkills` — *Skills to build or prove*, reasons, và 5 thanh điểm `skill`, `roleLevel`, `location`, `affinity`, `freshness`).
  - Hỗ trợ nút **AI Coaching Insights** (`refreshAi=true`), hiển thị nhãn provenance rõ ràng (`AI coaching insights` vs `Profile & skill match`), signal summary (`profileSkillsCount`, `hasCv`, `hasQuiz`, `hasMemory`, `topRiasec` — không lộ PII), cold-start CTA (`/dashboard` và `/assessment`), Thu gọn/Hiện (`Collapse`/`Show`), và đầy đủ 5 trạng thái (`loading`, `empty/coldStart`, `error` + Retry, `success`, `disabled`).
  - Khử trùng lặp badge `Từ xa (Remote)` khi `location` trùng với `workMode`.
- Gắn `RecommendedJobsSection` vào `CoreCatalogPage.jsx` (`/simulations`, `limit=4`) và `CandidateProfilePage.jsx` (`/dashboard` tab `overview` khi `role === 'STUDENT'`, `limit=3`).
- Tạo `JobFitPreviewCard.jsx` và gắn vào đầu right sidebar của `JobDetailView.jsx` (`/simulations/:slug`):
  - Tài khoản `STUDENT`: gọi `GET /v2/scenarios/{slug}/fit-preview` và hiển thị điểm, tier, kỹ năng khớp, *"Skills you can demonstrate in Job Explore"* (`missingSkills`), lý do, cold-start CTA và `Score breakdown` 5 yếu tố.
  - Khách chưa đăng nhập (`!role`): hiện teaser kèm link `/account` (không gọi API gây 401); ẩn với `ENTERPRISE` / `ADMIN`.

### Part 2 — Jobi Quick Actions, Unified Memory & TTS Playback
- Cập nhật `agentQuickActions.js`: đồng bộ 4 gợi ý mới cho Student (`Recommend IT jobs`, `Check my applications`, `Analyze my profile`, `How to apply`) và 4 gợi ý cho Admin Preview.
- Tạo `ttsPlayer.js`:
  - Helpers API TTS/Memory (`fetchStudentTtsConfig`, `fetchAdminTtsConfig`, `saveAdminTtsConfig`, `saveAgentMemorySuggestion`).
  - `createTtsController`: hỗ trợ phát `BROWSER` (`window.speechSynthesis`, tự nhận diện `vi-VN` / `en-US`, strip markdown cơ bản) và `OPENAI` (`POST /v2/agent-sessions/{id}/tts` nhận `audio/mpeg` blob kèm CSRF, quản lý `URL.revokeObjectURL` và fallback an toàn sang `BROWSER` nếu audio lỗi), dừng phát khi chuyển phiên, ẩn chat hoặc đổi tài khoản.
- Tạo `StudentMessageExtras.jsx` & tích hợp vào `StudentAgentChat.jsx`:
  - Thêm nút icon **Memory** (`Brain`) trên header của `StudentAgentChat` mở trực tiếp `ApplicantMemoryDialog` (`agentId={agent.id}`).
  - Hiển thị nút **Listen / Stop** trên từng tin nhắn Assistant khi `ttsMode` là `BROWSER` hoặc `OPENAI` (ẩn khi `DISABLED`).
  - Hiển thị chip `content.memorySuggestions` (*"Remember preference: `<field>` — `<value>`"*) với nút **Save to Jobi memory** (đọc revision mới nhất + `PUT /v2/agents/{agent}/memory` với `If-Match`) và **Dismiss**.
- Nâng cấp `ApplicantMemoryDialog.jsx`: nhận thêm prop tùy chọn `agentId` (giữ tương thích gọi từ `AppShell`), đồng bộ đọc `GET /v2/me/candidate-profile` hiển thị mục read-only **Synced from your Profile** (`education.major`, `details.location`, `details.skills` — tuyệt đối không hiển thị `contactEmail` / `phone`) kèm link `/dashboard`.

### Part 3 — Admin Studio Builder Overhaul (Model Pool Key Reuse, Voice STT+TTS & Sandbox)
- Cập nhật `agentConfiguration.js`:
  - Thêm `profile.me` và `jobs.recommend` vào `agentTools`, nâng giới hạn tool tối đa từ `4` lên `6`, tự bật trong `jobiConfiguration()` nếu `options.tools` có hỗ trợ, cập nhật starter prompt cho Jobi Wave 7.
  - Cho phép fallback cross-provider trong `validateConfiguration()` (chỉ kiểm tra model tồn tại và không trùng kết nối).
- Cập nhật `AgentModelPriority.jsx` và `AgentModelControls.jsx`:
  - Gỡ `lockProvider` và ghi chú ràng buộc cùng provider; cho phép trộn `gemini` và `openai` giữa primary và fallback.
  - Thêm gợi ý `Model ID` qua `<datalist>` theo provider (`gemini-2.5-flash`, `gemini-2.5-pro`, `gemini-2.0-flash`, `gpt-4o-mini`, `gpt-4.1-mini`... — giữ nguyên provider backend hỗ trợ `gemini`/`openai` theo `[CRITIQUE_APPROVED]`).
  - Thêm radio chọn nguồn khóa khi tạo model mới: **Enter dedicated API key** (mặc định) hoặc **Reuse saved provider API key** (`reuseKeyFromModelKey`), gửi payload đúng contract `ModelInput` cho cả `POST .../models` và `POST .../models/test`.
- Tạo `AdminVoiceTtsCard.jsx` & cập nhật `AdminVoiceCheck.jsx`:
  - Voice tab có 2 card độc lập: **Speech to text** (giữ nguyên endpoints `/connection`, thêm `<datalist>` gợi ý model ID) và **Text to speech (Read Replies Aloud)** (`GET`/`PUT /v2/admin/jobi-voice/tts`, `POST /v2/admin/jobi-voice/tts/test`, chế độ `BROWSER`/`OPENAI`/`DISABLED`, voice `alloy|coral|nova|shimmer|echo|onyx`, checkbox `reuseVoiceKey` khi `canReuseOpenAiKey: true`, sample text + nút `Test TTS playback`).
- Cập nhật `AgentPreview.jsx`, `PreviewResult.jsx` và `AgentBuilderPage.jsx`:
  - Thêm checkbox **Test as Demo Candidate (Sandbox)** (`simulateStudent`, mặc định `false`) gửi trong `POST .../preview-conversations/{chat}/messages`.
  - Thêm nút **Save & apply to preview** ngay trong banner draft của Preview khi `hasEdits` là `true` (`onRequestSave`).
  - Bổ sung `profile.me` và `jobs.recommend` vào danh sách hiển thị step name trong `PreviewResult.jsx`.
- Bổ sung đầy đủ key song ngữ EN/VI tại `discoveryMessages.js` và `agentMessages.js` (`translate.test.js` pass 100%).

### Integration Polish Pass (Post-Review — 2 P0 + 3 P1 + 3 P2)
- **[P0-1] Memory Revision in Body (`ttsPlayer.js`):** Gửi kèm `revision: Number(current?.revision ?? 0)` ngay trong JSON body của `PUT /v2/agents/{agent}/memory` cùng header `If-Match` để tránh `409 CONFLICT` khi `current.revision >= 1`.
- **[P0-2] Strict Managed Key Filtering (`AgentModelControls.jsx`):** Lọc `reusableSources` theo `Boolean(item?.managed)` (chỉ cho phép chọn key `(openai|gemini|groq)/managed-<uuid>` lưu trong DB, loại bỏ server env key `managed: false`).
- **[P1-3] `topRiasec` Array Handling (`RecommendedJobsSection.jsx`):** Chuẩn hóa an toàn `topRiasec` dạng `List<String>` (`join(' · ')`) hoặc rỗng (`Career quiz completed`).
- **[P1-4] TTS Test Return Status & `reuseVoiceKey` Hydration (`AdminVoiceTtsCard.jsx`, `ttsPlayer.js`):** `createTtsController.play()` trả `{ ok, error, aborted }` giúp `testPlayback()` không bao giờ hiện thông báo thành công khi `POST /tts/test` lỗi; hydrate `reuseVoiceKey` trực tiếp từ `Boolean(data?.reuseVoiceKey)` trên `GET`/`PUT`.
- **[P1-5] TTS 1200-Char Truncation & `available` Check (`ttsPlayer.js`, `StudentAgentChat.jsx`):** `truncateSpeechText(..., 1200)` cắt gọn ở ranh giới câu/từ trước khi gọi TTS/speech; kiểm tra `cfg.available === false` khi `mode === 'OPENAI'` để fallback an toàn sang `BROWSER` hoặc ẩn nút thay vì bắn request chắc chắn `409`.
- **[P2-6] Groq Chat Provider (`AgentModelControls.jsx`, `AgentModelPriority.jsx`):** Thêm `<option value="groq">Groq</option>` kèm gợi ý `llama-3.3-70b-versatile`, `llama-3.1-8b-instant` và label `Groq`.
- **[P2-7] Sandbox Idempotency Key (`AgentPreview.jsx`):** Bao gồm `simulateStudent` trong điều kiện kiểm tra `pendingMessage.current` để tránh lỗi `409` khi bật/tắt Sandbox lúc thử gửi lại.
- **[P2-8] Hygiene & Quota Feedback (`AdminVoiceTtsCard.jsx`, `ttsPlayer.js`, `RecommendedJobsSection.jsx`):** Thêm `onCopy`/`onCut` guard cho ô API key TTS; xử lý thông báo thân thiện cho HTTP `429`; hiển thị ghi chú nhẹ nếu `refreshAi=true` rơi về `provenance: "DETERMINISTIC"`.

## 3. Danh sách file thay đổi
### File mới
- `frontend/src/features/simulations/utils/recommendationFormat.js`
- `frontend/src/features/simulations/components/recommendations.css`
- `frontend/src/features/simulations/components/RecommendedJobsSection.jsx`
- `frontend/src/features/simulations/components/JobFitPreviewCard.jsx`
- `frontend/src/features/simulations/components/recommendations.test.jsx`
- `frontend/src/features/agents/ttsPlayer.js`
- `frontend/src/features/agents/StudentMessageExtras.jsx`
- `frontend/src/features/agents/agentWave7.test.jsx`
- `frontend/src/features/admin/agents/AdminVoiceTtsCard.jsx`

### File cập nhật
- `frontend/src/features/simulations/pages/CoreCatalogPage.jsx`
- `frontend/src/features/simulations/pages/CoreSimulationPage.jsx`
- `frontend/src/features/simulations/components/JobDetailView.jsx`
- `frontend/src/features/profiles/CandidateProfilePage.jsx`
- `frontend/src/features/agents/agentQuickActions.js`
- `frontend/src/features/agents/ApplicantMemoryDialog.jsx`
- `frontend/src/features/agents/StudentAgentChat.jsx`
- `frontend/src/features/agents/studentAgent.css`
- `frontend/src/features/admin/agents/agentConfiguration.js`
- `frontend/src/features/admin/agents/AgentModelPriority.jsx`
- `frontend/src/features/admin/agents/AgentModelControls.jsx`
- `frontend/src/features/admin/agents/AdminVoiceCheck.jsx`
- `frontend/src/features/admin/agents/AgentPreview.jsx`
- `frontend/src/features/admin/agents/AgentBuilderPage.jsx`
- `frontend/src/features/admin/agents/PreviewResult.jsx`
- `frontend/src/features/admin/agents/agentBuilder.css`
- `frontend/src/features/admin/agents/agentPreview.test.jsx`
- `frontend/src/shared/i18n/discoveryMessages.js`
- `frontend/src/shared/i18n/agentMessages.js`
- `.agent/coord/handoffs/TASK-14-dev2.md`

(Xác nhận: không chỉnh sửa bất kỳ file nào ngoài `frontend/**` và file handoff này.)

## 4. AC đã đáp ứng
- `RecommendedJobsSection` ở `/simulations` và `/dashboard`: **PASS** (Top cards, `matchScore%`, `fitTier`, `AI Coaching Insights` `refreshAi=true`, `Why this job?` 5-factor breakdown, `coldStart` CTA, collapsible header, không gọi API khi chưa phải `STUDENT`).
- `JobFitPreviewCard` ở `/simulations/:slug`: **PASS** (Sidebar `fit-preview` cho `STUDENT`, missing skills cho Job Explore, breakdown 5 yếu tố, guest teaser không gây 401).
- Jobi Chat Overhaul: **PASS** (Wave 7 quick actions, nút Memory header -> `ApplicantMemoryDialog` có non-PII `Synced from your Profile`, chip `memorySuggestions` Save/Dismiss, TTS `Listen/Stop` cho `BROWSER` & `OPENAI` + ẩn khi `DISABLED`).
- Admin Studio Builder Overhaul: **PASS** (`ModelConnectionDialog` gợi ý free-text + `reuseKeyFromModelKey`, gỡ provider-lock cho cross-provider fallback, 6 tool + `profile.me`/`jobs.recommend` trong `agentTools`/`jobiConfiguration`, Voice STT + TTS card độc lập + `reuseVoiceKey`, Preview `simulateStudent` sandbox toggle + nút `Save & apply to preview`).
- Song ngữ EN/VI & Responsive: **PASS** (`translate.test.js` pass, Desktop `1440×900` & Mobile `390×844` `scrollWidth <= innerWidth`).

## 5. Lệnh & bài test đã chạy
1. Sau lần chỉnh sửa cuối cùng:
   ```powershell
   cd frontend; $env:VITE_CORE_V2_ENABLED='true'; $env:VITE_AGENT_PLATFORM_ENABLED='true'; npm run check
   ```
   Bao gồm:
   - `eslint . --max-warnings=0`
   - `vitest run`
   - `vite build`
2. Playwright Chromium E2E trên bản `frontend/dist` build mới nhất (kèm fixture HTTP server cục bộ mô phỏng state & contract Wave 7 tại scratch ngoài repo):
   ```powershell
   python "...\scratch\wave7_e2e_pw.py"
   ```
3. Kiểm tra git & compose:
   ```powershell
   docker compose config --quiet
   git status -s
   ```

## 6. Kết quả & Evidence
- **`npm run check`:** **PASS**
  - `eslint . --max-warnings=0`: 0 errors, 0 warnings.
  - `vitest run`: **59 test files passed (59), 581 tests passed (581)** (bao gồm 5 test trong `recommendations.test.jsx`, 6 test mở rộng trong `agentWave7.test.jsx`, 7 test trong `translate.test.js`, 33 test trong `studentAgentIntegration.test.jsx`, 41 test trong `agentBuilder.test.jsx`, 23 test trong `agentPreview.test.jsx`).
  - `vite build`: **PASS** (`✓ built in 1.98s`, `2082 modules transformed`).
- **Real Chromium Playwright E2E (trên `dist/` + stateful API fixture server):** **PASS (Flows 1–5)**
  - `[LAYOUT] Desktop /simulations`: `scrollWidth=1440 <= innerWidth=1440`
  - `[PASS] Flow 1`: Catalog Recommendations + `Why this job?` + `AI Coaching Insights` + EN/VI switch + khử trùng pill Remote
  - `[LAYOUT] Desktop /simulations/:slug`: `scrollWidth=1440 <= innerWidth=1440`
  - `[PASS] Flow 2`: Job Detail `Your quick fit preview` sidebar & 5-factor `Score breakdown`
  - `[LAYOUT] Desktop /dashboard`: `scrollWidth=1440 <= innerWidth=1440`
  - `[LAYOUT] Mobile 390px /dashboard`: `scrollWidth=390 <= innerWidth=390`
  - `[PASS] Flow 3`: Dashboard Recommendations + Mobile zero overflow
  - `[PASS] Flow 4`: Jobi Quick Actions (fill without auto-send) + Browser TTS (`vi-VN`) + Memory Suggestion Save + Header Memory dialog (`Synced from your Profile` non-PII) + F5 persistence
  - `[LAYOUT] Desktop /admin/agents`: `scrollWidth=1440 <= innerWidth=1440`
  - `[LAYOUT] Mobile 390px /admin/agents`: `scrollWidth=390 <= innerWidth=390`
  - `[PASS] Flow 5`: Admin `Add model` với `Reuse saved provider API key` (`gemini-2.5-pro`) + Voice tab STT & TTS (`OPENAI` + `reuseVoiceKey` + F5 persistence) + `Test as Demo Candidate (Sandbox)` (`simulateStudent: true`) + Mobile zero overflow.
  - **Console / Network check:** 0 JS console errors, 0 `pageerror`, 0 HTTP >= 400 ngoài 1 request `GET /api/v2/me -> 401` kỳ vọng ngay sau khi đăng xuất để chuyển vai trò sang Admin.
  - **Visual Screenshot Inspection:** Đã đọc và rà trực tiếp bằng `read_file` trên 7 screenshot (`01`–`07`), phát hiện và sửa 3 lỗi thực tế trong quá trình QA:
    1) Sửa `FormField` nhận nhiều con khi gắn `<datalist>` (chuyển `<datalist>` ra ngoài `<FormField>`).
    2) Sửa CSS `label` host override làm checkbox `Test as Demo Candidate (Sandbox)` và `Reuse saved OpenAI API key from model pool` xếp dọc chồng chữ, và sửa quick-action chip bị cắt chữ bên trái.
    3) Khử trùng lặp badge `Từ xa (Remote)` ở card Remote trong `RecommendedJobsSection`.
- **Browser Subagent (`webview_browser`):** `BLOCKED` do lỗi runtime môi trường (`conversation is not open in any Hub window`), đã thay bằng Playwright Python + Chrome thực trên Windows.
- **`docker compose config --quiet`:** Exit code `15` do worktree chưa khởi tạo `.env` (`JWT_SIGNING_KEY is missing a value`).

## 7. Bài test chưa chạy (nếu có)
- **Live End-to-End integration với Spring Boot Backend thật của `TASK-13`:** **NOT_RUN** (nhánh gốc `jobvibe_refactor_plan@80c250c` tại thời điểm chạy chưa merge code backend `TASK-13` của DEV1).

## 8. Known issues / Rủi ro
- Trong `tests`: `agentQuickActions.test.jsx` kiểm tra đồng bộ qua `agentQuickActions`, riêng `agentPreview.test.jsx` dòng 41 cần cập nhật chuỗi quick-action mới của Wave 7 (đã cập nhật sạch).
- Khi DEV1 merge `TASK-13` backend, cần smoke test trực tiếp 4 contract nhị phân / mới với Spring Boot thật:
  1) `POST /v2/admin/jobi-voice/tts/test` (mode `OPENAI` trả `audio/mpeg`, mode `BROWSER` trả JSON).
  2) `POST /v2/agent-sessions/{id}/tts` (mode `OPENAI` trả `audio/mpeg`).
  3) `POST /v2/admin/agent-platform/models` & `/models/test` với `reuseKeyFromModelKey` và không truyền `apiKey`.
  4) `GET /v2/me/recommendations` & `GET /v2/scenarios/{slug}/fit-preview` kiểm tra đúng scale của `breakdown` (`0..100` hoặc `0..1`, `recommendationFormat.js` hiện hỗ trợ cả hai).
- Quan sát phụ khi QA popup: khi mở popup Jobi trên Desktop bên phải, nếu người dùng bấm menu Account ở góc trên-phải trong lúc popup đang mở, popup `z-index: 80` có thể nằm đè phần dưới của menu dropdown nếu màn hình hẹp chiều cao (không liên quan trực tiếp Wave 7 nhưng đáng ghi nhận cho Coordinator).

## 9. Ảnh hưởng module liên quan
- `JobDetailView.jsx` / `CoreSimulationPage.jsx` / `CoreCatalogPage.jsx` / `CandidateProfilePage.jsx`: thêm recommendation/fit card có điều kiện `role === 'STUDENT'`, không ảnh hưởng guest hoặc unit test không truyền `role`.
- `ApplicantMemoryDialog.jsx`: vẫn tương thích 100% khi gọi từ `AppShell` (`agentId` không bắt buộc).
- `AdminPreview` (`AgentPreview.jsx`): tương thích 100% khi gọi không có `onRequestSave` (như trong `agentPreview.test.jsx`).

## 10. Đề xuất tiếp theo
- Coordinator / DEV1 cross-review `TASK-14`, sau khi DEV1 hoàn thành `TASK-13` tiến hành merge tích hợp `TASK-13` + `TASK-14` lên stack chạy đầy đủ PostgreSQL + Spring Boot để xác minh E2E thật không qua fixture server.
