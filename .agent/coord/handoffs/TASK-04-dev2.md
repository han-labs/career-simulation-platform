# Handoff Report — TASK-04 (DEV2)

## 1. Task ID & Trạng thái
- **Task ID:** `TASK-04` (`TASK-04-frontend-ux-polish-company-quizzes-profile.md`, Wave 2)
- **Owner:** DEV2 (Hydrogen XHigh) — branch `dev2_initialization_ready`
- **Reviewer dự kiến:** DEV1 (`b4db6a6c-7e11-4023-9db3-a55516af2c07`) & Coordinator (`65251c69-3dfe-424e-b594-41455585e437`)
- **Trạng thái:** `SELF_TESTED` (chờ DEV1 cross-review & tích hợp full-stack cùng `TASK-03`)

---

## 2. Nội dung đã triển khai

### 2.1 UI/UX Pro Max & Nguyên tắc thiết kế áp dụng
- Đã chạy `.agents/skills/ui-ux-pro-max/scripts/search.py` qua các domain `ux`, `style` và stack `react` (`filter sidebar checkbox radio inline search bar`, `horizontal stepper application progress tracker`, `auth prompt modal dialog`, `card layout`, `bento grid cards`, `form filter radio checkbox modal`) và đối chiếu `references/quick-reference.md`.
- Xử lý root-cause CSS specificity của `.core-flow label` và `.core-flow input:not([type="checkbox"])` trong `index.css` bằng cách gỡ lớp `.core-flow` khỏi `CoreCatalogPage` và scope chọn lọc dưới `.job-catalog-shell`, giúp toàn bộ hàng tìm kiếm, dropdown `Sort by` và cụm radio `Job Explore` thẳng hàng chuẩn 44px.
- Đảm bảo tương phản WCAG 2.2 AA, trạng thái `loading` / `empty` / `error` / `success` / `disabled`, icon 100% `lucide-react`, touch targets >= 44×44px cho CTA chính và responsive 0 tràn ngang trên Mobile `390×844`.

### 2.2 Tóm tắt thay đổi theo phạm vi Wave 2 (16 điểm UAT)
1. **Shared UI & Helpers (`AuthPromptDialog`, `JobListingCard`, `jobPresentation`, `CompanyAvatar`, `Breadcrumbs`, `profileApi`):**
   - Tạo `AuthPromptDialog.jsx` + `AuthPromptDialog.css`: hộp thoại mời đăng nhập cho Guest tại các thao tác cần tài khoản (`Track applications`, Save job / Heart, `+ Follow`, `Start quiz` / `Quiz history`) thay cho lỗi hoặc điều hướng gãy.
   - Tạo `JobListingCard.jsx` + `jobListingCard.css` + `normalizeJobCardItem` & `formatDifficultyLabel` (`jobPresentation.js`): thẻ việc làm dùng chung cho **IT Jobs (`/simulations`)**, **Saved Jobs (`/dashboard?tab=saved`)** và **Company Public Profile (`/companies/:id` `Open positions`)**; avatar 72×72px (`CompanyAvatar.css` `--xl`), bảo toàn `scenarioId`, liên kết công ty clickable, nút tim icon-only, bỏ thẻ skill thừa và nút `"View job"`, chuẩn hóa hiển thị `INTERMEDIATE`/`BEGINNER`/`ADVANCED` sang Title Case/i18n khi backend chưa trả `experienceLevel`.
   - Cập nhật `Breadcrumbs.jsx` (`saved: 'Saved Jobs'`, `following: 'Following'`) và `profileApi.js` (`followedCompanies`, `followedCompany`).
2. **Landing Page (`/` — `DiscoverySection.jsx`, `JourneySection.jsx`, `homeDiscovery.css`):**
   - Tinh chỉnh font & kích thước Hero để H1 và subtitle hiển thị **1 dòng duy nhất** trên desktop (`1440px`) ở cả EN và VI.
   - Chuẩn hóa active state cho chip lọc địa điểm theo `canonicalLocationKey`.
   - Thiết kế lại `How It Works` thành 4 bước bento (`01–04`), nút `Track applications` mở `AuthPromptDialog` khi Guest nhấn.
   - Tăng `padding-bottom: 58px` ở `.home-role-slide` để nhãn `View job →` trên Spotlight mobile không chạm nút Pause.
   - Cập nhật copy strip AI feedback (bỏ chú thích không còn phù hợp ở cấp độ bài).
