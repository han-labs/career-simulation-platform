# Handoff Report — TASK-06 (DEV2)

## 1. Task ID & Trạng thái
- **Task ID:** `TASK-06` (`TASK-06-frontend-header-profile-quizzes-enterprise.md`, Wave 3 Final Polish)
- **Owner:** DEV2 (Hydrogen XHigh) — branch `dev2_initialization_ready` (merged cleanly with `jobvibe_refactor_plan@89c27c9`)
- **Reviewer dự kiến:** Coordinator (`65251c69-3dfe-424e-b594-41455585e437`) / DEV1 (`b4db6a6c-7e11-4023-9db3-a55516af2c07`)
- **Trạng thái:** `SELF_TESTED` (100% frontend gates & live Playwright user-test passed; chờ tích hợp/đối chiếu cùng backend `TASK-05`)

---

## 2. Nội dung đã triển khai

### 2.1 Quyết định UI/UX từ `ui-ux-pro-max`
- Đã chạy `.agents/skills/ui-ux-pro-max/scripts/search.py` trên các domain `ux`, `chart` và stack `react` (`header avatar dropdown`, `career quiz radar hexagon visual results`, `enterprise sidebar unified header accordion guide`) và đối chiếu `references/quick-reference.md`.
- **Global Header & Circular Avatar Dropdown:** Đưa `How it works` (`Cách sử dụng`) luôn nằm cuối thanh điều hướng (cho Guest, Student và Enterprise), nâng cỡ chữ dễ đọc không xuống dòng khi zoom/responsive; thay khối link chữ + nút `Sign out` rời ở góc phải bằng **Circular Account Avatar Dropdown** (`AccountAvatarMenu`) phân tách rõ điều hướng theo vai trò (`STUDENT`, `ENTERPRISE`, `ADMIN`), chỉ hiển thị `Jobi Memory` có điều kiện và giữ chạm chuẩn touch target + keyboard navigation (`Escape`, mũi tên/focus).
- **IT Jobs Pagination & Card Scannability:** Tự động cuộn lên đầu danh sách khi chuyển trang (`First page` / `Next page`), siết khoảng cách Title → Company xuống `3px`, bổ sung badge yêu cầu kinh nghiệm ngắn gọn trên `JobListingCard`, và nâng cấp monogram trong `CompanyAvatar.css` bằng gradient rực rỡ chữ trắng tương phản cao (WCAG 2.2 AA).
- **Candidate Profile Zoom-Out Fix & `Saved & Following` Merge:** Sửa triệt để lỗi kéo dãn chiều cao thanh tab và Hero khi zoom-out (`align-content: start; min-height: 0;`), gộp `Saved Jobs` + `Following` thành một tab `Saved & Following` có thanh sub-tab phân đoạn kèm bộ đếm trực tiếp (`Saved Jobs` | `Followed Companies`, hỗ trợ `?tab=following` mở thẳng sub-tab tương ứng), gỡ liên kết `Agent memory` thừa khỏi Hero, tinh chỉnh accent cho Overview, đồng thời vá các điểm P2 từ Wave 2 (`followerAdjust` trên `CompanyProfilePage`, `formatDifficultyLabel` trên `JobDetailView`, `Negotiable` + `translations` + `companyHasLogo` trên `Applications`, dọn `void legacyIcons` / `void CompanyAvatar`).
- **Career Quizzes & Visual Results:** Thiết kế lại trang `/assessment` với Hero banner navy đậm + lưới 2×2 gọn gàng; bổ sung trang kết quả trực quan có hộp mã Holland nổi bật (`Top Holland profile`), **SVG 6-axis Hexagon Radar Chart** (`RiasecRadarChart`), thanh điểm xếp hạng 6 nhóm và liên kết gợi ý ngành IT bấm trực tiếp sang `/simulations`. Giữ nguyên thanh `assessment-profile__foot` (`Score range: min–max` + `%`) cho 3 bài profile quiz còn lại và chặn không gọi `/v2/assessment-attempts` (`403`) khi tài khoản đang đăng nhập là `ENTERPRISE`/`ADMIN`.
- **Enterprise Workspace Redesign, `Explore Library` & `/enterprise/guide`:** Đổi tên `Experience library` thành `Explore Library` (`Kho bài Khám phá`), tạo trang hướng dẫn tương tác `/enterprise/guide` có Quick Actions và Accordion mở/thu từng mục hoặc tất cả; thiết kế lại sidebar navy-xanh đồng bộ cho toàn workspace kèm thẻ tip trỏ tới `/enterprise/guide`, căn `<Breadcrumbs />` thẳng hàng bên trong `.enterprise-shell-content`, đồng nhất header typography `26.4px / 600` (`#0d2444`) trên cả 4 tab (`Recruitment management`, `Explore Library`, `Candidates & evaluation`, `Employer Guide`), và sửa `/enterprise/profile` (bỏ khoảng trắng trống trên đầu, bỏ liên kết `<- Enterprise workspace`, thêm banner thông tin xác minh gọn).

