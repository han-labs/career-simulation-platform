# Handoff Report — TASK-08 (DEV2)

## 1. Task ID & Trạng thái
- **Task ID:** `TASK-08` (`TASK-08-frontend-enterprise-wizard-eval-email-reapply.md`, Wave 4 Contract-Locked Overhaul)
- **Owner:** DEV2 (Hydrogen XHigh) — branch `dev2_initialization_ready` (merged cleanly with `jobvibe_refactor_plan@e9eeb84`)
- **Reviewer dự kiến:** Coordinator (`65251c69-3dfe-424e-b594-41455585e437`) / DEV1 (`b4db6a6c-7e11-4023-9db3-a55516af2c07`)
- **Trạng thái:** `SELF_TESTED` (100% frontend gates & Playwright Chromium Desktop/Mobile EN/VI user-test passed; chờ tích hợp & verify live end-to-end cùng backend `TASK-07`)

---

## 2. Nội dung đã triển khai

### 2.1 Quyết định UI/UX từ `ui-ux-pro-max`
- Đã đọc `.agents/skills/ui-ux-pro-max/SKILL.md` + `references/quick-reference.md` và chạy `scripts/search.py` trên các truy vấn UX/React cho `form autosave validation` và `notifications badge drawer modal`.
- Tuân thủ nghiêm ngặt bảng màu JobVibe Navy/Blue, WCAG 2.2 AA contrast, `:focus-visible`, touch target ≥ 44×44px, `lucide-react` icons, 5 trạng thái (`loading`, `empty`, `error`, `success`, `disabled`), song ngữ EN/VI đầy đủ và không để overflow ngang trên Desktop/Mobile.

### 2.2 Các cụm tính năng Wave 4 đã hoàn thiện
1. **Enterprise Navigation Consolidation:**
   - Gỡ `Explore Library` khỏi `EnterpriseLayout.jsx` và `AccountAvatarMenu.jsx`, giữ đúng 3 tab chính (`Recruitment management`, `Candidates & evaluation`, `Company profile`) + `View guide` -> `/enterprise/guide` (vẫn giữ route fallback `/enterprise/experiences` trong `App.jsx`).
   - Cập nhật `EnterpriseGuidePage.jsx` phản ánh đúng quy trình Wave 4 (4-step JD Wizard, 5 Explore Frameworks, Open vs Closed-book, 3-Pillar Fit Evaluation, Email Settings/Templates & Re-apply).
2. **4-Step Job Wizard Overhaul (`wizard/`):**
   - **Autosave localStorage + Restore:** tự lưu bản nháp sau 400ms (`jobvibe_wizard_draft_v1_${me.id}_${scenarioId || 'new'}`), hiển thị banner khôi phục + nút `Start fresh / Clear draft` và xóa draft khi Save/Publish lên server thành công.
   - **Step 1 Markdown JD Toolbar & Live Preview:** tách shared component `FormattedJobDescription.jsx` + `jdParser.js` + `formattedJobDescription.css` (tái sử dụng cho cả `JobDetailView` & Wizard Step 1/Step 4); bổ sung toolbar (`Heading`, `Bold`, `Bullets`, `Numbered`, `Insert JD template`, `Expand height` 280px/480px, `Preview JD`).
   - **Step 2 Experience Mode, 5 System Templates & Brief Upload:** hỗ trợ toggle `CV + Job Explore` vs `CV-only`, 3 nguồn nội dung (`System explore templates (5)` trong `exploreTemplates.js`, `Generate with Gemini`, `Reuse existing`), upload tài liệu tham khảo `.pdf/.docx/.txt/.md`, chọn 1–4 task, thẻ so sánh `Open-book` vs `Closed-book`, và tùy chọn `JSON structured data` khớp chuẩn schema backend (`DeliverableValidator`).
   - **Step 3 Quick Screening Quiz:** thêm hàng chip gợi ý 1-click (`Quick question presets for HR` trong `exploreTemplates.js`) kèm chống thêm trùng câu hỏi.
3. **Recruitment Management Lifecycle Overhaul (`EnterpriseWorkspace.jsx`):**
   - Đổi header cột thành `Jobs`, cho phép bấm trực tiếp vào dòng để mở lại editor, đặt inline action buttons rõ ràng (`Applicants (N)`, `Edit`, `Preview`, `Hide`/`Reopen`, `Delete`).
   - Thêm `<Dialog>` xác nhận xóa (`DELETE /v2/enterprise/scenarios/{id}`), bắt HTTP `409 Conflict` hiển thị thông báo tiếng Anh/Việt chuẩn kèm nút `Hide job instead` chuyển sang đóng/ẩn tin an toàn.
