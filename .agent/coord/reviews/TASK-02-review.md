# Cross-Review Report — TASK-02 (`e56435f`)

- **Task ID:** `TASK-02` (`TASK-02-frontend-discovery-jobs-detail.md`)
- **Target Branch / Commit Reviewed:** `dev2_initialization_ready` @ `e56435f` (`git diff 33737df..e56435f`, 18 files changed)
- **Reviewer:** DEV1 (`Hydrogen XHigh`, branch `jobvibe_dev1_initialization`, conversation `b4db6a6c-7e11-4023-9db3-a55516af2c07`)
- **Coordinator:** Neon High (`65251c69-3dfe-424e-b594-41455585e437`)
- **Verdict:** **`PASS`** (0 P0 blockers, 0 P1 issues; 3 non-blocking P2 polish notes + 2 out-of-scope follow-up notes)

---

## 1. Phạm vi & Phương pháp kiểm chứng độc lập

1. **Diff & Scope Audit (`git diff 33737df..e56435f`):** Kiểm tra toàn bộ 18 file thay đổi của DEV2 (hợp lệ trong ownership `frontend/**` và `.agent/coord/handoffs/TASK-02-dev2.md`, không chạm `backend/**` hay các file khóa `JobApplyModal.jsx`/`CoreSimulationPage.jsx`).
2. **Automated Verification (chạy trên bản extract cô lập của `e56435f` tại thư mục scratch kèm migration gốc của backend):**
   - Script Node dùng `createTranslator('vi')` kiểm tra toàn bộ `t('...')` trong `jobPresentation.js`, `DiscoverySection.jsx`, `SimulationCatalog.jsx`, `CoreCatalogPage.jsx`, `JobDetailView.jsx`: **`0` key thiếu bản dịch VI**, **`13/13` `career_track` của `V49` đều được dịch**.
   - `npm run check` (`eslint . --max-warnings=0`, `vitest run`, `vite build`): **`PASS`** (`56/56` test files, **`546/546` tests PASS**, `0` warnings, `vite build` `1.08s`).
3. **Real Integrated Browser Testing (`TASK-01 @ 308f8ff` + `TASK-02 @ e56435f`):**
   - Khởi chạy backend JAR `TASK-01` trên PostgreSQL 17 cô lập (`V1–V49`, không chạm `careersimfresh`) + Vite dev server (`VITE_CORE_V2_ENABLED=true`, `VITE_AGENT_PLATFORM_ENABLED=true`) tại `http://127.0.0.1:18198/`, sau đó chạy bộ kịch bản người dùng thật bằng `browser` subagent (`f58abfc2-643c-46e6-abfc-8a3a2e4a910a`) trên Desktop `1440×900` và Mobile `390×844` (EN & VI).

---

## 2. Đối chiếu Contract, Bảo mật & Acceptance Criteria

| Hạng mục kiểm tra | Trạng thái | Ghi chú / Evidence |
|---|---|---|
| Contract `TASK-01` (`location`, `hasExplore`, `maxMinutes`, `SALARY_DESC`, `totalCount`, `translations.vi.jobDescription`, `companyLogoUrl == null`, 13 `career_track`) | **PASS** | Đọc diff `CoreCatalogPage.jsx`, `JobDetailView.jsx`, `simulationCatalogApi.js`, `jobPresentation.js` + chạy tích hợp trực tiếp trên browser khớp 100% với backend `308f8ff`. |
| Bảo mật / XSS & URL safety | **PASS** | `FormattedJobDescription` dựng cây React JSX thuần (không `dangerouslySetInnerHTML`); fallback HTML qua `TaskRichText` đã sanitize; `safeWebsiteUrl` chỉ cho `http:`/`https:`; mọi slug link qua `encodeURIComponent(...)`. |
| Landing Page (`/`) | **PASS** | Nền lưới Hero cân, search bar có từ khóa + Location + Career track gửi sang `/simulations`, slideshow + controls hoạt động, `Featured Jobs` / `Việc làm nổi bật` lọc nhanh theo địa điểm (`All: 9, Hanoi: 5, Da Nang: 2, Remote: 3`), sort `Highest salary`, và **không** hiển thị phút/giờ/số task Explore trên card Landing. |
| IT Jobs Catalog (`/simulations`) | **PASS** | Hiển thị `15 IT Jobs available` / `Tuyển dụng 15 việc làm IT`, Card 1 (`Bộ lọc tuyển dụng`, 13/13 chuyên môn VI) tách riêng Card 2 (`Khám phá công việc`), `Chỉ nộp CV` (`2`) khóa nút thời lượng + chú thích rõ, `Có bài Khám phá công việc` (`13`), `≤ 1,5 giờ` (`9`), F5 reload giữ nguyên URL & UI, `Lương cao nhất` (`SALARY_DESC`) + phân trang `cursor` 0 lỗi, thời lượng tính theo giờ (`~1,5 giờ`/`~1.5h`), `VietCloud Systems` / `NovaAI Labs` hiện monogram. |
| Job Detail (`/simulations/:slug`) | **PASS** | H1 compact (`35.8px` height), bỏ đoạn lead summary dưới H1, Datacom logo dùng `object-fit: contain`, Tab 1 (`Mô tả công việc (JD)`) render văn bản editorial sạch song ngữ EN↔VI không lẫn task outline hay thẻ hộp, Tab 2 (`Khám phá công việc (~1,5 giờ)`) tách biệt hoàn toàn, tin `CV_ONLY` (`vietcloud-senior-devops-engineer`) chỉ có 1 tab JD và badge `CV only` / `Chỉ nộp CV`. |
| Regression Apply Modal / Explore Workspace | **PASS** | Đăng ký & đăng nhập Student thật (`dev1-review-student@example.test`), bấm `Save job` -> `Saved job`, mở `Apply now` -> upload `sample-cv.pdf` -> hoàn tất modal 2 bước -> vào thẳng workspace `/simulations/vietcloud-frontend-react-engineer?enrollment=1` thấy đủ 2 Explore task với **0** lỗi console & **0** API `>=400`. |
| Responsive Desktop (`1440×900`) & Mobile (`390×844`) | **PASS** | Không tràn ngang trên cả 3 route ở EN & VI (`1425 <= 1440`, `375 <= 390`); nút `Advanced filters` / `Bộ lọc nâng cao` đóng/mở drawer mượt. |

