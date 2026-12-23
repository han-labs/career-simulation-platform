# TASK-26 (DEV2 — Frontend) Handoff Report

## 1. Task ID & Trạng thái
- **Task:** `TASK-26` — Wave 8 Gói B Round 2 (Frontend UAT Polish: Job Title Header, Clean Actions Column, `Shared CVs` Overflow & Typography, Public Link + Enterprise Bookmark, Compact Cards, Saved Candidates Drawer, Searchable Unexpired Job Picker, Transparent Breakdown & Email Template Invite)
- **Branch:** `dev2_initialization_ready` (merged `feature/wave8-pack-b-kanban-talent-discovery@76391a6`)
- **Code Commit SHA:** `60d619d` (`14` files strictly inside `frontend/**`; `0` backend/deployment changes; `0` sidebar/AppShell/App.jsx changes)
- **Trạng thái:** `DONE (Lint / Vitest / Build / Real Chromium E2E Desktop+Mobile Verified — Ready for Review)`

---

## 2. Nội dung đã triển khai
1. **`Candidates & evaluation` Prominent Job Header & Clean Actions (`EnterpriseAnalyticsPage.jsx`, `enterpriseAnalytics.css`, `CandidateParticipants.jsx`):**
   - Khi `scenarioId` đang active: đưa **Job Title** (`program?.title || program?.targetRole || t('Job applicants')`) lên `<h1>` nổi bật kèm kicker muted `Candidates & evaluation` phía trên và subtitle gọn `[member.name, roleIfDistinct, program?.careerTrack]`; khi `!scenarioId` giữ nguyên `<h1>{t('Candidates & evaluation')}</h1>`.
   - Gỡ dòng `Waiting for delivery · Awaiting response` (`{row.invitation && ...}`) và helper/import thừa ở cột **Actions** trong `CandidateParticipants.jsx`, giữ nguyên `Invite` / `Reject` gọn gàng.
2. **Public Profile `/profiles/:key` — Sửa lỗi tràn `Shared CVs`, Đồng bộ Font Heading, Copy Link & Bookmark (`CandidateProfilePage.jsx`, `profiles.css`):**
   - Chặn triệt để tràn CSS Grid ngang cho chuỗi tên file CV dài bằng `grid-template-columns: minmax(0, 1fr); min-width: 0; max-width: 100%;` trên `.profile-stack`, `.profile-summary-grid > *`, `.shared-cvs-list`, `overflow: hidden` trên `.profile-panel--shared-cvs` / `.shared-cv-row` / `.shared-cv-info`, và `text-overflow: ellipsis; white-space: nowrap;` (+ `title={cv.title}`) trên `.shared-cv-title`; đồng thời thêm `overflow-wrap: anywhere` cho `.shared-cv-preview-name` trong modal.
   - Đồng bộ font `Shared CVs` `<h2>` chuẩn `1.12rem` (`17.92px`) / weight `600` giống hệt `About me` và `Self-reported skills`, giữ nút icon-only `34px` desktop (`44px` coarse touch).
   - Bổ sung nút tròn **`Copy profile link`** (`Link2`) trong `ProfileHero` `actions` và nút tròn **Bookmark** (`Bookmark`, hiển thị chỉ khi `role === 'ENTERPRISE'`, lấy `enterpriseId` từ `/v2/enterprises/me`), đồng bộ hai chiều qua `savedTalentStore.js` + `useSyncExternalStore`.
3. **Compact Responsive Cards & HR Saved Candidates (`TalentDiscoveryView.jsx`, `talentDiscovery.css`, `savedTalentStore.js`):**
   - Thu gọn padding card (`14px 16px`), avatar `42px`, cắt gọn 1 dòng headline/meta, giới hạn tối đa **5** skill pills + `+N`, gộp cụm hành động đáy card (`Bookmark` icon-only + `View profile` + **`Invite`** / **`Invited`**). Grid responsive 2 cột (`>= 960px`, gap `14px`) / 1 cột (`< 960px`) không tràn ngang.
   - Tạo `savedTalentStore.js` (`localStorage` key `jobvibe:hr-saved-talent:${enterpriseKey}`, chỉ lưu non-PII public summary) kèm nút **`Saved (N)`** bật panel/drawer `Saved candidates` hỗ trợ `View profile`, `Invite`, hoặc bỏ lưu 1 chạm.
