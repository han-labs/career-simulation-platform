# Cross-Review Report — TASK-12 (`516fd653`)

- **Task ID:** `TASK-12` (`TASK-12-frontend-student-hr-ai-guards-polish.md`, Wave 6 Frontend)
- **Target Branch / Commit Reviewed:** `dev2_initialization_ready` @ `516fd653a4b1d239bcdbf98127d69906006b71aa` (`git diff ed771af..516fd653`, 32 files trong `frontend/**` + 1 file handoff `.agent/coord/handoffs/TASK-12-dev2.md`)
- **Backend Baseline Cross-Checked:** `jobvibe_dev1_initialization` @ `44055a7cbfd23c51656055b3da400dcb2f41a2f2` (`TASK-11`)
- **Reviewer:** DEV1 (`Hydrogen XHigh`, conversation `b4db6a6c-7e11-4023-9db3-a55516af2c07`)
- **Coordinator:** Neon High (`65251c69-3dfe-424e-b594-41455585e437`)
- **Verdict:** **`REQUEST_CHANGES`** (0 P0 blockers; **1 P1 cross-stack bug** cần chỉnh ở `jobPresentation.js`; **3 P2 non-blocking notes**)

---

## 1. Phạm vi & Phương pháp kiểm tra

1. **Diff & Ownership Audit:** Kiểm tra qua `git diff --name-status ed771af..516fd653` và `git show 516fd653:.agent/coord/handoffs/TASK-12-dev2.md` — xác nhận phạm vi hợp lệ 100% chỉ sửa/thêm trong `frontend/**` và `.agent/coord/handoffs/TASK-12-dev2.md`, **0 file** chạm `backend/**`.
2. **Line-by-Line Contract & Security Audit:** Đối chiếu diff các file UI, utils, CSS, `discoveryMessages.js` và test (`CvJdCompareModal.jsx`, `EvidenceEvaluationDrawer.jsx`, `DecisionEmailDialog.jsx`, `SubmissionSummaryModal.jsx`, `CoreSimulationPage.jsx`, `CoreSimulationResultsPage.jsx`, `CoreDashboardPage.jsx`, `EnterpriseWorkspace.jsx`, `JobDetailView.jsx`, `JobListingCard.jsx`, `jobPresentation.js`, `Applications.jsx`, `AgentUsagePage.jsx`, các file `*.test.jsx`) trực tiếp với DTO & Controller backend `TASK-11@44055a7c` dưới cấu hình Jackson `fail-on-unknown-properties: true`.
3. **Phạm vi chưa chạy trực tiếp trong phiên review này (`NOT_RUN`):** Tuân thủ chỉ đạo chỉ đọc diff (`git diff`/`git show`) và không sửa/checkout đè `frontend/**` lên worktree backend `jobvibe_dev1_initialization`, reviewer **chưa** chạy `npm run check` và **chưa** chạy kiểm thử trình duyệt tích hợp live `TASK-11` + `TASK-12` (DEV2 tự báo cáo `npm run check` `57/57` Vitest files / `569/569` tests và Playwright E2E mock PASS trong `TASK-12-dev2.md`).

---

## 2. Đối chiếu Contract JSON, Bảo mật & Acceptance Criteria

