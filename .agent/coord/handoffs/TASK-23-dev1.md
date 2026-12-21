# TASK-23 (DEV1 — Backend) Handoff Report

## 1. Task ID & Trạng thái
- **Task:** `TASK-23` — Wave 8 Gói B (`#C`: Opt-in 2-Mode Talent Discovery API + Invite + Public CV Inline Preview)
- **Branch:** `jobvibe_dev1_initialization` (synced from `feature/wave8-pack-b-kanban-talent-discovery@9b08dd1`)
- **Code Commit SHA:** `4b1e0d3` (`12 files changed`, strictly within `backend/**`, `0` Flyway migrations)
- **Trạng thái:** `DONE (Unit / MockMvc Controller / ArchUnit / Spotless / PG17 Integration Verified — Ready for Review)`

---

## 2. Nội dung đã làm

### 1. Public CV Inline Preview (`CandidateProfileController`)
- Cập nhật `GET /v2/public/candidate-profiles/{key}/cvs/{id}` nhận `@RequestParam(defaultValue = "false") boolean inline` và gọi `ProfileFileResponse.of(profiles.sharedAsset(key, "cv", CoreValues.id(id)), inline)`.
- Khi `inline=true` (và file PDF hợp lệ), server trả `Content-Disposition: inline` + `Content-Type: application/pdf` + `X-Content-Type-Options: nosniff`; mặc định `inline=false` vẫn giữ nguyên hành vi tải attachment như cũ.

### 2. Opt-in 2-Mode Talent Discovery (`enterprise` package — `0` DB Migration)
- **Phân tầng sạch ArchUnit (`LayerDependencyTest` 10/10 PASS):**
  - `EnterpriseTalentDiscoveryController` (`@RequestMapping("/v2/enterprise/talent-discovery")`, `@ConditionalOnProperty("app.core-v2-enabled")`) → `EnterpriseTalentDiscoveryService` → `EnterpriseTalentDiscoveryServiceImpl` → `EnterpriseTalentDiscoveryDao` & `ProfileActivityAccess` (`..identity.access..` — giữ nguyên luật không import `..simulation..` hay `..assessment..` trong `..enterprise..`, đồng thời dùng cùng nguồn 3-Gate `SubstantiveSubmissionPolicy` với Public Profile `/profiles/:key`).
- **Endpoint 1 — `GET /v2/enterprise/talent-discovery`:**
  - Chỉ cho phép `ENTERPRISE` đang `ACTIVE` membership qua `EnterpriseAccess` (`401` unauthenticated, `403` non-enterprise/inactive).
  - Query SQL nghiêm ngặt: `app_users u JOIN student_profiles sp ... JOIN candidate_profile cp ... WHERE u.role = 'STUDENT' AND u.status = 'ACTIVE' AND cp.public_key IS NOT NULL`; load batch CV (`removed_at IS NULL AND is_visible = true`) qua `ANY(?::bigint[])`; tuyệt đối **không** select/trả `email`, `phone`, `contact_email`, CV ẩn hoặc `studentId`.
  - Tuân thủ tuyệt đối `cp.show_activity` (ẩn `practicedSkills` & `completedExperienceCount` khi `false`, kể cả khỏi `q`/`skill`/`availableSkills`) và `cp.show_quizzes` (ẩn `completedQuizTypes` khi `false`).
  - Hỗ trợ **Mode 1 Free Browse** (`q` hỗ trợ bỏ dấu tiếng Việt, `skill` synonym-aware, `educationLevel`, `hasCv`, `hasPracticedSkills`, `sort`: `relevance | match_desc | practiced_desc | recent | name_asc`, `page >= 0`, `size` bounded `1..30`) và **Mode 2 JD Match** (`scenarioId` thuộc enterprise sở hữu → `TalentDiscoveryMatcher` tính điểm deterministic `0..100`, `fitTier`, `matchedSkills`, `missingSkills`, `reasons`; chặn scenario của enterprise khác bằng `403 FORBIDDEN`).
- **Endpoint 2 — `POST /v2/enterprise/talent-discovery/{publicKey}/invite`:**
  - Kiểm tra `ENTERPRISE` active, `scenarioId` thuộc sở hữu enterprise và đang mở (`availability_status = 'AVAILABLE'` & `version.status = 'PUBLISHED'`, nếu chưa mở trả `409 CONFLICT`), target `public_key` đang active (`404 NOT_FOUND` nếu private/revoked/không tồn tại).
  - Ghi lời mời `APPLICATION_INVITE` vào bảng thật `public.candidate_notification` (V52, đồng bộ `/v2/me/notifications` Notification Bell + `RecruitmentDao` Employer Responses Inbox với `scenario_slug` fallback), chặn spam trùng trong 7 ngày với `409 CONFLICT`, ghi `AuditWriter` với metadata chuẩn an toàn (`status`, `purpose`, `reason`), và trả `InviteResponse` không lộ PII ứng viên.