3. **IT Jobs (`/simulations` — `CoreCatalogPage.jsx`, `SimulationCatalog.jsx`, `jobCatalog.css`):**
   - Search banner TopCV-style căn đều icon/input/select/button cao 44px; hàng `Sort by` nằm ngang; dùng dạng số ít `"1 IT Job available"` khi kết quả bằng 1.
   - Sidebar bộ lọc: Location radio gọn, Specialty hiển thị top 5 + nút `Show more`/`Show less` cho 13 tracks `V49`, Experience Level 2 cột checkbox, `Job Explore` dạng radio không khung thừa; Heart icon có auth guard cho Guest.
4. **Job Detail & Apply Modal (`CoreSimulationPage.jsx`, `JobDetailView.jsx`, `JobApplyModal.jsx`, `jobDetail.css`):**
   - Gỡ liên kết `<- Back to jobs`; tối giản Hero trên cùng (bỏ tên công ty, verified pill và thẻ IT); căn dọc CTA `Apply now`; ẩn dòng `"Sign in is required to save your progress."` khi `isAuthenticated`; thêm nút Heart 40×40 icon-only ở góc dưới phải Hero.
   - Đưa thẻ Company summary lên **trên** `Position Highlights` và lược phần bio trùng lặp; thay dấu tích xanh ở phần mô tả công việc (JD) bằng chấm tròn xám `.job-jd-dot`.
   - Guard tab `Job Explore` khi `!isCvOnly` và chuẩn hóa `TaskOutline`; cập nhật copy Step 2 của `JobApplyModal` (`Ready for Job Explore`, `formatExploreHours`, `Explore task(s)`, `Start Job Explore`).
5. **Company Public Profile (`/companies/:id` — `ProfileHero.jsx`, `CompanyProfilePage.jsx`, `profiles.css`):**
   - Gỡ `<- Back to catalog` ở trang công khai; phóng to khung logo (`96px` trên desktop với monogram fallback); hiển thị thống kê `Open positions` + `followerCount` + nút `+ Follow` / `Following` (`PUT/DELETE /v2/me/followed-companies/{id}` cho Student, `AuthPromptDialog` cho Guest); phần `Open positions` render bằng `JobListingCard`.
6. **Career Quizzes (`/assessment` — `useVersionedAssessment.js`, `VersionedAssessmentPage.jsx`, `assessment.css`):**
   - Tách request `/v2/me` và catalog quiz để Guest xem được trọn vẹn 4 bài trắc nghiệm mà không hiện banner lỗi 401; nhấn `Start quiz` hoặc `Quiz history` khi chưa đăng nhập sẽ mở `AuthPromptDialog`; bố cục 2×2 card hiện đại kèm nhãn `"Optional self-discovery"` và liên kết `"Explore IT Jobs"`.
7. **Candidate Profile & Applications (`/dashboard`, `/profiles/:key` — `CandidateProfilePage.jsx`, `Applications.jsx`, `ProfileExperienceList.jsx`, `applications.css`, `profiles.css`):**
   - Thanh 6 tab chia cột đều trên desktop (`repeat(6, ...)`); `Saved Jobs` dùng `JobListingCard`; thêm tab `Following` mới (riêng tư, **không** hiển thị trên `SharedCandidateProfilePage` `/profiles/:key`) với nút `Unfollow` và xử lý fallback `404` an toàn.
   - `Applications` bổ sung `CompanyAvatar`, render an toàn metadata/link công việc khi có dữ liệu từ `TASK-03`, pill CTA `"Track application"`, stepper 4 cột (`.application-progress`) căn tâm dot với đường nối nằm sau dot (`z-index: 0`), và tối ưu grid `<summary>` trên mobile (`40px minmax(0, 1fr)`).
8. **Song ngữ EN/VI (`discoveryMessages.js`):**
   - Bổ sung đầy đủ các bản dịch EN/VI tương ứng cho toàn bộ thành phần mới.

---

