# TASK-37 (DEV2 — Frontend) Handoff Report

## 1. Task ID & Trạng thái
- **Task:** `TASK-37` — Pre-Defense Production Bugfix Sprint (Frontend)
- **Branch:** `dev2_initialization_ready` (đồng bộ từ `origin/main@e0562ba`)
- **Code Commit SHA:** `d0e05a1` (`d0e05a1b4b7db276dc40494b44cc61ecf3337caf` — `35` files strictly trong `frontend/**`; `0` thay đổi backend/sidebar)
- **Trạng thái:** `DONE (ESLint 0 warnings / 618 Vitest / Vite Build / Playwright Chromium Desktop+762px+Mobile+EN+VI Verified — Ready for Review)`

---

## 2. Nội dung đã triển khai
1. **P1 — Bảo vệ trạng thái đã chốt (`NOT_SUITABLE` / `INVITED` / `SHORTLISTED`) khi HR mở `View CV` / `View work` / `View analysis` (`recruitmentApi.js`, `CandidateParticipants.jsx`, `EvidenceEvaluationDrawer.jsx`):**
   - Bổ sung helper dùng chung `resolveEvaluatedStage(currentRow, evaluation)` trong `recruitmentApi.js`: giữ nguyên tuyệt đối trạng thái đã chốt (`INVITED`, `NOT_SUITABLE`, `SHORTLISTED`, cũng như `REVIEWED` nếu payload GET không cập nhật mới), **chỉ** nâng lên `REVIEWING` khi hồ sơ đang ở `SUBMITTED` / `SHARED` / rỗng và chưa có `hrDecision`.
   - Áp dụng đồng bộ cả ở `CandidateParticipants.handleEvaluated` (lưu `rawRowsRef` qua `useMemo` + `useEffect` để đối chiếu hàng gốc khi `GET /evaluation` không trả về hoặc trả `REVIEWING`) lẫn `EvidenceEvaluationDrawer` (`reviewStage` và `hrDecision`). Thêm label `'SUBMITTED': 'Submitted'` vào `STAGE_BADGES`.
2. **P1 — 404 Page không lộ nút `Open Admin Studio` cho người dùng thường & Redirect `/how-it-works` (`App.jsx`):**
   - `NotFoundPage` đọc `useOutletContext()?.role`: chỉ hiển thị `secondaryAction` `"Open Admin Studio"` (`/admin`) khi `role === 'ADMIN' || role === 'ADMINISTRATOR'`; khách vãng lai, `STUDENT`, `ENTERPRISE` chỉ thấy nút về trang chủ.
   - Bổ sung route `<Route path="how-it-works" element={<Navigate to="/#how-it-works" replace />} />` để truy cập trực tiếp `/how-it-works` chuyển hướng sạch không dính 404.
3. **P1 — Ưu tiên hiển thị `targetRole` trước `title` (`EnterpriseAnalyticsPage.jsx`, `SearchableJobPicker.jsx`, `TalentMatchDetailsDialog.jsx`, `TalentDiscoveryView.jsx`, `ProfileExperienceList.jsx`):**
   - Sửa H1 trên `/enterprise/analytics/:scenarioId`, bộ lọc & badge filter trong `EnterpriseAnalyticsPage.jsx` ưu tiên `targetRole || title` (hiển thị `program.title` phụ ở subtitle nếu khác `targetRole`).
   - Đồng bộ `targetRole || title` ở `SearchableJobPicker.jsx` (`displayTitle` & danh sách option), `TalentMatchDetailsDialog.jsx`, `TalentDiscoveryView.jsx` (`jobTitle` khi nội suy thư mời), và `ProfileExperienceList.jsx` (thẻ `Open positions` trên `/enterprise/profile`).