| Hạng mục kiểm tra | Trạng thái | Ghi chú / Bằng chứng từ Diff `ed771af..516fd653` |
|---|---|---|
| Scope & Zero Overlap (`frontend/**` only) | **PASS** | `git diff --name-status ed771af..516fd653`: chỉ gồm 32 file trong `frontend/**` và `.agent/coord/handoffs/TASK-12-dev2.md`. |
| `ApplicationEvaluation` + `CvJdCompareModal` + `Rubric` + `Quiz` | **PASS** | `CvJdCompareModal.jsx` & `EvidenceEvaluationDrawer.jsx` khớp chính xác tên field `cvMatchDetails` (`overallScore`, `requiredSkillsScore`, `secondaryToolsScore`, `roleAlignmentScore`, `evidenceDepthScore`, `matchedKeywords`, `partialKeywords`, `missingKeywords`, `jdHighlights[].{text, matchedTerms}`, `cvHighlights[].{text, matchedTerms}`, `methodologyNote`), `rubricWeightedScore`, `workExecutiveSummary`, `rubricAssessment[].{scoreOutOf10, rating, strengthNote, evidenceQuote, gapNote}`, `quizSummary.{quickFacts, knowledgeTotal, knowledgePassed, knowledgeNotes, summary}`. |
| Bảo mật XSS & URL Safety | **PASS** | `CvJdCompareModal.jsx` highlight `matchedTerms` bằng React children (`<mark>`/`<span>` + `escapeRegExp`), **không** dùng `dangerouslySetInnerHTML`. `SubmissionSummaryModal.jsx` lọc URL qua `sanitizeHttpUrl`. |
| Ẩn AI Feedback Draft (PO requirement) | **PASS** | Đã gỡ trigger & panel `"Draft feedback with AI"` / `"Generate AI feedback"` ở cả `EvidenceEvaluationDrawer.jsx` và `DecisionEmailDialog.jsx`. |
| Quick Quiz Radio Alignment + Completion Redesign + `SubmissionSummaryModal` | **PASS** | `CoreSimulationPage.jsx` chuyển sang `.core-quiz-option-card` (radio ghim top-left, không kéo dãn); `CoreSimulationResultsPage.jsx` bỏ link `/completions/{id}/certificate`, đưa `RecruitmentConsent` vào `<details className="core-sharing-disclosure">` đóng mặc định, dùng `SubmissionSummaryModal` gọi `GET /v2/enrollments/{id}/submission-summary` khớp 100% `ScenarioContracts.SubmissionSummary`; `CoreDashboardPage.jsx` mở modal từ cả Enrollments `COMPLETED` lẫn Completions (backend `/v2/guidance/dashboard` trả đủ `enrollments` & `completions`). |
| Bulk Safe-Skip & Single Reversal Guard | **PASS** | `DecisionEmailDialog.jsx` gửi `skipAlreadyDecided: !overrideAlreadyDecided` (mặc định `true`), đọc `skippedCount` / `SKIPPED_ALREADY_DECIDED`, tôn trọng `resubmittedAfterReview`, đọc `decisionAt \|\| feedbackSentAt`, và khóa nút gửi đảo ngược `SHORTLISTED ↔ NOT_SUITABLE` cho tới khi check `Confirm decision change`. |
| Archive Flow & Candidate Tracking `jobAvailability` | **PASS** | `EnterpriseWorkspace.jsx` tách tab `Archived` khỏi `All`, gửi `{ status: 'SUSPENDED' \| 'ARCHIVED' \| 'AVAILABLE' }` kèm `If-Match` (`job.scenarioRevision`), thay modal xóa có ứng viên thành 2 lựa chọn `Close / Hide job` & `Archive job`; `Applications.jsx` hiển thị pill `Job archived` / `Job closed` theo `entry.jobAvailability`. |
| Admin Enterprise AI Metering (`AgentUsagePage.jsx`) | **PASS** | Đọc `regOutcome.result.enterpriseUsage` với đúng field (`enterpriseId`, `enterpriseName`, `regionKey`, `totalRequests`, `aiRequests`, `fallbackRequests`, `totalTokens`, `estimatedCostUsd`) và xử lý trạng thái rỗng sạch sẽ. |
| Expired Deadline Guard (`jobPresentation.js` vs `wizardUtils.js` & BE `TASK-11`) | **FAIL (`P1`)** | Mismatch múi giờ cho deadline do `JobWizardPage` tạo dạng `T23:59:59Z` dẫn đến lệch trạng thái `Expired` cả ngày hôm sau so với Backend `409`. Xem chi tiết `[P1]` bên dưới. |
| Song ngữ EN/VI (`discoveryMessages.js`) | **PASS** *(diff inspect)* | Toàn bộ label/message mới đều có mặt trong `discoveryMessages.js` (chưa chạy lại `translate.test.js` trực tiếp trên máy reviewer). |

---

## 3. Issues & Quan sát chi tiết

### 3.1 Blocker / Cần sửa trước khi merge (`P1`)

