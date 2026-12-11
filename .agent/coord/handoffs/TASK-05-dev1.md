# Handoff Report — TASK-05 (Backend Wave 3: V51 Demo Student & Company Profile Enrichment + Wave 2 P2 Polish)

## 1. Task ID & Trạng thái
- **Task ID:** `TASK-05` (`[WAVE-3][TASK-05]`, `TASK-05-backend-demo-enrichment-wave3-polish.md`)
- **Owner:** DEV1 (`Hydrogen XHigh`, branch `jobvibe_dev1_initialization`, conversation `b4db6a6c-7e11-4023-9db3-a55516af2c07`)
- **Coordinator:** Neon High (`65251c69-3dfe-424e-b594-41455585e437`) — đã phê duyệt 4 phản biện kỹ thuật tiền code qua `[COORD-APPROVED][TASK-05]` (`2026-12-10T16:28:43Z`)
- **Trạng thái:** **`SELF_TESTED` / Ready for Cross-Review (`CROSS_REVIEW`)**
- **Phạm vi tuân thủ:** Đồng bộ fast-forward từ `jobvibe_refactor_plan@89c27c9` (`09debbc..89c27c9`); chỉ chỉnh sửa `backend/**` và `.agent/coord/handoffs/TASK-05-dev1.md`. Không sửa bất kỳ file nào trong `frontend/**`, không sửa `V1–V50`, không chạy `docker compose down -v`, và không chạm volume `careersimfresh`.

---

## 2. Nội dung đã làm

### 2.1 Flyway Append-only `V51__enrich_demo_student_and_wave3_polish.sql` & Fresh Bootstrap Parity (`demo-participation.sql`)
- Áp dụng đầy đủ 4 điểm phản biện kỹ thuật đã được Coordinator phê duyệt:
  1. Bảng `student_profiles` dùng `school_name`, `education_level` (`varchar(80)`), `graduation_year`, `major`, `career_goal`, `declared_interests` (không có cột `period`/`gpa`) → ghi niên khóa & GPA vào `education_level` (`Bachelor of Engineering (2022–2026) · GPA 3.55 / 4.0`).
  2. Cấu hình `fail-on-unknown-properties: true` trong `application.yml` và `CandidateProfileDao` deserialize JSONB `projects` thành `CandidateProfileContracts.Project(title, description)` → JSONB `projects` chỉ sử dụng đúng 2 khóa `{"title", "description"}`.
  3. Bảng `company_profile` dùng cột `logo_id`.
  4. Trên fresh Compose boot, `LocalCareerQuizBootstrapTest.bootstrapSyntheticJobVibeAccounts()` tạo `hr@jobvibe.test` (`JobVibe Demo Company`) và `student@jobvibe.test` **sau** khi Flyway `V51` đã chạy xong → đồng bộ thêm khối làm giàu có điều kiện idempotent ở đầu `backend/src/test/resources/jobvibe/demo-participation.sql` (trước `IF EXISTS ... THEN RETURN`).
- **Làm giàu non-destructive & idempotent cho demo students (`student@jobvibe.test`, `student01@gmail.com`):**
  - Cập nhật `student_profiles` và `candidate_profile` **chỉ cho từng cột/mảng hiện đang rỗng** (`NULLIF(btrim(...), '') IS NULL` hoặc `jsonb_array_length(...) = 0`); tuyệt đối không ghi đè dữ liệu người dùng đã chỉnh sửa (kể cả `headline`, `school_name`, `skills`).
  - Giữ `public_key = NULL` nếu chưa bật công khai hồ sơ.
  - Seed tối đa 2 saved jobs (`vietcloud-frontend-react-engineer`, `datacom-software-development`) vào `saved_scenarios` và tối đa 2 followed companies (`VietCloud Systems`, `Datacom`) vào `student_company_follow` **chỉ khi số lượng bản ghi hiện tại của sinh viên đó bằng `0`**.
- **Làm giàu non-destructive cho `JobVibe Demo Company` (`company_profile`):**
  - Bổ sung `about` (2 đoạn), `industry` (`Software & Digital Product Engineering`), `company_size` (`120–200 employees`), `location` (`Thu Duc City, Ho Chi Minh City, Vietnam`), `website` (`https://demo.jobvibe.example.vn`) chỉ khi từng cột hiện đang trống.
