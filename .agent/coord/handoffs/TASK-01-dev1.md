# Handoff Report — TASK-01 (Backend Catalog Search/Filter API & V49 VN IT Recruitment Data Enrichment)

## 1. Task ID & Trạng thái
- **Task ID:** `TASK-01`
- **Owner:** DEV1 (`Hydrogen XHigh`, branch `jobvibe_dev1_initialization`, conversation `b4db6a6c-7e11-4023-9db3-a55516af2c07`)
- **Reviewer:** DEV2 (`5bea377b-3036-4fb5-94e9-0e99b48c5218`)
- **Coordinator:** Neon High (`65251c69-3dfe-424e-b594-41455585e437`)
- **Trạng thái:** **`SELF_TESTED` / Ready for Cross-Review (`CROSS_REVIEW`)**
- **Phạm vi tuân thủ:** Chỉ chỉnh sửa `backend/**` và `.agent/coord/handoffs/TASK-01-dev1.md`; hoàn toàn không chạm `frontend/**` (chỉ chạy `npm ci && npm run build` để sinh `frontend/dist/` bị `.gitignore` cho bài test gateway smoke của backend) và không sửa bất kỳ file Flyway `V1`–`V48` nào.

---

## 2. Nội dung đã làm

### 2.1 Mở rộng Catalog Search/Filter/Sort & Pagination (`GET /v2/scenarios?paged=true`)
- **`ScenarioContracts.CatalogQuery` & `CatalogPage`:**
  - Thêm `String location`, `Boolean hasExplore`, `Integer maxMinutes` vào `CatalogQuery`, đồng thời giữ đủ 3 constructor tương thích ngược (6/7/10 tham số) cho các caller hiện hữu.
  - Thêm `long totalCount` vào `CatalogPage(List<Summary> items, String nextCursor, long totalCount)`, giữ constructor 2 tham số tương thích ngược (`items == null ? 0L : items.size()`).
- **`VersionedCatalogController` & `ScenarioAuthoringServiceImpl`:**
  - `GET /v2/scenarios?paged=true` nhận thêm `@RequestParam(required = false)`: `location`, `hasExplore`, `maxMinutes`; giữ overload `search(...)` 7 tham số và 10 tham số tương thích ngược cho unit test/internal callers.
  - `ScenarioAuthoringServiceImpl.find(slug)` tái sử dụng `ScenarioDao.publicSummary(Summary base, Version version)` thay cho khối dựng `Summary` lặp lại, đồng thời điền đầy đủ `taskOutline` (chỉ field công khai, không lộ `instructions`/`modelAnswer`/`rubric`) và danh sách `skills` gộp sạch (`skills_json` + skill công khai ở task) cho cả `/v2/scenarios` (paged/unpaged) và `/v2/scenarios/{slug}`.
- **`ScenarioReadDao.search(CatalogQuery)`:**
  - **Chuẩn hóa validation sang `ApiException(ErrorCode.BAD_REQUEST, "Invalid catalogue query.")` (HTTP 400):** `maxMinutes < 1 || maxMinutes > 1440`, `location.length() > 120`, `text.length() > 200`, `track`/`experienceLevel > 60`, `workMode`/`experienceMode`/`difficulty`/`sort` ngoài allowlist, hoặc cursor không khớp query (`400 BAD_REQUEST`).
  - **Lọc `location`:** `"remote"` (case-insensitive) khớp `v.work_mode = 'REMOTE' OR strpos(lower(COALESCE(v.location,'')),'remote')>0`; các địa điểm khác dùng chuẩn hóa dấu tiếng Việt + bỏ dấu chấm (`Normalizer` NFD/`đ→d` phía Java kết hợp `translate(lower(...), ...)` trên PostgreSQL — không cần extension `unaccent`), hỗ trợ thêm alias phổ biến `hcm` / `hcmc` / `tp hcm` / `tphcm` → `ho chi minh`.
  - **Lọc `hasExplore` & `maxMinutes`:** `hasExplore=true` lọc `COALESCE(v.experience_mode,'EXPLORATION')<>'CV_ONLY'`; `hasExplore=false` lọc `v.experience_mode='CV_ONLY'`; `maxMinutes` lọc `COALESCE(v.experience_mode,'EXPLORATION')<>'CV_ONLY' AND v.estimated_minutes<=?`.
  - **Mở rộng `q`:** khớp không phân biệt hoa/thường & dấu tiếng Việt trên `v.title`, `v.target_role`, `v.career_track`, `v.summary`, `e.name`, `v.location`, `v.skills_json::text`, và các field con tường minh của `v.translations->'vi'` (`title`, `targetRole`, `summary`, `careerTrack`, `location`) — không khớp vào tên JSON key như `targetRole`.
  - **Sort `SALARY_DESC` + Cursor Pagination + `totalCount`:**
    - Quy đổi lương tháng sang `bigint` VND (`USD * 25000`, `negotiable` hoặc cả `salary_min`/`salary_max` đều `NULL` → `(-1)::bigint` xuống cuối), tie-break `s.id DESC`, hỗ trợ keyset cursor `CAST(? AS bigint)`.
    - Thực thi `SELECT count(*) ...` với đúng `WHERE` predicate (chưa áp cursor/`LIMIT`) để trả `totalCount` chính xác trên mọi trang.
    - Băm thêm `location` (lowercased), `hasExplore`, `maxMinutes` vào `fingerprint` cursor để từ chối cursor lệch filter (`400 BAD_REQUEST`).