---

## 3. Danh sách file thay đổi (khớp 100% `git status --short` / `git commit`, 45 file: 39 sửa + 6 mới)

### File mới (5 file `frontend/**` + 1 handoff)
- `.agent/coord/handoffs/TASK-06-dev2.md`
- `frontend/src/shared/layout/AccountAvatarMenu.jsx`
- `frontend/src/shared/layout/AccountAvatarMenu.css`
- `frontend/src/features/enterprise/EnterpriseGuidePage.jsx`
- `frontend/src/features/enterprise/EnterpriseGuidePage.test.jsx`
- `frontend/src/features/enterprise/enterpriseGuide.css`

### File chỉnh sửa (39 file)
- **App / Shared Layout / Styles / i18n:**
  - `frontend/src/app/App.jsx`
  - `frontend/src/app/uc07Cleanup.test.jsx`
  - `frontend/src/shared/layout/AppShell.jsx`
  - `frontend/src/shared/layout/AppShell.test.jsx`
  - `frontend/src/shared/layout/Breadcrumbs.jsx`
  - `frontend/src/shared/i18n/discoveryMessages.js`
  - `frontend/src/styles/hcmute.css`
  - `frontend/src/styles/jobvibe.css`
- **Agents / Landing / Simulations:**
  - `frontend/src/features/agents/StudentAgentLauncher.jsx`
  - `frontend/src/features/landing/components/JourneySection.jsx`
  - `frontend/src/features/landing/landingFlows.test.jsx`
  - `frontend/src/features/simulations/components/CompanyAvatar.css`
  - `frontend/src/features/simulations/components/JobDetailView.jsx`
  - `frontend/src/features/simulations/components/JobListingCard.jsx`
  - `frontend/src/features/simulations/components/jobListingCard.css`
  - `frontend/src/features/simulations/pages/CoreCatalogPage.jsx`
  - `frontend/src/features/simulations/pages/coreBrowse.test.jsx`
  - `frontend/src/features/simulations/utils/jobPresentation.js`
- **Profiles:**
  - `frontend/src/features/profiles/Applications.jsx`
  - `frontend/src/features/profiles/CandidateProfilePage.jsx`
  - `frontend/src/features/profiles/CandidateSummary.jsx`
  - `frontend/src/features/profiles/CompanyProfilePage.jsx`
  - `frontend/src/features/profiles/profiles.css`
  - `frontend/src/features/profiles/profiles.test.jsx`
- **Assessment:**
  - `frontend/src/features/assessment/assessment.css`
  - `frontend/src/features/assessment/components/AssessmentResult.jsx`
  - `frontend/src/features/assessment/components/AssessmentResult.test.js`
  - `frontend/src/features/assessment/components/ProfileAssessmentResult.jsx`
  - `frontend/src/features/assessment/hooks/useVersionedAssessment.js`
  - `frontend/src/features/assessment/pages/VersionedAssessmentPage.jsx`
  - `frontend/src/features/assessment/pages/VersionedAssessmentPage.test.jsx`
- **Enterprise:**
  - `frontend/src/features/enterprise/EnterpriseLayout.jsx`
  - `frontend/src/features/enterprise/EnterpriseWorkspace.test.jsx`
  - `frontend/src/features/enterprise/ExperienceDetailPage.jsx`
  - `frontend/src/features/enterprise/ExperienceLibraryPage.jsx`
  - `frontend/src/features/enterprise/ExperienceLibraryPage.test.jsx`
  - `frontend/src/features/enterprise/enterpriseAnalytics.css`
  - `frontend/src/features/enterprise/enterpriseHub.css`
  - `frontend/src/features/enterprise/enterpriseLayout.css`

