# BÁO CÁO BÀN GIAO TASK-31 (DEV1 — BACKEND)

## 1. Task ID & Trạng thái
- **Task ID:** `TASK-31` — *Wave 8 Gói B Round 5 — Backend: HR-Grade Holistic 4-Dimension CV↔JD Matcher + Visual Side-by-Side Highlights & Zero-Migration Certifications/Awards*
- **Trạng thái:** `READY_FOR_REVIEW` (Code backend & test đã triển khai, pass toàn bộ targeted backend suite + PG 17.10 integration test + Spotless + Check-NoSecrets; commit code tại `dbfd5c9` trên nhánh `jobvibe_dev1_initialization`).
- **Base commit merge:** `feature/wave8-pack-b-kanban-talent-discovery@d4b0918` (fast-forward `7f8c2d8..d4b0918`).
- **Code commit SHA:** `dbfd5c9` (`11 files changed, 1717 insertions(+), 174 deletions(-)`).
- **Flyway Migration:** **0 migration mới** (giữ nguyên bất biến `V1–V55`, xác thực 55 migrations trong PG 17.10).

## 2. Nội dung đã làm

### 2.1 Zero-Migration Candidate Profile Credentials (`identity`)
- Bổ sung contract `CandidateProfileContracts.Credential(title, issuer, year, kind, url)` với `PROFILE_CREDENTIALS_KIND = "PROFILE_CREDENTIALS"`, `ALLOWED_CREDENTIAL_KINDS` (`CERTIFICATION`, `AWARD`, `SCHOLARSHIP`, `HONOR`), `normalizeCredentialKind(...)` và `isSafeHttpUrlSyntax(...)`.
- Cập nhật `ParsedExtraSections` (3-arg canonical + 2-arg overload) và `splitExtraSections(json, raw)` để tách đồng thời `PROFILE_LINKS` và `PROFILE_CREDENTIALS` ra khỏi danh sách `extraSections` hiển thị thô và sanitize URL của từng credential.
- Mở rộng các record bất biến/tương thích ngược: `Edit` (18-arg + các overload 11/15/16/17-arg), `Details` (17-arg + overload 14/15/16-arg), `Published` (21-arg + overload 18/20-arg).
- Cập nhật `CandidateProfileDao`: project `parsedExtras.credentials()` trong `details(...)`, giữ nguyên `current.credentials()` khi `edit.credentials() == null`, cập nhật `serializeExtraSections(sections, links, credentials)` để dành 0/1/2 slot trong `candidate_profile.extra_sections` cho `PROFILE_LINKS` / `PROFILE_CREDENTIALS` nằm gọn trong giới hạn CHECK constraint `<= 6` của V37.
- Cập nhật `CandidateProfileServiceImpl`: bổ sung `validateCredentials` (`<= 10` mục, `title` 1–120 ký tự, `issuer <= 100`, `year <= 20`, `url` tùy chọn kiểm tra bằng `validateHttpUrl`), thực thi trần kết hợp V37 `maxSections = 6 - reservedSlots` (trả `422 DOMAIN_VALIDATION` nếu vượt quá 6/5/4 section tùy số bucket đang bật), cập nhật `sanitizedEdit` và `shared(...)` (`details.credentials()`).

### 2.2 HR-Grade Holistic 4-Dimension Matcher & Side-by-Side Highlights (`enterprise`)
- Mở rộng `EnterpriseTalentDiscoveryContracts`:
  - Thêm `CompareSnippet(String text, List<String> matchedTerms)`.
  - Cập nhật `ScoreBreakdown` lên 10-arg (`skillScore, skillMax, contextScore, contextMax, readinessScore, readinessMax, qualificationScore, qualificationMax, distinctionsScore, distinctionsMax`), giữ nguyên overload 6-arg để tương thích ngược.
  - Cập nhật `MatchSummary` lên 14-arg (bổ sung `niceToHaveMatched`, `standoutSignals`, `jdHighlights`, `cvHighlights`), giữ nguyên các overload 5/6/10-arg.
