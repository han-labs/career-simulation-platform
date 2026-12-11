# Handoff Report — TASK-02 (DEV2)

## 1. Task ID & Trạng thái
- **Task ID:** `TASK-02` (`TASK-02-frontend-discovery-jobs-detail.md`)
- **Owner:** DEV2 (Hydrogen XHigh) — branch `dev2_initialization_ready`
- **Reviewer dự kiến:** DEV1 (`b4db6a6c-7e11-4023-9db3-a55516af2c07`)
- **Trạng thái:** `SELF_TESTED` (chờ cross-review & tích hợp cùng `TASK-01`)

---

## 2. Nội dung đã triển khai

### 2.1 Áp dụng UI/UX Pro Max & Phản biện trước khi code (đã được Coordinator `[COORD-APPROVED]`)
- **Queries đã chạy trên `.agents/skills/ui-ux-pro-max/scripts/search.py`:**
  - `"job board IT recruitment portal" --design-system -p "JobVibe"`
  - `"IT recruitment job board dashboard" --domain color`
  - `"filter sidebar badge overflow compact card" --domain ux`
  - `"editorial readable typography heading hierarchy" --domain ux`
  - `"chip collection reflow" --domain ux`
  - `"auto rotation controls carousel" --domain ux`
  - `"touch target spacing mobile drawer" --domain ux`
  - `"accessible filter form keyboard focus" --stack react`
- **Quyết định UI/UX chính áp dụng theo skill & `references/quick-reference.md`:**
  - Palette neo brand navy (`#0D2444` / `#0072BD`), nền canvas sáng `#F4F7FB` kết hợp card trắng `#FFFFFF` viền `#DCE5F0`, emerald (`#047857` / `#ECFDF5`) cho mức lương & doanh nghiệp đã xác thực, cool teal/indigo cho **Job Explore (`Khám phá công việc`)**, dùng icon `lucide-react` 100% (không dùng emoji).
  - Auto-rotating slideshow có đủ Previous, Next, Pause/Play, slide dots với hit area ≥ 24×24px, tự tạm dừng khi hover/focus và tôn trọng `prefers-reduced-motion`.
  - Bổ sung `CompanyAvatar` dùng `object-fit: contain; padding: 5px` + fallback chữ viết tắt xác định theo màu (tránh cắt logo ngang hay ảnh lỗi).
- **4 điểm phản biện & giải pháp đã chốt với Coordinator:**
  1. Giữ `DEFAULT_SORT = 'NEWEST'` để `/simulations` tải bình thường trên backend `main@70c35ed` chưa có `SALARY_DESC`; fallback `totalCount ?? jobs.length` và `Negotiable` khi thiếu dữ liệu lương/địa điểm; không tự suy đoán `"1 Task"` trên thẻ Catalog khi `Summary.taskOutline` rỗng.
  2. Sửa lỗi song ngữ JD ở `JobDetailView.jsx` (trước đây đọc thẳng `metadata.jobDescription` thay vì `localized(metadata, locale, 'jobDescription')`).
  3. Chống xung đột logic giữa `hasExplore=false` (`Chỉ nộp CV`) và `maxMinutes`: tự động xóa `maxMinutes` và vô hiệu hóa nhóm nút thời lượng kèm chú thích rõ khi chọn `Chỉ nộp CV`.
  4. Giữ nguyên các key i18n dùng chung cho `WizardStepPreview` (`CV Application · Direct HR review`), `AppShell` (`Beyond the CV. Experience the role.`) và `translate.test.js`, đồng thời bổ sung đầy đủ bản dịch cho cả 13 `career_track` của `V49` + bộ thuật ngữ `Job Explore` / `Khám phá công việc`.

