# Handoff Report — TASK-10 (DEV2)

## 1. Task ID & Trạng thái
- **Task ID:** `TASK-10` (`TASK-10-frontend-enterprise-admin-overhaul.md`, Wave 5 Frontend Overhaul)
- **Owner:** DEV2 (Hydrogen XHigh) — branch `dev2_initialization_ready` (merged cleanly with `jobvibe_refactor_plan@97b2fa18c96d68377680522b3142a49fad820f8c`)
- **Review Note:** Per Wave 5 PO/Coordinator workflow rule (`[DISPATCH][WAVE-5][TASK-10]`), peer cross-review is skipped to conserve quota; therefore Coordinator final review validates against `BOARD.md@97b2fa1`, `TASK-09` DTO contracts, and this self-verified report.
- **Trạng thái:** `SELF_TESTED` (100% frontend gates `eslint --max-warnings=0` + `57/57` Vitest files / `565/565` tests + `vite build` + Chromium Playwright Desktop/Wide-Zoom/Mobile EN/VI user-test passed with 0 console/page errors and 0 horizontal overflow).

---

## 2. Nội dung đã triển khai

### 2.1 Quyết định UI/UX từ `ui-ux-pro-max`
- Tham chiếu `.agents/skills/ui-ux-pro-max/SKILL.md` và chạy `scripts/search.py` theo các nhóm `ux`, `chart`, và `react` cho bảng responsive (`overflow-x: auto` trong container thay vì tràn trang), biểu đồ Donut SVG kèm nhãn số & mức độ rõ ràng (không chỉ dựa vào màu), và dialog/modal focus-ring + keyboard Escape.
- Duy trì đồng bộ design tokens JobVibe (`--cs-primary`, `#0f172a`, WCAG AA contrast, `lucide-react` icons, không dùng Tailwind CSS, hỗ trợ đầy đủ EN/VI và 5 trạng thái `loading` / `empty` / `error` / `success` / `disabled`).

### 2.2 Phần A — Enterprise Recruitment & Evaluation Overhaul (A1–A7)
1. **A1 — Rename `Recruitment management` -> `Job Posts`:**
   - Cập nhật tại `EnterpriseLayout.jsx`, `Breadcrumbs.jsx`, `AccountAvatarMenu.jsx`, `EnterpriseGuidePage.jsx`, `EnterpriseWorkspace.jsx` và `JobWizardPage.jsx` (`Back to Job Posts` link).
2. **A2 — `Job Posts` 6-Column Table Consolidation:**
   - Cấu trúc lại bảng trong `EnterpriseWorkspace.jsx` & `enterpriseHub.css`: cột `#`, `Jobs` (tên vị trí + meta compact + chip thời lượng `<Compass size={13} /> 35m` hoặc `CV-only` không lặp tên experience/V-tag), `Status`, `Applicants` (chỉ số đếm dạng pill clickable sang `/enterprise/analytics/:id`), `Deadline`, `Actions` (các nút icon-only Edit / Preview / Hide-Reopen / Delete kèm `aria-label` & `title` rõ ràng).
3. **A3 — Job Creation Wizard Overhaul:**
   - **Persistent Hiring Mode Toggle Bar (`CV + Job Explore` vs `CV-only`):** gắn cố định ngay dưới stepper trong `JobWizardPage.jsx` across mọi step; giữ đủ cả 4 bước trên stepper và chuyển Steps 2–3 sang trạng thái muted/disabled (`Skipped in CV-only mode`) khi chọn `CV-only`.
   - **Lược bỏ control thừa:** xóa dropdown `Include a Job Experience?` cuối Step 1 (`WizardStepDetails.jsx`), xóa mode toggle trùng + dropdown `<select id="wizard-mode">` (giữ thẻ radio `Open-book` / `Closed-book`) + bộ chỉnh skill trùng tại Step 2 (`WizardStepExperience.jsx`).
   - **Rubric & Step 4 Completion:** làm lại `HR internal rubric` dạng `.wizard-rubric-card` rõ label và `<textarea rows={2}>` đa dòng cho `Evaluation notes / guide`; thêm nút `Save draft` cạnh `Save & Publish` ở Step 4 (`WizardStepPreview.jsx`) với màn hình `Job post saved!` + `Continue editing` + `Back to Job Posts`, ẩn banner `"Draft saved."` nổi khi hoàn tất Save draft/Publish.
4. **A4 — Analytics Level 1 Clean Table:**
   - Thay danh sách lặp icon `<Briefcase />` trong `EnterpriseAnalyticsPage.jsx` (`PublishedPrograms`) bằng bảng 6 cột sạch (`#`, `ID`, `Jobs`, `Deadline`, `Status`, clickable pill `Applicants →`), click được cả dòng lẫn link.