### 2.2 Flyway Migration `V49__enrich_vn_it_recruitment_catalog.sql` (Append-only & Idempotent)
- **Tôn chỉ an toàn:** V1–V48 nguyên vẹn 100%. Cập nhật `scenario_version` của 9 scenario sẵn có bằng cách tắt/bật cục bộ `guard_scenario_version` trong khối `DO` để bảo toàn tuyệt đối `scenario.id`, `slug`, `scenario_version.id`, `simulation_task`, `task_deliverable_definition`, `task_learning_policy`, `scenario_learning_policy`, ảnh/logo hiện có và dữ liệu `simulation_enrollment`.
- **Phần A — Làm giàu 2 doanh nghiệp cũ & 9 scenario sẵn có theo `slug`:**
  - Cập nhật `enterprise` / `company_profile` cho `Hewlett Packard Enterprise` và `Datacom` bằng điều kiện không ghi đè nội dung đã chỉnh tay (`ON CONFLICT DO NOTHING` / `COALESCE`).
  - Làm mới 9 scenario (`hpe-software-engineering`, `datacom-service-desk`, `datacom-introduction-to-cloud`, `datacom-partnering-with-ai`, `hpe-presales`, `hpe-digital-sales`, `datacom-automation-ai-accelerator`, `datacom-cyber-security-operations`, `datacom-software-development`) thành tin tuyển dụng IT chuẩn thị trường Việt Nam: thời lượng Explore 60–120 phút, `experience_mode='RECRUITMENT'`, lương VND/USD/Thỏa thuận, địa điểm (`TP. Hồ Chí Minh`, `Hà Nội`, `Đà Nẵng`), `work_mode`, `experience_level`, `application_deadline` (`2027-02`..`2027-04`), `skills_json`, JD có cấu trúc song ngữ EN (`job_description`) & VI (`translations.vi`), và **loại bỏ hoàn toàn** `"Forage"` / `"job simulation"` khỏi toàn bộ trường công khai.
- **Phần B — Seed idempotent 4 công ty công nghệ Việt Nam & 6 job IT mới (nếu `slug` chưa tồn tại):**
  - 4 doanh nghiệp tổng hợp (`company_profile` + để `company_logo_url` `NULL` tránh link ảnh hỏng): **VietCloud Systems**, **FinPulse Tech Vietnam**, **NovaAI Labs**, **HanRiver Digital**.
  - 4 job `RECRUITMENT` (mỗi job gồm 2 `simulation_task` với `task_learning_policy`, `task_deliverable_definition`, `scenario_learning_policy` chèn qua vòng đời `DRAFT → PUBLISHED` + 1 `task_deliverable_definition` mỗi task):
    1. `vietcloud-frontend-react-engineer` (TP. Hồ Chí Minh, `HYBRID`, Junior, 18M–28M VND, 90m)
    2. `novaai-ml-engineer-intern` (Hà Nội, `HYBRID`, Intern, 8M–12M VND, 60m)
    3. `hanriver-qa-automation-engineer` (Đà Nẵng, `REMOTE`, Junior, $1,000–$1,600 USD, 90m)
    4. `finpulse-data-bi-analyst` (TP. Hồ Chí Minh, `ONSITE`, Fresher, 15M–23M VND, 60m)
  - 2 job `CV_ONLY`:
    5. `vietcloud-senior-devops-engineer` (TP. Hồ Chí Minh, `REMOTE`, Senior, $2,200–$3,400 USD)
    6. `finpulse-product-manager-fintech` (Hà Nội, `HYBRID`, Mid-level, Negotiable)
  - Đồng bộ lại `setval` cho các PostgreSQL sequence liên quan cuối migration.

