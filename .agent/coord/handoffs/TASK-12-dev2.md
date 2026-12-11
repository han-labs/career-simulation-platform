# Handoff Report — TASK-12 (DEV2)

## 1. Task ID & Trạng thái
- **Task ID:** `TASK-12` (`TASK-12-frontend-student-hr-ai-guards-polish.md`, Wave 6 Frontend)
- **Owner:** DEV2 (`frontend/**`) — branch `dev2_initialization_ready` (merged cleanly with `jobvibe_refactor_plan@ed771af`)
- **Cross-Review Process:** Đã khôi phục quy trình Cross-Review độc lập `DEV1 ↔ DEV2` theo `.agent/coord/tasks/TASK-12-frontend-student-hr-ai-guards-polish.md` & `.agent/coord/BOARD.md` (chuyển sang `[REVIEW_READY][TASK-12]` cho DEV1 & Coordinator).
- **Trạng thái:** `SELF_TESTED` (pass 100% frontend gates: `eslint --max-warnings=0`, `57/57` Vitest files / `569/569` tests gồm `translate.test.js`, `vite build`, và live Chromium Playwright E2E Desktop `1440×900` + Mobile `390×844` EN/VI với `0` console/page errors và `0` horizontal overflow trên API fixture khớp Wave 6 contract).

---

## 2. Nội dung đã triển khai

### 2.1 Quyết định UI/UX từ `ui-ux-pro-max`
- Tham chiếu `.agents/skills/ui-ux-pro-max/SKILL.md` và chạy `scripts/search.py` với `--domain ux` cho mẫu `"radio selection group card focus"` và `"destructive warning banner confirm dialog"`:
  - Option card full-width với nút radio ghim trên-trái (`18px`), phân tách trạng thái hover / focus-visible / checked bằng viền & nền xanh nhạt, touch-friendly trên mobile `390px`.
  - Cảnh báo soft guard màu hổ phách (`#fffbeb` / `#fcd34d` / `#92400e`) tách biệt ngữ cảnh cảnh báo với action nguy hiểm; không xóa dữ liệu ứng viên ngoài ý muốn.
- Giữ nhất quán CSS tokens của JobVibe (plain CSS, `lucide-react` icons, WCAG AA contrast, không Tailwind CSS, đầy đủ EN/VI và 5 trạng thái `loading` / `empty` / `error` / `success` / `disabled`).

### 2.2 Part A — Student Attempt, Quick Quiz & Completion UX (`A1`–`A2`)
1. **A1 — Sửa vỡ layout radio `Quick quiz for HR` (`CoreSimulationPage.jsx`, `frontend/src/styles/index.css`):**
   - Khắc phục nguyên nhân gốc tại `.core-flow input:not([type="checkbox"])` (`width: 100%`) làm radio kéo giãn 100% và đẩy nhãn lệch dòng bằng cách loại trừ `:not([type="radio"])`.
   - Áp dụng layout thẻ `.core-quiz-card`, `.core-quiz-options`, `.core-quiz-option-card` để radio ghim trên-trái căn hàng thẳng tắp với nội dung câu trả lời trên cả Desktop `1440px` và Mobile `390px`.
2. **A2 — Redesign trang Hoàn tất & `SubmissionSummaryModal` (`CoreSimulationResultsPage.jsx`, `SubmissionSummaryModal.jsx`, `CoreDashboardPage.jsx`, `profiles.css`):**
   - Hero xác nhận gọn gàng (`Application submitted!` / `CV application submitted!`), subtitle rõ tên công ty & vị trí, meta pills (`Submitted at ...`, `Attempt #N`).
   - Gỡ bỏ link thô `/api/v2/completions/{id}/certificate`; thay bằng nút in-app **`View submitted work`** mở `SubmissionSummaryModal` (gọi `GET /v2/enrollments/{id}/submission-summary`) hiển thị CV đã nộp, nội dung bài làm từng task (`contentText`, link an toàn `sanitizeHttpUrl`, tên file), và câu trả lời Quick Quiz.
   - Đưa `<RecruitmentConsent>` vào `<details className="core-sharing-disclosure">` mặc định thu gọn (`Manage data sharing preferences`) dưới 3 CTA chính (`Track application status`, `View in Activity`, `Browse more jobs`).
   - Bổ sung nút **`View submitted work`** ngay trong mục `Activity` (`CoreDashboardPage.jsx` ở cả `Enrollments` đã `COMPLETED` và `Completions`, bảo vệ `c.certificateSnapshot?.scenarioTitle`).