4. **Candidates & Evaluation 3-Pillar Fit + Real Email & Bulk Decisions (`EnterpriseAnalyticsPage`, `CandidateParticipants`, `WorkSampleModal`, `EvidenceEvaluationDrawer`, `EmailSettingsDialog`, `EmailTemplatesDialog`, `DecisionEmailDialog`):**
   - Đồng nhất tiêu đề `Candidates & evaluation` (gỡ hoàn toàn `"Participation analytics"`). Level 1 hiển thị `# + ID`, role + `companyName`, `applicationDeadline`, và số lượng `applicantsCount`. Nút `Email Settings` & `Email Templates` đặt gọn ở header.
   - Level 2 mặc định `sort=OLDEST` + bộ chọn `10 / 20` dòng/trang + 11 cột bảng (kèm badge `Re-applied #N`, SĐT, Email, link 1-click `GET /v2/enterprise/applications/{id}/cv`, `Applied date`, `Application status`, `Job Explore` `View work`, `Fit assessment` với `% + fitSignal + View analysis` — không dùng `"Result"`, `Invite`/`Reject` + `Bulk invite`/`Bulk reject` tới 50 ứng viên).
   - Xử lý sửa vòng lặp refresh vô hạn giữa `EvidenceEvaluationDrawer` và `useAnalyticsRead` (lưu `selected` row an toàn & không gọi `onUpdated` trong GET effect khởi tạo).
   - 3-Pillar Fit Drawer: (1) CV ↔ JD Match (`XX / 100%`, chip khớp & cần kiểm chứng), (2) Nhận xét AI + **bài làm Job Explore nguyên văn** ngay bên dưới qua `OriginalWorkBlocks`, (3) Tóm tắt Quiz + Q&A nguyên văn; đổi Stage (`PATCH /v2/enterprise/applications/{id}/stage`), Note ứng viên, nút `Invite to interview` & `Polite rejection`.
   - Đầy đủ modal `EmailSettingsDialog` (`NONE` / `SMTP` / `RESEND`, `PUT /v2/enterprise/email-config`, test send), `EmailTemplatesDialog` (CRUD + upload `.txt`/`.html` qua `parseUploadedTemplateFile` trong `recruitmentApi.js`), và `DecisionEmailDialog` (Single & Bulk, AI feedback draft, placeholder interpolation, báo rõ `SENT` vs `IN_APP_ONLY` vs `FAILED`).
5. **Candidate Phone, Pre-fill, Re-apply & In-App Notification Bell (`profiles/`, `simulations/`, `NotificationBell`):**
   - Bổ sung SĐT riêng tư (`phone`) tại `CandidateEditor`, `CandidateProfileDialog` (`Contact info`), và Hero của `/dashboard`; đảm bảo `SharedCandidateProfilePage` (`/profiles/:key`) tuyệt đối **không** hiển thị SĐT.
   - `JobApplyModal` & `CoreSimulationPage`: tự fetch `/v2/me/candidate-profile` & `/v2/enrollments?scenarioVersionId=...&limit=5`; điền sẵn Họ tên, Email, SĐT, Default CV; validate bắt buộc SĐT (>= 7 chữ số); gửi payload `{ cvId, applicantName, applicantEmail, applicantPhone, applicantNote, resubmit }` và hỗ trợ nút `Re-apply / Try again` (`resubmit: true`) khi ứng viên đã hoàn thành vị trí đó.
   - Tạo `NotificationBell.jsx` + `.css` gắn tại `AppShell.jsx` cho role `STUDENT`: badge số chưa đọc, popover danh sách thông báo (`Email sent` / `Application update`), `Mark all read`, click item đánh dấu đã đọc và điều hướng sang `/dashboard?tab=applications`.
   - Nâng cấp `Applications.jsx`: hiển thị badge `Attempt #N · Re-applied`, pill `hrDecision` (`Invited to interview` / `Not suitable`), và khối `HR decision & feedback`.

---

## 3. Danh sách file thay đổi (khớp `git status --short`: 49 file `frontend/**` + 1 handoff)

### File mới (`frontend/**`: 10 file + 1 handoff)
- `.agent/coord/handoffs/TASK-08-dev2.md`
- `frontend/src/features/enterprise/DecisionEmailDialog.jsx`
- `frontend/src/features/enterprise/EmailSettingsDialog.jsx`
- `frontend/src/features/enterprise/EmailTemplatesDialog.jsx`
- `frontend/src/features/enterprise/WorkSampleModal.jsx`
- `frontend/src/features/enterprise/wizard/exploreTemplates.js`
- `frontend/src/features/simulations/components/FormattedJobDescription.jsx`
- `frontend/src/features/simulations/components/formattedJobDescription.css`
- `frontend/src/features/simulations/utils/jdParser.js`
- `frontend/src/shared/layout/NotificationBell.css`
- `frontend/src/shared/layout/NotificationBell.jsx`

