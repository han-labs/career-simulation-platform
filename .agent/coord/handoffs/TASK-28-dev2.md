# TASK-28 (DEV2 — Frontend) Handoff Report

## 1. Task ID & Trạng thái
- **Task:** `TASK-28` — Wave 8 Gói B Round 3 (Frontend: Unified Profile Layout with `Shared CVs` + Customizable `Links` + In-Grid `Career quiz highlights` & Redesigned Talent Discovery Cards)
- **Branch:** `dev2_initialization_ready` (merged `feature/wave8-pack-b-kanban-talent-discovery@10d4bef`)
- **Code Commit SHA:** `3a871ca` (`3a871ca45579d58fe95634db42e473239f222c48` — `11` files strictly inside `frontend/**`; `0` backend/deployment changes; `0` sidebar/`AppShell`/`App.jsx` changes)
- **Trạng thái:** `DONE (Lint / 611 Vitest / Vite Build / Real Chromium E2E Desktop+Mobile+EN+VI Verified — Ready for Review)`

---

## 2. Nội dung đã triển khai
1. **IT Developer Links Card & Manage Modal (`ProfileLinksCard.jsx`, `profileApi.js`, `profiles.css`):**
   - Bổ sung `LINK_PLATFORM_PRESETS`, `MAX_PROFILE_LINKS = 8`, `safeExternalHref` (strict `http:`/`https:`, loại bỏ control chars bằng kiểm tra charCode `< 32 || === 127` thay cho regex control để đạt ESLint `no-control-regex`), và `formatLinkDisplayHost` trong `profileApi.js`; cập nhật `updateCandidateFields` giữ nguyên `details.links`.
   - Xây dựng `ProfileLinksCard.jsx` (cùng component icon dùng chung `ProfileLinkIcon` dùng các icon tích hợp sẵn của `lucide-react` 1.21.0: `GitBranch`, `BriefcaseBusiness`, `Palette`, `Terminal`, `Code2`, `BookOpen`, `Globe`) hỗ trợ tối đa 8 liên kết an toàn (`target="_blank" rel="noopener noreferrer"`), ẩn sạch khi rỗng trên Public Profile, và mở modal `Manage links` (`noValidate`, preset nhanh `+ GitHub`, `+ LinkedIn`, v.v., validation client-side chặn URL `javascript:` / rỗng trước khi gọi `PUT /v2/me/candidate-profile`).
2. **Thống nhất Bố cục Candidate Overview (`/dashboard`) & Public Profile (`/profiles/:key`) (`CandidateProfilePage.jsx`, `CandidateSummary.jsx`, `profiles.css`):**
   - Thêm slot `afterProjects` vào cột trái của `CandidateSummary.jsx`.
   - Tái sử dụng `SharedCvCard`, `SharedCvPreviewDialog`, `ProfileLinksCard`, `ExperienceAndSkillsCard`, `CareerQuizHighlightsCard`:
     - Trên `/dashboard` (Overview): đặt **`Shared CVs`** + **`Links`** (chế độ sửa `editable`) trực tiếp phía trên **`Self-reported skills`** ở cột phải, giữ `Recommended for you` ngay phía dưới.
     - Trên `/profiles/:key` (Public Profile): giữ **`Shared CVs`** -> **`Links`** -> **`Self-reported skills`** và đưa **`Experience and practiced skills`** + **`Career quiz highlights`** vào thẳng bên trong cột phải (`afterSkills`) của `.profile-summary-grid` — không còn card nào kéo full-width bên dưới grid; `CareerQuizHighlightsCard` hiển thị kết luận thực từ `quizHighlights` (`headline` + `summary`) kèm fallback dịch đa ngôn ngữ từ `QUIZ_HIGHLIGHT_META` thay cho nhãn thô `"INTERESTS"`.