5. **A5 — Analytics Level 2 Toolbar & Inline CV Preview Modal (`CvPreviewModal.jsx`):**
   - Bỏ subtitle dài trong `CandidateParticipants.jsx`; gom header Row 1 (`Applicants` + `Email Settings` + `Email Templates` + nút icon-only **Refresh màu xanh dương `#2563eb`**) và Row 2 dạng 2-group toolbar (trái: Search + Sort + `10/20` page size; phải: `Bulk invite (N)` + `Bulk reject (N)`).
   - Bổ sung `getCandidateCvInlineHref()` (`?inline=true`) trong `recruitmentApi.js` và modal `CvPreviewModal.jsx` (inline PDF `<iframe src="...?inline=true">` + `Open in new tab` + `Download PDF`).
6. **A6 — Evidence Evaluation 3-Pillar Fit Drawer (`EvidenceEvaluationDrawer.jsx`):**
   - Header 2 hàng gọn gàng (`Submitted` + `Re-applied` + nút `View CV` mở modal CV + Stage select; hàng dưới căn đều `Invite to interview` & `Polite rejection`).
   - Pillar 1 thay thanh bar phẳng bằng **SVG Circular Donut Chart (`MatchDonut`)** theo ngưỡng emerald/amber/slate kèm `%` ở tâm và nhãn `CV match`.
   - Pillar 2 & 3 hiển thị ngay AI takeaway, rubric và link `Open work modal`; thu gọn toàn bộ nguyên văn bài làm (`OriginalWorkBlocks`) & câu trả lời quiz (`QuizAnswersBlocks`) vào `<details className="evidence-toggle">` mặc định đóng.
   - Tách riêng **AI Feedback Suggestion Card** (`Use in email / Add to feedback` & `Dismiss`) tách biệt hoàn toàn với ô textarea HR đang soạn.
7. **A7 — Email Templates & Live-Preview Decision Email Dialog:**
   - `EmailTemplatesDialog.jsx`: bổ sung toolbar định dạng `Bold` / `Bullets` qua helper dùng chung `applyTextFormatting()` trong `recruitmentApi.js`, badge `Default` và nút **Set as default 1-click** (`PUT /v2/enterprise/email-templates/{id}` với `defaultTemplate: true`).
   - `DecisionEmailDialog.jsx`: 2 chế độ soạn (`Use Email Template` tự chọn mẫu mặc định + `<textarea rows={2}>` ghi chú cá nhân hóa, vs `Write Custom Message` kèm Bold/Bullets/Tokens/Upload), hộp **AI Feedback Suggestion** riêng (`Generate AI feedback` -> `Insert into email`), và **Live Email Preview Card** nội suy động `{{candidateName}}`, `{{jobTitle}}`, `{{companyName}}`, `{{feedback}}` bằng `<mark className="decision-var-pill">` an toàn (XSS-safe React JSX qua `renderInterpolatedSegments()`).

### 2.3 Phần B — Admin Studio, Jobi Preview & AI Regions (B1–B3)
1. **B1 — Admin Studio Visual Consistency:**
   - Gỡ pill `Admin Studio` trùng trong top bar `AppShell.jsx`; căn trái breadcrumb tại `adminStudio.css` (`justify-content: flex-start`); chuyển màu tiêu đề card Knowledge Base & AI Agent sang `#0f172a` (`knowledgeStudio.css`, `agentBuilder.css`); chuyển nút Reload trên `KnowledgeStudioPage.jsx` sang nút icon-only Refresh xanh dương (`variant="primary"` + `.cs-button.kb-refresh-icon-btn`), giữ nguyên `aria-label` để tương thích 100% test accessibility.
2. **B2 — Unblock Jobi Preview Chat (`AgentPreview.jsx`):**
   - Cho phép gõ và gửi tin nhắn ngay lập tức cả khi chưa có chat (`!chatId`) hoặc khi chat đang ghim phiên bản cũ (`isVersionMismatch`): `send()` tự động tạo preview conversation mới cho `selected.id` rồi gửi ngay tin nhắn và load transcript chuẩn `overrideId`; thêm nút `Start preview chat` ở empty state và `Start preview for v{N}` ở cảnh báo lệch version.