4. **P2 — Polish HR Evaluation Drawer & Talent Discovery (`EvidenceEvaluationDrawer.jsx`, `evidenceDrawer.css`, `TalentMatchDetailsDialog.jsx`, `HighlightedSnippet.jsx`, `recruitmentApi.js`, `enterpriseAnalytics.css`, `enterpriseAnalyticsMessages.js`):**
   - **Gỡ nút `Compare CV & JD` trùng lặp:** thay `<button className="evidence-donut-btn">` quanh `MatchDonut` bằng `<div className="evidence-donut-wrap">`, giữ duy nhất 1 nút `"Compare CV & JD"` ở `.evidence-panel-head`.
   - **Đổi nhãn `"3-Pillar ATS Breakdown"` → `"4-Pillar ATS Breakdown"`** trong `TalentMatchDetailsDialog.jsx` + bản dịch VI `'Phân tích ATS 4 trụ cột'`.
   - **Chuẩn hóa hạn nộp `DD/MM/YYYY`:** trích xuất `formatDeadlineDate(value, locale)` trong `recruitmentApi.js` (dùng `'en-GB'` / `'vi-VN'` kèm `timeZone: 'UTC'` cho các timestamp ranh giới `00:00:00Z` / `23:59:59Z` từ Wizard để tránh nhảy sai +1 ngày ở múi giờ Việt Nam) và dùng chung ở `EnterpriseAnalyticsPage.jsx` + `SearchableJobPicker.jsx`.
   - **Word boundaries chuẩn trong `HighlightedSnippet.jsx`:** dùng regex `(?<![A-Za-z0-9\p{L}])(${terms})(?![A-Za-z0-9\p{L}])` với cờ `'giu'`, ngăn `"Git"` xé `"github.com"` và ngăn `"Chi"` match bên trong từ khác (`"Chinh"`).
   - **Khắc phục tràn modal trên màn hình `762px`:** giới hạn `.cs-ui.cs-dialog.enterprise-modal[open]` ở `max-height: min(85dvh, calc(100dvh - 32px))`, cuộn mượt `.cs-dialog-body`, và ghim dính (sticky) thanh nút `.enterprise-modal-actions` (`Cancel` / `Send`) luôn trong tầm bấm. Toàn bộ modal custom (`Dialog`, `SubmissionConfirmationDialog`, history overlays) đều có `role="dialog" aria-modal="true"`.
5. **P2 — Jobi Chat Composer (`StudentAgentChat.jsx`):**
   - Xóa `text` & `composer.current.value` ngay khi bắt đầu `submit('messages')` (khi bấm nút `Send message` lẫn khi nhấn `Enter` không Shift/IME), giữ bản lưu `localStorage` để phục hồi draft nếu tab rớt trước khi API xác nhận và khôi phục lại ô nhập nếu request bị từ chối khi người dùng chưa gõ mới; chặn `\n` sót lại sau `Enter` trong vòng 150ms qua `enterClearedAt`.
6. **P3 — 5 Polish trực quan (`quizInterpretations.js`, `CoreDashboardPage.jsx`, `EnterpriseAnalyticsPage.jsx`, `EnterpriseWorkspace.jsx`, `CompanyAvatar.jsx`, `SimulationCard.jsx`, `DiscoverySection.jsx`, `ProfileExperienceList.jsx`, `JourneySection.jsx`, các simulation pages + `ErrorBoundary.jsx`):**
   - Hết lặp kết luận quiz ở Student Activity (`Assessment results`): xóa trùng `badgeLabel: headline` với các quiz phi-RIASEC trong `quizInterpretations.js` và chặn `badgeLabel !== headline` ở `CoreDashboardPage.jsx`.
   - Số ít/nhiều chuẩn ngữ pháp EN (`1 applicant` vs `2 applicants`) ở `EnterpriseAnalyticsPage.jsx` và `EnterpriseWorkspace.jsx` (`applicant: ứng viên`).
   - Chặn `<img>` rỗng `0x0` khi URL là `null` / `'null'` / `'undefined'` / rỗng ở `CompanyAvatar.jsx`, `SimulationCard.jsx`, `DiscoverySection.jsx`, `ProfileExperienceList.jsx`.
   - Landing `/` `"How It Works"`: tài khoản `ENTERPRISE` thấy CTA `"Manage applicants"` (`/enterprise/analytics`) thay vì `"Track applications"`.
   - Gỡ bỏ thẻ `<main>` lồng bên trong `<Outlet />` của `AppShell` tại `CoreSimulationPage.jsx`, `CoreSimulationResultsPage.jsx`, `SimulationDetailPage.jsx`, `SimulationCatalogPage.jsx`, `SimulationAttemptPage.jsx`, `ErrorBoundary.jsx` để trang giữ duy nhất 1 landmark `<main id="main-content">`.

---