3. **Thiết kế lại Card & Bộ lọc Talent Discovery (`TalentDiscoveryView.jsx`, `talentDiscovery.css`):**
   - Gỡ `justify-content: space-between` tạo khoảng trống lớn ở card, chuyển sang `gap: 10px` và đặt `margin-top: auto` cho `.talent-card-footer`.
   - Trong chế độ `JD_MATCH`: khi ứng viên khớp `< 3` kỹ năng yêu cầu, hiển thị bổ sung cụm **`Top skills`** (tối đa 4 kỹ năng nổi bật từ hồ sơ). Trong chế độ Free Browse: hiển thị thêm dòng ngữ cảnh gọn (`projects` / quiz tags) + tối đa `6` chip kỹ năng.
   - Footer bên trái (`.talent-card-footer-signals`) giữ tín hiệu `CV`, `practiced skills` / `Job Explore` (đổi nhãn filter thành **`Job Explore badge`** / `Huy hiệu Job Explore` kèm tooltip giải thích tín hiệu bổ trợ tùy chọn), và tối đa **3** mini link icon an toàn (`safeExternalHref`, `rel="noopener noreferrer"`); bên phải giữ cụm hành động gọn (`Bookmark`, `View profile`, `Invite`/`Invited`).
   - Đồng bộ typography cho tất cả label và input/select bộ lọc (`.talent-filter-field > span`, `.talent-filter-sort > span`, `.talent-popular-label`, input/select `font-family: inherit`, đồng nhất `font-size` và `font-weight`).
4. **Bản địa hóa EN/VI (`profileMessages.js`, `enterpriseAnalyticsMessages.js`):**
   - Bổ sung đầy đủ key tiếng Việt cho `ProfileLinksCard`, `Career quiz highlights`, `QUIZ_HIGHLIGHT_META`, `Job Explore badge`, `Top skills`, `projects`.

---

## 3. Danh sách file thay đổi (`11` files strictly trong `frontend/**`)
- `frontend/src/features/profiles/ProfileLinksCard.jsx` *(mới)*
- `frontend/src/features/profiles/profileApi.js`
- `frontend/src/features/profiles/CandidateSummary.jsx`
- `frontend/src/features/profiles/CandidateProfilePage.jsx`
- `frontend/src/features/profiles/profiles.css`
- `frontend/src/features/enterprise/TalentDiscoveryView.jsx`
- `frontend/src/features/enterprise/talentDiscovery.css`
- `frontend/src/shared/i18n/profileMessages.js`
- `frontend/src/shared/i18n/enterpriseAnalyticsMessages.js`
- `frontend/src/features/profiles/profiles.test.jsx`
- `frontend/src/features/round5PackBFeatures.test.jsx`

---

## 4. Acceptance Criteria đã đáp ứng
- [x] `ProfileLinksCard` nằm ngay dưới `Shared CVs` và trên `Self-reported skills` trên cả `/dashboard` và `/profiles/:key`; modal thêm/sửa tối đa 8 link (`https?://`), chặn XSS `javascript:` trước khi gửi request.
- [x] Public Profile đưa `Experience and practiced skills` và `Career quiz highlights` vào trong cột phải `.profile-summary-grid` (width khớp cột, `0` panel tràn dưới grid), hiển thị kết luận quiz kèm fallback thay vì nhãn thô `"INTERESTS"`.
- [x] `.talent-card` hết khoảng trắng thừa ở đáy card (`margin-top: auto` trên footer), đồng nhất font bộ lọc, có `Top skills` khi JD match `< 3` kỹ năng, hiển thị tối đa `3` icon liên kết an toàn có thể bấm, đổi nhãn thành `Job Explore badge`.
- [x] Giữ nguyên 3 mục sidebar Enterprise, `0` `dangerouslySetInnerHTML`, đủ song ngữ EN + VI.

---

## 5. Lệnh & bài test đã chạy
1. **Full Frontend Quality Gate (sau lần sửa code cuối cùng):**
   `cd frontend; $env:VITEST_MAX_WORKERS=2; npm run check` (`eslint . --max-warnings=0`, `vitest run`, `vite build`)