### 2.3 Part B — 3-Pillar HR AI Evaluation UI & Ẩn AI Feedback Draft (`B1`–`B4`)
1. **B1 — ATS CV–JD Comparison Modal (`CvJdCompareModal.jsx`, `EvidenceEvaluationDrawer.jsx`, `evidenceDrawer.css`):**
   - Biến Pillar 1 SVG Donut thành nút clickable + nút **`Compare CV & JD`**; hiển thị preview 4 thanh yếu tố (`Core skills`, `Stack & tools`, `Role & level`, `Project depth`) khi có `evaluation.cvMatchDetails`.
   - Modal `CvJdCompareModal` hiển thị điểm tổng hợp + 4 thanh trọng số (`50% / 15% / 20% / 15%`), `methodologyNote`, ma trận từ khóa (`Matched`, `Partial`, `Missing / Verify`), và 2 cột `jdHighlights` + `cvHighlights` với `<mark class="ats-highlight">` tô sáng mọi `matchedTerms`.
2. **B2 — Rubric Card thực chất (`EvidenceEvaluationDrawer.jsx`, `evidenceDrawer.css`):**
   - Hiển thị `workExecutiveSummary` và pill **`Weighted Rubric Fit: {score}/100`** (`rubricWeightedScore`).
   - Mỗi tiêu chí hiển thị tên + trọng số (`%`), badge điểm & mức (`{scoreOutOf10}/10 · Strong|Adequate|Partial|Missing`), trích dẫn `evidenceQuote`, `Strength` (`strengthNote`) và `Gap / Verify` (`gapNote`); vẫn giữ nguyên văn bài làm trong `<details>` mặc định đóng.
3. **B3 — Quick Screening Quiz phân tách Logistics & Knowledge Check (`EvidenceEvaluationDrawer.jsx`):**
   - Hiển thị lưới **`HR Quick Facts`** (`quizSummary.quickFacts`) và badge **`Knowledge Check`** (`knowledgePassed/knowledgeTotal aligned`) + nhận xét từng câu (`knowledgeNotes` kèm badge `ALIGNED / NEEDS_VERIFY / MISALIGNED`) trong khi giữ Q&A đầy đủ trong `<details>`.
4. **B4 — Tạm ẩn nút AI Feedback Draft (`EvidenceEvaluationDrawer.jsx`, `DecisionEmailDialog.jsx`):**
   - Xóa gọn trigger `"Draft feedback with AI"` trong `EvidenceEvaluationDrawer.jsx` và `"Generate AI feedback"` trong `DecisionEmailDialog.jsx` (giữ nguyên nhập tay feedback draft, Email Templates, Write Custom Message, Live Email Preview và endpoint backend tương thích).

### 2.4 Part C — HR Guardrails (Bulk Conflict, Reversal Warning, Expired Jobs & Archive Flow) (`C1`–`C4`)
1. **C1 — Bulk Decision Safe-Skip & Override (`DecisionEmailDialog.jsx`, `enterpriseAnalytics.css`):**
   - Tự động tách `targets` thành `alreadyDecidedTargets` (`hrDecision === 'SHORTLISTED' | 'NOT_SUITABLE'` và không phải `!resubmittedAfterReview`) và `pendingTargets`.
   - Khi có ứng viên đã có quyết định: hiển thị banner **Conflict Guard** màu hổ phách + checkbox mặc định **bỏ chọn** (`Also include & override N already-decided candidate(s)`).
   - Gửi `skipAlreadyDecided: !overrideAlreadyDecided` trong payload `POST /v2/enterprise/applications/bulk-decision` (strictly không gửi field lạ ở single `/decision`), và hiển thị số lượng `Processed`, `Skipped (already decided)`, `Email sent`, `Failed` trong màn kết quả.