## 3. Danh sách file thay đổi (`frontend/src/**` & handoff)
- **Modified (30):**
  - `frontend/src/features/assessment/assessment.css`
  - `frontend/src/features/assessment/hooks/useVersionedAssessment.js`
  - `frontend/src/features/assessment/pages/VersionedAssessmentPage.jsx`
  - `frontend/src/features/assessment/pages/VersionedAssessmentPage.test.jsx`
  - `frontend/src/features/landing/components/DiscoverySection.jsx`
  - `frontend/src/features/landing/components/JourneySection.jsx`
  - `frontend/src/features/landing/components/homeDiscovery.css`
  - `frontend/src/features/landing/landingFlows.test.jsx`
  - `frontend/src/features/profiles/Applications.jsx`
  - `frontend/src/features/profiles/CandidateProfilePage.jsx`
  - `frontend/src/features/profiles/CompanyProfilePage.jsx`
  - `frontend/src/features/profiles/ProfileExperienceList.jsx`
  - `frontend/src/features/profiles/ProfileHero.jsx`
  - `frontend/src/features/profiles/applications.css`
  - `frontend/src/features/profiles/profileApi.js`
  - `frontend/src/features/profiles/profiles.css`
  - `frontend/src/features/profiles/profiles.test.jsx`
  - `frontend/src/features/simulations/components/CompanyAvatar.css`
  - `frontend/src/features/simulations/components/JobApplyModal.jsx`
  - `frontend/src/features/simulations/components/JobDetailView.jsx`
  - `frontend/src/features/simulations/components/JobDetailView.test.jsx`
  - `frontend/src/features/simulations/components/SimulationCatalog.jsx`
  - `frontend/src/features/simulations/components/jobDetail.css`
  - `frontend/src/features/simulations/pages/CoreCatalogPage.jsx`
  - `frontend/src/features/simulations/pages/CoreSimulationPage.jsx`
  - `frontend/src/features/simulations/pages/coreBrowse.test.jsx`
  - `frontend/src/features/simulations/pages/jobCatalog.css`
  - `frontend/src/features/simulations/utils/jobPresentation.js`
  - `frontend/src/shared/i18n/discoveryMessages.js`
  - `frontend/src/shared/layout/Breadcrumbs.jsx`
- **Created (4 + handoff):**
  - `frontend/src/features/simulations/components/JobListingCard.jsx`
  - `frontend/src/features/simulations/components/jobListingCard.css`
  - `frontend/src/shared/ui/AuthPromptDialog.jsx`
  - `frontend/src/shared/ui/AuthPromptDialog.css`
  - `.agent/coord/handoffs/TASK-04-dev2.md` *(file báo cáo này)*

---

## 4. Acceptance Criteria (AC) đã đáp ứng
- [x] Landing Hero H1 & subtitle giữ 1 dòng trên Desktop (EN & VI); `How It Works` 4 bước; nút `Track applications` mở `AuthPromptDialog` cho Guest; lọc địa điểm dùng `canonicalLocationKey`.
- [x] IT Jobs Search Banner thẳng hàng 44px; `Sort by` inline; singular `"1 IT Job available"`; sidebar Location, Specialty Show more/less (13 tracks), Experience Level 2 cột, `Job Explore` radio không viền; F5 reload giữ filter URL; Heart button đồng bộ.
- [x] Job Detail bỏ `<- Back to jobs`, gọn Hero, ẩn nhắc đăng nhập khi đã auth, Heart icon góc dưới phải, Company Card đặt trên Highlights & bỏ bio trùng, JD dot bullets, tab Explore & Apply Modal Step 2 đồng bộ `Job Explore`.
- [x] Company Profile bỏ `<- Back to catalog`, logo 96px, hiển thị Open positions & followers, nút `+ Follow` / `Following` (+ `AuthPromptDialog` cho Guest), danh sách tin dùng `JobListingCard`.
- [x] Career Quizzes cho phép Guest duyệt trọn 4 quiz không lỗi, click Start/History mở `AuthPromptDialog`.
- [x] Candidate Profile: `Saved Jobs` dùng `JobListingCard`; tab `Following` mới chỉ ở profile cá nhân (ẩn trên `/profiles/:key`); `Applications` dùng `CompanyAvatar`, CTA `"Track application"` và stepper 4 bước căn giữa cân đối.
- [x] Đầy đủ song ngữ EN/VI và `npm run check` (`eslint --max-warnings=0`, `vitest run`, `vite build`) xanh sau lần chỉnh sửa cuối.

