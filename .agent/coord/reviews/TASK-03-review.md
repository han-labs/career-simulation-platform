# Cross-Review Report — TASK-03 (`jobvibe_dev1_initialization@1cd4865`)

## 1. Verdict & Metadata
- **Verdict:** **`PASS`** (0 `P0` Blockers, 0 `P1` Majors; 3 ghi chú `P2` không chặn nghiệm thu)
- **Task ID:** `TASK-03` (`TASK-03-backend-follow-company-projections.md`, Wave 2)
- **Author:** DEV1 (`b4db6a6c-7e11-4023-9db3-a55516af2c07`, branch `jobvibe_dev1_initialization`, commit `1cd4865`)
- **Reviewer:** DEV2 (`5bea377b-3036-4fb5-94e9-0e99b48c5218`, branch `dev2_initialization_ready`, đối chiếu cùng frontend `TASK-04@0c2f0bd`)
- **Diff Reviewed:** `c56afc5..1cd4865` (22 files changed, `+1744 / -72`) đối chiếu với `.agent/coord/BOARD.md`, `.agent/coord/tasks/TASK-03-backend-follow-company-projections.md`, `1cd4865:.agent/coord/handoffs/TASK-03-dev1.md` và mã nguồn frontend `0c2f0bd`.

---

## 2. Scope, Ownership & Architecture Compliance

| Check | Result | Evidence |
|---|---|---|
| File ownership (`frontend/**` & `V1–V49` nguyên vẹn) | **PASS** | `git diff --name-only c56afc5..1cd4865 -- backend/src/main/resources/db/migration/ frontend/` chỉ trả duy nhất `backend/src/main/resources/db/migration/V50__company_follows_and_enriched_companies.sql`. |
| Kiến trúc phân lớp & ArchUnit `LayerDependencyTest` | **PASS** | `CompanyFollowController -> CompanyFollowService -> CompanyFollowServiceImpl -> CompanyFollowDao`; `CompanyProfileContracts.ExperienceTaskOutline` giữ ranh giới `enterprise` độc lập với `simulation`, map 1-1 tại `profiles/CompanyExperienceProjection.java:18-63`. |
| Flyway ceiling & test upgrades | **PASS** | `MigrationPreflightService.java:40-43` và `AgentExperienceUpgradeTest.java` cập nhật mốc V50; các constructor cũ trên DTO đều được giữ tương thích ngược. |

---

## 3. Contract & Frontend (`TASK-04@0c2f0bd`) Cross-Verification

