# Handoff Report — TASK-20 (DEV2)

## 1. Task ID & Trạng thái
- **Task ID:** `TASK-20` (Wave 8 Round 3 — Frontend UX Polish, Unified Employer Responses, Server-Anchored Closed-Book & Quiz Answer Key)
- **Branch:** `dev2_initialization_ready` (merged `jobvibe_refactor_plan@6141180`; code commit **`e8eefb6`**)
- **Trạng thái:** **`DONE`** (`eslint . --max-warnings=0` PASS, `vitest run` **62/62 files / 602/602 tests PASS**, `vite build` **2088 modules in 917ms PASS**, `Check-NoSecrets.ps1` **1344 files PASS**, `dangerouslySetInnerHTML=0`, Chromium E2E `E2E_ROUND3_ALL_PASSED` trên bản build cuối **`e8eefb6`**)

---

## 2. Nội dung đã triển khai (6 Workstreams)
1. **`Recommended for you` Single-Row Horizontal Scroll trên màn hình hẹp (`CoreCatalogPage.jsx`, `RecommendedJobsSection.jsx`, `recommendations.css`):**
   - Cập nhật trang IT Jobs (`CoreCatalogPage.jsx`) dùng `variant="horizontal"` (hỗ trợ đồng bộ cả `"horizontal"` và `"catalog"` qua `.reco-section--horizontal`).
   - Dưới `max-width: 1080px` (tablet/mobile), `.reco-grid` & `.reco-skeleton-grid` dùng `display: flex; flex-wrap: nowrap; overflow-x: auto; scroll-snap-type: x mandatory; gap: 14px;` với thẻ `flex: 0 0 min(290px, 82vw); scroll-snap-align: start;` và thanh cuộn mảnh, không chồng hàng dọc và khóa `.reco-section { min-width: 0; max-width: 100%; overflow-x: hidden; }` tránh tràn trang (`0px` page horizontal overflow).
   - Giữ `variant="compact-vertical"` trên Profile Overview xếp dọc gọn dưới Skills.

2. **My Activity Polish (`CoreDashboardPage.jsx`, `profiles.css`):**
   - **Practiced skills:** giữ logic đếm + sắp xếp Top 10 nhưng gỡ hoàn toàn huy hiệu đếm `×4` / `×2` khỏi từng chip kỹ năng.
   - **Xóa 3-metric summary card:** loại bỏ hoàn toàn `.activity-kpi-card` (`Enrollments | Completions | Quizzes completed`) khỏi cột phải My Activity.
   - **Thu gọn nút `View submitted work`:** gán class `.activity-view-work-btn` với specificity `.cs-ui .activity-experience-action .cs-button.activity-view-work-btn` (`min-height: 32px; height: 32px; min-width: 0; padding: 0 12px; font-size: 0.78125rem`) thay cho nút `44×200px` trước đây.

3. **Nâng cấp `Recruitment invitations` → `Employer responses` (`Phản hồi từ doanh nghiệp`) (`RecruitmentInbox.jsx`, `recruitmentApi.js`, `recruitmentMessages.js`, `profiles.css`):**
   - Đổi tiêu đề và nhãn tương ứng sang **`Employer responses`** (**`Phản hồi từ doanh nghiệp`**) ở cả compact & full mode.
   - Hỗ trợ đủ tất cả trạng thái với màu pill riêng: `INVITED` / `PENDING` / `ACCEPTED` (blue/green), `NOT_SUITABLE` / `DECLINED` (`Polite rejection` / `Từ chối lịch sự` — muted rose), `FEEDBACK` (`HR feedback` / `Nhận xét HR` — indigo). Giữ `canRespondToInvitation` khóa chỉ-đọc toàn bộ item không phải legacy `PENDING`.
   - Cột phải My Activity chỉ hiện **3 mục mới nhất**; thêm nút **`View all`** (`Xem thêm`) gọn ở chân thẻ mở `Dialog` rộng gồm **ô Search** (lọc theo tên vị trí, công ty, nội dung), **Filter pills** (`All` / `Invited` / `Not suitable` / `Feedback`), **Sort dropdown** (`Newest` / `Oldest`), trạng thái rỗng kèm nút `Reset filters`, và mở rộng xem nội dung HR + link `View job` ngay trong từng dòng.

