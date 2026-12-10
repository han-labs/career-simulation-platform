# Handoff Report — TASK-03 (Follow Company API, Enriched Company & Application Projections, V50 Migration & Wave 1 P2 Polish)

## 1. Task ID & Trạng thái
- **Task ID:** `TASK-03` (`TASK-03-backend-follow-company-projections.md`)
- **Owner:** DEV1 (`Hydrogen XHigh`, branch `jobvibe_dev1_initialization`, conversation `b4db6a6c-7e11-4023-9db3-a55516af2c07`)
- **Reviewer:** DEV2 (`5bea377b-3036-4fb5-94e9-0e99b48c5218`)
- **Coordinator:** Neon High (`65251c69-3dfe-424e-b594-41455585e437`)
- **Trạng thái:** **`SELF_TESTED` / Ready for Cross-Review (`CROSS_REVIEW`)**
- **Phạm vi tuân thủ:** Đồng bộ từ `jobvibe_refactor_plan@c56afc5`; chỉ chỉnh sửa `backend/**` và `.agent/coord/handoffs/TASK-03-dev1.md`. Không sửa bất kỳ file nào trong `frontend/**` (chỉ chạy `npm run build` sinh `frontend/dist/` bị gitignore phục vụ 2 gateway smoke test trong `mvnw verify`), không sửa `V1–V49`, và không chạm volume `careersimfresh`.

---

## 2. Nội dung đã làm

### 2.1 Flyway Append-only `V50__company_follows_and_enriched_companies.sql`
- **Tạo bảng `public.student_company_follow`:** Khóa chính `(student_id, enterprise_id)` trỏ tới `app_users(id) ON DELETE CASCADE` và `enterprise(id) ON DELETE CASCADE`, kèm `created_at` và index `ix_student_company_follow_enterprise(enterprise_id)`.
- **Làm giàu `public.company_profile` cho cả 6 doanh nghiệp seed** (`Hewlett Packard Enterprise`, `Datacom`, `VietCloud Systems`, `FinPulse Tech Vietnam`, `NovaAI Labs`, `HanRiver Digital`):
  - Bổ sung `about` 2 đoạn đầy đủ, `industry`, `company_size`, `location`, và `website` `https://...` qua `INSERT ... ON CONFLICT (enterprise_id) DO UPDATE`.
  - Bảo toàn chỉnh sửa tùy chỉnh của HR/người dùng: chỉ nâng cấp từng cột khi cột đó rỗng hoặc còn đang mang nguyên văn bản seed ngắn mặc định của `V36` hoặc `V49`.
- **Sửa nitpick EN JD trên `datacom-software-development`:** Thực hiện `replace(job_description, 'in TP. Hồ Chí Minh', 'in Ho Chi Minh City')` có kiểm tra điều kiện idempotent bên trong cặp `DISABLE/ENABLE TRIGGER guard_scenario_version`.

### 2.2 Follow Company API (ArchUnit-clean trong `enterprise.*`)
- **Tuân thủ kiến trúc `Controller -> Service -> ServiceImpl -> DAO -> PostgreSQL` & ArchUnit `LayerDependencyTest`:**
  - `CompanyFollowContracts.FollowedCompany`: `enterpriseId`, `name`, `industry`, `companySize`, `location`, `website`, `logo`, `companyLogoUrl`, `openJobCount`, `followedAt`.
  - `CompanyFollowController` (`/v2/me/followed-companies`):
    - `GET /v2/me/followed-companies`: yêu cầu vai trò `STUDENT` (`401` Guest / `403` non-STUDENT), đặt header `Cache-Control: no-store`, trả danh sách sắp theo `created_at DESC, enterprise.id DESC`, kèm `openJobCount` (đếm `AVAILABLE` + `PUBLISHED`) và fallback `companyLogoUrl` từ scenario published nếu `logo == false`.
    - `PUT /v2/me/followed-companies/{enterpriseId}`: validate CSRF + ID dương hợp lệ (`CoreValues.id`), khóa actor `STUDENT`, **idempotent** (`true`), từ chối enterprise không tồn tại hoặc chưa `VERIFIED`/`ENABLED` với `404 NotFoundException`, chặn vượt quá **100** doanh nghiệp follow với `422 DOMAIN_VALIDATION` (`CoreValues.invalid`, đồng bộ với `SavedScenarioServiceImpl`).
    - `DELETE /v2/me/followed-companies/{enterpriseId}`: validate CSRF + `STUDENT`, xóa **idempotent**, trả `true`.
