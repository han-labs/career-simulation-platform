# Handoff Report — TASK-36 (DEV1 Backend Pre-Defense Bugfix Sprint)

## 1. Task ID & Trạng thái
- **Task ID:** `TASK-36` (Pre-Defense Production Bugfix Sprint — Backend `backend/**`)
- **Nhánh:** `jobvibe_dev1_initialization` (từ `origin/main@e0562ba`)
- **Code Commit:** `0ee6ff1`
- **Trạng thái:** `REVIEW_READY` (đã hoàn thiện 3 nhóm sửa lỗi + unit/contract/ArchUnit tests + Spotless + secret scan; riêng integration test Testcontainers PostgreSQL và full `mvnw verify` chưa chạy do Docker Desktop daemon không hoạt động ở môi trường local)

## 2. Nội dung đã làm
1. **P1 — Đồng bộ tên công việc theo quy tắc `COALESCE(NULLIF(BTRIM(v.target_role), ''), v.title)`:**
   - Chuẩn hóa truy vấn SQL ưu tiên `target_role` (fallback sang `title` khi `target_role` rỗng/`NULL`) tại `ApplicationEvaluationDao`, `ApplicationTrackingDao`, `EnrollmentDao`, `RecruitmentDao` (bao gồm khớp `v2.target_role` lẫn `v2.title` để resolve `scenarioSlug` cho thông báo mời từ Talent Discovery), `ScenarioAnalyticsDao` (`FILTERED` CTE + `programs`), `EnterpriseTalentDiscoveryDao`, `RecommendationEvidenceDao` và `StudentEvidenceTools`.
   - Cập nhật `CompletionServiceImpl` (dùng `targetRole` fallback `title` khi sinh `certificate_snapshot.scenarioTitle` và `resume_snippet_text`) và `CompletionDao.read` (JOIN `scenario_version` để chuẩn hóa `scenarioTitle` khi đọc dữ liệu hoàn thành cũ/mới phục vụ `ProfileActivityProjection.completedExperiences`).
   - Bảo toàn nguyên trạng schema/Flyway (`V1–V55` không chỉnh sửa), giữ riêng cột `target_role` trong các DTO/projection có chọn `target_role`, và giữ nguyên `translations`.
2. **P2 — Xóa header phản hồi rỗng (`"Constructive Feedback:"` / `"HR Feedback:"`) khi HR không nhập feedback:**
   - Cập nhật `EnterpriseEmailServiceImpl.renderVariables`: bỏ chuỗi filler `"Thank you for completing the JobVibe application workflow."` khi `feedback` rỗng; xóa sạch dòng `"Constructive Feedback:"` / `"HR Feedback:"` / `"Feedback:"` + `{{feedback}}` (cả dạng 1 dòng lẫn 2 dòng), gom `\n{3,}` thành `\n\n`, và giữ nguyên toàn bộ header + nội dung khi HR có nhập feedback.
   - Bổ sung null-safe `.strip()` tại `ApplicationEvaluationServiceImpl` (`saveFeedback`, `decideSingleInternal`) mà không nới lỏng `@NotBlank` validation ở controller.
3. **P2 — Tối ưu độ chính xác `TalentDiscoveryMatcher` (và đồng bộ tách bullet `ApplicationEvaluationAiAdapter`):**
   - **Chống đội điểm khi 0 kỹ năng khớp:** Khi `!required.isEmpty()` và `matchedRequired == 0 && niceToHaveMatched == 0`, giới hạn `matchPercent <= 28` với `capDimensionsToBudget` (largest-remainder scaling giữ đúng bất biến tổng 4 breakdown == `matchPercent`). Yêu cầu `matchedRequired >= 1` (khi `!required.isEmpty()`) mới được xếp `GOOD_FIT` hoặc `STRONG_MATCH`; 0 required skill luôn ở tier `EXPLORING`.
   - **Word boundary & loại nhiễu URL/địa danh:** Mask các URL/tên miền (`https://...`, `www....`, `*.com/org/io/dev/vn/...`) và kiểm tra biên từ chặt trong `containsWholeTerm` / `resolveSurfaceMatch` / `extractAtsTokensRaw` để `"Git"` không khớp `"github.com"` và `"CI"`/`"Chi"` không khớp `"Ho Chi Minh City"`; bổ sung stopwords địa danh/boilerplate CV tiếng Anh & Việt và lọc `lexicalMatchedTerms` highlight chỉ giữ `HIGHLIGHTABLE_LEXICAL_TERMS`.
   - **Khử trùng lặp sub-token & cắt snippet sạch biên từ:** Thêm `deduplicateSubTokenTerms` để `"Spring Boot"` không sinh thêm pill `"Spring"` / `"Boot"` và `"REST API"` không sinh thêm `"REST"` / `"API"`; sửa regex `LEADING_LIST_MARKER` ở `splitRawLines` (`TalentDiscoveryMatcher` và `ApplicationEvaluationAiAdapter`) để không cắt nhầm `"3rd/4th-year"` thành `"rd/4th-year"` hay `".NET"` thành `"NET"`, đồng thời thêm `snapToStartBoundary` cho đoạn trích dài > 220 ký tự.