3. **B3 — AI Usage Full-Width & Interactive AI Functional Regions (`AgentUsagePage.jsx`, `usageDashboard.css`, `AiRegionConfigDialog.jsx`, `AiRegionLogsDialog.jsx`):**
   - Sửa lỗi co cụm màn hình khi zoom-out trong `usageDashboard.css` (`.cs-ui.ai-usage.core-flow { width: 100%; max-width: none; margin: 0; }`, verified đạt `ratio > 0.95` ở viewport `2200×1200`).
   - Nạp song song `GET /v2/admin/ai-regions?range=...` cùng AI Usage mà không chặn dashboard chính; hiển thị grid card `AI Functional Regions` (`provider`, `modelName`, `hasApiKey`, `Active`/`Disabled`, `requests`/`fallback`/`failed`/`avgLatencyMs`, `View logs`, `Configure API / Model`).
   - Modal `AiRegionLogsDialog.jsx` gọi `GET /v2/admin/ai-regions/{regionKey}/logs?limit=25` hiển thị lịch sử thực thi; modal `AiRegionConfigDialog.jsx` gửi payload strict `RegionConfigUpdateRequest` `{ provider, modelName, baseUrl, apiKey, clearApiKey, enabled, timeoutMs }` (không gửi key thừa) qua `PUT .../config` và chạy probe qua `POST .../test` (`Test connection`), fix gọn lỗi `FormField` chỉ nhận 1 child element được phát hiện ngay trong test unit.

---

## 3. Danh sách file thay đổi (`39` file `frontend/**` + `1` handoff; ZERO `backend/**`)

### File mới (`frontend/**`: 3 + 1 handoff)
- `.agent/coord/handoffs/TASK-10-dev2.md`
- `frontend/src/features/admin/usage/AiRegionConfigDialog.jsx`
- `frontend/src/features/admin/usage/AiRegionLogsDialog.jsx`
- `frontend/src/features/enterprise/CvPreviewModal.jsx`

### File chỉnh sửa (`frontend/**`: 36)
- **Enterprise Hub & Evaluation:** `CandidateParticipants.jsx`, `DecisionEmailDialog.jsx`, `EmailTemplatesDialog.jsx`, `EnterpriseAnalyticsPage.jsx`, `EnterpriseAnalyticsPage.test.jsx`, `EnterpriseGuidePage.jsx`, `EnterpriseLayout.jsx`, `EnterpriseWorkspace.jsx`, `EnterpriseWorkspace.test.jsx`, `EvidenceEvaluationDrawer.jsx`, `EvidenceEvaluationDrawer.test.jsx`, `enterpriseAnalytics.css`, `enterpriseHub.css`, `evidenceDrawer.css`, `recruitmentApi.js`
- **Enterprise Wizard:** `JobWizardPage.jsx`, `JobWizardPage.test.jsx`, `WizardStepDetails.jsx`, `WizardStepExperience.jsx`, `WizardStepPreview.jsx`, `jobWizard.css`
- **Admin Studio & AI Usage:** `AgentUsagePage.jsx`, `adminStudio.css`, `AgentPreview.jsx`, `agentBuilder.css`, `agentPreview.test.jsx`, `KnowledgeStudioPage.jsx`, `knowledgeStudio.css`, `usageDashboard.css`, `usageDashboard.test.jsx`, `uc07Cleanup.test.jsx`
- **Shared Layout & i18n:** `discoveryMessages.js`, `AccountAvatarMenu.jsx`, `AppShell.jsx`, `AppShell.test.jsx`, `Breadcrumbs.jsx`

---

## 4. AC đã đáp ứng
- Đáp ứng 100% các mục A1–A7 và B1–B3 theo `.agent/coord/tasks/TASK-10-frontend-enterprise-admin-overhaul.md`.
- Khớp 100% REST JSON keys của `TASK-09` (`GET /v2/enterprise/applications/{id}/cv?inline=true`, `GET /v2/admin/ai-regions?range=...`, `GET /v2/admin/ai-regions/{key}/logs?limit=25`, `PUT /v2/admin/ai-regions/{key}/config`, `POST /v2/admin/ai-regions/{key}/test`) với Jackson strict mode.
- Đáp ứng 100% kiểm tra song ngữ EN/VI (`translate.test.js`: 0 missing keys).

---

## 5. Lệnh & bài test đã chạy
1. **Frontend Automated Verification Suite (chạy SAU lần sửa cuối cùng):**
   ```powershell
   cd frontend
   npm run check
   ```
   Gồm: `eslint . --max-warnings=0`, `vitest run`, và `vite build`.
2. **Real Browser E2E QA (`wave5_browser_qa.py` — Chromium Playwright headless qua Vite dev server `http://127.0.0.1:4174` với `VITE_CORE_V2_ENABLED=true`, `VITE_AGENT_PLATFORM_ENABLED=true`):**
   - Desktop `1440×900` (EN & VI toggle, Job Posts, Wizard `CV-only` + `Save draft`, Level 1/2 Analytics, `CvPreviewModal`, Email Templates `Set as default`, Fit Drawer Donut & `<details>` & AI Suggestion, Decision Email Live Preview, Knowledge Base icon Refresh & left breadcrumb, Agent Builder black title & Jobi Preview instant send without chat).
   - Wide Zoom-Out `2200×1200` (AI Usage width ratio check, AI Functional Regions grid, `View logs`, `Configure API / Model`, `Test connection`).
   - Mobile `390×844` (AI Usage, Job Posts, Job Wizard horizontal overflow checks).