- **`CompanyProfileContracts` (`Published` & `Owner`) + `CompanyProfileDao` + `CompanyProfileServiceImpl`:**
  - `Published` bổ sung `long followerCount` và `String enterpriseId` (giữ constructor 9 tham số tương thích ngược).
  - `Owner` bổ sung `long followerCount` (giữ constructor 11 tham số tương thích ngược).
  - `CompanyProfileDao.get(...)` đếm đồng nhất `followerCount` từ `public.student_company_follow`.
- **Bảo vệ quyền riêng tư:** Kiểm chứng `GET /v2/public/candidate-profiles/{key}` hoàn toàn không truy vấn hay trả `savedScenarios` / `followedCompanies`.

### 2.3 Enriched Company Jobs & Candidate Applications Projections
- **Company Profile `experiences` (`CompanyProfileContracts` & `profiles/CompanyExperienceProjection`):**
  - Nhằm giữ nguyên luật ArchUnit `enterprise_does_not_depend_on_evidence_owners` (`..enterprise..` không được import `..simulation..`), định nghĩa `CompanyProfileContracts.ExperienceTaskOutline(id, position, title, description, required, taskType, translations)` đồng hình với `ScenarioContracts.TaskOutline` (JSON wire shape giống hệt) và map 1-1 tại `CompanyExperienceProjection`.
  - Mở rộng `ExperienceMetadata` (+`experienceLevel`, `workMode`, `location`, `salaryMin`, `salaryMax`, `salaryCurrency`, `salaryNegotiable`, `applicationDeadline`, `experienceMode`, `skills`) và `Experience` (+`enterpriseId`, `enterpriseName`, `taskOutline`), bảo toàn đầy đủ constructor cũ.
- **Candidate Applications (`ApplicationTrackingContracts.Entry` & `ApplicationTrackingDao`):**
  - Mở rộng `Entry` với `slug`, `enterpriseId`, `companyLogoUrl`, `location`, `workMode`, `salaryMin`, `salaryMax`, `salaryCurrency`, `salaryNegotiable`, `experienceMode` (giữ constructor 9 tham số tương thích ngược).
  - Truy vấn các cột trực tiếp từ `s` và `v` đã join sẵn trong `ApplicationTrackingDao`, không đổi cursor pagination (`e.id < :before`) hay kiểm tra consent/ownership.

### 2.4 Wave 1 P2 Backend Polish & Schema Guard
- **`ScenarioReadDao.search`:** Chuẩn hóa tập alias HCM đối xứng `{"hcm", "hcmc", "tp hcm", "tphcm", "ho chi minh", "tp ho chi minh", "ho chi minh city"}` khớp mọi biến thể `'ho chi minh'` hoặc `'hcm'` (sau bỏ dấu và bỏ dấu chấm) ở cả chiều query lẫn dữ liệu DB.
- **`ScenarioContracts.TaskOutline` & `ScenarioDao.publicSummary`:** Thêm `JsonNode translations` (giữ constructor 6 tham số tương thích) và sanitize qua `publicTaskTranslations(...)` chỉ giữ duy nhất `title` & `workplaceContext` theo từng locale, **tuyệt đối không lộ** `instructions`, `modelAnswer`, hay `rubric`.
- **`ScenarioDao.findPublishedSummaryBySlug` & `ScenarioAuthoringServiceImpl.find(slug)`:** Gộp về 1 lần tra cứu theo `slug` + 1 lần `version(..., false)` + 1 lần `publicSummary(...)`, bỏ gọi lặp `bySlug` + `catalog`.
- **`MigrationPreflightService` & `AgentExperienceUpgradeTest`:** Nâng ngưỡng Core schema hỗ trợ lên `V20–V50` (`7`, `"50"`).