- **Sửa EN JD copy còn sót trên `datacom-software-development`:**
  - Chuyển `"Binh Thanh District, TP. Hồ Chí Minh"` → `"Binh Thanh District, Ho Chi Minh City"` bên trong cặp `DISABLE/ENABLE TRIGGER guard_scenario_version`.

### 2.2 Wave 2 P2 Backend Polish & Shared Helper
- **`CompanyFollowDao.followedCount(long student)`:** Join `public.enterprise` và lọc `e.verification_status = 'VERIFIED' AND e.publishing_status = 'ENABLED'`, đồng bộ nhất quán với `listByStudent`.
- **`ScenarioDao.sanitizeLocalizedFields(JsonNode raw, Set<String> allowedFields)`:** Tách helper công khai dùng chung giữa `ScenarioDao` và `ApplicationTrackingDao`, loại bỏ trùng lặp logic sanitize bản dịch theo whitelist field.
- **`ApplicationTrackingContracts.Entry` & `ApplicationTrackingDao`:**
  - Mở rộng canonical record `Entry` lên 21 tham số, bổ sung `JsonNode translations` và `boolean companyHasLogo`, giữ nguyên constructor tương thích ngược **9 tham số** và **19 tham số**.
  - `ApplicationTrackingDao` thực hiện `LEFT JOIN public.company_profile cp ON cp.enterprise_id = s.enterprise_id`, trả `(cp.logo_id IS NOT NULL) AS company_has_logo`, `CASE WHEN cp.logo_id IS NOT NULL THEN NULL ELSE v.company_logo_url END AS company_logo_url`, và đọc `v.translations::text AS translations` rồi sanitize nghiêm ngặt qua `ScenarioDao.sanitizeLocalizedFields(..., Set.of("title", "targetRole"))` (không rò rỉ dữ liệu nội bộ).
- **`MigrationPreflightService` & `AgentExperienceUpgradeTest`:** Cập nhật tập Core schema hỗ trợ lên `V20–V51` (`migrationsExecuted == 8`, version `"51"`).

### 2.3 Bộ kiểm thử tích hợp Wave 3 (`Wave3DemoAndPolishIntegrationTest`)
- `v50ToV51UpgradeEnrichesDemoAccountsNonDestructivelyAndFixesDatacomCopy`: nâng cấp trực tiếp từ `V50 → V51` trên PostgreSQL 17, kiểm tra làm giàu đầy đủ cho `student@jobvibe.test`, `JobVibe Demo Company`, bảo toàn custom edits + partial fill cho `student01@gmail.com`, chuẩn JSONB `{title, description}`, không nhân đôi saved/follow khi chạy lại `V51`, và kiểm tra sửa copy EN `datacom-software-development`.
- `bootstrapEnrichesFreshDemoHttpApisAndApplicationsIncludeSanitizedTranslationsAndLogo`: kiểm tra HTTP thực tế sau fresh bootstrap (`/v2/me/candidate-profile`, `/v2/me/saved-scenarios`, `/v2/me/followed-companies`, `/v2/enterprises/me/profile`), kiểm tra `CompanyFollowDao.followedCount` bỏ qua enterprise `SUSPENDED`, và kiểm tra `GET /v2/me/applications` trả `companyHasLogo` + `translations` đã sanitize cùng constructor 9/19 tham số.

---

## 3. File thay đổi