### 2.3 Sửa lỗi phát hiện trong quá trình nâng cấp & tích hợp thực tế
- **`CompletionDao.complete(long enrollment, Instant now)`:** Khi chạy end-to-end với `CV_ONLY` trên PostgreSQL thật, `EnrollmentServiceImpl.enroll` hoàn tất ngay `simulation_enrollment` trước khi `started_at` được gán, vi phạm check constraint `ck_simulation_enrollment_dates` (`status = 'ENROLLED' OR started_at IS NOT NULL`). Đã sửa SQL thành `SET status='COMPLETED', started_at=COALESCE(started_at,?), completed_at=?, row_version=row_version+1`.
- **`MigrationPreflightService` & `AgentExperienceUpgradeTest`:** Cập nhật tập Core schema version được reviewed import adapter hỗ trợ lên `V20–V49` (theo đúng lịch sử các PR thêm migration trước đó) và cập nhật kỳ vọng số migration của `AgentExperienceUpgradeTest` (`5 → 6`, `"48" → "49"`).

---

## 3. File thay đổi

| Loại | Đường dẫn | Tóm tắt thay đổi |
|---|---|---|
| Modified | `backend/src/main/java/edu/hcmute/careersim/simulation/dto/ScenarioContracts.java` | Mở rộng `CatalogQuery` (+`location`, `hasExplore`, `maxMinutes`), `CatalogPage` (+`totalCount`) & constructor tương thích |
| Modified | `backend/src/main/java/edu/hcmute/careersim/catalog/controller/VersionedCatalogController.java` | Thêm query param `location`, `hasExplore`, `maxMinutes` trên `/v2/scenarios?paged=true` + overload tương thích |
| Modified | `backend/src/main/java/edu/hcmute/careersim/simulation/dao/ScenarioReadDao.java` | Lọc `location`, `hasExplore`, `maxMinutes`, mở rộng `q`, sort `SALARY_DESC`, `totalCount`, fingerprint cursor & validation `400 BAD_REQUEST` |
| Modified | `backend/src/main/java/edu/hcmute/careersim/simulation/dao/ScenarioDao.java` | Trích xuất `publicSummary(...)` trả `taskOutline` + `skills` gộp sạch, không lộ trường khóa |
| Modified | `backend/src/main/java/edu/hcmute/careersim/simulation/service/impl/ScenarioAuthoringServiceImpl.java` | Truyền tham số filter mới ở `search(...)` và dùng `dao.publicSummary(...)` ở `find(slug)` |
| Modified | `backend/src/main/java/edu/hcmute/careersim/simulation/dao/CompletionDao.java` | Gán `started_at = COALESCE(started_at, ?)` trong `complete(...)` để `CV_ONLY` hoàn tất hợp lệ với `ck_simulation_enrollment_dates` |
| Modified | `backend/src/main/java/edu/hcmute/careersim/system/migration/MigrationPreflightService.java` | Bổ sung `"49"` vào danh sách Core schema version hợp lệ (`V20–V49`) |
| Added | `backend/src/main/resources/db/migration/V49__enrich_vn_it_recruitment_catalog.sql` | Migration append-only làm giàu 9 scenario cũ + seed 4 công ty & 6 IT job mới |
| Modified | `backend/src/test/java/edu/hcmute/careersim/catalog/controller/VersionedCatalogControllerTest.java` | Thêm unit test kiểm tra forward `location`, `hasExplore`, `maxMinutes`, `SALARY_DESC`, `totalCount` |
| Added | `backend/src/test/java/edu/hcmute/careersim/catalog/controller/VersionedCatalogControllerWebTest.java` | `@WebMvcTest` kiểm tra HTTP binding tham số mới, serialize `totalCount`, và mapping HTTP 400 `BAD_REQUEST` |
| Modified | `backend/src/test/java/edu/hcmute/careersim/guidance/agent/AgentExperienceUpgradeTest.java` | Cập nhật đếm migration `agent_experience` (`6`, `"49"`) |
| Added | `backend/src/test/java/edu/hcmute/careersim/system/migration/VnItRecruitmentCatalogV49IntegrationTest.java` | Testcontainers PG17 integration test toàn bộ API catalog, `SALARY_DESC` cursor, 400 validation, chi tiết/công ty công khai, hoàn tất E2E 6 job mới, và nâng cấp V48→V49 bảo toàn dữ liệu |
| Added | `.agent/coord/handoffs/TASK-01-dev1.md` | Báo cáo bàn giao chính thức này |