---

## 3. File thay đổi

| Loại | Đường dẫn | Tóm tắt thay đổi |
|---|---|---|
| Added | `backend/src/main/resources/db/migration/V50__company_follows_and_enriched_companies.sql` | Tạo `student_company_follow`, làm giàu 6 company profiles, sửa câu EN JD `datacom-software-development` |
| Added | `backend/src/main/java/edu/hcmute/careersim/enterprise/dto/CompanyFollowContracts.java` | DTO `FollowedCompany` |
| Added | `backend/src/main/java/edu/hcmute/careersim/enterprise/service/CompanyFollowService.java` | Service interface cho follow company |
| Added | `backend/src/main/java/edu/hcmute/careersim/enterprise/dao/CompanyFollowDao.java` | Truy vấn danh sách follow, `openJobCount`, fallback `companyLogoUrl`, đếm, follow/unfollow |
| Added | `backend/src/main/java/edu/hcmute/careersim/enterprise/service/impl/CompanyFollowServiceImpl.java` | Nghiệp vụ role `STUDENT`, idempotency, cap 100, kiểm tra enterprise `VERIFIED`/`ENABLED` |
| Added | `backend/src/main/java/edu/hcmute/careersim/enterprise/controller/CompanyFollowController.java` | REST endpoints `GET/PUT/DELETE /v2/me/followed-companies` |
| Modified | `backend/src/main/java/edu/hcmute/careersim/enterprise/dto/CompanyProfileContracts.java` | Thêm `followerCount`, `enterpriseId`, `ExperienceTaskOutline`, recruitment fields trên `Experience`/`ExperienceMetadata` |
| Modified | `backend/src/main/java/edu/hcmute/careersim/enterprise/dao/CompanyProfileDao.java` | Đếm `followerCount` trong `get(...)` |
| Modified | `backend/src/main/java/edu/hcmute/careersim/enterprise/service/impl/CompanyProfileServiceImpl.java` | Truyền `followerCount` & `enterpriseId` ra `Published` |
| Modified | `backend/src/main/java/edu/hcmute/careersim/profiles/CompanyExperienceProjection.java` | Map đầy đủ metadata tuyển dụng, `skills`, `enterpriseId/Name` và `ExperienceTaskOutline` (+`translations`) |
| Modified | `backend/src/main/java/edu/hcmute/careersim/simulation/dto/ApplicationTrackingContracts.java` | Thêm 10 field job summary cho `Entry` (+constructor tương thích 9 tham số) |
| Modified | `backend/src/main/java/edu/hcmute/careersim/simulation/dao/ApplicationTrackingDao.java` | Chọn thêm `slug`, `enterprise_id`, `company_logo_url`, `location`, `work_mode`, salary & `experience_mode` |
| Modified | `backend/src/main/java/edu/hcmute/careersim/simulation/dto/ScenarioContracts.java` | Thêm `JsonNode translations` trên `TaskOutline` (+constructor 6 tham số) |
| Modified | `backend/src/main/java/edu/hcmute/careersim/simulation/dao/ScenarioDao.java` | Thêm `findPublishedSummaryBySlug` & `publicTaskTranslations` chỉ giữ `title`/`workplaceContext` |
| Modified | `backend/src/main/java/edu/hcmute/careersim/simulation/dao/ScenarioReadDao.java` | Đối xứng alias HCM (`ho chi minh city`, `tp ho chi minh`, `hcm`, `tphcm`, ...) |
| Modified | `backend/src/main/java/edu/hcmute/careersim/simulation/service/impl/ScenarioAuthoringServiceImpl.java` | Dùng `dao.findPublishedSummaryBySlug(slug)` bỏ lookup trùng lặp |
| Modified | `backend/src/main/java/edu/hcmute/careersim/system/migration/MigrationPreflightService.java` | Nâng tập schema hỗ trợ lên `V20–V50` |
| Modified | `backend/src/test/java/edu/hcmute/careersim/guidance/agent/AgentExperienceUpgradeTest.java` | Cập nhật kỳ vọng upgrade `agent_experience` (`7`, `"50"`) |
| Added | `backend/src/test/java/edu/hcmute/careersim/enterprise/service/CompanyFollowServiceTest.java` | Unit test idempotency, cap 100, enterprise 404, role `STUDENT` |
| Added | `backend/src/test/java/edu/hcmute/careersim/enterprise/controller/CompanyFollowControllerWebTest.java` | `@WebMvcTest` test auth `401`, role `403`, CSRF, `no-store`, `422`/`404` |
| Added | `backend/src/test/java/edu/hcmute/careersim/system/migration/Wave2FollowAndProjectionsIntegrationTest.java` | Testcontainers PG17 E2E cho V50, 6 công ty, follow/unfollow lifecycle, privacy, applications, HCM aliases & upgrade `V49→V50` |
| Added | `.agent/coord/handoffs/TASK-03-dev1.md` | Báo cáo bàn giao chính thức |