### 2.2 Tóm tắt thay đổi theo màn hình & module
1. **Shared Helpers & API Normalization:**
   - Tạo `jobPresentation.js`: `formatSalary` (EN/VI cho VND/USD/Thỏa thuận), `formatExploreHours` (làm tròn bước 0.5h, tuyệt đối không hiện phút thô), `getJobRoleTitle`, `getCompanyInitials`, `getCompanyAvatarTone`, `extractLocationOptions`, `localizeLocation`, `matchesLocationFilter`, `formatWorkMode`, `formatDeadline`, `isExploreJob`, `getNormalizedMonthlySalaryVnd`.
   - Cập nhật `simulationCatalogApi.js`: giữ đầy đủ các trường tuyển dụng (`location`, `workMode`, `experienceLevel`, `salaryMin/Max/Currency/Negotiable`, `applicationDeadline`, `experienceMode`, `skills`, `taskOutline`, `enterpriseId`).
   - Tạo `CompanyAvatar.jsx` + `CompanyAvatar.css`: khung logo `object-fit: contain` và fallback monogram.
2. **Landing Page (`/` — `DiscoverySection.jsx` + `homeDiscovery.css`):**
   - Lưới nền hero vuông đều `48px 48px` với radial mask cân đối trên gradient navy–blue.
   - Headline hướng tuyển dụng (`Find Your Next IT Role — Explore the Real Work` / `Tìm việc làm IT chất lượng — Khám phá công việc thực tế`).
   - Thanh tìm kiếm Hero có Từ khóa + Địa điểm + Lĩnh vực + CTA `Tìm kiếm` điều hướng sang `/simulations?...`.
   - Khối shortcut chuyên môn (gồm link Trắc nghiệm nghề nghiệp tùy chọn) + Slideshow vị trí đang tuyển có badge lương, địa điểm, `Có bài Khám phá công việc` (không hiện phút), nút điều khiển & Play/Pause.
   - Mục `Việc làm nổi bật` / `Featured Jobs` + link `Tất cả việc làm →` / `All Jobs →`, thanh lọc nhanh theo địa điểm + sắp xếp, grid 3 cột card tuyển dụng sạch (**tuyệt đối không gắn badge thời lượng/số bài Explore** trên Landing Page).
3. **IT Jobs Catalog (`/simulations` — `CoreCatalogPage.jsx` + `SimulationCatalog.jsx` + `jobCatalog.css`):**
   - Thanh tìm kiếm đầy đủ trên cùng (Từ khóa, Địa điểm, Chuyên môn, nút Tìm kiếm) đồng bộ URL search params (giữ trạng thái khi F5).
   - Thanh kết quả (`Tuyển dụng X việc làm IT` / `X IT Jobs available`), active filter chips xóa từng điều kiện, và Sort (`Mới nhất`, `Lương cao nhất` `SALARY_DESC`, `Sắp hết hạn`, `Mặc định`).
   - Layout 2 cột (desktop) + nút `"Bộ lọc nâng cao"` gập/mở trên mobile (`<= 960px`):
     - Card 1 (`Bộ lọc tuyển dụng`): Địa điểm, Cấp bậc, Hình thức làm việc, Chuyên môn, Xóa bộ lọc.
     - Card 2 tách biệt gọn gàng (`Khám phá công việc`): Hình thức ứng tuyển (`Tất cả`, `Có bài Khám phá công việc`, `Chỉ nộp CV`) & Thời lượng (`≤ 1 giờ`, `≤ 1,5 giờ`, `≤ 2 giờ`, `≤ 3 giờ` — tự disable khi chọn `Chỉ nộp CV`).
   - Card ngang mật độ tối ưu: avatar/logo `contain`, chức danh, công ty, chip địa điểm/cấp bậc/hình thức, tối đa 4 tech skill tags + `+N`, hạn nộp, badge `Khám phá công việc · ~X giờ` hoặc `Chỉ nộp CV` tiết chế, lương emerald nổi bật bên phải.