1. **[P1] Lệch logic hết hạn `isDeadlineExpired()` cho deadline tạo từ `JobWizardPage` (`T23:59:59Z`) khiến FE cho bấm `Apply now` rồi bị Backend chặn `409`**
   - **Mức độ:** `P1` (Frontend–Backend guardrail mismatch trên luồng chính)
   - **Vị trí:**
     - `frontend/src/features/simulations/utils/jobPresentation.js` (`toHoChiMinhDateKey`, `isDeadlineExpired`, dòng ~495–516 trong commit `516fd653`)
     - Đối chiếu với `frontend/src/features/enterprise/wizard/wizardUtils.js` (`new Date(`${state.applicationDeadline}T23:59:59Z`).toISOString()`) và Backend `EnrollmentServiceImpl.isDeadlineExpired()` (`TASK-11@44055a7c`)
   - **Bước tái hiện:**
     1. HR tạo/chỉnh sửa job qua Job Wizard với ngày hết hạn `<input type="date">` là `"2026-12-10"`. `wizardUtils.js` lưu ISO string `"2026-12-10T23:59:59.000Z"`.
     2. Sang ngày `"2026-12-11"` (ví dụ `17:00 +07:00`, tức **đã quá hạn `2026-12-10T23:59:59Z` hơn 10 tiếng**), Student mở Job Card hoặc `JobDetailView`.
     3. `toHoChiMinhDateKey("2026-12-10T23:59:59.000Z")` chỉ bắt chuỗi `00:00:00` bằng regex `/^\d{4}-\d{2}-\d{2}(?:$|[T\s]00:00:00(?:\.0+)?Z?$)/`, nên rơi xuống `Intl.DateTimeFormat(..., { timeZone: 'Asia/Ho_Chi_Minh' })`.
   - **Actual:** `2026-12-10T23:59:59Z` chuyển sang giờ Việt Nam thành `2026-12-11 06:59:59 +07:00` → `deadlineKey = "2026-12-11"`, trùng với `todayKey = "2026-12-11"` → `isDeadlineExpired` trả **`false`**. Card và trang chi tiết **không** hiện badge `Expired`, nút `Apply now` vẫn mở khóa, ứng viên điền xong form nộp thì bị Backend trả `409 CONFLICT` (`"This job posting has passed its application deadline."`).
   - **Expected:** `isDeadlineExpired()` trên FE cần đồng bộ với Backend (`EnrollmentServiceImpl.isDeadlineExpired`) và `wizardUtils.js`: nhận diện luôn `T23:59:59(.000)?Z` là ngày UTC calendar đó (hoặc kiểm tra `deadlineKey < todayKey || (date.getTime() < now.getTime() && utcDateKey < todayKey)`), để trả `true` ngay khi quá `T23:59:59Z` sang ngày hôm sau ở Việt Nam; đồng thời bổ sung unit test cho case `"2026-12-10T23:59:59.000Z"` tại `now = "2026-12-11T10:00:00+07:00"`.

### 3.2 Non-blocking Polish (`P2`)

1. **[P2] Fixture test `EvidenceEvaluationDrawer.test.jsx:58` dùng sai tên key `overallPercent` thay vì `overallScore`**
   - **Vị trí:** `frontend/src/features/enterprise/EvidenceEvaluationDrawer.test.jsx` (`cvMatchDetails.overallPercent: 78` trong test fixture).
   - **Ảnh hưởng:** Component thật `CvJdCompareModal.jsx:52` đọc đúng `details?.overallScore ?? evaluation.cvMatchPercent ?? 0` (khớp BE `TASK-11`), nhưng fixture test đặt nhầm `overallPercent` khiến test đi qua nhánh fallback `evaluation.cvMatchPercent` mà không test trực tiếp `details.overallScore`. Nên đổi fixture sang `overallScore` cho chuẩn contract.
2. **[P2] Fixture `bulk-decision` trong `EnterpriseAnalyticsPage.test.jsx:420` để `succeeded: false` cho item `SKIPPED_ALREADY_DECIDED`**
   - **Vị trí:** `frontend/src/features/enterprise/EnterpriseAnalyticsPage.test.jsx` dòng ~420.
   - **Ảnh hưởng:** Backend `TASK-11` (`ApplicationEvaluationServiceImpl.bulkDecide`) trả `new BulkDecisionItemResult(rawId, true, "SKIPPED_ALREADY_DECIDED", "SKIPPED", ...)` (`succeeded: true`, tổng hợp dựa trên `skippedCount`). Production `DecisionEmailDialog.jsx` đã đọc `result.skippedCount` / `result.failedCount` chính xác nên không lỗi runtime, chỉ cần đồng bộ fixture cho khớp response thật.
3. **[P2] Kiểm thử E2E thật sau khi merge `TASK-11` + `TASK-12`**
   - Sau khi DEV2 xử lý mục `[P1]` và Coordinator gộp `TASK-11` (`44055a7c`) + `TASK-12`, cần chạy trọn vòng Browser QA với Backend + PostgreSQL 17 thật (không mock API) cho các luồng: Quick Quiz + Completion + Submission Summary Modal, `CvJdCompareModal` highlight thực từ PDFBox, Bulk Safe-Skip, Expired Job (`T23:59:59Z` quá hạn 1 ngày), Archive + Restore, và Admin `enterpriseUsage`.