### 3. Bổ sung tương thích Inbox (`RecruitmentDao.unifiedInboxNotifications`)
- Bổ sung `COALESCE(s.slug, ...)` đối chiếu theo `(n.enterprise_id, lower(btrim(n.job_title)))` khi `n.enrollment_id IS NULL` để lời mời từ Talent Discovery hiển thị sẵn `scenarioSlug` trong Student Employer Responses Inbox.

---

## 3. File thay đổi
Tổng **12 files** strictly trong `backend/**` (`0` file `frontend/**`, `0` Flyway migration mới):

- `backend/src/main/java/edu/hcmute/careersim/identity/controller/CandidateProfileController.java`
- `backend/src/main/java/edu/hcmute/careersim/simulation/dao/RecruitmentDao.java`
- `backend/src/main/java/edu/hcmute/careersim/enterprise/dto/EnterpriseTalentDiscoveryContracts.java` *(mới)*
- `backend/src/main/java/edu/hcmute/careersim/enterprise/domain/TalentDiscoveryMatcher.java` *(mới)*
- `backend/src/main/java/edu/hcmute/careersim/enterprise/dao/EnterpriseTalentDiscoveryDao.java` *(mới)*
- `backend/src/main/java/edu/hcmute/careersim/enterprise/service/EnterpriseTalentDiscoveryService.java` *(mới)*
- `backend/src/main/java/edu/hcmute/careersim/enterprise/service/impl/EnterpriseTalentDiscoveryServiceImpl.java` *(mới)*
- `backend/src/main/java/edu/hcmute/careersim/enterprise/controller/EnterpriseTalentDiscoveryController.java` *(mới)*
- `backend/src/test/java/edu/hcmute/careersim/enterprise/service/impl/EnterpriseTalentDiscoveryServiceImplTest.java` *(mới)*
- `backend/src/test/java/edu/hcmute/careersim/enterprise/controller/EnterpriseTalentDiscoveryControllerTest.java` *(mới)*
- `backend/src/test/java/edu/hcmute/careersim/identity/controller/CandidateProfilePublicCvControllerTest.java` *(mới)*
- `backend/src/test/java/edu/hcmute/careersim/system/migration/Wave8PackBTalentDiscoveryIntegrationTest.java` *(mới — PG17 Testcontainers)*

---

## 4. AC đã đáp ứng
- `GET /v2/public/candidate-profiles/{key}/cvs/{id}?inline=true` trả `Content-Disposition: inline` + `application/pdf`; mặc định `false` giữ attachment download.
- `GET /v2/enterprise/talent-discovery`: strictly opt-in (`public_key IS NOT NULL`), active student (`u.status = 'ACTIVE'`), ZERO private PII, tôn trọng `show_activity`/`show_quizzes`, đủ 2 mode (Free Browse + Deterministic JD Match), chặn scenario ngoại lai (`403`).
- `POST /v2/enterprise/talent-discovery/{publicKey}/invite`: kiểm tra ownership & open/published job (`403`/`409`), chặn private target (`404`), gửi in-app `APPLICATION_INVITE` vào `candidate_notification`, chống spam 7 ngày (`409`), không lộ PII.
- PG17 real end-to-end test (`Wave8PackBTalentDiscoveryIntegrationTest`) + ArchUnit `LayerDependencyTest` pass hoàn toàn.

---

## 5. Lệnh & bài test đã chạy
1. **Targeted TASK-23 + TASK-21 + ArchUnit + PG17 Integration Suite (`task-5583`):**
   `cd backend; .\mvnw.cmd -o spotless:apply spotless:check test "-Dtest=EnterpriseTalentDiscoveryServiceImplTest,EnterpriseTalentDiscoveryControllerTest,CandidateProfilePublicCvControllerTest,RecruitmentServiceInboxTest,MigrationInventoryTest,LayerDependencyTest,Wave8PackBTalentDiscoveryIntegrationTest,AgentUsageDashboardTest"`
2. **Full Non-Docker Regression + Spotless Check (`task-5593` phần 1):**
   `cd backend; .\mvnw.cmd -o spotless:check test "-Dtest=!*IntegrationTest,!*UpgradeTest,!*CvInlineTest,!AgentUsageDashboardTest,!AuthenticationContractTest,!AgentExperienceUpgradeTest,!CareerSimulationApplicationTests,!LocalCareerQuizBootstrapTest"`
3. **Public Profile & Recruitment Regression PG17 ITs (`task-5593` phần 2):**
   `cd backend; .\mvnw.cmd -o test "-Dtest=Wave2FollowAndProjectionsIntegrationTest,Wave4RecruitmentV4IntegrationTest"`
4. **Secret Hygiene Scan:**
   `.\scripts\Check-NoSecrets.ps1`

---