---

## 4. AC đã đáp ứng

| AC trong `TASK-01-backend-catalog-seed.md` | Trạng thái | Bằng chứng |
|---|---|---|
| `GET /v2/scenarios?paged=true` hỗ trợ `location`, `hasExplore`, `maxMinutes`, `sort=SALARY_DESC`, `q` mở rộng, trả đúng `totalCount` | **PASS** | `VersionedCatalogControllerTest`, `VersionedCatalogControllerWebTest`, `VnItRecruitmentCatalogV49IntegrationTest` (`3/3` PASS) & kiểm tra HTTP trực tiếp |
| Input không hợp lệ (`maxMinutes <= 0`, `maxMinutes > 1440`, `sort` sai, cursor lệch query, `location > 120`) trả `400 BAD_REQUEST` | **PASS** | `VnItRecruitmentCatalogV49IntegrationTest` & 5 HTTP request âm tính thực tế đều trả HTTP `400` với `code: "BAD_REQUEST"` |
| `V49__enrich_vn_it_recruitment_catalog.sql` append-only (`V1–V48` nguyên vẹn), chạy sạch trên DB mới và nâng cấp an toàn trên DB V48 không làm hỏng enrollment/task/trigger | **PASS** | `upgradingFromV48ToV49PreservesEnrollmentsCustomScenariosAndCompanyEdits` (`1` migration → rerun idempotent `0` migrations → `flyway.validate()` pass) + 100% V1–V48 unchanged |
| Toàn bộ 9 scenario cũ giữ `slug`/task/deliverable/policy, có metadata VN IT + JD EN/VI + 0 `"Forage"` / `"job simulation"` leak | **PASS** | Assert mọi item ở `VnItRecruitmentCatalogV49IntegrationTest` + `psql` query `forage_or_sim_leaks = 0` |
| Cả 6 job mới (`4 RECRUITMENT` + `2 CV_ONLY`) hiển thị ở `/v2/scenarios`, mở sạch ở `/v2/scenarios/{slug}`, và có thể enroll/submit/complete E2E | **PASS** | `newRecruitmentAndCvOnlyJobsCompleteEndToEndWithoutErrors` PASS (enroll + nộp cả 2 task → `COMPLETED` cho 4 job; enroll → `COMPLETED` ngay cho 2 `CV_ONLY`) + `/api/v2/public/company-profiles/{id}` HTTP 200 |
| Full backend gate `cd backend; .\mvnw.cmd verify` xanh (0 fail/error) | **PASS** | `Tests run: 642, Failures: 0, Errors: 0, Skipped: 7` → `BUILD SUCCESS` (có Spotless check & JaCoCo) |
| Kiểm chứng runtime thực tế với PostgreSQL + HTTP API trực tiếp cho đủ các truy vấn mẫu trong AC | **PASS** | Boot JAR + PostgreSQL 17 container cô lập (`task01-pg-live`, port `15432`/`18099`), kiểm tra đủ tất cả query yêu cầu + SQL state |
| Viết báo cáo bàn giao `.agent/coord/handoffs/TASK-01-dev1.md` | **PASS** | Hoàn tất |