---

## 4. AC đã đáp ứng

| AC trong `TASK-03-backend-follow-company-projections.md` | Trạng thái | Bằng chứng |
|---|---|---|
| `V50` append-only (`V1–V49` nguyên vẹn), idempotent trên DB mới và upgrade an toàn từ V49 giữ nguyên dữ liệu/custom HR edit | **PASS** | `symmetricHcmAliasesMatchVariantsAndV49ToV50UpgradePreservesCustomEdits` (`V49→V50`: 1 migration → rerun 0 migrations → `flyway.validate()`, giữ nguyên custom HPE edit, nâng cấp Datacom & JD) |
| Cả 6 công ty trả `about` 2 đoạn, `industry`, `companySize`, `location`, `website`, `followerCount` & `experiences` đủ metadata tuyển dụng + `taskOutline` | **PASS** | `v50EnrichesSixCompaniesFixesCopyAndPopulatesRichProjections` + kiểm chứng live HTTP trên `/api/v2/public/company-profiles/1..6` |
| `GET/PUT/DELETE /v2/me/followed-companies` cho `STUDENT`, chặn Guest `401` / non-STUDENT `403`, enterprise lỗi `404`, cap 100 (`422`), cập nhật đúng `followerCount`, không rò rỉ ở `/v2/public/candidate-profiles/{key}` | **PASS** | `CompanyFollowServiceTest` (`2/2`), `CompanyFollowControllerWebTest` (`4/4`), `Wave2FollowAndProjectionsIntegrationTest` + kiểm chứng live HTTP với CSRF/cookie |
| `GET /v2/me/applications` trả thêm 10 field job summary không phá pagination | **PASS** | `followLifecycleOwnerFollowerCount100CapApplicationsAndPrivacyWorkEndToEnd` & `CorePackageAIntegrationTest` |
| Đối xứng lọc HCM & `TaskOutline.translations` chỉ giữ field công khai (không `instructions`/`modelAnswer`/`rubric`) | **PASS** | `Wave2FollowAndProjectionsIntegrationTest` (`6` biến thể HCM query + verify raw JSON detail/company không chứa `instructions`/`modelAnswer`/`rubric`) + `find(slug)` 1 lần lookup |
| `cd backend; .\mvnw.cmd spotless:apply verify` xanh 100% (`0` fail, `0` error, ArchUnit green) | **PASS** | `Tests run: 651, Failures: 0, Errors: 0, Skipped: 7` → `BUILD SUCCESS`, `LayerDependencyTest` `10/10` PASS |
| Kiểm chứng live PG17 + HTTP thực tế (không chạm `careersimfresh`) | **PASS** | Đã boot JAR trên container `pgvector/pgvector:0.8.2-pg17` cô lập (`task03-pg-live`) và verify trực tiếp bằng HTTP + `psql` |
| Báo cáo bàn giao `.agent/coord/handoffs/TASK-03-dev1.md` | **PASS** | Hoàn tất |

---

## 5. Lệnh & bài test đã chạy