4. **Closed-Book Hardening & Policy trong Job Wizard (`useAttemptIntegrity.js`, `CoreSimulationPage.jsx`, `index.css`, `wizardUtils.js`, `WizardStepExperience.jsx`, `jobWizard.css`):**
   - **Server-anchored countdown:** tính thời gian còn lại theo `enrollment.deadlineAt` (hoặc `startedAt`/`enrolledAt` + `timeLimitMinutes`), định dạng `MM:SS` (amber `< 5 phút`, red `< 1 phút`), không reset khi thoát/vào lại hoặc đổi task. Khi về `00:00`, khóa chỉnh sửa `<fieldset>` của bài làm, hiện thông báo `"Time limit reached. Please review and submit your saved work."` và vẫn cho phép bấm nộp bài đã lưu (`Submit task`).
   - **Copy / Cut / Text selection & PrintScreen:** chặn `copy` / `cut` trên nội dung đề bài & câu hỏi (hiện thông báo bảo vệ, vẫn cho ứng viên sửa/nhập bình thường trong `<textarea>`/`<input>`), áp `core-closed-book-prompt` (`user-select: none`) lên khung đề bài/instructions/resources/quiz-legend, bắt phím `PrintScreen` (`keydown`/`keyup` có dedupe) hiện cảnh báo và gửi event hợp lệ chuẩn schema `V39` (`kind: 'TAB_HIDDEN'`).
   - **Persisted `interruptionCount` & cảnh báo vượt ngưỡng:** khởi tạo từ `enrollment.interruptionCount ?? 0` chống double-counting qua reload/refetch; khi `interruptionCount > maxInterruptions`, hiển thị banner đỏ nổi bật đầu workspace.
   - **Retake Limit (`409 CONFLICT`):** bắt HTTP `409` khi vượt `maxAttempts` ở bài Đề kín để hiện card thông báo rõ ràng kèm link **`View existing submission`** / **`View in Activity`**.
   - **Wizard Settings:** khi HR chọn `Closed-book`, hiện nhóm **`Closed-Book policy`** gồm 3 ô số (`Time limit (min)` 5..240 mặc định 45, `Max interruptions before alert` 1..20 mặc định 3, `Max attempts` 1..5 mặc định 1) đồng bộ vào `metadata.closedBookPolicy` (và đọc ngược từ `metadata.closedBookPolicy ?? provenance.closedBookPolicy`).

5. **Quick Screening Quiz — Optional `correctOption` & Honest Verdicts (`WizardStepQuiz.jsx`, `wizardUtils.js`, `EvidenceEvaluationDrawer.jsx`, `evidenceDrawer.css`, `jobWizard.css`):**
   - Đổi phụ đề sang `"Optional answer key: mark a correct option for knowledge checks, or leave blank for HR logistics questions."` và thêm nút toggle **`Answer key`** / **`Correct`** cho từng đáp án `SINGLE_CHOICE` (tự cập nhật/gỡ nếu HR sửa/xóa lựa chọn hoặc đổi sang `TEXT`).
   - Bổ sung hiển thị badge verdict `CORRECT` (`Correct` / `Đúng` — xanh lá), `INCORRECT` (`Incorrect` / `Sai` — đỏ), `HR_REVIEW` / `INFO_ONLY` (`HR Info` / `Thông tin HR` — xám slate), giữ tương thích ngược các verdict cũ (`ALIGNED` / `NEEDS_VERIFY` / `MISALIGNED`).

6. **HR Evaluation Drawer — Prominent Top Closed-Book Integrity Alert Banner (`EvidenceEvaluationDrawer.jsx`, `evidenceDrawer.css`):**
   - Đọc `evaluation.integrityAlert` (`closedBook`, `totalInterruptions`, `tabHiddenCount`, `fullscreenExitCount`, `maxInterruptions`, `attemptNumber`, `durationMinutes`, `flaggedHighRisk`).
   - Khi `closedBook && (totalInterruptions > 0 || flaggedHighRisk)`, render banner cảnh báo ở **trên cùng thân drawer** (dưới header/action bar và ngay trên thông báo AI + Pillar 1): mức vàng (amber) khi `1 <= total <= max`, mức đỏ (`flaggedHighRisk`) khi vượt ngưỡng.

---

## 3. Danh sách file thay đổi (chỉ `frontend/**`)
- **Tạo mới (1 file):** `frontend/src/features/round3UatFeatures.test.jsx`
- **Chỉnh sửa (21 files):**
  - Recommendations & Catalog: `CoreCatalogPage.jsx`, `RecommendedJobsSection.jsx`, `recommendations.css`
  - My Activity & Employer Responses: `CoreDashboardPage.jsx`, `profiles.css`, `RecruitmentInbox.jsx`, `recruitmentApi.js`, `Recruitment.test.jsx`, `round2UatPolish.test.jsx`
  - Closed-Book Attempt & Styling: `useAttemptIntegrity.js`, `CoreSimulationPage.jsx`, `styles/index.css`
  - Job Wizard & HR Evaluation Drawer: `wizardUtils.js`, `WizardStepExperience.jsx`, `WizardStepQuiz.jsx`, `jobWizard.css`, `EvidenceEvaluationDrawer.jsx`, `evidenceDrawer.css`
  - i18n EN/VI: `recruitmentMessages.js`, `simulationMessages.js`, `workspaceMessages.js`

---

## 4. AC đã đáp ứng
- Đáp ứng đủ cả 6 hạng mục `TASK-20` theo hợp đồng Round 3 (`BOARD.md` + `TASK-19@c8cd26b`).
- `0` sử dụng `dangerouslySetInnerHTML`.
- `100%` song ngữ EN/VI (`translate.test.js` 7/7 PASS) + chuyển cờ trực tiếp trên Mobile/Desktop.
- `scrollWidth <= clientWidth` trên cả Mobile IT Jobs (carousel cuộn ngang mượt 1 hàng) & My Activity tiếng Việt.