---

## 5. Lệnh & bài test đã chạy
1. `cd frontend; npm run check` *(chạy sau edit cuối cùng)*:
   - `eslint . --max-warnings=0`
   - `vitest run`
   - `vite build`
2. Playwright E2E thật trên Vite dev server (`http://127.0.0.1:5176` với `VITE_CORE_V2_ENABLED=true`, `VITE_AGENT_PLATFORM_ENABLED=true`, proxy `/api` → Wave 1 backend `http://127.0.0.1:18581` kèm `Origin`/`Referer: http://127.0.0.1:18580`), kiểm thử Desktop `1440×900` & Mobile `390×844`, Guest + Student đăng ký/đăng nhập thật, upload CV PDF, Apply Modal, `/dashboard?tab=saved|following|applications`, chụp và kiểm tra trực quan từng màn hình.

---

## 6. Kết quả & Evidence
- **`cd frontend; npm run check` (lần chạy cuối):** **PASS**
  - ESLint (`--max-warnings=0`): **0** warnings, **0** errors.
  - Vitest: **56 passed (56) test files, 549 passed (549) tests** (duration `38.33s`, gồm các test mới & cập nhật trong `landingFlows.test.jsx`, `coreBrowse.test.jsx`, `JobDetailView.test.jsx`, `VersionedAssessmentPage.test.jsx`, `profiles.test.jsx`).
  - Vite production build: `dist/assets/index-BM7F-CE_.css` (`259.16 kB`), `dist/assets/index-BnsbAgJx.js` (`713.19 kB`) — built in **`1.17s`**.
- **Real Browser QA (Playwright Desktop `1440×900` + Mobile `390×844` vs backend `18581`):**
  - `page_errors`: **0**.
  - Landing EN/VI: Hero H1 (`41px`, `lines: 1`) & subtitle (`24px`, `lines: 1`) đều 1 dòng; Guest nhấn `Track applications` mở `AuthPromptDialog`. **PASS**.
  - IT Jobs (`/simulations`): 3 ô search & nút Search đều `44px` (`iconCenterY === ctrlCenterY === 157px`); `Sort by` cùng hàng (`deltaY = 0`); `Job Explore` 3 radio cao `30px`, `borderWidth: 0px`; Specialty `Show more` mở đủ `13` tracks; search `React` -> `"1 IT Job available"` & F5 giữ nguyên; card avatar `72×72px`, không còn `"View job"`. **PASS**.
  - Job Detail (`/simulations/vietcloud-frontend-react-engineer`): `noBackLink: true`, `noHeroCompanyTag: true`, `companyAboveHighlights: true`, `companyCardHasAbout: false`, `heartTextEmpty: true`, `jdDots: 11`; sau khi Student đăng nhập `hint_count: 0`, upload PDF CV + nhấn `Submit profile & continue` hiện `"Ready for Job Explore"` / `"~1.5h"` / `"Start Job Explore"`. **PASS**.
  - Company Profile (`/companies/3`): logo `96px`, `noBackLink: true`, nút `+ Follow`, Guest bấm mở `AuthPromptDialog`, card tin dùng `JobListingCard` hiển thị `Intermediate` thay enum thô. **PASS**.
  - Career Quizzes (`/assessment`): Guest thấy `4` quiz cards với `alerts: 0`, bấm `Start quiz` mở `AuthPromptDialog`. **PASS**.
  - Candidate Profile (`/dashboard`):
    - Tab `Saved Jobs`: hiển thị thẻ `JobListingCard` cho tin đã tim. **PASS**.
    - Tab `Applications`: sau khi tạo đơn CV-only & cấp quyền chia sẻ, mở card thấy CTA `"Track application"` và 4 cột stepper (`cx = 362, 601, 840, 1079`) + rail nối (`left: 119.5px; right: -119.5px; top: 11px`) cân tâm hoàn hảo cả Desktop lẫn Mobile. **PASS**.
  - Mobile (`390×844`): `/`, `/simulations`, `/simulations/vietcloud-frontend-react-engineer`, `/companies/3`, `/assessment`, `/dashboard?tab=applications` đều đạt `scrollWidth === innerWidth === 390` (0 tràn ngang), layout rõ ràng qua kiểm tra ảnh trực tiếp. **PASS**.