### File chỉnh sửa (`39` file `frontend/**`)
- **Enterprise:** `CandidateParticipants.jsx`, `EnterpriseAnalyticsPage.jsx`, `EnterpriseAnalyticsPage.test.jsx`, `EnterpriseGuidePage.jsx`, `EnterpriseGuidePage.test.jsx`, `EnterpriseLayout.jsx`, `EnterpriseWorkspace.jsx`, `EnterpriseWorkspace.test.jsx`, `EvidenceEvaluationDrawer.jsx`, `EvidenceEvaluationDrawer.test.jsx`, `enterpriseAnalytics.css`, `enterpriseHub.css`, `evidenceDrawer.css`, `recruitmentApi.js`
- **Enterprise Wizard:** `JobWizardPage.jsx`, `JobWizardPage.test.jsx`, `WizardStepDetails.jsx`, `WizardStepExperience.jsx`, `WizardStepPreview.jsx`, `WizardStepQuiz.jsx`, `jobWizard.css`, `wizardUtils.js`
- **Simulations & Landing:** `JobApplyModal.jsx`, `JobDetailView.jsx`, `jobDetail.css`, `CoreSimulationPage.jsx`, `coreBrowse.test.jsx`, `landingFlows.test.jsx`
- **Profiles:** `Applications.jsx`, `applications.css`, `CandidateEditor.jsx`, `CandidateProfileDialog.jsx`, `CandidateProfilePage.jsx`, `profileApi.js`, `profiles.test.jsx`
- **Shared / i18n / Layout:** `discoveryMessages.js`, `AccountAvatarMenu.jsx`, `AppShell.jsx`, `AppShell.test.jsx`

---

## 4. AC đã đáp ứng
- Đáp ứng đầy đủ toàn bộ AC trong `.agent/coord/tasks/TASK-08-frontend-enterprise-wizard-eval-email-reapply.md` và Wave 4 Contract Lock tại `.agent/coord/BOARD.md@e9eeb84`.
- Đã kiểm audit toàn bộ key `t(...)` bằng script (`MISSING_KEYS_COUNT` chỉ còn 2 thuật ngữ kỹ thuật giữ nguyên EN/VI là `"CV"` và `"Resend API"`).

---

## 5. Lệnh & bài test đã chạy
1. **Frontend Automated Gate (chạy SAU lần sửa code/CSS cuối cùng):**
   ```powershell
   cd frontend
   npm run check
   ```
   (`eslint . --max-warnings=0` + `vitest run` + `vite build`)
2. **Playwright Real Chromium E2E Verification (`wave4_e2e_qa.py`) trên Vite dev server `http://127.0.0.1:5176` (`VITE_CORE_V2_ENABLED=true`):**
   - Kiểm tra ping & render live catalog từ backend container `127.0.0.1:18581` (`/simulations`).
   - Kiểm tra đầy đủ user flow có trạng thái cho HR & Student trên Desktop (`1440×900`) và Mobile (`390×844`) cả `EN` & `VI` (với Playwright stateful API interceptor cho các endpoint Wave 4 mới của `TASK-07`).
   - Soi trực quan bằng mắt qua `read_file` trên 14 ảnh chụp màn hình và khắc phục 3 lỗi giao diện phát hiện trong lúc test (xem mục 6).

---

## 6. Kết quả & Evidence
- **`cd frontend; npm run check` (PASS — chạy sau edit cuối cùng):**
  - `eslint . --max-warnings=0`: **PASS** (0 lỗi, 0 warning)
  - `vitest run`: **PASS — 57 passed (57) test files, 562 passed (562) tests** (46.99s)
  - `vite build`: **PASS — 2070 modules transformed**, built in `1.39s` (`dist/assets/index-jvzi55J3.css 291.23 kB`, `dist/assets/index-NuPgiV3k.js 758.14 kB`)