2. **Real Chromium Playwright E2E (trên Vite dev server bật `VITE_CORE_V2_ENABLED=true VITE_AGENT_PLATFORM_ENABLED=true`, API mocked theo contract `TASK-27` / `TASK-28`):**
   `verify_task28.py` kiểm tra `/profiles/pub-ent-1` (Desktop `1440x900` & Mobile `390x844`, EN & VI, thứ tự 5 card cột phải, đo width cột phải, chặn `javascript:`, quiz conclusions), `/dashboard` (kiểm tra lỗi `javascript:alert(99)` không gửi `PUT`, lưu `GitHub`, F5 reload giữ trạng thái), `/enterprise/analytics?view=talent` (kiểm tra đồng nhất font filter, `10px` footer gap, mini link icons an toàn, `Top skills` ở card match `< 3`, ẩn ở card match `>= 3`, `Job Explore badge`, Mobile `390x844` + VI).
3. **Hygiene & Scope Scans:**
   - `.\scripts\Check-NoSecrets.ps1`
   - `git diff --name-only feature/wave8-pack-b-kanban-talent-discovery -- ':!frontend/**'`
   - `git grep -n "dangerouslySetInnerHTML" frontend/src/features/enterprise/ frontend/src/features/profiles/`

---

## 6. Kết quả & Evidence
- **Full `npm run check` (`task-6222`):** **PASS** (`eslint . --max-warnings=0` `0` errors/warnings; `vitest run` **`64` test files / `611` tests PASS**; `vite build` sạch trong `3.52s`).
- **Playwright Chromium E2E (`verify_task28.py` -> `ALL_TASK28_PLAYWRIGHT_E2E_PASSED`):**
  - `Public Desktop 1440`: `['Shared CVs', 'Links', 'Self-reported skills', 'Experience and practiced skills', 'Career quiz highlights']`, `widthDeltas = [0, 0, 0, 0, 0]`, `outsidePanelsAfterGrid = 0`.
  - `Public Mobile 390` (EN + VI): `widthDeltas = [0, 0, 0, 0, 0]`, `0` horizontal overflow.
  - Candidate Overview `/dashboard`: validation chặn `javascript:alert(99)` (`0` PUT), lưu hợp lệ và giữ nguyên qua `page.reload()`.
  - Talent Discovery `/enterprise/analytics?view=talent`: typography bộ lọc thống nhất (3 labels + inputs/selects `1` chữ ký font), khoảng cách footer `10 px`, `3` mini link an toàn, `Top skills` chỉ bật ở card match `1/4` (< 3) và tắt ở card match `3/4`, `Job Explore badge` hoạt động ở cả Desktop & Mobile `390x844` EN/VI với `0` `console.error` và `0` `pageerror`.
- **Hygiene & Scope:** `Check-NoSecrets PASSED` across `1392` files; `0` files thay đổi ngoài `frontend/**`; `0` `dangerouslySetInnerHTML`.

---

## 7. Bài test chưa chạy (`NOT_RUN`)
- Full-stack end-to-end ghép trực tiếp với backend `TASK-27` + PostgreSQL 17 live container (`NOT_RUN` trên worktree frontend; thay đổi backend `TASK-27` đang do DEV1 phụ trách ở nhánh riêng).

---

## 8. Known issues / Rủi ro
- Cần phối hợp đảm bảo backend `TASK-27` trả đồng nhất danh sách `links`, `quizHighlights` (`typeCode`, `headline`, `summary`) và `CandidateCard.links` để frontend hiển thị đầy đủ kết luận chi tiết ngay khi merge. Trong thời gian chờ `quizHighlights`, frontend đã có sẵn fallback dịch EN/VI an toàn dựa trên `completedQuizzes`.

---

## 9. Ảnh hưởng module liên quan
- Tiêu thụ tương thích `links` (`details.links` trên `PUT /v2/me/candidate-profile`), `quizHighlights`, và `CandidateCard.links` theo contract `TASK-27` trong `BOARD.md`.
- Không chỉnh sửa backend, sidebar Enterprise (`3` items), `AppShell.jsx`, `App.jsx` hay các module `Account`, `AdminStudio`, `StudentAgent`.

---

## 10. Đề xuất tiếp theo
1. Coordinator (`65251c69-3dfe-424e-b594-41455585e437`) và DEV1 review **TASK-28** (`3a871ca` + commit handoff), đồng thời DEV2 sẵn sàng cross-review **TASK-27** khi DEV1 `[REVIEW_READY]`.