## 3. Danh sách file thay đổi (`35` files strictly trong `frontend/**`)
- `frontend/src/app/App.jsx`
- `frontend/src/app/uc07Cleanup.test.jsx`
- `frontend/src/features/agents/StudentAgentChat.jsx`
- `frontend/src/features/agents/studentAgentIntegration.test.jsx`
- `frontend/src/features/assessment/data/quizInterpretations.js`
- `frontend/src/features/enterprise/CandidateParticipants.jsx`
- `frontend/src/features/enterprise/EnterpriseAnalyticsPage.jsx`
- `frontend/src/features/enterprise/EnterpriseAnalyticsPage.test.jsx`
- `frontend/src/features/enterprise/EnterpriseWorkspace.jsx`
- `frontend/src/features/enterprise/EvidenceEvaluationDrawer.jsx`
- `frontend/src/features/enterprise/EvidenceEvaluationDrawer.test.jsx`
- `frontend/src/features/enterprise/HighlightedSnippet.jsx`
- `frontend/src/features/enterprise/SearchableJobPicker.jsx`
- `frontend/src/features/enterprise/TalentDiscoveryView.jsx`
- `frontend/src/features/enterprise/TalentMatchDetailsDialog.jsx`
- `frontend/src/features/enterprise/enterpriseAnalytics.css`
- `frontend/src/features/enterprise/evidenceDrawer.css`
- `frontend/src/features/enterprise/recruitmentApi.js`
- `frontend/src/features/guidance/pages/CoreDashboardPage.jsx`
- `frontend/src/features/landing/components/DiscoverySection.jsx`
- `frontend/src/features/landing/components/JourneySection.jsx`
- `frontend/src/features/landing/landingFlows.test.jsx`
- `frontend/src/features/profiles/ProfileExperienceList.jsx`
- `frontend/src/features/round2UatPolish.test.jsx`
- `frontend/src/features/round5PackBFeatures.test.jsx`
- `frontend/src/features/simulations/components/CompanyAvatar.jsx`
- `frontend/src/features/simulations/components/SimulationCard.jsx`
- `frontend/src/features/simulations/pages/CoreSimulationPage.jsx`
- `frontend/src/features/simulations/pages/CoreSimulationResultsPage.jsx`
- `frontend/src/features/simulations/pages/SimulationAttemptPage.jsx`
- `frontend/src/features/simulations/pages/SimulationCatalogPage.jsx`
- `frontend/src/features/simulations/pages/SimulationDetailPage.jsx`
- `frontend/src/shared/i18n/discoveryMessages.js`
- `frontend/src/shared/i18n/enterpriseAnalyticsMessages.js`
- `frontend/src/shared/ui/ErrorBoundary.jsx`

---

## 4. Acceptance Criteria đã đáp ứng
- [x] `NotFoundPage` ẩn hoàn toàn nút `"Open Admin Studio"` với Guest/`STUDENT`/`ENTERPRISE` và `/how-it-works` redirect sang `/#how-it-works`.
- [x] Mở `View CV` / `View work` / `View analysis` giữ nguyên trạng thái `NOT_SUITABLE` / `INVITED`, chỉ nâng `SUBMITTED`/`SHARED` lên `Employer reviewing`.
- [x] `targetRole` được ưu tiên hiển thị tại `EnterpriseAnalyticsPage`, `SearchableJobPicker`, `TalentMatchDetailsDialog`, `TalentDiscoveryView`, và `ProfileExperienceList`.
- [x] `EvidenceEvaluationDrawer` chỉ giữ 1 nút `"Compare CV & JD"`, `TalentMatchDetailsDialog` đổi thành `"4-Pillar ATS Breakdown"`, hạn nộp thống nhất `DD/MM/YYYY`, `HighlightedSnippet` giữ ranh giới từ chuẩn, và modal `"Send HR decision & email"` gọn trong `85dvh` với nút gửi luôn hiển thị trên màn hình cao `762px`.
- [x] Jobi composer xóa chữ ngay lập tức khi bấm `Send message` hoặc nhấn `Enter`, không đọng `\n`.
- [x] Kết luận quiz trong Student Activity hiển thị đúng 1 lần; `"1 applicant"` chia số ít chuẩn; không tạo `<img>` `0x0`; Landing HR CTA dẫn sang `/enterprise/analytics`; trang `/simulations/:slug` giữ đúng 1 landmark `<main>`.

---