---

## 5. Lệnh & bài test đã chạy (sau bản sửa cuối `e8eefb6`)
1. `Set-Location frontend; $env:VITE_CORE_V2_ENABLED='true'; $env:VITE_AGENT_PLATFORM_ENABLED='true'; $env:VITEST_MAX_WORKERS='2'; npm run check`
2. `.\scripts\Check-NoSecrets.ps1` + quét `dangerouslySetInnerHTML` trên `frontend\src`
3. Playwright headless Chromium trên `npm run preview -- --port 4178 --strictPort --host 127.0.0.1` (`verify_round3.py`):
   - Desktop (`1440×900`, EN): `/dashboard?tab=activity` (xác nhận bỏ 3-KPI card, bỏ `×2`, `bounding_box` nút `View submitted work` = `32px`, card `Employer responses` 1 dòng + Top 3 + modal `View all (4)` với Search/Filter/Sort), `/simulations/security-lab?enrollment=55` (countdown từ `deadlineAt`, banner vượt ngưỡng `4/3`, khóa copy đề bài), `/enterprise/analytics/10` (Drawer HR có Top Integrity Alert Banner nằm trên Pillar 1 + các pill `CORRECT`/`INCORRECT`/`HR_REVIEW`).
   - Mobile (`390×844`): `/simulations` (card `Recommended for you` nằm ngang cạnh nhau, `0px` tràn trang), `/dashboard?tab=activity` bấm chuyển VI (`Phản hồi từ doanh nghiệp`, `Từ chối lịch sự`, `Nhận xét HR`, `Xem thêm (4)`, `0px` tràn trang).

---

## 6. Kết quả & Evidence
- `eslint . --max-warnings=0`: **PASS** (0 errors, 0 warnings).
- `vitest run`: **PASS** — **62/62 files, 602/602 tests passed** (bao gồm `round3UatFeatures.test.jsx` 5/5, `round2UatPolish.test.jsx` 9/9, `translate.test.js` 7/7, `Recruitment.test.jsx` 6/6, `CoreRecruitmentAttempt.test.jsx` 3/3, `EvidenceEvaluationDrawer.test.jsx` 2/2, `JobWizardPage.test.jsx` 8/8, `recommendations.test.jsx` 5/5, `coreBrowse.test.jsx` 24/24).
- `vite build`: **PASS** (`2088 modules transformed` trong `917ms`).
- `Check-NoSecrets.ps1`: **PASS** (`0` secrets across `1344` files); `dangerouslySetInnerHTML`: `0` matches.
- **Playwright Chromium E2E (`verify_round3.py`):** **PASS (`E2E_ROUND3_ALL_PASSED`)** — `0` console errors, `0` uncaught page errors, `0px` page horizontal overflow trên mọi viewport/ngôn ngữ. *Lưu ý trung thực:* dùng route-level API mocks khớp hợp đồng `TASK-19@c8cd26b` vì backend nằm trên nhánh `jobvibe_dev1_initialization`.

---

## 7. Bài test chưa chạy
- Live-stack full E2E nối trực tiếp Spring Boot + PostgreSQL 17 của `TASK-19` (`c8cd26b`): `NOT_RUN` trên nhánh riêng `dev2_initialization_ready` (chờ Coordinator ghép hai nhánh).
- `.\mvnw.cmd verify`: nằm ngoài phạm vi `frontend/**`.

---

## 8. Known issues / Rủi ro
- Hai bộ test cũ (`round2UatPolish.test.jsx` & `Recruitment.test.jsx`) đã được cập nhật đúng với thay đổi chủ đích của Round 3 (xóa KPI card / `×2`, đổi nhãn `Employer responses` / `Phản hồi từ doanh nghiệp`).
- Sự kiện `PrintScreen` gửi `kind: 'TAB_HIDDEN'` theo ràng buộc `CHECK (kind IN ('TAB_HIDDEN', 'FULLSCREEN_EXIT'))` của `V39` vì `V1–V55` đóng băng; không gây lỗi 400/500 từ DB/Jackson.

---

## 9. Ảnh hưởng module liên quan
- Khớp hoàn toàn với additive contracts của **`TASK-19@c8cd26b`** (`Received`, `ClosedBookPolicy`, `Enrollment.{deadlineAt, closedBookPolicy, interruptionCount}`, `ScreeningQuestion.correctOption`, `QuizKnowledgeItem.verdict`, `IntegrityAlertSummary`).

---

## 10. Đề xuất tiếp theo
1. DEV1 cross-review commit **`e8eefb6`**.
2. Coordinator hợp nhất `jobvibe_dev1_initialization` (`c8cd26b`) và `dev2_initialization_ready` (`e8eefb6`), khởi chạy Docker PostgreSQL + Spring Boot + Frontend để chạy `mvnw verify` và smoke test E2E end-to-end toàn stack trước khi đóng Wave 8 Round 3.