---

## 5. Lệnh & bài test đã chạy

1. `cd frontend ; npm ci ; npm run build` — build `frontend/dist/` (bị gitignore) để 2 test gateway smoke của backend chạy được.
2. `cd backend ; .\mvnw.cmd spotless:apply verify` — chạy format Spotless Java, compile, toàn bộ unit/web/integration/ArchUnit tests (642 test cases trên PG17 Testcontainers + Nginx Testcontainers + H2), Spotless check và JaCoCo report.
3. `$env:JWT_SIGNING_KEY = "..."; docker compose config --quiet` — xác nhận cấu hình `docker-compose.yml` hợp lệ (khi có biến bắt buộc `JWT_SIGNING_KEY`; khi không truyền `.env` trên worktree sạch, Compose báo thiếu `JWT_SIGNING_KEY` với exit code 15 như thiết kế).
4. **Live HTTP + PostgreSQL runtime verification (cô lập, không đụng `careersimfresh`):** khởi chạy container `pgvector/pgvector:0.8.2-pg17` (`task01-pg-live`, `127.0.0.1:15432`) và `java -jar backend\target\career-simulation-platform-0.1.0-SNAPSHOT.jar` (`127.0.0.1:18099`, `SPRING_PROFILES_ACTIVE=local`, `CORE_V2_ENABLED=true`, `AGENT_PLATFORM_ENABLED=true`, `JWT_ALLOW_EPHEMERAL_KEY=true`, `AI_PROVIDER=disabled`), sau đó gọi API HTTP và `psql`, cuối cùng dừng process & `docker rm -f task01-pg-live`.

---

## 6. Kết quả & Evidence

### 6.1 Kết quả `cd backend ; .\mvnw.cmd spotless:apply verify`
- **Tổng hợp:** `Tests run: 642, Failures: 0, Errors: 0, Skipped: 7`, `BUILD SUCCESS` (`06:44 min`, Spotless check clean trên `442` file Java, ArchUnit `LayerDependencyTest` `10/10` PASS, `VnItRecruitmentCatalogV49IntegrationTest` `3/3` PASS).
- **7 test skipped (điều kiện môi trường external AI key / local quiz bootstrap không bật trong Maven test mặc định):**
  - `LocalCareerQuizBootstrapTest`: `2` skipped
  - `GeminiSynGuidanceLiveTest`: `2` skipped
  - `OpenAiSynGuidanceLiveTest`: `1` skipped
  - `GeminiEmbeddingProviderTest`: `1` skipped
  - `StudentAgentIntegrationTest`: `1` skipped

### 6.2 Live HTTP API & PostgreSQL Runtime Evidence (trên `career-simulation-platform-0.1.0-SNAPSHOT.jar` + `pgvector/pgvector:0.8.2-pg17`)
- `GET /api/health` → `200 OK`: `{"success":true,"data":{"service":"career-simulation-platform-backend","aiMode":"optional-with-required-fallback","status":"UP"}}`
- `GET /api/v2/scenarios` (non-paged, default limit=20) → `arrayCount = 15` (9 job cũ đã được làm giàu + 6 job mới, mỗi item đủ `metadata`, `taskOutline`, `skills`).
- `GET /api/v2/scenarios?paged=true&limit=20` → `totalCount=15, returned=15`.
- `GET /api/v2/scenarios?paged=true&location=Ho%20Chi%20Minh&limit=20` → `totalCount=8, returned=8`.
- `GET /api/v2/scenarios?paged=true&location=Remote&limit=20` → `totalCount=3, returned=3` (`datacom-automation-ai-accelerator`, `hanriver-qa-automation-engineer`, `vietcloud-senior-devops-engineer`).
- `GET /api/v2/scenarios?paged=true&hasExplore=true&limit=20` → `totalCount=13, returned=13`.
- `GET /api/v2/scenarios?paged=true&hasExplore=false&limit=20` → `totalCount=2, returned=2` (`vietcloud-senior-devops-engineer`, `finpulse-product-manager-fintech`).
- `GET /api/v2/scenarios?paged=true&maxMinutes=90&limit=20` → `totalCount=9, returned=9`.
- `GET /api/v2/scenarios?paged=true&sort=SALARY_DESC&limit=20` → `totalCount=15`, thứ tự đầu → cuối:
  1. `vietcloud-senior-devops-engineer` (`2200–3400 USD` = `85M VND`)
  2. `hpe-presales` (`1600–2600 USD` = `65M VND`)
  3. `datacom-automation-ai-accelerator` (`1500–2400 USD` = `60M VND`)
  4. `hanriver-qa-automation-engineer` (`1000–1600 USD` = `40M VND`, id 12)
  5. `datacom-cyber-security-operations` (`1000–1600 USD` = `40M VND`, id 8)
  6..13. `hpe-software-engineering` (`20M–32M VND`) → ... → `novaai-ml-engineer-intern` (`8M–12M VND`)
  14–15. `finpulse-product-manager-fintech` & `hpe-digital-sales` (`negotiable=true`, cuối danh sách).