## 3. File thay đổi
- **Production code (`14` file trong `backend/src/main/java`):**
  - `backend/src/main/java/edu/hcmute/careersim/simulation/dao/ApplicationEvaluationDao.java`
  - `backend/src/main/java/edu/hcmute/careersim/simulation/dao/ApplicationTrackingDao.java`
  - `backend/src/main/java/edu/hcmute/careersim/simulation/dao/EnrollmentDao.java`
  - `backend/src/main/java/edu/hcmute/careersim/simulation/dao/RecruitmentDao.java`
  - `backend/src/main/java/edu/hcmute/careersim/simulation/dao/ScenarioAnalyticsDao.java`
  - `backend/src/main/java/edu/hcmute/careersim/simulation/dao/CompletionDao.java`
  - `backend/src/main/java/edu/hcmute/careersim/simulation/service/impl/CompletionServiceImpl.java`
  - `backend/src/main/java/edu/hcmute/careersim/simulation/service/impl/ApplicationEvaluationServiceImpl.java`
  - `backend/src/main/java/edu/hcmute/careersim/simulation/adapter/ApplicationEvaluationAiAdapter.java`
  - `backend/src/main/java/edu/hcmute/careersim/enterprise/dao/EnterpriseTalentDiscoveryDao.java`
  - `backend/src/main/java/edu/hcmute/careersim/enterprise/domain/TalentDiscoveryMatcher.java`
  - `backend/src/main/java/edu/hcmute/careersim/enterprise/service/impl/EnterpriseEmailServiceImpl.java`
  - `backend/src/main/java/edu/hcmute/careersim/guidance/recommendation/dao/RecommendationEvidenceDao.java`
  - `backend/src/main/java/edu/hcmute/careersim/guidance/agent/service/StudentEvidenceTools.java`
- **Test code mới (`5` file trong `backend/src/test/java`):**
  - `backend/src/test/java/edu/hcmute/careersim/enterprise/domain/TalentDiscoveryMatcherTest.java`
  - `backend/src/test/java/edu/hcmute/careersim/enterprise/service/impl/EnterpriseEmailServiceImplTest.java`
  - `backend/src/test/java/edu/hcmute/careersim/simulation/service/impl/CompletionTitlePrecedenceTest.java`
  - `backend/src/test/java/edu/hcmute/careersim/simulation/dao/DaoSqlTargetRoleAndCompletionDaoTest.java`
  - `backend/src/test/java/edu/hcmute/careersim/system/migration/Task36PreDefenseFixesIntegrationTest.java`

## 4. AC đã đáp ứng
- Chuẩn hóa `COALESCE(NULLIF(BTRIM(v.target_role), ''), v.title)` xuyên suốt các DAO/service được giao (`PASS` theo code review + unit/contract test cho `CompletionServiceImpl`, `CompletionDao`, `StudentEvidenceTools`; SQL trên PostgreSQL thật được phủ sẵn bởi `Task36PreDefenseFixesIntegrationTest` — `NOT_RUN` cục bộ do thiếu Docker daemon).
- Loại bỏ header `"Constructive Feedback:"` / `"HR Feedback:"` lơ lửng và khoảng trắng dư thừa khi feedback rỗng, giữ nguyên nội dung khi có feedback (`PASS` theo `EnterpriseEmailServiceImplTest`).
- Cap 0-skill `<= 28%`, yêu cầu `matchedRequired >= 1` cho `GOOD_FIT` / `STRONG_MATCH`, word-boundary URL/location (`Git` vs `github.com`, `CI`/`Chi` vs `Ho Chi Minh City`), khử trùng lặp sub-token (`Spring Boot`, `REST API`), cắt snippet đúng biên từ (`3rd/4th-year`, `.NET`) (`PASS` theo `TalentDiscoveryMatcherTest` + toàn bộ `EnterpriseTalentDiscoveryServiceImplTest`).

## 5. Lệnh & bài test đã chạy
Chạy lần cuối sau khi hoàn tất chỉnh sửa code & test (`backend`):
```powershell
.\mvnw.cmd -o spotless:apply
.\mvnw.cmd -o spotless:check
.\mvnw.cmd -o test -Dtest="DaoSqlTargetRoleAndCompletionDaoTest,TalentDiscoveryMatcherTest,EnterpriseEmailServiceImplTest,CompletionTitlePrecedenceTest,EnterpriseTalentDiscoveryServiceImplTest,EnterpriseTalentDiscoveryControllerTest,EnterpriseTalentDiscoveryDaoCacheTest,EnterpriseEmailControllerTest,EnterpriseEmailSenderAndCipherTest,ApplicationEvaluationServiceImplTest,ApplicationEvaluationControllerTest,ApplicationEvaluationAiAdapterTest,RecruitmentServiceInboxTest,RecruitmentControllerWebTest,ScenarioAnalyticsControllerTest,SimulationWorkflowTest,EnrollmentServiceCompanyMetadataTest,EnrollmentServiceIntegrityTest,ProfileActivityProjectionTest,JobRecommendationEngineTest,JobRecommendationControllerTest,SynCoachToolboxTest,MigrationInventoryTest,LayerDependencyTest"
.\scripts\Check-NoSecrets.ps1
```
Ngoài ra đã kiểm tra tình trạng Docker bằng `docker info --format '{{.ServerVersion}}'`.