- **Playwright Chromium User-Test (`wave4_e2e_qa.py`, PASS exit code 0):**
  - `LIVE_BACKEND_PING` (`127.0.0.1:18581`): status `200`, `catalog_items=3`, `LIVE_CATALOG_SMOKE: PASS`
  - `HR_HUB_DELETE_HIDE_WORKFLOW: PASS` (Sidebar 3 tab, không còn `Explore Library`, Delete có ứng viên trả `409` -> `Hide job instead`, Delete draft 0 ứng viên `200`)
  - `HR_WIZARD_AUTOSAVE_TEMPLATES_PRESETS: PASS` (Autosave `localStorage`, khôi phục sau `F5`, `Start fresh / Clear draft`, `Insert JD template`, `Preview JD`, `System explore templates (5)`, Step 3 preset `Salary expectation`)
  - `HR_EVAL_EMAIL_BULK_WORKFLOW: PASS` (Level 1 `Candidates & evaluation` + `2 applicants`, Level 2 11 cột `Fit assessment` + `Re-applied #2` + SĐT, `View work` -> `Open Fit assessment`, `88 / 100%`, `PATCH /stage`, `Email Settings` SMTP, `Bulk invite (1)` -> `"Real email sent and in-app notification delivered."`)
  - `STUDENT_PHONE_PRIVACY: PASS` (hiện `0909 123 456` trên `/dashboard`, ẩn hoàn toàn trên `/profiles/minh-anh-public`)
  - `STUDENT_BELL_APPLICATIONS: PASS` (badge `2`, popover `NotificationBell`, click điều hướng `/dashboard?tab=applications`, `Attempt #2 · Re-applied`, `Invited to interview`, `hrFeedback`)
  - `STUDENT_REAPPLY_PREFILL_VALIDATION: PASS` (`View submitted application` + `Re-apply / Try again`, tự điền SĐT, chặn SĐT rỗng, gửi `resubmit: true`)
  - Mobile `390×844` (`mobile_hr_hub`, `mobile_hr_applicants`, `mobile_student_bell_vi` chuyển VI): **PASS**, `scrollWidth <= innerWidth` (0 horizontal overflow), 0 JS `pageerror`, 0 console errors ngoài dự kiến.
- **Visual QA Fixes thực hiện từ ảnh chụp thật:**
  - Fix specificity `.cs-ui .analytics-table-scroll table.analytics-applicants-table .cs-button` để nút `View work` / `View analysis` không gãy từng chữ dọc trong bảng 11 cột (`enterpriseAnalytics.css`).
  - Bổ sung `min-width: 780px` cho `.enterprise-table` để hàng bảng Recruitment trên Mobile không bị ép cột (`enterpriseHub.css`).
  - Bọc `t(item.title)` trong `NotificationBell.jsx` để nhãn thẻ `Mời phỏng vấn` / `Cập nhật hồ sơ` dịch đúng sang tiếng Việt.

---

## 7. Bài test chưa chạy / `NOT_VERIFIED`
- **Tích hợp runtime full-stack với `TASK-07` backend live:** `NOT_VERIFIED` trong môi trường cô lập của DEV2 vì nhánh `dev2_initialization_ready` chạy cạnh container backend Wave 3 (`127.0.0.1:18581`, chưa merge backend `TASK-07` của DEV1). Mọi request/response mới của Wave 4 (`email-config`, `email-templates`, `bulk-decision`, `evaluation`, `stage`, `notifications`, `enrollments?scenarioVersionId`, `DELETE scenarios`) được kiểm chứng khớp contract `e9eeb84` qua Vitest + Playwright route harness; cần chạy smoke full-stack thật sau khi Coordinator merge `TASK-07 + TASK-08`.
- **`backend` (`.\mvnw.cmd verify`) & `docker compose config`:** `NOT_RUN` theo phạm vi DEV2 (chỉ chỉnh sửa `frontend/**` và handoff).

---

## 8. Known issues / Rủi ro
- Trong chế độ Guest chưa đăng nhập, trình duyệt tự ghi một dòng `Failed to load resource: 401` khi `AppShell` gọi `GET /api/v2/me` (thiết kế kiểm tra phiên hiện hành); UI xử lý sạch sẽ.
- Nếu backend chưa cấu hình SMTP/Resend hoặc trả về `IN_APP_ONLY`, UI hiển thị trung thực `"Decision saved and in-app notification delivered to candidate."` thay vì khẳng định đã gửi email ngoài.

---

## 9. Ảnh hưởng module liên quan
- Toàn bộ thay đổi nằm gọn trong `frontend/src/**` và file handoff; không chạm `backend/**`, Flyway migrations, hoặc database volume.
- `FormattedJobDescription` + `jdParser.js` được dùng chung giữa `JobDetailView` (Candidate) và `WizardStepDetails`/`WizardStepPreview` (Enterprise).
- `NotificationBell` gắn trên `AppShell` chỉ kích hoạt cho vai trò `STUDENT` khi đăng nhập thật (`localWorkspace === false`).

---

## 10. Đề xuất tiếp theo
- Coordinator (`65251c69-3dfe-424e-b594-41455585e437`) review và điều phối merge `TASK-07` (backend DEV1) + `TASK-08` (`dev2_initialization_ready`).
- Chạy full-stack live E2E kiểm chứng gửi email thật (nếu bật Mailpit/SMTP test), nút download CV `GET /v2/enterprise/applications/{id}/cv`, Notification Bell real DB, và Candidate Re-apply `attemptNumber` trên database thật.
