# Handoff Report — TASK-16 (DEV2)

## 1. Task ID & Trạng thái
- **Task ID:** `TASK-16` (Wave 8 Round 1 — Frontend Pre-Defense UX & Guardrails)
- **Branch:** `dev2_initialization_ready` (branched cleanly atop `jobvibe_refactor_plan@9d31885`)
- **Trạng thái:** **DONE** (`npm run check` PASS, `Check-NoSecrets.ps1` PASS, Chromium E2E PASS; sẵn sàng DEV1 cross-review)

## 2. Nội dung đã triển khai (6 Workstreams)
1. **Real Email UX (`EmailSettingsDialog.jsx`, `EvidenceEvaluationDrawer.jsx`, `CandidateParticipants.jsx`):**
   - Bổ sung hướng dẫn cấu hình Gmail SMTP 2 dòng ngay dưới tùy chọn SMTP (`Google Account → Security → 2-Step Verification → App passwords`, tự động bỏ khoảng trắng ở App Password 16 ký tự dạng `xxxx xxxx xxxx xxxx` trước khi gửi PUT), giữ nguyên Resend API.
   - Đọc `emailDeliveryStatus` (`SENT` | `FAILED` | `IN_APP_ONLY`) và `emailDeliveryError` từ phản hồi `POST /v2/enterprise/applications/{id}/feedback` trong `EvidenceEvaluationDrawer`: hiển thị banner xanh lá khi `SENT`, banner cảnh báo vàng kèm chi tiết lỗi + nút mở trực tiếp **`Open Email Settings`** (`FAILED`), hoặc thông báo trung tính (`IN_APP_ONLY`).
2. **Jobi Chat Polish (`StudentAgentChat.jsx`, `SafeChatMarkdown.jsx`, `studentAgent.css`):**
   - Sửa lỗi Line 168: dùng `notice` state và `<FeedbackPanel kind="success">` thay cho `setError` khi xác nhận exploration plan.
   - Tạo `SafeChatMarkdown.jsx` render paragraph, bullet/ordered list, heading nhẹ, `**bold**` và inline `` `code` `` thuần React elements — **tuyệt đối không dùng `dangerouslySetInnerHTML`** và giữ nguyên chuỗi `<script>` dưới dạng văn bản an toàn.
   - Hiển thị banner phiên bản mới (`newerConfigAvailable === true`, `v{latestPublishedVersion}`) kèm nút 1-click **`Start new chat`** gọi `create()`.
3. **Voice STT End-to-End & Quick TTS Fixes (`jobiVoiceApi.js`, `useVoiceRecorder.js`, `VoiceRecorderBanner.jsx`, `StudentVoiceInput.jsx`, `AdminVoiceCheck.jsx`, `AgentPreview.jsx`, `AdminVoiceTtsCard.jsx`, `ttsPlayer.js`, `jobiVoice.css`):**
   - Rút gọn vòng đời `MediaRecorder` vào hook dùng chung `useVoiceRecorder` + banner `VoiceRecorderBanner`: `recorder.start(250)`, đồng hồ thời lượng `mm:ss / 00:45`, chấm đỏ nhấp nháy + 5 thanh sóng âm CSS + spinner `Transcribing speech…`, nút `Stop` & `Cancel`, không tự động gửi sau phiên âm (`Transcript ready — review and press Send.`).
   - `jobiVoiceApi.js`: chuẩn hóa `video/webm` -> `audio/webm`, hỗ trợ `mp4/m4a/ogg/wav/mpeg`, ánh xạ lỗi rõ ràng cho mic từ chối / rỗng / 400 / 409 / 422 / 503.
   - `StudentVoiceInput.jsx`: kiểm tra lại `voiceStatus` mỗi khi `visible` chuyển `true` hoặc tab focus lại; lưu xác nhận consent theo `sessionStorage` (`owner + provider`) để các lần bấm sau ghi âm **1 click** (tự yêu cầu xác nhận lại nếu server đổi provider `409`).
   - `AdminVoiceCheck.jsx` & `AgentPreview.jsx`: giữ nguyên `Test API key` + `Test voice`, bổ sung **`Test with Microphone`** và nút Mic trong khung chat Preview gửi `FormData` tới `POST /v2/admin/jobi-voice/transcribe`.
   - TTS quick fixes: `ttsPlayer.js` chờ `voiceschanged` (timeout 600ms) nếu `speechSynthesis.getVoices()` rỗng khi gọi lần đầu; `AdminVoiceTtsCard.jsx` ẩn dropdown giọng OpenAI khi `mode === 'BROWSER'` và thay bằng mô tả giọng trình duyệt.