4. **Free Browse Clarity, Searchable Unexpired Job Picker & Transparent Breakdown (`TalentDiscoveryView.jsx`, `SearchableJobPicker.jsx`, `recruitmentApi.js`):**
   - Đổi `Has practiced skills` → **`Verified Job Explore`** (`Đã làm Job Explore` kèm tooltip chi tiết), `Popular skills` → **`Quick skills`** (`Kỹ năng phổ biến`, tối đa 10 chip), cập nhật placeholder hướng dẫn synonym search.
   - Xây dựng `SearchableJobPicker.jsx` (`role="combobox"` + `role="listbox"`, điều hướng bàn phím Arrow/Enter/Escape, click-outside, hiển thị Career Track + Deadline + Skill count), lọc nghiêm ngặt chỉ nhận **active, unexpired** jobs (`data.openJobs` từ `TASK-25` hoặc fallback `isOpenUnexpiredJob` loại bỏ `ARCHIVED`/`SUSPENDED` và quá `applicationDeadline`).
   - Hiển thị 1 dòng breakdown minh bạch (`Skills X/65 · Role Y/20 · Readiness Z/15`, bản Việt `Kỹ năng X/65 · Vai trò Y/20 · Sẵn sàng Z/15`) khi có `candidate.match.breakdown`.
5. **Tái sử dụng HR Email Templates trong Talent Discovery `Invite` Dialog (`TalentDiscoveryView.jsx`):**
   - Gọi `GET /v2/enterprise/email-templates` lọc mẫu `INVITE` (kèm built-in fallback `Job Exploration & Application Invitation`), tự điền & nội suy `{{candidateName}}`, `{{jobTitle}}`, `{{companyName}}` (gỡ an toàn token trống `{{feedback}}`), cho phép sửa tới `maxLength={1500}` và ghi chú gửi qua JobVibe Inbox & Notifications (bảo mật email cá nhân).
6. **Bản địa hóa EN/VI (`enterpriseAnalyticsMessages.js`):** Bổ sung đầy đủ key tiếng Việt cho toàn bộ nhãn, tooltip, picker, breakdown, saved panel và template invite.

---

## 3. Danh sách file thay đổi (`14` files strictly trong `frontend/**`)
- `frontend/src/features/enterprise/savedTalentStore.js` *(mới)*
- `frontend/src/features/enterprise/SearchableJobPicker.jsx` *(mới)*
- `frontend/src/features/enterprise/EnterpriseAnalyticsPage.jsx`
- `frontend/src/features/enterprise/enterpriseAnalytics.css`
- `frontend/src/features/enterprise/CandidateParticipants.jsx`
- `frontend/src/features/enterprise/recruitmentApi.js`
- `frontend/src/features/enterprise/TalentDiscoveryView.jsx`
- `frontend/src/features/enterprise/talentDiscovery.css`
- `frontend/src/features/profiles/CandidateProfilePage.jsx`
- `frontend/src/features/profiles/profiles.css`
- `frontend/src/shared/i18n/enterpriseAnalyticsMessages.js`
- `frontend/src/features/enterprise/EnterpriseAnalyticsPage.test.jsx`
- `frontend/src/features/profiles/profiles.test.jsx`
- `frontend/src/features/round5PackBFeatures.test.jsx`

---

## 4. Acceptance Criteria đã đáp ứng
- [x] `EnterpriseAnalyticsPage` hiển thị Job Title nổi bật (`<h1>`) khi chọn `scenarioId`; cột Actions trong `CandidateParticipants` bỏ dòng `Waiting for delivery · Awaiting response`.
- [x] `/profiles/:key` hết tràn khung với tên CV dài trên cả Desktop `1440x900` và Mobile `390x844`; heading `Shared CVs` đồng bộ `17.92px / 600` với `About me` & `Self-reported skills`; có nút `Copy profile link` và `Bookmark` cho `ENTERPRISE`.
- [x] Talent Discovery card gọn gàng (`5` skill pills + `+N`, nút gộp `Bookmark` + `View profile` + `Invite`), đồng bộ hai chiều `Saved (N)` với `/profiles/:key` và giữ qua F5.
- [x] `Verified Job Explore` + tooltip, `Quick skills` (`<= 10`), `SearchableJobPicker` chỉ hiển thị job đang mở còn hạn (`openJobs` / unexpired), hiển thị `match.breakdown`.
- [x] Dialog `Invite` nạp `INVITE` templates từ `/v2/enterprise/email-templates`, nội suy biến và hỗ trợ tới `1500` ký tự.
- [x] Giữ nguyên 3 mục sidebar Enterprise, `0` `dangerouslySetInnerHTML`, đủ EN + VI.

---

## 5. Lệnh & bài test đã chạy
1. **Vitest targeted Round 2:**
   `cd frontend; npx vitest run src/features/round5PackBFeatures.test.jsx src/features/profiles/profiles.test.jsx src/features/enterprise/EnterpriseAnalyticsPage.test.jsx`