2. **C2 — Single Duplicate & Reversal Soft Guard (`DecisionEmailDialog.jsx`):**
   - Hiển thị cảnh báo khi ứng viên đã có quyết định trước đó (kèm `hrDecision` và thời gian `decisionAt || feedbackSentAt`).
   - Nếu đổi chiều quyết định (`SHORTLISTED ↔ NOT_SUITABLE`), hiện `Decision change warning` và khóa nút Submit cho đến khi HR tick **`Confirm decision change`**.
3. **C3 — Hạn chót ứng tuyển đã hết (`jobPresentation.js`, `JobListingCard.jsx`, `JobDetailView.jsx`, `EnterpriseWorkspace.jsx` + CSS):**
   - Thêm helper `isDeadlineExpired(isoString)` so sánh theo ngày lịch `Asia/Ho_Chi_Minh` (`YYYY-MM-DD < today`).
   - Hiển thị badge **`Expired`** ở `JobListingCard`, `JobDetailView`, và bảng `Job Posts` (`EnterpriseWorkspace.jsx`); khóa nút `Apply now` / `Re-apply` (`Application expired` + thông báo rõ ràng) khi hết hạn hoặc `availabilityStatus` là `ARCHIVED`/`SUSPENDED`, trong khi vẫn giữ nguyên quyền xem JD, công ty và **`View submitted application`** cho hồ sơ đã nộp (`COMPLETED`).
4. **C4 — Tab `Archived`, Bảo vệ Delete có ứng viên & Trạng thái `Applications` (`EnterpriseWorkspace.jsx`, `enterpriseHub.css`, `Applications.jsx`, `applications.css`):**
   - `deriveJobStatus()` phân biệt `PUBLISHED + AVAILABLE -> OPEN`, `PUBLISHED + ARCHIVED -> ARCHIVED`, `PUBLISHED + SUSPENDED -> CLOSED`, `DRAFT -> DRAFT` (giữ đúng draft mới có `availabilityStatus = 'ARCHIVED'` mặc định từ backend).
   - Bổ sung tab **`Archived`** (tab `All` ẩn tin `ARCHIVED`), nút icon-only **`Archive`** (`ARCHIVED`) / **`Restore`** (`AVAILABLE`), và nút **`Hide` / `Reopen`** (`SUSPENDED` / `AVAILABLE`) gọi `POST /v2/enterprise/scenarios/{id}/availability`.
   - Modal xác nhận `Delete` khi `applicantsCount > 0` hoặc backend trả `409`: giải thích lý do bảo vệ lịch sử ứng viên và cung cấp 2 nút 1-click **`Close / Hide job`** (`SUSPENDED`) và **`Archive job`** (`ARCHIVED`) thay vì cho xóa vĩnh viễn.
   - `Applications.jsx` hiển thị badge phụ **`Job archived`** / **`Job closed`** khi `entry.jobAvailability` là `ARCHIVED` hoặc `SUSPENDED` mà không ẩn lịch sử theo dõi hồ sơ.

### 2.5 Part D — Admin `AI Usage` Enterprise Consumption Metering (`AgentUsagePage.jsx`, `usageDashboard.css`)
- Bổ sung bảng **`Enterprise AI Consumption (Billing Readiness)`** bên dưới khối `AI Functional Regions`, đọc `regionsData.enterpriseUsage` (`enterpriseName`, `regionKey`, `totalRequests`, `aiRequests`, `fallbackRequests`, `totalTokens`, `estimatedCostUsd`) với định dạng số `tabular-nums`, căn phải cột số, wrapper cuộn ngang `.ai-region-logs-scroll` chống tràn mobile, và thông báo empty state rõ ràng khi mảng rỗng.

---

## 3. Danh sách file thay đổi (`32` file `frontend/**` + `1` handoff; ZERO `backend/**`)

### File mới (`2` file `frontend/**` + `1` handoff)
- `.agent/coord/handoffs/TASK-12-dev2.md`
- `frontend/src/features/enterprise/CvJdCompareModal.jsx`
- `frontend/src/features/simulations/components/SubmissionSummaryModal.jsx`