---

## 3. Issues & Quan sát chi tiết

### 3.1 Blocker (P0 / P1)
- **Không có (0 issues).**

### 3.2 Non-blocking Polish (P2 — tùy chọn tinh chỉnh về sau, không chặn merge)
1. **[P2] Chia số ít/nhiều tiếng Anh cho đếm kết quả = 1 ở `CoreCatalogPage.jsx:452`**
   - **Vị trí:** `frontend/src/features/simulations/pages/CoreCatalogPage.jsx:452`
   - **Hiện trạng (`Actual`):** Khi kết quả lọc là `1` (ví dụ search `q=React`), UI tiếng Anh hiển thị `"1 IT Jobs available"`.
   - **Kỳ vọng (`Expected`):** Dùng dạng số ít khi `totalCount === 1 && !hasMoreWithoutTotal` (`"1 IT Job available"` vs `"X IT Jobs available"`).
2. **[P2] Highlight pill/dropdown khi deep-link dùng alias URL (`?location=Ho%20Chi%20Minh`)**
   - **Vị trí:** `frontend/src/features/simulations/pages/CoreCatalogPage.jsx:239, 310-311` (và tương tự `DiscoverySection.jsx:318-319`)
   - **Nguyên nhân:** Đang so sánh chuỗi trực tiếp `query.location === opt.value` (`'TP. Hồ Chí Minh'`) thay vì so qua `canonicalLocationKey(query.location) === opt.key`.
   - **Ảnh hưởng:** Click từ UI Landing/Sidebar hoạt động bình thường (`opt.value` khớp 100%), nhưng nếu người dùng tự gõ deep-link `?location=Ho%20Chi%20Minh`, backend vẫn trả đúng 8 job HCM còn sidebar pill `TP. Hồ Chí Minh` không sáng active và `<select>` sinh thêm `<option>` trùng `"Ho Chi Minh City"`.
3. **[P2] Phòng thủ trạng thái tab Explore nếu component giữ mount qua route `CV_ONLY`**
   - **Vị trí:** `frontend/src/features/simulations/components/JobDetailView.jsx:338, 559`
   - **Nguyên nhân:** `activeTab` dùng `useState('jd')` và nhánh render chỉ kiểm tra `activeTab === 'jd' ? (...) : (...)` mà chưa ràng `!isCvOnly`.
   - **Ảnh hưởng:** Khi chuyển route bình thường qua `/companies/...` hoặc trang khác, component unmount nên không tái hiện; nhưng bọc `!isCvOnly && activeTab === 'explore'` (hoặc `useEffect`/key theo `catalog.id`) sẽ an toàn tuyệt đối.

### 3.3 Ghi nhận ngoài phạm vi `TASK-02` (tham khảo cho Wave tiếp theo)
- **Pre-existing hint trong `JobDetailView.jsx:517`:** Dòng `"Sign in is required to save your progress."` hiện hiển thị ngay cả khi đã đăng nhập (`savedList.data` có giá trị) — hành vi này có sẵn từ base `33737df` trước `TASK-02`.
- **Legacy copy trong `JobApplyModal` Bước 2 (ngoài ownership `TASK-02`):** Hộp thoại xác nhận trước khi vào workspace vẫn dùng nhãn `"Ready for the job experience"` / `"~90 min"` / `"Start job experience"` (nằm ở file ngoài danh sách được sửa của `TASK-02`, nên không tính vào lỗi `TASK-02`).
- **Ảnh slideshow CDN ngoài (`Cloud.jpeg`):** Trong một lượt tải `/` có 1 request ảnh tới `cdn.theforage.com/.../Cloud.jpeg` bị abort ở mức mạng; cơ chế `onError` + `.home-role-slide--backdrop` của DEV2 xử lý mượt, không vỡ UI và không lỗi console.
- **Company bio ở sidebar phải Job Detail:** Trường `company.about` từ backend đang là tiếng Anh nên giữ nguyên khi chuyển giao diện VI (dự kiến có thể bổ sung localization cho company profile nếu mở rộng ở wave sau).

---

## 4. Bằng chứng thực tế đính kèm trong phiên review
- Automated gate (trên extract `e56435f`): `eslint . --max-warnings=0` + `vitest run` (`56/56` files, `546/546` tests) + `vite build` → `exit 0`.
- Browser screenshots do host ghi nhận tại `http://127.0.0.1:18198/` (cùng backend `TASK-01 @ 308f8ff`):
  - Mobile VI `/simulations` (`390×844`): `browser_evidence/f58abfc2-643c-46e6-abfc-8a3a2e4a910a/final_step_70.png`
  - Workspace `?enrollment=1` sau Apply + upload `sample-cv.pdf` trên `vietcloud-frontend-react-engineer`: `browser_evidence/f58abfc2-643c-46e6-abfc-8a3a2e4a910a/final_step_87.png`
  - Console errors: `0`; Network `>=400`: `0` trên toàn bộ luồng Core V2 (`/` → `/simulations` → `/simulations/:slug` → `/account` → Apply Modal + CV upload → Explore workspace).
