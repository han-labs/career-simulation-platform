# TASK-08 — Frontend Wave 4: Enterprise Recruitment Overhaul, Wizard Autosave/Templates, 3-Pillar Fit Evaluation, Real Email/Templates/Bulk, Candidate Apply/Re-apply & Notifications

- **Owner:** DEV2 (Hydrogen XHigh)
- **Independent Reviewer:** DEV1
- **Coordinator:** Neon High
- **Reference:** `.agent/coord/BOARD.md` (read ALL Wave 4 locked contracts first!)
- **Sync first:** Run `git merge jobvibe_refactor_plan` in `dev2_initialization_ready` so you start from integrated Wave 3 (`8a31635`) + Wave 4 specs.

---

## 1. Objective & Scope

Transform JobVibe's **Enterprise/HR Recruitment Workspace** and **Candidate Application / Tracking Loop** into an intuitive, cohesive, genuinely effortless hiring product (benchmarking UX clarity against Greenhouse, Lever, Linear, TopCV HR) with `ui-ux-pro-max`:
1. **Streamlined 3-Tab Enterprise Sidebar** (remove redundant `Explore Library` from sidebar → keep `Recruitment management`, `Candidates & evaluation`, `Company profile` + `Employer Guide`).
2. **Upgraded 4-Step Job Creation Wizard (`JobWizardPage`):**
   - **Auto-save local draft** across tab switches (never lose HR's work!).
   - **Step 1 (JD Editor):** Rich Markdown formatting toolbar (Heading, Bold, Bullets, Numbered list, Insert JD Template, Expand height, Preview toggle) + generous resizable height.
   - **Step 2 (Job Explore Builder):** Clear `Includes Job Explore` vs `CV-only` choice, **System Explore Framework Templates** (5 IT templates so HR never starts blank), **Upload Reference Doc / Brief** + **AI Generate from JD & Docs** (with task count selector), clear **Open-book vs Closed-book** control (explaining AI Jobi lock + integrity controls), deliverable format & reference links/files.
   - **Step 3 (Quick Screening Quiz):** 1-click **Common Recruiter Question Presets** for fast setup & fast candidate answers.
3. **Intuitive `Recruitment Management` (`/enterprise`):**
   - Column renamed `Job & Experience` → **`Jobs` / `Tin tuyển dụng`**.
   - **Clickable job rows** + clear inline action buttons (NOT hidden only in `...`!): **`Ứng viên (N)`** direct link, **`Sửa` (Edit)**, **`Xem trước` (Preview)**, **`Ẩn / Mở` (Hide/Reopen)**, **`Xóa` (Delete with confirmation)**.
4. **2-Level `Candidates & Evaluation` (`/enterprise/analytics` & `/enterprise/analytics/:scenarioId`):**
   - Consistent title **`Candidates & evaluation` / `Ứng viên & Đánh giá`** (no more `"Participation analytics"` mismatch!).
   - **Level 1 (Company Jobs Overview):** Clean compact list with `#No` + Job ID, Job Title (+ small company name), minimal meta (status, deadline, date), and prominent **Applicants count** — click row to open Level 2!
   - **Level 2 (Professional Applicants Table):** Ordered **oldest-first (#1 = first applied)** by default, **10 / 20 per page selector**, full columns: **`#` | `Ứng viên` (Name + `Nộp lại #2` badge) | `SĐT` | `Email` | `CV` | `Ngày nộp` | `Trạng thái hồ sơ` | `Bài Khám phá` (`Xem bài làm`) | `Mức độ phù hợp` (`Xem phân tích` + `XX%`) | `Hành động` (`Mời PV` / `Từ chối`)** + **Bulk checkboxes** (`Mời phỏng vấn hàng loạt` / `Từ chối hàng loạt`) + **`Cài đặt Email`** & **`Mẫu Email`** buttons!
   - **3-Pillar `Mức độ phù hợp` (Fit & Evidence) Drawer:**
     - Top **Quick-Scan Fit Snapshot** (3 pillar cards at a glance + live Status switcher).
     - Pillar 1: **Độ khớp CV – JD (`XX / 100%`)** + matched & gap skills.
     - Pillar 2: **Bài Khám phá công việc** — AI Rubric Summary & takeaway + **Verbatim Candidate Original Work** right underneath!
     - Pillar 3: **Quick Screening Quiz** — Summary vs JD + verbatim Q&A!
     - Action footer: Pick **Mời phỏng vấn** or **Từ chối lịch sự**, select/upload/edit reusable **Email Template** (or AI draft), and send real email + in-app notification!
   - **HR Email Settings Dialog** (SMTP / Gmail App Password OR Resend API Key + Test Send) & **Reusable Email Templates Manager Dialog** (Invite & Reject templates, inline edit OR upload `.txt`/`.html` template file!).
5. **Candidate Side Sync:**
   - Add **`Phone` / `Số điện thoại`** to Candidate Profile (`CandidateEditor` & `Contact info`).
   - **Pre-fill `JobApplyModal`** from Candidate Profile (`fullName`, `email`, `phone`, default `CV`), send all fields to `POST /v2/enrollments`.
   - **Re-apply / Redo (`Nộp lại / Làm lại`):** On `JobDetailView` when candidate already completed a job, offer **`Xem hồ sơ đã nộp`** AND **`Nộp lại / Làm lại`** (`resubmit: true`) cleanly!
   - **Candidate In-App Notification Bell** in Header (`AppShell.jsx`) + Feedback/Decision details inside `/dashboard?tab=applications` so candidates immediately receive HR invites, rejections & status updates on web!

---

## 2. Mandatory Pre-Work: UI/UX Pro Max

Run targeted `ui-ux-pro-max` queries before implementing:
- B2B ATS applicants table with bulk actions & fit score badges (`--domain ux`, `--stack react`)
- Candidate evaluation slide-over drawer with 3-pillar summary (`--domain ux`)
- Rich markdown textarea toolbar & autosave indicator (`--domain ux`)
- Notification bell popover & email template composer (`--domain ux`)

---

## 3. Exclusive File Ownership (DO NOT touch `backend/**`)

- `frontend/src/features/enterprise/**` (`EnterpriseLayout.jsx`, `EnterpriseWorkspace.jsx`, `EnterpriseAnalyticsPage.jsx`, `CandidateParticipants.jsx`, `EvidenceEvaluationDrawer.jsx`, `EnterpriseGuidePage.jsx`, `EmailSettingsDialog.jsx` [NEW], `EmailTemplatesDialog.jsx` [NEW], `DecisionEmailDialog.jsx` [NEW], `WorkSampleModal.jsx` [NEW], `wizard/**`, CSS & enterprise tests)
- `frontend/src/features/simulations/components/JobApplyModal.jsx`, `JobDetailView.jsx`, `pages/CoreSimulationPage.jsx`
- `frontend/src/features/profiles/CandidateEditor.jsx`, `CandidateProfilePage.jsx`, `CandidateProfileDialog.jsx`, `Applications.jsx`, `profileApi.js`, `profiles.css`, `applications.css`, `profiles.test.jsx`
- `frontend/src/shared/layout/AppShell.jsx`, `NotificationBell.jsx` [NEW], `NotificationBell.css` [NEW], `AccountAvatarMenu.jsx`, `Breadcrumbs.jsx`, `AppShell.test.jsx`
- `frontend/src/shared/i18n/**` (complete EN & VI translations; preserve all shared test keys!)

---

## 4. Detailed Feature Specifications

### 4.1 Streamlined Enterprise Sidebar & Navigation
- In `EnterpriseLayout.jsx`: show **3 clean navigation tabs** (`Recruitment management`, `Candidates & evaluation`, `Company profile`) + top CTA `+ Create job from JD` + bottom `View guide` → `/enterprise/guide`. (Keep `/enterprise/experiences` route working in `App.jsx` so bookmarks don't 404, just remove the redundant sidebar item!)
- Sync `AccountAvatarMenu.jsx` Enterprise menu links & `EnterpriseGuidePage.jsx` to match the 3-tab structure.

### 4.2 Job Creation Wizard (`wizard/**`)
1. **Autosave Draft (`JobWizardPage.jsx`):**
   - Key: `jobvibe_wizard_draft_v1_${me?.id || 'anon'}_${scenarioId || 'new'}`.
   - Auto-save `{ step, wizardState, savedAt }` to `localStorage` (debounced ~400ms) whenever HR types or changes steps.
   - When re-opening `/enterprise/jobs/new` (or editing) with an unsaved local draft, restore automatically AND display a calm dismissible banner: `"Đã khôi phục bản nháp tự lưu lúc HH:mm"` with button `"Bắt đầu mới / Xóa nháp"`!
   - Clear localStorage draft automatically after successful server Save Draft or Publish.
2. **Step 1 — JD Editor (`WizardStepDetails.jsx`):**
   - Add a sleek **Formatting Toolbar** directly above the JD `<textarea>`:
     - `H2` (Insert `## Section Heading`), `Bold` (`**text**`), `Bullet list` (`- `), `Numbered list` (`1. `), `Chèn khung JD mẫu` (inserts clean structured VN IT JD skeleton!), `Mở rộng` (toggle tall `480px` editor), and `Xem trước` (live rendered preview using clean editorial styles!).
   - Default textarea height generous (`min-height: 280px`, `resize: vertical`).
3. **Step 2 — Job Explore Builder (`WizardStepExperience.jsx`):**
   - Prominent top mode selector: **`Có bài Khám phá công việc (CV + Job Explore)`** vs **`Chỉ nộp CV (CV only)`** (choosing CV-only skips cleanly to Preview & Publish!).
   - **Built-in System Explore Frameworks (5 ready-to-use IT templates)** so HR never starts from zero:
     1. *Backend API & Code Review*
     2. *Frontend UI & Debugging*
     3. *AI / Data Analysis Case*
     4. *QA Automation & Test Plan*
     5. *IT Product & System Design*
   - **Upload Reference Brief / Document** (`.pdf`/`.docx`/`.txt`/`.md` via `/v2/enterprise/experiences/extract-jd`) appended cleanly to `sampleContext` so AI generates tasks grounded in BOTH the JD AND uploaded company materials!
   - **AI Generate Draft** button with task count selector (`1–4` tasks) + clear fallback messaging when live AI key isn't set.
   - Crystal-clear **Open-book vs Closed-book** card toggle: explains clearly that **Đề đóng (Closed-book)** hides Jobi AI assistant and monitors tab switches / fullscreen during candidate attempt!
   - Clean per-task editor with deliverable format (`Text`, `File`, `Link/URL`, `JSON`) + reference links/files.
4. **Step 3 — Quick Screening Quiz Presets (`WizardStepQuiz.jsx`):**
   - Add a **"Bộ câu hỏi gợi ý nhanh cho HR"** strip (1-click add chips for common recruiter questions, defaulting to fast `SINGLE_CHOICE` options):
     - *Thời gian có thể bắt đầu làm việc?* (`Ngay lập tức` / `Trong 2 tuần` / `Trong 1 tháng` / `Linh hoạt`)
     - *Mức lương mong muốn?* (`Phù hợp khung lương JD` / `Thỏa thuận khi phỏng vấn` / `Khác`)
     - *Hình thức làm việc ưu tiên?* (`Tại văn phòng` / `Kết hợp (Hybrid)` / `Từ xa (Remote)`)
     - *Số năm kinh nghiệm với tech stack chính?* (`Chưa có / Sinh viên` / `< 1 năm` / `1–3 năm` / `3+ năm`)
     - *Câu hỏi hoặc ghi chú muốn gửi tới HR?* (`Short text`, optional)

### 4.3 Intuitive `Recruitment Management` (`/enterprise` — `EnterpriseWorkspace.jsx`)
- Column header: **`Jobs` / `Tin tuyển dụng`** (NOT `Job & Experience`!).
- **Clickable Job Rows:** clicking a row opens Job Edit/Details smoothly (with proper hover state & keyboard focus).
- **Clear Inline Row Actions** (no longer hiding everything behind `...`!):
  - **`Ứng viên (N)`** button → navigates directly to `/enterprise/analytics/:scenarioId`!
  - **`Sửa`** (Edit in Wizard), **`Xem trước`** (opens `/simulations/:slug` in new tab), **`Ẩn / Mở`** (toggles `ARCHIVED` ↔ `AVAILABLE`), and **`Xóa`** (Delete with confirmation dialog calling `DELETE /v2/enterprise/scenarios/:scenarioId`, showing friendly message if backend returns `409` because applicants exist!).

### 4.4 2-Level `Candidates & Evaluation` (`/enterprise/analytics` & `/:scenarioId`)
1. **Consistent Header:** Always titled **`Candidates & evaluation` / `Ứng viên & Đánh giá`** (never `"Participation analytics"`!).
2. **Level 1 (`/enterprise/analytics` — Company Jobs Overview):**
   - Clean compact job list/table: **`#` + ID**, **Position Title** (+ subtle small company name underneath), minimal key info (Status badge, Deadline/Updated date), and prominent **`N ứng viên` / `N applicants`** pill — click anywhere on the row to open Level 2 (`/enterprise/analytics/:scenarioId`)!
   - Also place subtle secondary **`Cài đặt Email`** & **`Mẫu Email`** buttons in the top-right toolbar so HR can configure SMTP/Resend and reusable templates anytime!
3. **Level 2 (`/enterprise/analytics/:scenarioId` — Professional Applicants Table in `CandidateParticipants.jsx`):**
   - Top toolbar: Search candidate, Sort (`Nộp sớm nhất` `OLDEST` default, `Mới nhất`, `Tên ứng viên`, `Tiến độ`), **Page size selector (`10` / `20` dòng/trang)**, `Cài đặt Email`, `Mẫu Email`, `Làm mới`.
   - **Bulk Action Bar** (when checkboxes selected): **`Mời phỏng vấn hàng loạt (N)`** & **`Từ chối hàng loạt (N)`** (opens `DecisionEmailDialog` in bulk mode!).
   - **Professional Table Columns:**
     1. Checkbox (select for bulk invite/reject)
     2. **`#` (No.)** (`1, 2, 3...` oldest-first by default)
     3. **`Ứng viên` (Candidate Name)** + crisp **`Nộp lại #2`** badge when `attemptNumber > 1` or `resubmittedAfterReview === true`
     4. **`SĐT` (Phone)**
     5. **`Email`**
     6. **`CV`** (compact 1-click PDF link)
     7. **`Ngày nộp` (Applied date)**
     8. **`Trạng thái hồ sơ` (Status badge)** (`Đã nộp` / `Đang xem xét` / `Đã đánh giá` / `Đã mời phỏng vấn` / `Chưa phù hợp`)
     9. **`Bài Khám phá` (Explore work)** — compact button **`Xem bài làm`** opening a clean `WorkSampleModal` (or `"Chỉ nộp CV"` for CV-only jobs)
     10. **`Mức độ phù hợp` (Fit Assessment)** — NEVER labeled `"Result"`! Shows compact CV match chip (`78%`) + clickable **`Xem phân tích`** button opening the 3-Pillar `EvidenceEvaluationDrawer`!
     11. **`Hành động` (Actions)** — clean **`Mời PV`** (Invite) & **`Từ chối`** (Polite Reject) buttons opening `DecisionEmailDialog`!
4. **3-Pillar `Mức độ phù hợp` Drawer (`EvidenceEvaluationDrawer.jsx`):**
   - **Quick-Scan Fit Snapshot Banner** (top of drawer): 3 clean side-by-side pillar summary cards (`Độ khớp CV – JD: XX/100%`, `Bài Khám phá: takeaway`, `Quick Quiz: takeaway`) + quick **Status dropdown** (`Đang xem xét`, `Đã đánh giá`, `Mời phỏng vấn`, `Chưa phù hợp`) calling `PATCH /stage`!
   - **Pillar 1 — Độ khớp CV với JD (`XX / 100%`):** visual progress ring/bar, matched skills (green chips), gaps to verify (amber chips), 1-click `Xem CV gốc (PDF)`.
   - **Pillar 2 — Bài Khám phá công việc:** AI Rubric Summary & takeaway + Rubric criteria breakdown + **Bài làm gốc của ứng viên** rendered cleanly right underneath (expandable/readable verbatim answers & deliverable links/files!).
   - **Pillar 3 — Quick Screening Quiz:** concise summary compared to JD + verbatim Q&A table!
   - **Bottom Decision & Feedback Bar:** Quick buttons **`Mời phỏng vấn (Gửi mail)`** and **`Từ chối lịch sự (Gửi mail)`** opening `DecisionEmailDialog` pre-filled with AI feedback draft / saved template!
5. **Email Settings (`EmailSettingsDialog.jsx`), Email Templates (`EmailTemplatesDialog.jsx`) & Decision Composer (`DecisionEmailDialog.jsx`):**
   - **`EmailSettingsDialog`:** Choose provider (`Không gửi email ngoài — chỉ thông báo trên web`, `SMTP (Gmail App Password / Server riêng)`, `Resend API`), input fields (password/API key masked, shows `"Đã lưu khóa bảo mật"` when `hasSecret=true`), **`Lưu cấu hình`**, and **`Gửi email thử nghiệm`** to any real email address!
   - **`EmailTemplatesDialog`:** Manage Invite & Reject templates — create/edit/delete inline OR **upload `.txt`/`.html` file** to populate subject/body, showing clickable placeholder chips (`{{candidateName}}`, `{{jobTitle}}`, `{{companyName}}`, `{{feedback}}`).
   - **`DecisionEmailDialog` (Single & Bulk):** Select Invite or Reject, choose saved template OR upload `.txt`/`.html` file OR generate AI draft (single) OR edit subject & body freely, toggle `Gửi email thực tới ứng viên` (shows live warning if Email Config is `NONE`, noting in-app notification will still be delivered!), confirm & show honest delivery result (`Đã gửi email thật` vs `Đã gửi thông báo trên web (chưa cấu hình SMTP/Resend)` vs error)!

### 4.5 Candidate Profile Phone, Apply Pre-fill, Re-apply & In-App Notifications
1. **Candidate Profile (`CandidateEditor.jsx`, `CandidateProfileDialog.jsx`, `CandidateProfilePage.jsx`):**
   - Add **`Số điện thoại / Phone`** field to Contact Info & Edit Profile; show in Contact Info dialog (private to candidate + shared on application, hidden on public `/profiles/:key`).
2. **Pre-filled `JobApplyModal.jsx` & `CoreSimulationPage.jsx`:**
   - Fetch `/v2/me/candidate-profile` when opening `JobApplyModal` so **`Full name`**, **`Email`**, **`Phone`**, and **Default CV** are pre-populated automatically (candidate can still edit any field before submitting!).
   - Require `Full name`, `Email`, `Phone` (basic validation) + CV selection, and send `{ scenarioVersionId, cvSubmissionId, applicantName, applicantEmail, applicantPhone, applicantNote, resubmit }` to `POST /v2/enrollments`!
3. **Re-apply / Redo (`JobDetailView.jsx` & `CoreSimulationPage.jsx`):**
   - When `existingEnrollment?.status === 'COMPLETED'`, show primary CTA **`Xem hồ sơ đã nộp`** AND a clean secondary button **`Nộp lại / Làm lại`** (`resubmit: true`) that opens `JobApplyModal` with a clear notice (*"Bạn đã nộp vị trí này trước đó. Nộp lại sẽ cập nhật ngày nộp mới và gắn nhãn Nộp lại cho HR."*)!
4. **Candidate In-App Notification Bell (`NotificationBell.jsx` in `AppShell.jsx`) & `/dashboard?tab=applications`:**
   - For signed-in `STUDENT`: show a crisp **Bell icon button** next to the Account Avatar Dropdown with unread count badge (`GET /v2/me/notifications`).
   - Clicking opens a clean notifications popover listing HR invitations, feedback, polite rejections, and status updates (`Đánh dấu đã đọc` / `Đọc tất cả`, clicking jumps to `/dashboard?tab=applications` or the job!).
   - Also show the latest HR feedback/decision note cleanly inside expanded Application cards on `/dashboard?tab=applications`!

---

## 5. Acceptance Criteria & Definition of Done

- [ ] `ui-ux-pro-max` invoked & applied cleanly.
- [ ] Enterprise Sidebar streamlined to 3 main tabs (`Recruitment management`, `Candidates & evaluation`, `Company profile`) + `View guide` -> `/enterprise/guide`.
- [ ] Job Wizard: `localStorage` autosave survives tab switching; Step 1 JD formatting toolbar + expand + preview; Step 2 CV-only vs Explore + 5 System Explore Frameworks + Upload Doc + AI Generate + Open/Closed book; Step 3 HR Screening Quiz presets.
- [ ] `Recruitment management`: `Jobs` column, clickable rows, inline `Ứng viên (N)`, `Sửa`, `Xem trước`, `Ẩn/Mở`, `Xóa` (with confirmation).
- [ ] `Candidates & evaluation`: 2-level Jobs Overview → Paginated Applicants Table (`10/20`, oldest-first default, full columns, Bulk Invite/Reject, Email Settings, Email Templates) + 3-Pillar `Mức độ phù hợp` Drawer (CV match %, Explore summary + original work, Quiz summary + Q&A, status auto-sync).
- [ ] Candidate Profile has `Phone`, `JobApplyModal` pre-fills Name/Email/Phone/CV and submits to backend, `JobDetailView` supports Re-apply (`Nộp lại / Làm lại`), and Header has Student `NotificationBell`.
- [ ] Full EN & VI i18n coverage (0 missing keys, 0 lint warnings).
- [ ] `cd frontend; npm run check` passes (`eslint --max-warnings=0`, all Vitest tests passing, production Vite build green).
- [ ] **Mandatory Real Browser User-Test** (Desktop `1440×900` + Mobile `390×844`, EN & VI, Student + HR): test Wizard autosave/formatting/presets, Recruitment Management actions, Applicants table + 3-pillar Fit Drawer + Email Settings/Templates dialog, Candidate Apply pre-fill + Re-apply + Notification Bell, `0` console errors, `0` horizontal overflow.
- [ ] Handoff written to `.agent/coord/handoffs/TASK-08-dev2.md`, committed to `dev2_initialization_ready`, and `[REVIEW_READY][TASK-08]` sent to Coordinator (`65251c69-3dfe-424e-b594-41455585e437`).