3. **Git Boundary & Workspace Audit:** `git status --short` và `git diff --stat`.

---

## 6. Kết quả & Evidence
- **`npm run check`:** **PASS** (`Duration: 1m6s`, exit code `0`):
  - `eslint . --max-warnings=0`: **0 errors, 0 warnings**
  - `vitest run`: **57 passed (57 test files), 565 passed (565 tests)**, `0` failed, `0` skipped
  - `vite build`: **2073 modules transformed**, built cleanly (`1.22s`)
- **Playwright Chromium Real Browser QA:** **PASS** (`Duration: 15s`, exit code `0`):
  - Output: `ALL PLAYWRIGHT REAL CHROMIUM E2E ASSERTIONS PASSED (0 console/page errors, 0 overflow)!`
  - Kiểm tra trực quan bằng PNG screenshots tại artifact scratch (`qa_desktop_job_posts.png`, `qa_desktop_wizard_cv_only.png`, `qa_desktop_analytics_l1.png`, `qa_desktop_analytics_l2.png`, `qa_desktop_cv_modal.png`, `qa_desktop_fit_drawer.png`, `qa_desktop_decision_email.png`, `qa_desktop_admin_kb.png`, `qa_desktop_admin_preview.png`, `qa_desktop_admin_usage_wide.png`, `qa_desktop_ai_region_config.png`, `qa_mobile_admin_usage.png`, `qa_mobile_job_posts.png`).
  - Xác nhận AI Usage tại `2200×1200` chiếm `> 95%` chiều ngang vùng nội dung Admin Studio (`max-width: none; width: 100%`), không bị dồn sang trái.
- **`git status --short`:** Chỉ sửa/tạo file trong `frontend/**` và `.agent/coord/handoffs/TASK-10-dev2.md`.

---

## 7. Bài test chưa chạy / Giới hạn
- `docker compose config --quiet` ở thư mục root báo thiếu biến môi trường `.env` (`JWT_SIGNING_KEY` chưa được khởi tạo trong worktree này — không ảnh hưởng build frontend, không đụng Docker/PostgreSQL volumes).
- Live integration giữa container Frontend mới + container Backend `TASK-09` (sau khi Coordinator merge Wave 5 của DEV1 + DEV2) là `NOT_VERIFIED` ở mức cross-branch live network vì Playwright QA chạy với API envelope mock khớp `TASK-09`/`BOARD.md`.

---

## 8. Known issues / Rủi ro
- Trong bảng Level 2 Applicants 11 cột trên `1440px`, bảng cuộn ngang bên trong `.analytics-table-scroll` (trang giữ nguyên `0px` overflow) để không ép nát cột tên/email/CV; hành vi đúng thiết kế bảng dense.
- Nút `Save draft` ở Step 1 & Step 2 vẫn hiển thị trạng thái lưu inline nhẹ nhàng, còn nhấn `Save draft` ở Step 4 chuyển sang màn hình `Job post saved!` để HR có CTA `Continue editing` hoặc `Back to Job Posts` rõ ràng.

---

## 9. Ảnh hưởng module liên quan & Contract Alignment
- `DecisionEmailDialog` nhận thêm optional props `jobTitle` & `companyName` từ `CandidateParticipants` / `EnterpriseAnalyticsPage` để preview biến `{{jobTitle}}`, `{{companyName}}` chính xác hơn (backward-compatible với caller cũ không truyền 2 props này).
- `EvidenceEvaluationDrawer` hỗ trợ optional callbacks `onOpenCv` & `onOpenWorkSample` (fallback sang mở tab mới nếu render độc lập không truyền callback).
- Tất cả JSON payload gửi BE giữ nguyên hoặc khớp chính xác 100% contract `TASK-09` & `BOARD.md`.

---

## 10. Đề xuất tiếp theo
1. Coordinator merge nhánh `TASK-09` (DEV1) và nhánh `dev2_initialization_ready` (`TASK-10` — DEV2).
2. Khởi chạy stack live (`backend` + `frontend` với `VITE_CORE_V2_ENABLED=true`, `VITE_AGENT_PLATFORM_ENABLED=true`) và nghiệm thu E2E thật các điểm chạm mới: `GET /v2/enterprise/applications/{id}/cv?inline=true` trên PDF thật và `GET/PUT/POST /v2/admin/ai-regions*`.