4. **Job Detail (`/simulations/:slug` — `JobDetailView.jsx` + `jobDetail.css`):**
   - Sửa lỗi H1 quá khổ bằng selector `.feature-page .job-detail-page .job-detail-hero h1` (`clamp(1.35rem, 2.2vw, 1.75rem)`).
   - Bỏ đoạn summary kiểu khóa học dưới H1, bỏ pill `INTRODUCTORY` và `~90 min` khỏi Hero, sửa toàn bộ logo về `object-fit: contain`.
   - Tách 2 tab rõ ràng (hỗ trợ điều hướng bàn phím ArrowLeft/Right/Home/End):
     - **Tab 1 (`Mô tả công việc (JD)`):** văn bản editorial sạch (bỏ các card xám lồng nhau), hỗ trợ JD song ngữ `translations.vi.jobDescription`, section `Công nghệ & kỹ năng`, KHÔNG trộn danh sách task vào Tab 1, cuối tab có thanh CTA gọn kèm nút chuyển sang Tab 2.
     - **Tab 2 (`Khám phá công việc (~X giờ)`):** nhắc chọn CV trước khi bắt đầu, hiển thị thời lượng theo giờ, cấu trúc bài, Open/Closed-book, danh sách bài khám phá, nội dung sẽ khám phá, kỹ năng thực hành và CTA Ứng tuyển.
   - Sidebar phải: `Điểm nhấn vị trí` (`Position highlights`) + `Về <Công ty>` (`About <Company>`).
5. **EN/VI i18n (`discoveryMessages.js`):**
   - Bổ sung đầy đủ từ điển EN/VI cho toàn bộ copy mới và cả 13 `career_track` của `V49`.

---

## 3. Danh sách file thay đổi (chỉ trong `frontend/**` & handoff)
- `frontend/src/features/simulations/utils/jobPresentation.js` *(new)*
- `frontend/src/features/simulations/utils/jobPresentation.test.js` *(new)*
- `frontend/src/features/simulations/components/CompanyAvatar.jsx` *(new)*
- `frontend/src/features/simulations/components/CompanyAvatar.css` *(new)*
- `frontend/src/features/simulations/components/JobDetailView.test.jsx` *(new)*
- `frontend/src/features/simulations/api/simulationCatalogApi.js`
- `frontend/src/features/simulations/api/simulationCatalogApi.test.js`
- `frontend/src/features/landing/components/DiscoverySection.jsx`
- `frontend/src/features/landing/components/homeDiscovery.css`
- `frontend/src/features/landing/landingFlows.test.jsx`
- `frontend/src/features/simulations/pages/CoreCatalogPage.jsx`
- `frontend/src/features/simulations/pages/jobCatalog.css`
- `frontend/src/features/simulations/components/SimulationCatalog.jsx`
- `frontend/src/features/simulations/components/JobDetailView.jsx`
- `frontend/src/features/simulations/components/jobDetail.css`
- `frontend/src/features/simulations/pages/coreBrowse.test.jsx`
- `frontend/src/shared/i18n/discoveryMessages.js`
- `.agent/coord/handoffs/TASK-02-dev2.md` *(new — file bàn giao này)*

---

## 4. Acceptance Criteria (AC) đã đáp ứng
- [x] `ui-ux-pro-max` skill đã được gọi và đối chiếu `quick-reference.md`.
- [x] Landing Page: lưới hero vuông đều, headline tuyển dụng, thanh search có Location, slideshow vị trí đang tuyển, `Featured Jobs` / `Việc làm nổi bật` + `All Jobs` / `Tất cả việc làm`, pill lọc nhanh địa điểm, card sạch không có badge thời lượng/số task Explore.
- [x] IT Jobs Page: thanh search đầy đủ, bộ đếm & sort (`NEWEST`, `SALARY_DESC`, `DEADLINE_ASC`, `ID_ASC`), sidebar bộ lọc tuyển dụng + card riêng `Job Explore` (`hasExplore` + `maxMinutes`), card ngang tiết chế badge Explore theo giờ + lương emerald.
- [x] Job Detail Page: H1 gọn chuẩn, bỏ summary khóa học dưới title, logo `object-fit: contain`, JD editorial sạch ở Tab 1, Tab 2 `Job Explore` dùng giờ, tách biệt rõ.
- [x] EN/VI đầy đủ cho cả 3 màn hình + 13 `career_track` `V49`, không dùng `"View all simulations"`, `"minutes"` hay `"experience"` gây nhầm ở 3 màn hình mới.
- [x] `npm run check` PASS 100% sau edit cuối.
- [x] Real browser user-test (Desktop 1440px + Mobile 390px + EN/VI) đã chạy trên Vite dev server kết nối backend local.