- Cursor pagination (`sort=SALARY_DESC&limit=8` → `nextCursor` → trang 2): `p1.total=15, p1.count=8, p2.total=15, p2.count=7, overlap=0`.
- `GET /api/v2/scenarios?paged=true&q=React&limit=20` → `totalCount=1` (`vietcloud-frontend-react-engineer`).
- `GET /api/v2/scenarios?paged=true&q=VietCloud&limit=20` → `totalCount=2` (`vietcloud-frontend-react-engineer`, `vietcloud-senior-devops-engineer`).
- Detail endpoints:
  - `GET /api/v2/scenarios/vietcloud-frontend-react-engineer` → `200 OK` (`bytes=5457`), `tasks=2`, `skills=7`, đủ `jobDescription` (EN) & `translations.vi.jobDescription` (VI).
  - `GET /api/v2/scenarios/vietcloud-senior-devops-engineer` → `200 OK`, `mode=CV_ONLY`, `workMode=REMOTE`, `tasks=0`, `skills=6`, đủ JD EN/VI.
  - `GET /api/v2/scenarios/hpe-software-engineering` → `200 OK`, `tasks=4`, `skills=15`, giữ nguyên logo & tasks, đủ JD EN/VI.
- 5 HTTP request âm tính đều trả `HTTP 400` với `"code":"BAD_REQUEST"`:
  - `maxMinutes=0`, `maxMinutes=1441`, `sort=INVALID`, `location` dài 121 ký tự (`Invalid catalogue query.`), và `cursor` của `SALARY_DESC` gửi sang `sort=TITLE_ASC` (`Cursor does not match this catalogue query.`).
- PostgreSQL `psql` verification trên `task01-pg-live`:
  - `flyway_schema_history` bản mới nhất: version `49` (`enrich vn it recruitment catalog`, `success=t`).
  - `scenario` / `scenario_version`: `total_scenarios=15, published=15` (`RECRUITMENT=13, CV_ONLY=2`).
  - Mỗi job `RECRUITMENT` có `2..4` task & `2..4` deliverables; 2 job `CV_ONLY` có `0` task.
  - Kiểm tra leak wording: `forage_or_sim_leaks = 0`.

### 6.3 Browser UI User-Test
- **Trạng thái:** `NOT_APPLICABLE` trong `TASK-01` (vì `TASK-01` chỉ sửa backend & DB migration, tuyệt đối không sửa `frontend/**` để giữ zero-overlap với DEV2). UI trên trình duyệt sẽ được kiểm thử sau khi tích hợp nhánh frontend `TASK-02` của DEV2.

---

## 7. Phần chưa chạy (nếu có)
- **7 live-key/local-only skipped tests trong `mvnw verify`:** `LocalCareerQuizBootstrapTest` (2), `GeminiSynGuidanceLiveTest` (2), `OpenAiSynGuidanceLiveTest` (1), `GeminiEmbeddingProviderTest` (1), `StudentAgentIntegrationTest` (1) — `SKIPPED` vì không đặt API key ngoài trong bộ test mặc định.
- **Tác động trực tiếp lên volume `careersimfresh` đang chạy:** `NOT_RUN` theo đúng ràng buộc cấm động/xóa volume `careersimfresh`; thay vào đó đã kiểm chứng qua kịch bản nâng cấp `V48 → V49` hoàn chỉnh (có sẵn enrollment đang dở, company profile sửa tay, và custom HR scenario) trong `VnItRecruitmentCatalogV49IntegrationTest`.
- **Browser UI end-to-end (Landing Page / IT Jobs / Job Detail với code UI mới):** `NOT_RUN` ở nhánh DEV1 (thuộc `TASK-02` của DEV2).