| Loại | Đường dẫn | Tóm tắt thay đổi |
|---|---|---|
| Added | `backend/src/main/resources/db/migration/V51__enrich_demo_student_and_wave3_polish.sql` | Làm giàu idempotent `student@jobvibe.test`, `student01@gmail.com`, `JobVibe Demo Company` (chỉ khi trống / count = 0) & sửa EN JD `datacom-software-development` |
| Modified | `backend/src/test/resources/jobvibe/demo-participation.sql` | Bổ sung cùng logic làm giàu idempotent cho fresh Compose bootstrap tạo tài khoản demo sau Flyway `V51` |
| Modified | `backend/src/main/java/edu/hcmute/careersim/enterprise/dao/CompanyFollowDao.java` | `followedCount` join `public.enterprise` lọc `VERIFIED` + `ENABLED` |
| Modified | `backend/src/main/java/edu/hcmute/careersim/simulation/dao/ScenarioDao.java` | Tách `public static JsonNode sanitizeLocalizedFields(JsonNode raw, Set<String> allowedFields)` dùng chung |
| Modified | `backend/src/main/java/edu/hcmute/careersim/simulation/dto/ApplicationTrackingContracts.java` | Bổ sung `translations` và `companyHasLogo` vào `Entry` (21 tham số + constructor 9 & 19 tham số) |
| Modified | `backend/src/main/java/edu/hcmute/careersim/simulation/dao/ApplicationTrackingDao.java` | Join `company_profile` cho `companyHasLogo`/`companyLogoUrl` nhất quán và sanitize `translations` (`title`, `targetRole`) |
| Modified | `backend/src/main/java/edu/hcmute/careersim/system/migration/MigrationPreflightService.java` | Nâng tập phiên bản hỗ trợ lên `V20–V51` |
| Modified | `backend/src/test/java/edu/hcmute/careersim/guidance/agent/AgentExperienceUpgradeTest.java` | Cập nhật kỳ vọng upgrade `agent_experience` (`8`, `"51"`) |
| Added | `backend/src/test/java/edu/hcmute/careersim/system/migration/Wave3DemoAndPolishIntegrationTest.java` | Kiểm thử PG17 cho upgrade `V50→V51`, bảo toàn custom edits, fresh bootstrap HTTP, `followedCount` và `/v2/me/applications` |
| Added | `.agent/coord/handoffs/TASK-05-dev1.md` | Báo cáo bàn giao chính thức `TASK-05` |

---

## 4. AC đã đáp ứng

| AC trong `TASK-05` & `BOARD.md` | Trạng thái | Bằng chứng |
|---|---|---|
| `V51` append-only (`V1–V50` nguyên vẹn), idempotent trên fresh DB & `V50→V51` không ghi đè dữ liệu đã chỉnh sửa | **PASS** | `Wave3DemoAndPolishIntegrationTest` + kiểm chứng live PG17 `V50 → V51` (bảo toàn custom `headline`/`schoolName`/`skills` & saved job `hpe-presales` của `student01@gmail.com`) |
| `student@jobvibe.test` & `student01@gmail.com` được làm giàu đủ hồ sơ, tối đa 2 saved jobs & 2 followed companies nếu đang `0`; fresh bootstrap parity qua `demo-participation.sql` | **PASS** | `Wave3DemoAndPolishIntegrationTest` (`bootstrapEnrichesFreshDemoHttpApis...`) + live HTTP `/v2/me/candidate-profile`, `/v2/me/saved-scenarios`, `/v2/me/followed-companies` |
| `JobVibe Demo Company` đủ `about` 2 đoạn, `industry`, `companySize`, `location`, `website` khi trống; sửa copy EN `datacom-software-development` | **PASS** | `Wave3DemoAndPolishIntegrationTest` + live HTTP `/v2/enterprises/me/profile` (`enterpriseId: "7"`) & `/v2/scenarios/datacom-software-development` (`datacom_jd_clean: true`) |
| `CompanyFollowDao.followedCount` chỉ đếm `VERIFIED` + `ENABLED` | **PASS** | `Wave3DemoAndPolishIntegrationTest` kiểm chứng bỏ qua enterprise `SUSPENDED` |
| `GET /v2/me/applications` trả `translations` (chỉ `title`, `targetRole`) và `companyHasLogo` với `companyLogoUrl` đồng bộ | **PASS** | `Wave3DemoAndPolishIntegrationTest` + live HTTP `/v2/me/applications` sau ứng tuyển `vietcloud-senior-devops-engineer` |
| `.\mvnw.cmd spotless:apply verify`, ArchUnit, `docker compose config --quiet` & live PG17 HTTP + Playwright UI test | **PASS** | Spotless `451` files clean, `LayerDependencyTest` `10/10`, Surefire `653` (`0` fail, `0` error, `7` skipped), Compose exit `0`, Playwright `PageErrors: 0`, `Server5xx: 0` |
| Báo cáo bàn giao `.agent/coord/handoffs/TASK-05-dev1.md` | **PASS** | Hoàn tất |