---

## 5. Lệnh & bài test đã chạy
1. `python ".agents/skills/ui-ux-pro-max/scripts/search.py" ...` (8 queries across `--design-system`, `--domain color`, `--domain ux`, `--stack react`).
2. `cd frontend; npm ci` (cài dependencies cho worktree).
3. `cd frontend; npm run check` (chạy lại sau lần sửa cuối cùng):
   - `eslint . --max-warnings=0`
   - `vitest run`
   - `vite build`
4. `npx vite --port 5174 --strictPort` (với `VITE_CORE_V2_ENABLED=true`, `VITE_AGENT_PLATFORM_ENABLED=true`, `VITE_API_BASE_URL=/api`, proxy `/api` → `http://localhost:8081`) + kiểm thử browser thật qua `browser` subagent trên `http://localhost:5174`.

---

## 6. Kết quả & Evidence
- **`npm run check`:** **PASS**
  - ESLint: `0` warnings, `0` errors.
  - Vitest: **56 test files passed (56), 546 tests passed (546)** (gồm `jobPresentation.test.js` 6 tests, `JobDetailView.test.jsx` 1 test, `simulationCatalogApi.test.js` 3 tests, `landingFlows.test.jsx` 13 tests, `coreBrowse.test.jsx` 22 tests, `translate.test.js` 7 tests, `simulationLocalization.test.js` 5 tests).
  - Vite build: `dist/index.html`, `dist/assets/index-CvEmqbkT.css` (248.53 kB), `dist/assets/index-B3-VjBGl.js` (698.92 kB) — built in `1.20s`.
- **Real Browser User-Test (`http://localhost:5174`):**
  - **Console errors:** `0` console errors trong suốt quá trình test.
  - **Desktop (1440×900):**
    - Landing `/` (EN & VI + F5 giữ ngôn ngữ + slideshow Next/Prev/Dots/Pause + lọc nhanh + search chuyển sang `/simulations?q=Software`): **PASS**, không tràn ngang (`1425px` body width trong viewport 1440px có scrollbar).
    - Catalog `/simulations` (top search + sidebar Card 1 & Card 2 + `CV only` disable 5 nút thời lượng kèm chú thích + `Includes Job Explore` bật lại + `Clear filters` + F5 giữ `q` & `workMode` + đổi EN/VI + logo uncropped + thời lượng hiển thị theo giờ `~1,5 giờ` / `~6,5 giờ`): **PASS**.
    - Job Detail `/simulations/datacom-software-development` (H1 cao `35.84px`, không blurb dưới H1, Tab 1 JD editorial tách biệt khỏi Tab 2 `Job Explore (~1.5h)`, switch EN ↔ VI, click `Apply now` khi chưa đăng nhập chuyển về `/account`): **PASS**.
  - **Mobile (390×844):**
    - `/`, `/simulations`, `/simulations/datacom-software-development` ở cả EN & VI: **PASS**, `375px` width (0 tràn ngang), nút `"Advanced filters"` / `"Bộ lọc nâng cao"` mở & đóng danh sách bộ lọc mượt mà.
    - Host-verified screenshot mới nhất (Mobile VI Job Detail): `C:/Users/huynh/.gemini/antigravity/brain/5bea377b-3036-4fb5-94e9-0e99b48c5218/browser_evidence/e692dfc3-1a89-4c9d-bf35-d9fa4833a265/final_step_51.png`.

---