1. `cd backend ; .\mvnw.cmd spotless:apply test "-Dtest=CompanyFollowServiceTest,CompanyFollowControllerWebTest,Wave2FollowAndProjectionsIntegrationTest,LayerDependencyTest"` → `Tests run: 19, Failures: 0, Errors: 0, Skipped: 0`.
2. `cd frontend ; npm run build ; cd ..\backend ; .\mvnw.cmd spotless:apply verify` → `Tests run: 651, Failures: 0, Errors: 0, Skipped: 7`, `BUILD SUCCESS` (`07:25 min`, Spotless clean trên `450` files, JaCoCo `551` classes).
3. `$env:JWT_SIGNING_KEY = "..."; docker compose config --quiet` → `compose_config_exit=0`.
4. **Live PG17 + HTTP verification (cô lập `task03-pg-live`, port `15434`/`18299`, dừng & xóa sạch container/process sau kiểm tra):** gọi `GET /api/v2/public/company-profiles/1..6`, `register`/`login` `STUDENT` với CSRF, `PUT/GET/DELETE /api/v2/me/followed-companies/3`, kiểm tra `followerCount`, kiểm tra 3 query HCM, `datacom-software-development`, và `psql` trên `flyway_schema_history` (`50`) & `student_company_follow`.

---

## 6. Kết quả & Evidence

### 6.1 Maven Gate (`.\mvnw.cmd spotless:apply verify`)
- `Tests run: 651, Failures: 0, Errors: 0, Skipped: 7`, `BUILD SUCCESS`.
- `LayerDependencyTest`: `10/10` PASS.
- **7 tests skipped (cần key AI ngoài / local quiz bootstrap không bật trong bộ test mặc định):**
  - `LocalCareerQuizBootstrapTest` (`2`), `GeminiSynGuidanceLiveTest` (`2`), `OpenAiSynGuidanceLiveTest` (`1`), `GeminiEmbeddingProviderTest` (`1`), `StudentAgentIntegrationTest` (`1`).

### 6.2 Live HTTP API & PG17 Evidence (`career-simulation-platform-0.1.0-SNAPSHOT.jar` + `pgvector/pgvector:0.8.2-pg17`)
- **`GET /api/v2/public/company-profiles/1..6`:**
  - `id=1 Hewlett Packard Enterprise | followers=0 | size=1,000+ employees (APAC & Vietnam) | ind=Enterprise Cloud & Infrastructure | loc=Ho Chi Minh City & Hanoi, Vietnam | expCount=3 | e0_tasks=4 | e0_skills=15`
  - `id=2 Datacom | followers=0 | size=5,900+ employees (APAC & Vietnam) | ind=IT Services & Digital Engineering | loc=Ho Chi Minh City, Hanoi & Da Nang, Vietnam | expCount=6 | e0_tasks=2 | e0_skills=13`
  - `id=3 VietCloud Systems | followers=0 | size=180–250 employees | ind=Cloud Infrastructure & SaaS | loc=District 7, Ho Chi Minh City, Vietnam | expCount=2 | e0_tasks=2 | e0_skills=7`
  - `id=4 FinPulse Tech Vietnam | followers=0 | size=300–500 employees | ind=Fintech & Digital Banking | loc=District 3, Ho Chi Minh City, Vietnam | expCount=2 | e0_tasks=2 | e0_skills=7`
  - `id=5 NovaAI Labs | followers=0 | size=80–120 employees | ind=Applied AI & Machine Learning | loc=Cau Giay District, Hanoi, Vietnam | expCount=1 | e0_tasks=2 | e0_skills=7`
  - `id=6 HanRiver Digital | followers=0 | size=120–180 employees | ind=Software Quality & Digital Engineering | loc=Hai Chau District, Da Nang, Vietnam | expCount=1 | e0_tasks=2 | e0_skills=7`