---

## 5. Lệnh & bài test đã chạy

1. `cd backend ; .\mvnw.cmd spotless:apply verify` → Spotless clean trên `451` files; `LayerDependencyTest`: `10/10` pass; toàn bộ Surefire suite: `Tests run: 653, Failures: 0, Errors: 0, Skipped: 7`; `BUILD SUCCESS` (`12m24s` Maven), build thành công `career-simulation-platform-0.1.0-SNAPSHOT.jar` và `551` JaCoCo classes analyzed.
2. `$env:JWT_SIGNING_KEY = "..."; docker compose config --quiet` → exit code `0`.
3. **Live PG17 `V50 → V51` Upgrade + HTTP + Chromium Playwright Verification** (dùng container cô lập `task05-pg-live` cổng `15436`, backend `18299`, Vite `18298`; đã dừng & xóa sạch container/thư mục tạm sau kiểm thử):
   - Boot lần 1 tại `V50` (`PRE-V51 head=50 | datacom_has_binh_thanh_tphcm=t`), đăng ký & thiết lập `student@jobvibe.test`, `student01@gmail.com` (`headline: "Custom Student01 Headline"`, `schoolName: "Custom University"`, `skills: ["Go", "Rust"]`, đã lưu `hpe-presales`), và `hr@jobvibe.test` (`JobVibe Demo Company`).
   - Restart JAR chạy Flyway `V51` (`POST-V51 flyway_head=51`), kiểm tra `/api/health`, các API `/v2/me/*`, `/v2/enterprises/me/profile`, `/v2/scenarios/datacom-software-development`, `/v2/me/applications` và thao tác thực tế trên Chromium Playwright.

---

## 6. Kết quả & Evidence

### 6.1 Maven Gate (`.\mvnw.cmd spotless:apply verify`)
- `Spotless.Java is keeping 451 files clean` (`spotless:check` `0` vi phạm).
- `LayerDependencyTest`: `Tests run: 10, Failures: 0, Errors: 0, Skipped: 0`.
- Full Surefire suite: `Tests run: 653, Failures: 0, Errors: 0, Skipped: 7`, `BUILD SUCCESS` (`551` JaCoCo classes).
- **7 tests skipped:** chỉ các test `@EnabledIf` phụ thuộc external AI key / local-only quiz bootstrap.

### 6.2 Live PG17 `V50 → V51` HTTP & Database Evidence
- **Flyway & Health:** `PRE-V51 head=50` → nâng cấp tự động lên `POST-V51 flyway_head=51`; `/api/health` → `UP` (`optional-with-required-fallback`).
- **`student@jobvibe.test` (`GET /v2/me/candidate-profile`, `/v2/me/saved-scenarios`, `/v2/me/followed-companies`):**
  - `schoolName`: `"HCM-UTE (Ho Chi Minh City University of Technology and Education)"`, `major`: `"Software Engineering"`, `educationLevel`: `"Bachelor of Engineering (2022–2026) · GPA 3.55 / 4.0"`, `headline`: `"Final-year Software Engineering Student · Backend & Full-Stack"`, location `"TP. Hồ Chí Minh"`, `8` skills, `2` projects chỉ có khóa `{title, description}`, `publicKey: null`, `savedCount: 2`, `followedCount: 2`.
- **`student01@gmail.com` (bảo toàn chỉnh sửa tùy chỉnh):**
  - Giữ nguyên `schoolName: "Custom University"`, `headline: "Custom Student01 Headline"`, `skills: ["Go", "Rust"]`, `savedSlugs: ["hpe-presales"]`, đồng thời điền bổ sung `major: "Software Engineering"`, `about_filled: true`, `projectsCount: 2`.
- **`hr@jobvibe.test` (`GET /v2/enterprises/me/profile`):**
  - `JobVibe Demo Company` (`enterpriseId: "7"`), `industry: "Software & Digital Product Engineering"`, `companySize: "120–200 employees"`, `location: "Thu Duc City, Ho Chi Minh City, Vietnam"`, `website: "https://demo.jobvibe.example.vn"`, `about` 2 đoạn, `revision: 1`, `published: false`.