## 7. Bài test chưa chạy / bị chặn bởi môi trường (trung thực)
- **`PASS` (trên Vitest mocked contract):** Lọc `location`, `hasExplore=true/false`, `maxMinutes=90`, `sort=SALARY_DESC`, `totalCount=15`, bilingual `translations.vi.jobDescription`, và luồng Apply Modal 2 bước sau đăng nhập (`coreBrowse.test.jsx`, `JobDetailView.test.jsx`).
- **`BLOCKED / FAIL do backend/môi trường hiện tại trên `localhost:8081` (`main@70c35ed`, chưa tích hợp `TASK-01`):**
  1. Chọn `Highest salary` (`sort=SALARY_DESC`) trên `/simulations` gửi `GET /api/v2/scenarios?paged=true&limit=12&industry=IT&sort=SALARY_DESC` → backend `:8081` trả `422 Unprocessable Entity` (`Invalid catalogue query.`), UI hiển thị đúng trạng thái lỗi có nút `Try again`.
  2. Dữ liệu thật hiện tại trên `:8081` chưa có `V49` (location/salary đa dạng vẫn là `null`/Forage cũ), nên lọc `Remote` trên Landing Page trả 0 kết quả khớp và phần bio `About Datacom` vẫn là tiếng Anh từ DB.
  3. Đăng nhập qua form `/account` từ Vite `:5174` (`POST /api/v2/auth/login`) trả `403 Forbidden` do cổng mặc định `:5173` đang bị container khác chiếm và backend `careersimfresh` chỉ cấu hình `CORS_ALLOWED_ORIGINS` cho `5173,3000,8080`. Vì vậy luồng Apply Modal thực trên browser sau đăng nhập là **`NOT_VERIFIED`** ở bước integration với stack Docker (đã được cover bằng Vitest integration test).
- **`NOT_RUN`:** `backend .\mvnw.cmd verify` và `docker compose` build/gateway end-to-end (ngoài phạm vi sở hữu file `frontend/**` của `TASK-02`, sẽ chạy khi tích hợp `TASK-01` + `TASK-02`).

---

## 8. Known issues / Rủi ro
- Trong chế độ dev/test trên máy local, nếu cổng `5173` bị dịch vụ khác chiếm và chạy Vite ở cổng khác (`5174`), mọi request `POST` qua proxy có header `Origin: http://localhost:5174` sẽ bị Spring Security CORS từ chối `403` cho tới khi chạy qua gateway `:8080` hoặc cổng `5173`.
- Quan sát từ accessibility tree: `AppShell.jsx` và `CoreSimulationPage.jsx` hiện lồng 2 thẻ `<main>` trên trang chi tiết (code cũ ngoài phạm vi ownership `TASK-02`; nên tách dọn trong một task cleanup sau để không phá test hoặc layout khác).
- Khi tích hợp với `TASK-01` (`V49`), nếu có tin dùng `location` dạng tiếng Anh thuần hoặc có định dạng mới chưa nằm trong danh sách alias, `extractLocationOptions` vẫn giữ an toàn và hiển thị trực tiếp không trùng lặp.

---

## 9. Ảnh hưởng module liên quan
- Không sửa `CoreSimulationPage.jsx`, `JobApplyModal.jsx`, `AppShell.jsx`, `WizardStepPreview.jsx`, `hcmute.css`, `index.css`, hoặc bất kỳ file nào trong `backend/**`.
- Các màn hình `CompaniesSection`, `CatalogSection`, `SimulationCatalogPage` (legacy mode) giữ nguyên hành vi và test hiện có (`landingPage.test.js`, `i18n.test.jsx`, `translate.test.js`).

---

## 10. Đề xuất tiếp theo
1. **DEV1 cross-review `TASK-02`** trên commit của nhánh `dev2_initialization_ready` và đối chiếu contract với `TASK-01`.
2. **Tích hợp `TASK-01` + `TASK-02`:** Chạy `docker compose` gateway (`:8080`) với dữ liệu `V49` để kiểm chứng trực tiếp trên browser:
   - `SALARY_DESC`, `location`, `hasExplore`, `maxMinutes`, `totalCount`, 13 `career_track` VI, bilingual `translations.vi.jobDescription`, và
   - Đăng nhập Student thật trên `:8080` → mở Apply Modal 2 bước → vào làm bài Job Explore trên các tin mới của `V49`.