4. **AI Usage Dashboard Upgrade (`AgentUsagePage.jsx`, `AiRegionLogsDialog.jsx`, `usageDashboard.js`, `usageDashboard.css`):**
   - Thêm thanh chọn nhanh **`Global reporting window`** (`24h / 7d / 30d / 366d`) ở đầu trang làm mới đồng thời KPI Strip toàn nền tảng + 5 AI Regions + bảng Enterprise + Executions, đồng thời giữ nguyên cấu trúc form `AI usage filters` và `.usage-kpis` phục vụ test tương thích.
   - Thêm **Platform-Wide KPI Strip (All 5 Regions)** đọc `regionData.summary` (có fallback cộng tổng từ `regionData.items` nếu `summary` vắng mặt); bổ sung `totalTokens` và `estimatedCostUsd` trên từng thẻ AI Region.
   - Nhóm **Enterprise AI Consumption** theo `enterpriseId` với hàng tổng hợp có thể mở rộng (`aria-expanded`) xem chi tiết từng AI Region.
   - `AiRegionLogsDialog.jsx`: thêm bộ lọc Outcome (`All outcomes / Succeeded / Fallback / Failed / Refused`) gọi `?limit=25` hoặc `?limit=25&outcome=...`.
5. **Non-Text Deliverable Inspection Badges (`WorkSampleModal.jsx`, `evidenceDrawer.css`):**
   - Render badge **`AI Read (Text/PDF)`** cho `EXTRACTED_TEXT` và **`Binary File — Manual HR Review`** cho `BINARY_MANUAL_REVIEW` cạnh tên deliverable; giữ sạch `TEXT_INLINE` / `URL_REFERENCE`.
6. **Closed-Book Hardening CB-1 (`useAttemptIntegrity.js`, `CoreSimulationPage.jsx`, `CandidateParticipants.jsx`, `index.css`):**
   - Debounce `window.blur` (`300ms`, tự hủy nếu focus quay lại trước `300ms`) ghi nhận `TAB_HIDDEN`.
   - Theo dõi số lần gián đoạn (`interruptionCount` + breakdown lưu tạm theo tab session), chặn `paste`, `contextmenu` và phím tắt DevTools (`F12`, `Ctrl/Cmd+Shift+I/J`, `Ctrl/Cmd+U`) trong vùng làm bài đang mở mà **không bao giờ xóa/mất bản nháp**.
   - Bổ sung cam kết **Closed-Book Commitment** trong dialog vào bài, huy hiệu **`Closed-Book Active · Interruptions: N`** trên thanh trên, thông báo nội tuyến **`Closed-Book protection`**, và tóm tắt **`Total interruptions / Tab switches / Fullscreen exits`** trong `EvidenceEvaluationDrawer`.

## 3. Danh sách file thay đổi (chỉ trong `frontend/**` & handoff này)
- **Tạo mới (4 files):**
  - `frontend/src/features/agents/SafeChatMarkdown.jsx`
  - `frontend/src/features/agents/useVoiceRecorder.js`
  - `frontend/src/features/agents/VoiceRecorderBanner.jsx`
  - `frontend/src/features/agents/task16VoiceAndChat.test.jsx`
- **Chỉnh sửa (29 files):**
  - Enterprise & Deliverables: `EmailSettingsDialog.jsx`, `EvidenceEvaluationDrawer.jsx`, `CandidateParticipants.jsx`, `WorkSampleModal.jsx`, `evidenceDrawer.css`, `EvidenceEvaluationDrawer.test.jsx`
  - Jobi Chat, Voice STT & TTS: `StudentAgentChat.jsx`, `StudentVoiceInput.jsx`, `jobiVoiceApi.js`, `ttsPlayer.js`, `jobiVoice.css`, `studentAgent.css`, `AdminVoiceCheck.jsx`, `AdminVoiceTtsCard.jsx`, `AgentPreview.jsx`
  - AI Usage Dashboard & Logs: `AgentUsagePage.jsx`, `AiRegionLogsDialog.jsx`, `usageDashboard.js`, `usageDashboard.css`, `usageDashboard.test.jsx`
  - Closed-Book CB-1: `useAttemptIntegrity.js`, `CoreSimulationPage.jsx`, `CoreRecruitmentAttempt.test.jsx`, `index.css`
  - EN/VI i18n: `jobiVoiceMessages.js`, `agentMessages.js`, `usageMessages.js`, `recruitmentMessages.js`, `simulationMessages.js`

## 4. AC đã đáp ứng
- Toàn bộ 6 workstream của `TASK-16` đáp ứng đầy đủ spec và DTO contract trong `BOARD.md` (items 1–5).
- Không dùng `dangerouslySetInnerHTML` trong toàn bộ `frontend/src/**`.
- Phủ 100% EN/VI qua `translate.test.js`.
- Đáp ứng responsive Desktop (`1440×900`) & Mobile (`390×844`), 5 UI states (`loading`, `empty`, `error`, `success`, `disabled`) và focus/keyboard navigation.