---

## 4. AC đã đáp ứng
- Toàn bộ các hạng mục Wave 3 trong `TASK-06` (`AccountAvatarMenu`, thứ tự & cỡ chữ Header, IT Jobs pagination auto-scroll + card tightness + experience pill + vibrant monogram, Candidate Profile zoom-out fix + 5-tab `Saved & Following` merge + gỡ Hero `Agent memory`, Career Quizzes Hero + SVG Radar Chart results + không gọi 403 cho role khác Candidate, Enterprise `Explore Library` + `/enterprise/guide` + sidebar/header đồng bộ `26.4px / 600` + `/enterprise/profile` fix) cùng các fix Wave 2 P2 đều đã hoàn thành và kiểm chứng qua automated suite + real browser QA.
- Đầy đủ song ngữ EN/VI tại `discoveryMessages.js` và kiểm tra trực tiếp giao diện trên browser ở cả EN lẫn VI.

---

## 5. Lệnh & bài test đã chạy
1. **Frontend Automated Quality Gate (chạy SAU lần sửa code cuối cùng):**
   ```powershell
   cd frontend
   npm run check
   ```
   (Gồm: `eslint . --max-warnings=0`, `vitest run`, `vite build`)
2. **Real Chromium Browser E2E Verification (`wave3_browser_qa.py`) đối diện backend Docker local (`127.0.0.1:18581`) qua Vite dev proxy (`127.0.0.1:5176`):**
   - Kiểm thử Desktop (`1440×900`), Zoom-out `75%` (`1920×1400`), Mobile (`390×844`), và EN/VI qua đủ các luồng Guest, Student thật (đăng ký/đăng nhập, làm trọn bài RIASEC 48 câu thật, follow/save/mở profile), và Enterprise HR thật (đăng ký/đăng nhập, kiểm tra tất cả tab workspace + `/enterprise/guide` + `/enterprise/profile` + mở `/assessment`).
   - Toàn bộ screenshot được mở kiểm tra trực quan bằng mắt (`read_file`) trên cả Desktop, Zoom-out 75% và Mobile.

---

## 6. Kết quả & Evidence
- **`cd frontend; npm run check` (PASS):**
  - `eslint . --max-warnings=0`: **PASS** (0 lỗi, 0 warning)
  - `vitest run`: **PASS — 57 passed (57) test files, 556 passed (556) tests** (60.91s)
  - `vite build`: **PASS — 2061 modules transformed**, built in `1.91s` (`dist/assets/index-B6ByOMT5.css 271.50 kB`, `dist/assets/index-CnR_calO.js 735.62 kB`)