### File chỉnh sửa (`30` file `frontend/**`)
- **Admin AI Metering:** `AgentUsagePage.jsx`, `usageDashboard.css`, `usageDashboard.test.jsx`
- **Enterprise Hub, Evaluation & Guards:** `DecisionEmailDialog.jsx`, `EnterpriseAnalyticsPage.test.jsx`, `EnterpriseWorkspace.jsx`, `EnterpriseWorkspace.test.jsx`, `EvidenceEvaluationDrawer.jsx`, `EvidenceEvaluationDrawer.test.jsx`, `enterpriseAnalytics.css`, `enterpriseHub.css`, `evidenceDrawer.css`
- **Candidate Activity & Applications:** `CoreDashboardPage.jsx`, `Applications.jsx`, `applications.css`, `profiles.css`, `profiles.test.jsx`
- **Student Job Browse, Attempt & Results:** `JobDetailView.jsx`, `JobDetailView.test.jsx`, `JobListingCard.jsx`, `jobDetail.css`, `jobListingCard.css`, `CoreRecruitmentAttempt.test.jsx`, `CoreSimulationPage.jsx`, `CoreSimulationResultsPage.jsx`, `coreBrowse.test.jsx`, `jobPresentation.js`, `coreIntegration.test.jsx`, `index.css`
- **i18n EN/VI:** `discoveryMessages.js`

---

## 4. AC đã đáp ứng
- Đáp ứng 100% mục A1–A2, B1–B4, C1–C4 và Part D của `.agent/coord/tasks/TASK-12-frontend-student-hr-ai-guards-polish.md`.
- Khớp 100% hợp đồng JSON nghiêm ngặt (`fail-on-unknown-properties: true`) trong `.agent/coord/BOARD.md` và `TASK-11` (`submission-summary`, `cvMatchDetails`, `rubricWeightedScore`, `workExecutiveSummary`, `rubricAssessment`, `quizSummary`, `skipAlreadyDecided`, `skippedCount`, `decisionAt`, `jobAvailability`, `availability`, `enterpriseUsage`).
- Đáp ứng 100% phủ dịch song ngữ EN/VI trong `discoveryMessages.js` (`translate.test.js`: `0` missing strings).

---

## 5. Lệnh & bài test đã chạy
1. **Frontend Automated Quality Gate (chạy SAU lần sửa cuối cùng):**
   ```powershell
   cd frontend
   npm run check
   ```
   Gồm: `eslint . --max-warnings=0`, `vitest run` (`57` file test), và `vite build`.
2. **Real Browser Chromium Playwright E2E (`e2e_wave6.py` chạy sau lần sửa cuối cùng qua Vite dev server `http://127.0.0.1:4176` với `VITE_CORE_V2_ENABLED=true`, `VITE_AGENT_PLATFORM_ENABLED=true`):**
   - Student Desktop (`1440×900`): kiểm tra Quick Quiz radio card width (`<= 26px`) + vertical alignment, Results hero (`Application submitted!`) + collapsed `<details>` + `SubmissionSummaryModal`, Candidate Activity `View submitted work`, Applications `Job archived` badge.
   - Student Mobile (`390×844`): Expired Job Detail (`Expired` tag + disabled `Application expired` CTA, `0px` overflow).
   - HR Desktop (`1440×900`): Evaluation Drawer (3 pillars, `Weighted Rubric Fit: 88/100`, `HR Quick Facts`, `Knowledge Check`, vắng nút `Draft feedback with AI`), `CvJdCompareModal` (4 weighted ATS bars, `<mark class="ats-highlight">` snippets), `DecisionEmailDialog` Bulk safe-skip (`skipAlreadyDecided: true`, `Skipped (already decided): 1`, vắng `Generate AI feedback`), Single reversal warning + `Confirm decision change`, Enterprise Workspace `Expired` + `Archived` tab + `Restore` + 2-option guard modal `Close / Hide job` & `Archive job`.
   - Admin Desktop (`1440×900`) & Mobile Vietnamese (`390×844`): `Enterprise AI Consumption (Billing Readiness)` / `Mức tiêu thụ AI theo Doanh nghiệp (Sẵn sàng tính phí)` với `0` console/page errors và `0px` horizontal overflow.
3. **Git Scope Audit:** `git status --short`.

---

## 6. Kết quả & Evidence
- **`npm run check`:** **PASS** (`Duration: 2m3s` gộp cả `e2e_wave6.py`, exit code `0`):
  - `eslint . --max-warnings=0`: **0 errors, 0 warnings**
  - `vitest run`: **57 passed (57 test files), 569 passed (569 tests)**, `0` failed, `0` skipped
  - `vite build`: **2075 modules transformed**, built in `1.54s`