- Cập nhật `EnterpriseTalentDiscoveryDao`: mở rộng `OptInCandidateRow` (21-arg + overload 18/20-arg) mang theo `credentials` từ `parsedExtras.credentials()` & `parsedExtras.links()`; giữ nguyên ngắt dòng `\n` hợp lệ trong `extractCvText` (`<= 6000` ký tự) phục vụ trích xuất snippet so sánh.
- Cập nhật `EnterpriseTalentDiscoveryServiceImpl`: truyền `row.credentials()` vào `TalentDiscoveryMatcher.evaluateMatch(...)` (13-arg).
- Nâng cấp `TalentDiscoveryMatcher.evaluateMatch(...)` (giữ các overload 9/10/12-arg) thành mô hình đánh giá HR 4 trụ cột (`100` điểm, tổng các phần bằng đúng `matchPercent`):
  - **50đ:** Năng lực cốt lõi & Must-Have Skills (`skillScore / skillMax`).
  - **25đ:** Dự án / Kinh nghiệm thực tế / Nice-to-Have (`contextScore / contextMax`).
  - **15đ:** Học vấn / Chuyên ngành / GPA (hỗ trợ quy đổi `3.55/4.0`, `8.5/10` -> thang 4, đối chiếu ngưỡng GPA trong JD; `qualificationScore / qualificationMax`).
  - **10đ:** Chứng chỉ / Giải thưởng / Học bổng đã khử trùng (`distinctionsScore / distinctionsMax`), kết hợp `readinessScore = qualificationScore + distinctionsScore` cùng Readiness/Explore Badge.
  - `collectDistinctDistinctions` tách các mệnh đề theo `\s*[;|•]+\s*` để không bỏ sót giải thưởng nằm chung dòng CV với một chứng chỉ đã khai báo ở Profile (ví dụ dòng `"AWS Certified ...; 1st Prize Hackathon ..."`).
  - Sinh `niceToHaveMatched`, `standoutSignals`, `jdHighlights`, và `cvHighlights` được lọc PII qua `scrubPii` (che email, số điện thoại và địa chỉ đường).

### 2.3 Kiểm thử tự động
- Mở rộng `CandidateProfileCustomizationTest`, `EnterpriseTalentDiscoveryControllerTest`, `EnterpriseTalentDiscoveryServiceImplTest`, và `Wave8PackBTalentDiscoveryIntegrationTest` để kiểm chứng đủ 4 trụ cột `50/25/15/10`, quy đổi GPA `4.0` & `10.0`, nice-to-have, khử trùng chứng chỉ/giải thưởng, khử PII trong `cvHighlights`, và giới hạn kết hợp V37 `extra_sections`.