## 5. Lệnh & bài test đã chạy (sau lần sửa code cuối cùng)
1. **Full Frontend Check (`task-7219`):**
   `cd frontend; $env:VITEST_MAX_WORKERS=2; npm run check` (`eslint . --max-warnings=0`, `vitest run`, `vite build`).
2. **Real Playwright Chromium Verification (`task-7242`):**
   Chạy `verify_task37.py` trên Vite dev server cục bộ (`127.0.0.1:4173`, `VITE_CORE_V2_ENABLED=true`, `VITE_AGENT_PLATFORM_ENABLED=true`, API `/api/**` mocked theo contract) với viewport `1440x900`, `1280x762`, `1280x800`, và Mobile `390x844` (EN & VI).
3. **Hygiene & Scope Scans (`task-7249`):**
   - `.\scripts\Check-NoSecrets.ps1`
   - `git diff --name-only e0562ba -- ':!frontend/**'`
   - `git grep -n "dangerouslySetInnerHTML" ...`

---

## 6. Kết quả & Evidence
- **`npm run check` (`task-7219`):** **PASS** (`eslint . --max-warnings=0`: `0` warnings/errors; `vitest run`: **`64` test files / `618` tests PASS**; `vite build`: sạch trong `1.92s`).
- **Playwright Chromium E2E (`task-7242` -> `ALL_TASK37_CHROMIUM_E2E_PASSED`):**
  - `[CHECK 1-2 PASSED]`: `Open Admin Studio` count `= 0` cho Guest/`STUDENT`/`ENTERPRISE` và `1` cho `ADMIN`; `/how-it-works` redirect sang `/#how-it-works`; HR thấy CTA `Manage applicants` → `/enterprise/analytics`; `/simulations` có `0` `<img>` rỗng/`src="null"`; `/simulations/senior-ai-eng` có đúng `1` `<main>`.
  - `[CHECK 3-4 PASSED]`: Analytics hiển thị `Senior AI Engineer`, `31/12/2026`, `1 applicant`; mở `View analysis` trên `NOT_SUITABLE` giữ nguyên `'Not suitable'` & `select === 'NOT_SUITABLE'`, chỉ có `1` nút `"Compare CV & JD"`, regex highlight `"Git"` & `"Chi"` trên `"https://github.com/user using Git and Chinh quy."` chỉ sáng `["Git"]`; dialog trên màn hình `1280x762` cao `<= 85dvh` với nút Send nằm gọn `<= 762px`; Talent Discovery Mobile VI `390x844` hiện `'Hạn nộp: 31/12/2026'`, `'Phân tích ATS 4 trụ cột'`, `scrollWidth <= innerWidth` (`0` overflow) và `0` page errors.
  - `[CHECK 5-6 PASSED]`: Student Activity hiển thị kết luận `Curious Analytical Explorer · Product & Interface Creator` đúng `1` lần; Jobi bấm nút `Send message` và nhấn `Enter` đều xóa trắng textarea ngay lập tức (`""`) và gửi đủ 2 request.
- **Hygiene & Scope (`task-7249`):** `Check-NoSecrets PASSED` (`1423` files); `0` file sửa ngoài `frontend/**`; `0` `dangerouslySetInnerHTML`.

---

## 7. Bài test chưa chạy (`NOT_RUN`)
- Full-stack E2E chạy cùng backend Spring Boot & PostgreSQL thật (`NOT_RUN` trên nhánh frontend; `/api/**` được mock theo contract trong Playwright).

---

## 8. Known issues / Rủi ro
- Đối với backend endpoint `GET /v2/enterprise/applications/{id}/evaluation`, nếu server chưa trả về `reviewStage` mới nhất cho hồ sơ đã quyết định, frontend hiện đã bảo vệ bằng `resolveEvaluatedStage` không bao giờ hạ cấp `INVITED`/`NOT_SUITABLE`/`SHORTLISTED` về `REVIEWING`.

---

## 9. Ảnh hưởng module liên quan
- Gói thay đổi gọn trong `frontend/**`; dùng chung `formatDeadlineDate` & `resolveEvaluatedStage` tại `recruitmentApi.js`, bảo toàn toàn bộ sidebar Enterprise & layout `AppShell`.

---

## 10. Đề xuất tiếp theo
- Sẵn sàng để **Coordinator / DEV1** review commit `d0e05a1` và merge tích hợp cho đợt kiểm thử toàn stack trước bảo vệ.