## 5. Lệnh & bài test đã chạy
1. `Set-Location frontend; $env:VITE_CORE_V2_ENABLED='true'; $env:VITE_AGENT_PLATFORM_ENABLED='true'; $env:VITEST_MAX_WORKERS='2'; npm run check` (bao gồm `eslint . --max-warnings=0`, `vitest run`, `vite build`)
2. `.\scripts\Check-NoSecrets.ps1`
3. `Get-ChildItem -Recurse frontend\src -Include *.js,*.jsx | Select-String -Pattern "dangerouslySetInnerHTML"`
4. `vite preview --host 127.0.0.1 --port 4175 --strictPort` + Chromium Playwright E2E script (`/admin/usage` Desktop & Mobile, `/admin/agents?agent=a1` Voice + Preview Mic, `/enterprise/analytics/4` Email Settings + Inspection badges + Failure banner, `/` Student Jobi Chat + Outdated banner + SafeChatMarkdown + Voice STT, EN->VI switch + `/simulations/java-backend?enrollment=99` Closed-Book CB-1)

## 6. Kết quả & Evidence
- `eslint . --max-warnings=0`: **PASS** (0 errors, 0 warnings).
- `vitest run`: **PASS** — **60/60 test files, 588/588 tests passed** (bao gồm `translate.test.js` 7/7, `usageDashboard.test.jsx` 44/44, `EvidenceEvaluationDrawer.test.jsx` 2/2, `EnterpriseAnalyticsPage.test.jsx` 12/12, `CoreRecruitmentAttempt.test.jsx` 3/3, `task16VoiceAndChat.test.jsx` 4/4, `agentWave7.test.jsx` 6/6, `studentAgentIntegration.test.jsx` 33/33).
- `vite build`: **PASS** — 2085 modules built cleanly in `1.49s` (`dist/` generated).
- `Check-NoSecrets.ps1`: **PASS** — `zero real secrets or .env files found across 1313 files`.
- `dangerouslySetInnerHTML` grep: **PASS** — 0 matches.
- **Browser User-Test (Chromium trên `vite preview` + route-level API mocks + Fake `MediaRecorder`):** **PASS** — hoàn tất kiểm tra tương tác Desktop (`1440×900`) + Mobile (`390×844`) + EN/VI chuyển ngữ với **0 console errors**, **0 uncaught page errors**, **0 horizontal overflow (`scrollWidth <= innerWidth`)**. *Lưu ý trung thực:* Phần API trong Chromium E2E sử dụng route interception vì backend Round 1 (`TASK-15`) đang được DEV1 hoàn thiện song song.

## 7. Bài test chưa chạy
- **End-to-end live-backend Playwright trên full Docker / Spring Boot stack** (gắn thẳng controller thực tế của `TASK-15` khi ghép branch tích hợp): chưa chạy do backend Round 1 nằm ở nhánh/worktree DEV1 (`NOT_RUN` — chờ integration cùng `TASK-15`).
- **`.\mvnw.cmd verify`**: không thuộc phạm vi thay đổi của `TASK-16` (`frontend/**` only).

## 8. Known issues / Rủi ro
- `AgentUsagePage.jsx` giữ `<form aria-label="AI usage filters">` cùng `<select>` `Time range` ở vị trí giữa trang bên cạnh thanh chọn nhanh **`Global reporting window`** ở đầu trang để đảm bảo không phá vỡ kiểm thử DOM order hiện hữu (`usageDashboard.test.jsx`); cả hai đồng bộ `filters.range`.
- Khi `Enterprise` đánh giá ứng viên nhưng `EvidenceEvaluationDrawer` được nhúng độc lập không truyền callback `onOpenEmailSettings`, banner lỗi email hiển thị hướng dẫn mở Email Settings từ thanh công cụ Applicants; khi mở từ `CandidateParticipants` đã nối sẵn nút **`Open Email Settings`**.

## 9. Ảnh hưởng module liên quan
- Dùng chung `useVoiceRecorder` và `VoiceRecorderBanner` cho cả 3 điểm thu âm (`StudentVoiceInput`, `AdminVoiceCheck`, `AgentPreview`), giảm trùng lặp logic `MediaRecorder` và đảm bảo chuẩn hóa `video/webm` -> `audio/webm` thống nhất trước khi gọi backend `TASK-15`.

## 10. Đề xuất tiếp theo
- DEV1 cross-review `TASK-16` đối chiếu với DTO thực tế của `TASK-15` (đặc biệt `emailDeliveryStatus`, `newerConfigAvailable`/`latestPublishedVersion`, `/v2/admin/jobi-voice/transcribe`, `/v2/admin/ai-regions?range=...` + `?outcome=...`, và `inspectionStatus`).
- Coordinator kiểm tra tích hợp chung `TASK-15` + `TASK-16` trên live PostgreSQL + backend stack.