---

## 7. Bài test chưa chạy / bị chặn bởi môi trường (trung thực)
- **`BLOCKED_BY_WAVE1_BACKEND` trên Docker backend hiện tại (`18581`, chưa có `TASK-03`):**
  1. `GET/PUT/DELETE /api/v2/me/followed-companies` chưa tồn tại trên backend `18581` và `GlobalExceptionHandler` trả HTTP **`500`** (thay vì `404`) cho route chưa map. Khi mở tab `Following` hoặc bấm `+ Follow` lúc đã đăng nhập, UI giữ an toàn trạng thái lỗi kèm nút `Try again` (không crash trang). Hợp đồng `200`/`404` & thao tác `+ Follow` / `Unfollow` đã được kiểm chứng trên Vitest (`profiles.test.jsx`) nhưng cần **tái kiểm thử E2E sau khi merge `TASK-03`**.
  2. Dữ liệu trả về từ `18581` ở `PublicCompanyProfileResponse` chưa có `followerCount > 0` hay `salaryMin`/`salaryMax`/`experienceLevel` trong `experiences[]`, và `ApplicationResponse` chưa có field job mở rộng (`slug`, `workMode`, `location`, `salaryMin/Max`) của `TASK-03`; trên `18581` giao diện hiển thị fallback an toàn (`0 followers`, `Negotiable`, `Intermediate`).
  3. Ảnh CDN bên ngoài (`cdn.theforage.com`) gặp `ERR_CERT_AUTHORITY_INVALID` trong môi trường test mạng sandbox, chỉ ảnh hưởng logo từ URL ngoài (logo monogram nội bộ `VS`, `FT` hiển thị bình thường).
- **`NOT_RUN`:** `backend .\mvnw.cmd verify` và `docker compose` full-stack sau khi tích hợp `TASK-03` + `TASK-04`.

---

## 8. Known issues / Rủi ro
- Khi chạy frontend tách rời đối chiếu backend cũ chưa triển khai `TASK-03`, spring `@RestControllerAdvice` (`GlobalExceptionHandler`) biến `NoResourceFoundException` thành `500` thay vì `404`; do đó `FollowedCompanies` cố ý giữ cảnh báo lỗi với `500` (chỉ fallback rỗng với `404`) để không che giấu lỗi server thật sau khi phát hành.
- Khi đăng ký ứng tuyển `CV_ONLY` từ Job Detail sang trang kết quả (`/simulations/:slug/results`), trên backend `18581` bản ghi ứng tuyển chỉ xuất hiện trong `/v2/me/applications` sau bước xác nhận chia sẻ (`COMPLETION_SHARE`) tại `RecruitmentConsent` (`cv_only_apps_before_consent: 0`).

---

## 9. Ảnh hưởng module liên quan
- Không sửa bất kỳ file nào trong `backend/**`, `docker-compose.yml`, hay các worktree/nhánh khác.
- Giữ nguyên vùng sở hữu khác (`AccountPage`, Admin Studio, HR Job Wizard, Evidence Drawer, Student Agent workspace). Các bài kiểm tra của toàn bộ 56 test files frontend đều pass.

---

## 10. Đề xuất tiếp theo
1. **DEV1 cross-review `TASK-04`** trên commit mới nhất của nhánh `dev2_initialization_ready` và đối chiếu schema additive của `TASK-03` (`followed-companies`, `followerCount`, `experiences[]`, `ApplicationResponse`).
2. **Tích hợp & E2E Wave 2 (`TASK-03` + `TASK-04`):** Build stack Docker mới có cả `TASK-03` và kiểm thử lại end-to-end luồng `+ Follow` / `Unfollow` → tab `Following`, `Open positions` trên Company Profile với lương/cấp bậc đầy đủ, và link/metadata trên `Applications`.