---

## 8. Known issues / Rủi ro
- **`docker compose config --quiet` trên worktree sạch:** Lệnh `docker compose config --quiet` thoát với code `15` nếu không có `.env` / `JWT_SIGNING_KEY` trong môi trường (vì `docker-compose.yml` dùng `${JWT_SIGNING_KEY:?...}`). Cần chạy kèm `.env` hoặc thiết lập `JWT_SIGNING_KEY` khi test compose.
- **Xây dựng `frontend/dist` cục bộ khi chạy `mvnw verify`:** Hai bài test gateway smoke (`CorePackageAIntegrationTest.realGatewayNoAiWorkflowAndIsolatedBackupRestore` và `AgentPlatformIntegrationTest.realProductionGatewayKbBuilderAssignmentAndIsolatedBackupRestore`) yêu cầu `frontend/dist/index.html` phải tồn tại sẵn trước khi chạy `mvnw verify`. Ai chạy `mvnw verify` trên worktree mới cần chạy `cd frontend; npm ci; npm run build` trước (đã có `npm ci` + `npm run build` sinh thư mục gitignore).
- **HTTP param type mismatch (`maxMinutes=abc`) vs domain range (`maxMinutes=0`):** Spring `MethodArgumentTypeMismatchException` vẫn đi qua `GlobalExceptionHandler.invalidParameter` hiện hành (HTTP 422), trong khi các giá trị sai phạm vi nghiệp vụ (`<=0`, `>1440`, `sort` sai, `location > 120`, cursor sai) từ `ScenarioReadDao` trả về thống nhất HTTP `400 BAD_REQUEST`.
- **Logo các công ty mới (`VietCloud Systems`, `FinPulse Tech Vietnam`, `NovaAI Labs`, `HanRiver Digital`):** Cố tình đặt `company_logo_url = NULL` như spec `TASK-01` để DEV2 render badge monogram theo tên công ty, tránh lỗi broken image URL.

---

## 9. Ảnh hưởng module liên quan
- **Frontend (`TASK-02` / DEV2):** Nhánh DEV2 có thể gọi ngay các query param mới (`location`, `hasExplore`, `maxMinutes`, `sort=SALARY_DESC`, `q`) và đọc `data.totalCount`, `metadata.skills`, `metadata.translations.vi.jobDescription`, `taskOutline` chuẩn hóa từ `/api/v2/scenarios` và `/api/v2/scenarios/{slug}`. Lưu ý 4 công ty mới có `companyLogoUrl = null`.
- **Reviewed Import / Schema Guard (`system/migration`):** `MigrationPreflightService` đã nâng ngưỡng hỗ trợ lên `V49` để toàn bộ adapter hệ thống tiếp tục tương thích.
- **CV-only Enrollment Completion (`simulation/dao/CompletionDao`):** Sửa lỗi tiềm ẩn ở mọi luồng hoàn tất ngay không qua `start()` (không ảnh hưởng các enrollment đã có `started_at`).

---

## 10. Đề xuất tiếp theo
1. **Coordinator:** Review & cho phép DEV2 (`5bea377b-3036-4fb5-94e9-0e99b48c5218`) cross-review `TASK-01` trên nhánh `jobvibe_dev1_initialization`.
2. **DEV2:** Lưu ý trường hợp `companyLogoUrl == null` cho 4 công ty Việt Nam mới khi render Company Avatar monogram ở Landing Page, IT Jobs, Job Detail & Enterprise Profile; kiểm thử trực tiếp với payload thực từ `V49`.
3. **Sau khi merge `TASK-01` + `TASK-02`:** Coordinator hoặc bước tích hợp chạy kiểm thử browser end-to-end đầy đủ trên Docker stack/dev server chạy cả backend `V49` lẫn frontend mới.