## 3. File thay đổi (11 files trong commit `dbfd5c9`)
- [CandidateProfileContracts.java](file:///C:/Users/huynh/.gemini/antigravity/worktrees/career-simulation-platform/jobvibe_dev1_initialization/backend/src/main/java/edu/hcmute/careersim/identity/dto/CandidateProfileContracts.java)
- [CandidateProfileDao.java](file:///C:/Users/huynh/.gemini/antigravity/worktrees/career-simulation-platform/jobvibe_dev1_initialization/backend/src/main/java/edu/hcmute/careersim/identity/dao/CandidateProfileDao.java)
- [CandidateProfileServiceImpl.java](file:///C:/Users/huynh/.gemini/antigravity/worktrees/career-simulation-platform/jobvibe_dev1_initialization/backend/src/main/java/edu/hcmute/careersim/identity/service/impl/CandidateProfileServiceImpl.java)
- [EnterpriseTalentDiscoveryContracts.java](file:///C:/Users/huynh/.gemini/antigravity/worktrees/career-simulation-platform/jobvibe_dev1_initialization/backend/src/main/java/edu/hcmute/careersim/enterprise/dto/EnterpriseTalentDiscoveryContracts.java)
- [EnterpriseTalentDiscoveryDao.java](file:///C:/Users/huynh/.gemini/antigravity/worktrees/career-simulation-platform/jobvibe_dev1_initialization/backend/src/main/java/edu/hcmute/careersim/enterprise/dao/EnterpriseTalentDiscoveryDao.java)
- [EnterpriseTalentDiscoveryServiceImpl.java](file:///C:/Users/huynh/.gemini/antigravity/worktrees/career-simulation-platform/jobvibe_dev1_initialization/backend/src/main/java/edu/hcmute/careersim/enterprise/service/impl/EnterpriseTalentDiscoveryServiceImpl.java)
- [TalentDiscoveryMatcher.java](file:///C:/Users/huynh/.gemini/antigravity/worktrees/career-simulation-platform/jobvibe_dev1_initialization/backend/src/main/java/edu/hcmute/careersim/enterprise/domain/TalentDiscoveryMatcher.java)
- [CandidateProfileCustomizationTest.java](file:///C:/Users/huynh/.gemini/antigravity/worktrees/career-simulation-platform/jobvibe_dev1_initialization/backend/src/test/java/edu/hcmute/careersim/identity/service/impl/CandidateProfileCustomizationTest.java)
- [EnterpriseTalentDiscoveryControllerTest.java](file:///C:/Users/huynh/.gemini/antigravity/worktrees/career-simulation-platform/jobvibe_dev1_initialization/backend/src/test/java/edu/hcmute/careersim/enterprise/controller/EnterpriseTalentDiscoveryControllerTest.java)
- [EnterpriseTalentDiscoveryServiceImplTest.java](file:///C:/Users/huynh/.gemini/antigravity/worktrees/career-simulation-platform/jobvibe_dev1_initialization/backend/src/test/java/edu/hcmute/careersim/enterprise/service/impl/EnterpriseTalentDiscoveryServiceImplTest.java)
- [Wave8PackBTalentDiscoveryIntegrationTest.java](file:///C:/Users/huynh/.gemini/antigravity/worktrees/career-simulation-platform/jobvibe_dev1_initialization/backend/src/test/java/edu/hcmute/careersim/system/migration/Wave8PackBTalentDiscoveryIntegrationTest.java)

## 4. AC đã đáp ứng
- **Zero Flyway migrations (`V1–V55` giữ nguyên):** Đạt (`MigrationInventoryTest` 1/1 PASS; `Wave8PackBTalentDiscoveryIntegrationTest` migrate thành công 55 migrations trên PostgreSQL `17.10`).
- **Profile `credentials` lưu an toàn trong `candidate_profile.extra_sections`:** Đạt (tối đa 10 credentials, validate URL http/https, ẩn khỏi `extraSections` public thô, tuân thủ V37 `<= 6` JSONB items với slot reservation động).
- **Holistic 4-dimension scoring (`50 / 25 / 15 / 10`) & tổng điểm khớp `matchPercent`:** Đạt (`EnterpriseTalentDiscoveryServiceImplTest` 8/8 PASS + `Wave8PackBTalentDiscoveryIntegrationTest` 1/1 PASS).
- **Hỗ trợ GPA thang `4.0` / `10.0`, nice-to-have, chứng chỉ/giải thưởng khử trùng & badge:** Đạt.
- **Side-by-side `jdHighlights` & `cvHighlights` đã lọc PII:** Đạt (`scrubPii` che email, SĐT, địa chỉ; kiểm chứng bởi unit test & controller/integration test).
- **Backward compatibility cho DTO/domain overloads & Layer Architecture:** Đạt (`LayerDependencyTest` 10/10 PASS; toàn bộ overload 6/10/12-arg được giữ nguyên).

## 5. Lệnh & bài test đã chạy
```powershell
.\scripts\Check-NoSecrets.ps1
cd backend
.\mvnw.cmd spotless:apply
.\mvnw.cmd -o spotless:check test "-Dtest=Wave8PackBTalentDiscoveryIntegrationTest,CandidateProfile*Test,EnterpriseTalentDiscovery*Test,JobRecommendation*Test,Wave2FollowAndProjectionsIntegrationTest,LayerDependencyTest,MigrationInventoryTest"
```

## 6. Kết quả & Evidence
- `.\scripts\Check-NoSecrets.ps1`: **PASS** (`Check-NoSecrets PASSED: zero real secrets or .env files found across 1410 files.`).
- `.\mvnw.cmd -o spotless:check`: **PASS** (`Spotless.Java is keeping 525 files clean -> BUILD SUCCESS`).
- Targeted Backend + PG17 Integration Suite: **PASS** — `Tests run: 33, Failures: 0, Errors: 0, Skipped: 0` (`BUILD SUCCESS`), gồm:
  - `EnterpriseTalentDiscoveryControllerTest`: `1/1` PASS
  - `EnterpriseTalentDiscoveryDaoCacheTest`: `1/1` PASS
  - `EnterpriseTalentDiscoveryServiceImplTest`: `8/8` PASS
  - `JobRecommendationControllerTest`: `1/1` PASS
  - `JobRecommendationEngineTest`: `3/3` PASS
  - `CandidateProfilePublicCvControllerTest`: `1/1` PASS
  - `CandidateProfileCustomizationTest`: `3/3` PASS
  - `MigrationInventoryTest`: `1/1` PASS
  - `Wave8PackBTalentDiscoveryIntegrationTest`: `1/1` PASS (PostgreSQL `17.10` + Tomcat embedded, 55 Flyway migrations)
  - `LayerDependencyTest`: `10/10` PASS (ArchUnit `10/10`)
  - `Wave2FollowAndProjectionsIntegrationTest`: PASS (nằm trong tổng `33/33` PASS)
- **Browser User-Test:** `NOT_RUN` — `TASK-31` thuần backend (`backend/**`), phần UI đang được DEV2 triển khai song song ở `TASK-32`; E2E trên browser thật cần chạy sau khi ghép `TASK-31` + `TASK-32`.

## 7. Phần chưa chạy (nếu có)
- Toàn bộ suite `.\mvnw.cmd verify` đầy đủ (`~545` unit tests + các Wave Integration Tests khác): `NOT_RUN` trong phạm vi targeted run của `TASK-31`.
- `frontend`: `npm run check` (`NOT_RUN` — ngoài phạm vi `TASK-31`, thuộc `TASK-32`).
- `docker compose config --quiet` & live Docker fullstack Browser E2E: `NOT_RUN`.

## 8. Known issues / Rủi ro
- Ràng buộc `V37` (`jsonb_array_length(extra_sections) <= 6`) yêu cầu dành `1` slot cho `PROFILE_LINKS` và `1` slot cho `PROFILE_CREDENTIALS` khi có dữ liệu; vì vậy số `extraSections` tùy chỉnh tối đa là `6` (không bật bucket nào), `5` (bật 1 trong 2), hoặc `4` (bật cả 2). Nếu FE (`TASK-32`) cho phép nhập vượt mức này, API trả `422 DOMAIN_VALIDATION` đúng như kỳ vọng — cần đồng bộ thông điệp/giới hạn ở FE hoặc tài liệu hóa khi user test.
- Các caller cũ dùng constructor 6-arg `ScoreBreakdown` có `qualificationScore = 0`, `distinctionsScore = 0` và `readinessMax = 25`; FE (`TASK-32`) cần đọc các field mới của 10-arg `ScoreBreakdown` & 14-arg `MatchSummary`.

## 9. Ảnh hưởng module liên quan
- `identity` (`CandidateProfileContracts`, `CandidateProfileDao`, `CandidateProfileServiceImpl`): mở rộng contract & persistence zero-migration trong `extra_sections`.
- `enterprise` (`EnterpriseTalentDiscoveryContracts`, `EnterpriseTalentDiscoveryDao`, `EnterpriseTalentDiscoveryServiceImpl`, `TalentDiscoveryMatcher`): nâng cấp chấm điểm HR 4 trụ cột & highlights.
- **Không ảnh hưởng:** `frontend/**` (0 file chạm), Flyway `V1–V55` (0 migration mới), `assessment`, `simulation`, `guidance`.

## 10. Đề xuất tiếp theo
1. Coordinator review `TASK-31` tại commit `dbfd5c9` và điều phối tích hợp với nhánh FE `TASK-32` của DEV2.
2. DEV2 kiểm tra đồng bộ giới hạn động `6 / 5 / 4` mục `extraSections` trên form Profile của `TASK-32` và consume đầy đủ 4 trụ cột `50/25/15/10`, `niceToHaveMatched`, `standoutSignals`, `jdHighlights`, `cvHighlights`.
3. Sau khi merge `TASK-31` + `TASK-32`, chạy `.\mvnw.cmd verify` + `npm run check` + Browser E2E thật cho cả luồng Student Credentials & HR Talent Discovery Compare drawer.