| Contract / Feature | Result | Verification Details |
|---|---|---|
| `GET/PUT/DELETE /v2/me/followed-companies` & `CompanyFollowContracts.FollowedCompany` | **PASS** | `CompanyFollowController.java:16-42`, `CompanyFollowDao.java:14-168`: trả đủ 10 trường JSON (`enterpriseId`, `name`, `industry`, `companySize`, `location`, `website`, `logo`, `companyLogoUrl`, `openJobCount`, `followedAt`), header `Cache-Control: no-store`, xếp `created_at DESC, e.id DESC`; khớp 100% với `CandidateProfilePage.jsx` (`FollowedCompanies`) & `profileApi.js`. |
| `Published.followerCount`, `enterpriseId` & `Owner.followerCount` | **PASS** | `CompanyProfileContracts.java:38-100`, `CompanyProfileDao.java:175-190`, `CompanyProfileServiceImpl.java:86-103`: đếm trực tiếp từ `student_company_follow`, giữ constructor tương thích ngược, khớp 100% với `CompanyProfilePage.jsx` (`PublicCompanyProfilePage`). |
| `CompanyProfileContracts.Experience` + `ExperienceMetadata` + `ExperienceTaskOutline` | **PASS** | `CompanyProfileContracts.java:102-177`, `CompanyExperienceProjection.java:18-63`: đủ `experienceLevel`, `workMode`, `location`, `salaryMin`, `salaryMax`, `salaryCurrency`, `salaryNegotiable`, `applicationDeadline`, `experienceMode`, merged `skills`, `enterpriseId`, `enterpriseName`, và `taskOutline[].translations` — khớp 100% với `normalizeJobCardItem` & `JobListingCard.jsx`. |
| `ApplicationTrackingContracts.Entry` (10 field mới) | **PASS** | `ApplicationTrackingContracts.java:15-59`, `ApplicationTrackingDao.java:53-95`: giữ 9-arg constructor, bổ sung đủ `slug`, `enterpriseId`, `companyLogoUrl`, `location`, `workMode`, `salaryMin`, `salaryMax`, `salaryCurrency`, `salaryNegotiable`, `experienceMode` không ảnh hưởng pagination `e.id < :before ORDER BY e.id DESC`; khớp 100% với `Applications.jsx`. |
| `V50__company_follows_and_enriched_companies.sql` | **PASS** | Idempotent (`CREATE TABLE IF NOT EXISTS`, `CREATE INDEX IF NOT EXISTS`, `ON CONFLICT (enterprise_id) DO UPDATE`), làm giàu đủ 6 công ty seed có `CASE` bảo vệ mọi custom HR edit (kể cả `website` không blank), và sửa `"in TP. Hồ Chí Minh"` → `"in Ho Chi Minh City"` trên `datacom-software-development` trong cặp `DISABLE/ENABLE TRIGGER guard_scenario_version`. |
| Wave 1 P2 Polish (`ScenarioReadDao`, `TaskOutline.translations`, `find(slug)`) | **PASS** | `ScenarioReadDao.java:159-182` chuẩn hóa đối xứng cả 7 biến thể HCM; `ScenarioDao.publicTaskTranslations` (`671-696`) chỉ whitelist `title` và `workplaceContext` (loại bỏ `instructions`, `modelAnswer`, `rubric`); `ScenarioAuthoringServiceImpl.find(slug)` (`563-565`) gọi thẳng `dao.findPublishedSummaryBySlug(slug)` loại bỏ truy vấn thừa. |

---

## 4. Security & Privacy Verification

- **Auth / RBAC / CSRF trên `/v2/me/followed-companies`:**
  - `SecurityConfig` yêu cầu xác thực với `/v2/me/**`; `CompanyFollowController` gọi `actors.student(p)` và `CompanyFollowServiceImpl` (`423, 429`) khóa chặt `ActorAccess.requireRole(..., "STUDENT")` → Guest nhận `401`, `ENTERPRISE`/`ADMIN` nhận `403 FORBIDDEN`.
  - Test `CompanyFollowControllerWebTest.java:58-151` xác nhận từ chối thiếu CSRF (`403`), enterprise không tồn tại/chưa verified trả `404`, vượt cap 100 trả `422`.
  - Lưu ý nhỏ: `CompanyFollowDao.followVerified` (`148-159`) ràng buộc cả `e.verification_status = 'VERIFIED' AND e.publishing_status = 'ENABLED'`.
- **Không rò rỉ dữ liệu riêng tư trên Public Candidate Profile:**
  - Đối chiếu trực tiếp `CandidateProfileServiceImpl.java:94-126` và `Wave2FollowAndProjectionsIntegrationTest.java:379-420`: `GET /v2/public/candidate-profiles/{key}` hoàn toàn không đọc/trả `student_company_follow` hay `candidate_saved_scenario`.
- **Non-disclosure trên `TaskOutline.translations`:**
  - `ScenarioDao.java:671-696` lọc trắng từng locale JSON node, chỉ nhận kiểu textual cho `"title"` và `"workplaceContext"`, được assert âm bản trên raw JSON của cả `/v2/public/company-profiles/{id}` và `/v2/scenarios/{slug}` trong `Wave2FollowAndProjectionsIntegrationTest.java:184, 214`.

---

## 5. Findings by Severity

Không có lỗi **`P0` (Blocker)** hay **`P1` (Major)**. Các quan sát **`P2`** không chặn merge:

1. **[`P2`] `CompanyFollowDao.followedCount` đếm cả enterprise đã bị tắt publishing sau khi follow (`CompanyFollowDao.java:137-144`)**
   - **Chi tiết:** `list(student)` lọc `e.verification_status = 'VERIFIED' AND e.publishing_status = 'ENABLED'`, trong khi `followedCount(student)` đếm toàn bộ `SELECT count(*) FROM public.student_company_follow WHERE student_id=?` (hơi khác `ScenarioDao.savedCount` vốn join kiểm tra `AVAILABLE`).
   - **Tác động:** Nhẹ; chỉ ảnh hưởng nếu tài khoản đạt đúng mốc 100 công ty và có công ty trong số đó bị admin tạm ẩn (người dùng vẫn gọi `DELETE` bỏ theo dõi bình thường theo ID nếu cần, nhưng UI tab Following sẽ không hiện công ty bị ẩn để bấm Unfollow). Có thể đồng bộ điều kiện `JOIN enterprise` ở một đợt polish sau.

2. **[`P2`] `ApplicationTrackingContracts.Entry.companyLogoUrl` chưa fallback về `/media/logo` khi công ty dùng logo upload nội bộ (`ApplicationTrackingDao.java:58`)**
   - **Chi tiết:** `SELECT ... v.company_logo_url` lấy đúng CDN URL trên `scenario_version`, nên sẽ là `null` nếu doanh nghiệp upload logo riêng vào `company_profile.logo_id`.
   - **Tác động:** Đã được DEV1 ghi nhận minh bạch tại Known Issues (`TASK-03-dev1.md:140`). Frontend `Applications.jsx` đã có `entry.enterpriseId` kèm fallback `CompanyAvatar` chữ viết tắt; có thể bổ sung fallback endpoint logo nội bộ ở vòng sau nếu muốn đồng nhất với `FollowedCompany`.

3. **[`P2`] Tên miền `.example.vn` trong `V50` cho 4 công ty VN seed mới (`V50:53-77`)**
   - **Chi tiết:** 4 website `vietcloud.example.vn`, `finpulse.example.vn`, `novaai.example.vn`, `hanriver.example.vn` dùng chuẩn domain ví dụ an toàn cho dữ liệu demo (tránh trỏ nhầm tới tên miền thật ngoài đời); chỉ là ghi chú nhận diện dữ liệu seed.

---

## 6. Verification Scope & Honest Limitations

- **Verified directly by DEV2 (Static Diff, SQL, Test & Contract Audit on `1cd4865`):**
  - Kiểm tra đầy đủ 22 files trong `git diff c56afc5..1cd4865`, đọc trọn `V50`, controller/service/DAO/contracts, `CandidateProfileServiceImpl`, `CompanyFollowServiceTest`, `CompanyFollowControllerWebTest`, và `Wave2FollowAndProjectionsIntegrationTest`.
- **Delegated / Not re-executed locally by DEV2 (`NOT_RUN` trên `dev2_initialization_ready`):**
  - `cd backend; .\mvnw.cmd verify` và kiểm thử HTTP/PG17 trên `1cd4865` không chạy lại trực tiếp trên worktree của DEV2 để giữ cô lập nhánh tuyệt đối (kết quả `651 tests PASS / 0 fail / 7 skipped`, ArchUnit `10/10`, Spotless `450` files clean dựa trên báo cáo của DEV1 & kiểm tra mã nguồn test).
  - Browser E2E ghép thực tế giữa `frontend@0c2f0bd` (`TASK-04`) và `backend@1cd4865` (`TASK-03`) đang ở trạng thái **`NOT_VERIFIED` cho tới bước tích hợp hợp nhất** của Coordinator.

---

## 7. Recommendation

Khuyến nghị Coordinator **`PASS` & tích hợp `TASK-03@1cd4865`** cùng `TASK-04@0c2f0bd` lên nhánh tích hợp, sau đó chạy smoke + Browser E2E end-to-end cho các luồng phụ thuộc chéo (`PUT/DELETE/GET /v2/me/followed-companies`, `followerCount` trên `/companies/:id`, thẻ việc làm đầy đủ trên Company Profile, và metadata/links trên `/dashboard?tab=applications`).