2. **Full Frontend Quality Gate:**
   `cd frontend; $env:VITEST_MAX_WORKERS=2; npm run check` (`eslint . --max-warnings=0`, `vitest run`, `vite build`)
3. **Real Chromium Playwright E2E (trên Vite dev server bật `VITE_CORE_V2_ENABLED=true`, API mocked theo contract `TASK-25` & `TASK-23`):**
   - Route `/enterprise/analytics/4`, `/profiles/pub-ent-1` (tên CV 72 ký tự `HuynhGiaHan_AI-Engineer-Intern_2026_Final_VeryLongUndividedFilename_v12.pdf`, Desktop `1440x900` & Mobile `390x844`, Preview modal mobile, Copy link, Enterprise Bookmark + F5 reload), `/enterprise/analytics?view=talent` (Saved drawer, Searchable Job Picker loại bỏ job hết hạn/archived, Breakdown strip, Template Invite dialog, chuyển ngữ VI trên `390x844`).
4. **Hygiene & Scope Scans:**
   - `.\scripts\Check-NoSecrets.ps1`
   - `git diff --name-only feature/wave8-pack-b-kanban-talent-discovery -- ':!frontend/**'`
   - `git grep -n "dangerouslySetInnerHTML" frontend/src/features/enterprise/ frontend/src/features/profiles/`

---

## 6. Kết quả & Evidence
- **Targeted Vitest (`task-5947`):** `3/3` test files, `30/30` tests **PASS** (`6.33s`).
- **Full `npm run check` (`task-5952`):** **PASS** (`NPM_CHECK_PASSED`, `eslint` `0` warnings/errors, `vitest run` `64/64` files / `610/610` tests **PASS** trong `114.35s`, `vite build` `1.34s`).
- **Playwright Chromium E2E (`ALL_TASK26_PLAYWRIGHT_E2E_PASSED`):**
  - `GEOM Desktop 1440`: `{'panelOverflow': 0, 'rowRightClipped': True, 'titleRightClipped': True, 'sharedFont': '17.92px/600', 'aboutFont': '17.92px/600'}`
  - `GEOM Mobile 390`: `{'panelOverflow': 0, 'rowRightClipped': True, 'titleRightClipped': True, 'sharedFont': '17.92px/600', 'aboutFont': '17.92px/600'}`
  - Zero `console.error`, zero `pageerror`, zero horizontal overflow (`docScrollW <= winInnerW + 1`) trên cả EN & VI Desktop/Mobile.
- **Check-NoSecrets:** `PASS` across `1384` files; `0` changes outside `frontend/**`; `0` `dangerouslySetInnerHTML`.

---

## 7. Bài test chưa chạy (`NOT_RUN`)
- Full-stack end-to-end ghép trực tiếp với backend `TASK-25` + PostgreSQL 17 live container (`NOT_RUN` trên worktree frontend; Docker `com.docker.service = Stopped` trên máy host và backend `TASK-25` đang ở nhánh DEV1 `jobvibe_dev1_initialization`).

---

## 8. Known issues / Rủi ro
- Khi ở chế độ `JD_MATCH` trước khi request `/v2/enterprise/talent-discovery` trả `data.openJobs`, fallback `programs.filter(isOpenUnexpiredJob)` cũng lọc cùng quy tắc chưa đóng/chưa quá hạn; nếu HR có rất nhiều job chưa tải, số `requiredSkillCount` chỉ xuất hiện sau khi `data.openJobs` từ `TASK-25` về (trường không bắt buộc trên fallback).
- Danh sách `Saved candidates` lưu cục bộ trong `localStorage` trình duyệt theo từng `enterpriseId` (phù hợp đúng spec `TASK-26`, `0` migration).

---

## 9. Ảnh hưởng module liên quan
- Tương thích ngược và tiêu thụ trực tiếp `openJobs`, `MatchSummary.breakdown`, `InviteRequest.message` (max `1500`) của **DEV1 (`TASK-25`)** cũng như `GET /v2/enterprise/email-templates`.
- Không thay đổi cấu trúc layout/sidebar hay test của các module khác (`Account`, `StudentAgent`, `AdminStudio`).

---

## 10. Đề xuất tiếp theo
1. DEV1 / Coordinator (`65251c69-3dfe-424e-b594-41455585e437`) cross-review **TASK-26** (`60d619d` + handoff commit), đồng thời DEV2 sẵn sàng cross-review **TASK-25** ngay khi DEV1 `[REVIEW_READY]`, sau đó merge cả hai nhánh để chạy integrated E2E với backend + PG17 thật.