- **Chromium Playwright Real Browser QA:** **PASS** (`E2E_ALL_PASSED`, exit code `0`, `0` console/page errors, `0px` horizontal overflow trên cả Desktop `1440×900` và Mobile `390×844`, EN & VI).
  - Screenshots đã kiểm tra trực quan qua `read_file`: `01_student_quiz_desktop.png`, `02a_results_hero_desktop.png`, `02_results_modal_desktop.png`, `03_expired_job_mobile.png`, `03b_hr_drawer_desktop.png`, `04_hr_cv_jd_compare_desktop.png`, `05_hr_reversal_guard_desktop.png`, `06a_admin_usage_desktop.png`, `06_admin_usage_vi_mobile.png`.
- **`git status --short`:** Chỉ sửa/tạo 32 file trong `frontend/**` và 1 file handoff `.agent/coord/handoffs/TASK-12-dev2.md`.

---

## 7. Bài test chưa chạy / Giới hạn
- **Live Backend Integration (`TASK-11` ↔ `TASK-12`):** `NOT_RUN` / `NOT_VERIFIED` qua mạng thật vì backend cục bộ (`localhost:8080` / `localhost:8081`) chưa bật trong phiên frontend-only này; Playwright E2E dùng API route mock phản ánh chính xác envelope `{ success: true, data }` và DTO schema đã chốt của `TASK-11` / `BOARD.md`.
- Không chạy `.\mvnw.cmd verify` hay sửa bất kỳ file nào trong `backend/**`.

---

## 8. Known issues / Rủi ro
- Trong `SubmissionSummaryModal`, tên file đính kèm hay link URL được hiển thị an toàn qua `sanitizeHttpUrl()`; phần tải file nhị phân (nếu task có `FILE` deliverable) phụ thuộc endpoint tải CV/file tương ứng khi nối backend thật.
- Để đảm bảo tương thích với fixture cũ khi khởi tạo `DRAFT` (`availabilityStatus: 'ARCHIVED'`), `deriveJobStatus()` chỉ phân loại tab `Archived` khi `version.status === 'PUBLISHED' && version.availabilityStatus === 'ARCHIVED'`. Cần đảm bảo backend `TASK-11` giữ invariant chỉ `PUBLISHED` job mới chuyển trạng thái `ARCHIVED` trên màn quản lý `Job Posts` (hoặc luôn trả `PUBLISHED` khi archived).

---

## 9. Ảnh hưởng module liên quan
- `CoreSimulationResultsPage` và `CoreDashboardPage` dùng chung component `SubmissionSummaryModal.jsx` để đảm bảo nhất quán dữ liệu và trải nghiệm đọc lại bài đã nộp giữa trang Hoàn tất và Activity.
- `JobListingCard.jsx`, `JobDetailView.jsx`, và `EnterpriseWorkspace.jsx` dùng chung `isDeadlineExpired()` trong `jobPresentation.js`.
- Tất cả thay đổi giữ backward-compatibility hoàn toàn với dữ liệu phiên bản cũ (trước Wave 6 khi `cvMatchDetails`, `quizSummary`, `rubricWeightedScore`, `decisionAt`, `jobAvailability` hoặc `enterpriseUsage` chưa có hoặc rỗng).

---

## 10. Đề xuất tiếp theo
1. DEV1 tiến hành cross-review độc lập nhánh `dev2_initialization_ready` cho `TASK-12` (đối chiếu `.agent/coord/tasks/TASK-12-frontend-student-hr-ai-guards-polish.md` & `.agent/coord/BOARD.md`) và ghi kết quả vào `.agent/coord/reviews/TASK-12-review.md`.
2. Sau khi merge cả `TASK-11` (DEV1) và `TASK-12` (DEV2), kiểm thử E2E end-to-end với backend thật cho các endpoint mới Wave 6 (`GET /v2/enrollments/{id}/submission-summary`, `cvMatchDetails`/`quizSummary` thật từ LLM/fallback, `bulk-decision` `skipAlreadyDecided`, `availability` `SUSPENDED`/`ARCHIVED`, và `enterpriseUsage`).