- **Playwright Real Browser E2E Suite (`wave3_browser_qa.py`, 23/23 checks PASS):**
  - `header_how_it_works_last_and_readable`: **PASS** (`["Home", "Jobs", "Career quizzes", "For enterprise", "How it works"]`, `minFontSize: 14.72px`, singleRow, fitsHeader)
  - `job_card_title_company_tight_and_exp_cue` & `monogram_vibrant_gradient`: **PASS** (`titleToCompanyGap: 3`, `expPill: "Experience required · Mid-level"`, vibrant indigo/violet gradient + `#ffffff`)
  - `simulations_next_page_scrolls_to_top`: **PASS** (`before=2080, after=22`)
  - `assessment_navy_hero_and_compact_meta`: **PASS** (`bg: rgb(13, 36, 68)`, compact duration/focus meta)
  - `student_header_avatar_trigger_present` & `student_avatar_dropdown_links`: **PASS** (`MN`, `Minh Nguyen`, `Candidate`, 5 links + `Sign out`)
  - `assessment_svg_radar_and_directions`: **PASS** (`hasSvgPolygon: true`, Holland `E · I · A`, 6 score bars, clickable IT direction links)
  - `candidate_5_tabs_and_no_agent_memory_btn`: **PASS** (5 tabs, `hasAgentMemoryBtn: false`)
  - `candidate_profile_no_zoom_out_bloat`: **PASS** tại zoom-out 75% (`tabsHeight: 37px`, `heroHeight: 313px`)
  - `candidate_saved_and_following_counts` & `candidate_legacy_following_tab_activates_subtab`: **PASS** (`Saved Jobs 1 | Followed Companies 1`, `?tab=following` kích hoạt `aria-selected=true`)
  - `enterprise_avatar_dropdown_links`, `enterprise_workspace_layout_and_sidebar`, `enterprise_explore_library_heading`: **PASS**
  - `enterprise_header_typography_unified`: **PASS** (`tab1=26.4px/600 tab2=26.4px/600 tab3=26.4px/600`, đồng bộ 100%)
  - `enterprise_company_profile_no_top_void_no_back_link`: **PASS** (`noBackLink: true`, `crumbToHeroGap: 0`, `heroTop: 124`, `hasVerifyBanner: true`)
  - `enterprise_guide_interactive_accordion`: **PASS** (`expand=5, collapse=0`)
  - `enterprise_assessment_zero_403_and_role_prompt`: **PASS** (0 lỗi 403, hiển thị hộp thoại `Sign in as a candidate`)
  - `mobile_no_overflow_*` (`simulations`, `assessment`, `enterprise/profile`, `enterprise/guide` trên `390×844`): **PASS** (`scrollWidth === 390 === innerWidth`)
  - `page_errors: []`, `network_failures: []`, `0` lỗi 403/500 trong `console_errors`.

---

## 7. Bài test chưa chạy / `NOT_VERIFIED`
- **Tích hợp runtime full-stack với `TASK-05` backend (`V51` & `ApplicationTrackingContracts.Entry` live):** `NOT_VERIFIED` trong môi trường cô lập của DEV2 do nhánh `dev2_initialization_ready` chạy cùng container backend Wave 2 (`127.0.0.1:18581`, chưa merge `TASK-05` của DEV1). Hành vi hiển thị dữ liệu ứng tuyển (`Negotiable`, `translations`, `companyHasLogo`) đã được kiểm chứng qua Vitest (`profiles.test.jsx`), nhưng end-to-end live cùng API `TASK-05` cần Coordinator chạy lại sau khi merge `TASK-05 + TASK-06`.
- **`backend` (`.\mvnw.cmd verify`) & `docker compose config`:** `NOT_RUN` theo phạm vi DEV2 (không chỉnh sửa bất kỳ file nào ngoài `frontend/**` và báo cáo bàn giao).

---

## 8. Known issues / Rủi ro
- Khi browser chưa đăng nhập (Guest), `GET /api/v2/me` vẫn trả `401 Unauthorized` như thiết kế kiểm tra phiên hiện hành của platform (được UI xử lý im lặng, không hiển thị banner lỗi).
- Trong danh sách `Applications` khi gọi API cũ trước `TASK-05` chưa có trường `translations` / `companyHasLogo`, frontend giữ fallback an toàn sang văn bản gốc và monogram logo; sau khi Coordinator merge `TASK-05`, dữ liệu đa ngôn ngữ và logo thật từ server sẽ tự kích hoạt.

---

## 9. Ảnh hưởng module liên quan
- Toàn bộ thay đổi nằm gọn trong `frontend/**`; không đổi contract API, không chạm `backend/**`, không sửa migration hoặc dữ liệu PostgreSQL local.
- `AccountAvatarMenu` dùng chung cho 3 vai trò (`STUDENT`, `ENTERPRISE`, `ADMIN`) tại `AppShell`.
- `JobListingCard` dùng chung tại `/simulations`, `/dashboard?tab=saved` (sub-tab `Saved Jobs`) và `/companies/:id`.

---

## 10. Đề xuất tiếp theo
- Coordinator (`65251c69-3dfe-424e-b594-41455585e437`) review/merge nhánh `dev2_initialization_ready` cùng nhánh backend `TASK-05` của DEV1.
- Sau merge `TASK-05 + TASK-06`, chạy full-stack smoke test xác nhận thêm phần dữ liệu demo `V51`, ứng tuyển `translations` / `companyHasLogo` live trên `/dashboard?tab=saved`, và tổng thể luồng trước khi merge vào `main`.