## 6. Kết quả & evidence (gồm browser user-test)
- **Targeted + PG17 Suite (`task-5583`):** `30 run, 0 failures, 0 errors, 0 skipped` (`BUILD SUCCESS`; gồm `Wave8PackBTalentDiscoveryIntegrationTest` `1/1`, `AgentUsageDashboardTest` `10/10`, `LayerDependencyTest` `10/10`, `EnterpriseTalentDiscoveryControllerTest` `1/1`, `EnterpriseTalentDiscoveryServiceImplTest` `3/3`, `CandidateProfilePublicCvControllerTest` `1/1`, `RecruitmentServiceInboxTest` `3/3`, `MigrationInventoryTest` `1/1`, `spotless:check` giữ `522` files sạch).
- **Full Non-Docker Regression (`task-5593` phần 1):** `542 run, 0 failures, 0 errors, 4 skipped` (`BUILD SUCCESS`; `4` skipped là live-API tests thiếu API key: `GeminiEmbeddingProviderTest` 1, `GeminiSynGuidanceLiveTest` 2, `OpenAiSynGuidanceLiveTest` 1).
- **Wave 2 + Wave 4 PG17 ITs (`task-5593` phần 2):** `6 run, 0 failures, 0 errors, 0 skipped` (`Wave2FollowAndProjectionsIntegrationTest` `3/3` + `Wave4RecruitmentV4IntegrationTest` `3/3`).
- **Check-NoSecrets:** `PASS` — zero real secrets or `.env` files across `1365` files.
- **Browser User-Test:** `NOT_RUN` (frontend `TASK-24` thuộc phạm vi song song của DEV2; sẽ chạy full-stack Playwright/browser QA sau khi merge hai nhánh).

---

## 7. Phần chưa chạy (nếu có)
- Một số PG17 `*IntegrationTest` / `*UpgradeTest` của các wave khác không chỉnh sửa trực tiếp (`Wave5*`, `Wave6*`, `Wave7*`, `CorePackageA*`, `SecurityCoreUpgrade*`) chưa chạy toàn bộ trong lượt này (đã chạy đầy đủ `Wave8PackBTalentDiscoveryIntegrationTest`, `AgentUsageDashboardTest`, `Wave2FollowAndProjectionsIntegrationTest`, `Wave4RecruitmentV4IntegrationTest`, cùng toàn bộ `542` unit/controller/ArchUnit tests).
- Full-stack frontend + backend E2E (`TASK-23` + `TASK-24`) chờ ghép PR `feature/wave8-pack-b-kanban-talent-discovery`.

---

## 8. Known issues / rủi ro (Ghi chú phản biện Schema)
- **Chuẩn hóa bảng & cột theo schema thật `V1–V55` (0 migration):**
  - Spec `TASK-23` ghi nháp `user_notification` (`type`, `action_url`, `metadata_json`), `u.active = true`, và `scenario_version.skills`. Trên DB thật `V1–V55`, các thực thể chuẩn là **`public.candidate_notification`** (`kind = 'APPLICATION_INVITE'`, `enterprise_id`, `enrollment_id = NULL`, `company_name`, `job_title`), **`u.status = 'ACTIVE'`**, và **`scenario_version.skills_json`**. Code đã dùng chính xác schema thật nên `GET /v2/me/notifications` và `GET /v2/me/recruitment/invitations` hiển thị đồng bộ ngay lập tức.
  - Anti-spam deduplicate 7 ngày đối chiếu theo `(student_id, enterprise_id, kind = 'APPLICATION_INVITE', lower(btrim(job_title)) = lower(btrim(scenarioTitle)))` trong `candidate_notification`. Nếu HR sửa tiêu đề `scenario_version.title` sau khi đã gửi invite, lần lọc/chống spam sẽ bám theo tiêu đề mới (giới hạn tự nhiên do không có cột `scenario_id` trên `candidate_notification` khi giữ `V1–V55` frozen).

---

## 9. Ảnh hưởng module liên quan
- `TASK-24` (Frontend / DEV2): sử dụng trực tiếp `GET /v2/public/candidate-profiles/{key}/cvs/{id}?inline=true`, `GET /v2/enterprise/talent-discovery` (Free Browse + JD Match), và `POST /v2/enterprise/talent-discovery/{publicKey}/invite` (`200`, `403`, `404`, `409`).
- Tương thích ngược 100% cho `CandidateProfileController`, `/v2/me/notifications`, và `RecruitmentInbox`.

---

## 10. Đề xuất tiếp theo
1. DEV2 / Coordinator (`65251c69-3dfe-424e-b594-41455585e437`) cross-review `TASK-23` (`jobvibe_dev1_initialization@4b1e0d3` + handoff commit), ghép với `TASK-24` lên `feature/wave8-pack-b-kanban-talent-discovery` để chạy CI & user-test full-stack trước khi mở PR vào `main`.