## 6. Kết quả & Evidence
- `spotless:apply` / `spotless:check`: **PASS** (`531 files clean`, `0 needs changes to be clean`).
- Targeted unit/contract/architecture suite (`24` test classes): **PASS** (`Tests run: 98, Failures: 0, Errors: 0, Skipped: 0`), cụ thể:
  - Mới thêm: `TalentDiscoveryMatcherTest` (`5/5`), `EnterpriseEmailServiceImplTest` (`2/2`), `CompletionTitlePrecedenceTest` (`1/1`), `DaoSqlTargetRoleAndCompletionDaoTest` (`2/2`).
  - Hiện có liên quan: `EnterpriseTalentDiscoveryServiceImplTest` (`8/8`), `EnterpriseTalentDiscoveryControllerTest` (`1/1`), `EnterpriseTalentDiscoveryDaoCacheTest` (`1/1`), `EnterpriseEmailControllerTest` (`2/2`), `EnterpriseEmailSenderAndCipherTest` (`4/4`), `ApplicationEvaluationServiceImplTest` (`5/5`), `ApplicationEvaluationControllerTest` (`5/5`), `ApplicationEvaluationAiAdapterTest` (`11/11`), `RecruitmentServiceInboxTest` (`3/3`), `RecruitmentControllerWebTest` (`1/1`), `ScenarioAnalyticsControllerTest` (`4/4`), `SimulationWorkflowTest` (`17/17`), `EnrollmentServiceCompanyMetadataTest` (`2/2`), `EnrollmentServiceIntegrityTest` (`4/4`), `ProfileActivityProjectionTest` (`1/1`), `JobRecommendationEngineTest` (`3/3`), `JobRecommendationControllerTest` (`1/1`), `SynCoachToolboxTest` (`4/4`), `MigrationInventoryTest` (`1/1`), `LayerDependencyTest` (`10/10`).
- `.\scripts\Check-NoSecrets.ps1`: **PASS** (`zero real secrets or .env files found across 1423 files`).
- Browser user-test: **NOT_RUN** (task backend-only; không chỉnh sửa `frontend/**` hay chạy live stack trên trình duyệt).

## 7. Phần chưa chạy
- `Task36PreDefenseFixesIntegrationTest`, `Wave8PackBTalentDiscoveryIntegrationTest`, `CorePackageAIntegrationTest` và full `.\mvnw.cmd verify`: **NOT_RUN / BLOCKED** ở máy local vì Docker Desktop daemon chưa bật (`open //./pipe/dockerDesktopLinuxEngine: The system cannot find the file specified`).
- `frontend` checks & Browser E2E: **NOT_RUN** (ngoài phạm vi `TASK-36` backend).

## 8. Known issues / Rủi ro
- Rủi ro thấp về runtime SQL chỉ nằm ở phần chưa chạy Testcontainers PG thật tại local; toàn bộ cột `v.target_role`, `v.title` đã được đối chiếu đúng schema Flyway và kiểm tra qua `DaoSqlTargetRoleAndCompletionDaoTest` + `MigrationInventoryTest`.
- Khi `TalentDiscoveryMatcher` áp dụng rule cap `<= 28%` cho 0-skill và chặn `GOOD_FIT`/`STRONG_MATCH` nếu 0 required skill, thứ tự xếp hạng một số hồ sơ trái ngành có nhiều chứng chỉ/GPA cao sẽ tụt xuống đúng nhóm `EXPLORING` (đúng kỳ vọng nghiệp vụ).

## 9. Ảnh hưởng module liên quan
- Không đổi API response schema/contract, không thêm/sửa Flyway migration (`V1–V55` giữ nguyên), `LayerDependencyTest` (`10/10`) xác nhận không vi phạm phụ thuộc kiến trúc giữa các domain package.
- Các luồng frontend hiển thị Application Tracking, Notifications, Recruitment Inbox, Experience History, Profile Activity, HR Talent Discovery & AI Coach (`Jobi`) sẽ nhận trực tiếp giá trị `title` ưu tiên `targetRole` và email/nhận xét sạch header từ backend.

## 10. Đề xuất tiếp theo
- Bật Docker Desktop (hoặc chạy trên CI runner có Docker) để thực thi:
  - `.\mvnw.cmd test -Dtest="Task36PreDefenseFixesIntegrationTest,Wave8PackBTalentDiscoveryIntegrationTest"`
  - `.\mvnw.cmd verify`
- Kiểm thử E2E trên UI: gửi quyết định reject/invite để trống feedback (kiểm tra email/notification không còn `"Constructive Feedback:"` / `"HR Feedback:"`), mở Compare CV vs JD cho CV có `"github.com"`, `"Ho Chi Minh City"`, `"3rd/4th-year"`, `"Spring Boot"` / `"REST API"`, và đối chiếu tên job đồng nhất theo `targetRole`.