- **Datacom EN JD & Applications (`GET /v2/scenarios/datacom-software-development`, `GET /v2/me/applications`):**
  - `datacom_jd_clean: true` (`"Binh Thanh District, Ho Chi Minh City"`, không còn `"TP. Hồ Chí Minh"` trong `jobDescription`).
  - Sau khi nộp đơn `vietcloud-senior-devops-engineer` kèm `sample-cv.pdf` và `COMPLETION_SHARE`, `/v2/me/applications` trả `"translations": {"vi": {"title": "Kỹ sư DevOps / Platform Cấp cao (Kubernetes / AWS)", "targetRole": "Kỹ sư DevOps Senior"}}`, `"companyHasLogo": false`, `"salaryMin": 2200`, `"salaryMax": 3400`, `"salaryCurrency": "USD"`.

### 6.3 Browser UI User-Test (Chromium Playwright trên stack live `V51`)
- Kiểm thử thực tế trên trình duyệt thật với 3 ảnh chụp kiểm chứng (`01_demo_student_overview.png`, `02_demo_student_following.png`, `03_demo_hr_company_profile.png`):
  - Tài khoản `student@jobvibe.test` hiển thị đúng hồ sơ đã làm giàu, danh sách Saved/Following (`VietCloud Systems`, `Datacom`) và thao tác nộp đơn `vietcloud-senior-devops-engineer` lưu thành công vào PostgreSQL.
  - Tài khoản `hr@jobvibe.test` hiển thị đầy đủ thông tin `JobVibe Demo Company`.
  - Kết quả console & network: **`PageErrors: 0 | Server5xx: 0`**.

---

## 7. Phần chưa chạy (nếu có)
- **7 tests skipped** trong `mvnw verify` (`@EnabledIf` external AI credentials / local-only bootstrap).
- **Volume `careersimfresh` đang chạy trên host:** `NOT_RUN` theo ràng buộc tuyệt đối không xóa/chạm volume dữ liệu local; đã thay thế bằng kiểm thử cô lập trên PostgreSQL 17 (`V50 → V51`).
- **Browser tests cho giao diện mới của `TASK-06` (Header / Profile Tabs / Quizzes / Enterprise Wizard):** `NOT_RUN` tại nhánh DEV1 vì thuộc phạm vi `frontend/**` của DEV2 (`TASK-06`).

---

## 8. Known issues / Rủi ro
- **`demo-participation.sql` song song với `V51`:** Vì `LocalCareerQuizBootstrapTest` tạo demo account sau khi Flyway chạy trên Compose mới, logic làm giàu có điều kiện được giữ song song ở cả `V51` và đầu `demo-participation.sql`; cần giữ đồng bộ nếu sau này thay đổi copy mặc định của demo profile.
- **`companyLogoUrl` trên `ApplicationTrackingContracts.Entry`:** Khi doanh nghiệp có logo tải lên (`companyHasLogo == true`), `companyLogoUrl` trả `null` để frontend dùng endpoint ảnh doanh nghiệp `/v2/public/company-profiles/{enterpriseId}/media/logo` thay vì URL ảnh fallback.

---

## 9. Ảnh hưởng module liên quan
- **`enterprise`, `simulation`, `system/migration`:** Không phá vỡ bất kỳ caller hiện có nào nhờ giữ nguyên constructor 9 tham số và 19 tham số của `ApplicationTrackingContracts.Entry`; logic sanitize bản dịch dùng chung qua `ScenarioDao.sanitizeLocalizedFields`; `LayerDependencyTest` đạt `10/10`.

---

## 10. Đề xuất tiếp theo
1. **Coordinator:** Nghiệm thu `TASK-05` trên nhánh `jobvibe_dev1_initialization` và điều phối tích hợp Wave 3 với `TASK-06` của DEV2.
2. **DEV2 (`TASK-06`):** Có thể dùng ngay `translations` và `companyHasLogo` trên `/v2/me/applications`, số đếm `followedCount` chính xác cho doanh nghiệp active, cùng hồ sơ mẫu `student@jobvibe.test` / `student01@gmail.com` / `JobVibe Demo Company` đã làm giàu sẵn.
3. **Sau khi merge Wave 3:** Chạy lại kiểm thử end-to-end bản hợp nhất trên trình duyệt cho toàn bộ luồng Wave 1–3.