- **Follow E2E (`live-student@example.test`):** `PUT /3` → `true` (`followerCount=1`) → `GET /followed-companies` → `1` item (`VietCloud Systems|jobs=2|logo=False`) → `DELETE /3` → `true` (`followerCount=0`).
- **Symmetric HCM & JD copy fix:** `location='TP. Hồ Chí Minh'` (`8`), `'Ho Chi Minh City'` (`8`), `'HCM'` (`8`); `datacom-software-development` `datacom_has_en_hcm=True has_vi_in_en=False`.
- **`psql` DB state:** `flyway_schema_history` version mới nhất = `50` (`company follows and enriched companies`, `success=t`); `to_regclass('public.student_company_follow')` = `student_company_follow`.

### 6.3 Browser UI User-Test
- **`NOT_APPLICABLE` ở `TASK-03`:** `TASK-03` thuần backend & SQL (tuyệt đối không chạm `frontend/**`); kiểm thử giao diện browser thuộc `TASK-04` (DEV2) và bước tích hợp Wave 2 sau khi merge cả hai nhánh.

---

## 7. Phần chưa chạy (nếu có)
- **7 live-key/local-only tests** trong `mvnw verify`: `SKIPPED` vì thiếu external AI credentials.
- **Volume `careersimfresh` đang chạy trên host:** `NOT_RUN` theo đúng ràng buộc không chạm/xóa volume local; thay vào đó đã kiểm thử nâng cấp `V49 → V50` cô lập bằng Flyway + PG17.
- **Browser UI cho `FollowCompany` / `CompanyProfile` / `Applications` Wave 2:** `NOT_RUN` tại nhánh DEV1 (chờ `TASK-04` của DEV2).

---

## 8. Known issues / Rủi ro
- **`companyLogoUrl` trên `ApplicationTrackingContracts.Entry`:** Khi doanh nghiệp tải logo nội bộ (`company_profile.logo_id IS NOT NULL`) thay vì dùng URL CDN trong `scenario_version.company_logo_url`, `Entry.companyLogoUrl` từ `v.company_logo_url` vẫn là `null`, nhưng `Entry.enterpriseId` đã có sẵn để UI dùng `CompanyAvatar` hoặc `/v2/public/company-profiles/{enterpriseId}/media/logo`.
- **100-company cap trả HTTP `422 DOMAIN_VALIDATION`:** Sử dụng thống nhất `CoreValues.invalid(...)` như `SavedScenarioServiceImpl` (khớp spec `422/400` trong `BOARD.md`).
- **Gateway smoke tests trong `mvnw verify`:** Cần `frontend/dist` build sẵn (đã build từ code Wave 1 ở thư mục gitignore).

---

## 9. Ảnh hưởng module liên quan
- **`enterprise`, `profiles`, `simulation`:** Tất cả record mở rộng (`CompanyProfileContracts.Published/Owner/Experience/ExperienceMetadata`, `ApplicationTrackingContracts.Entry`, `ScenarioContracts.TaskOutline`) đều giữ constructor tương thích ngược, không phá bất kỳ caller/test hiện hữu nào.
- **ArchUnit (`LayerDependencyTest`):** `10/10` pass sạch nhờ tách `ExperienceTaskOutline` đồng hình trong `enterprise.dto` thay vì tạo phụ thuộc ngược vào `simulation.dto`.
- **`system/migration` (`MigrationPreflightService`):** Cập nhật hỗ trợ tới `V50`.

---

## 10. Đề xuất tiếp theo
1. **Coordinator:** Chuyển `TASK-03` cho DEV2 (`5bea377b-3036-4fb5-94e9-0e99b48c5218`) thực hiện cross-review độc lập trên nhánh `jobvibe_dev1_initialization`.
2. **DEV2 (`TASK-04`):** Có thể dùng ngay `GET/PUT/DELETE /v2/me/followed-companies`, `followerCount` + `enterpriseId` + rich `experiences` (`taskOutline[].translations.vi`) trên `/v2/public/company-profiles/{id}`, và 10 field job summary mới trên `/v2/me/applications`.
3. **Sau khi merge `TASK-03` + `TASK-04`:** Chạy kiểm thử end-to-end trên browser thật kiểm tra cả Follow Company, Company Profile, Applications card, Career Quizzes và Profile tabs.
