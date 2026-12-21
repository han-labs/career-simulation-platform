# TASK-23 (DEV1 — Backend) Handoff Report

## 1. Task ID & Trạng thái
- **Task:** `TASK-23` — Wave 8 Gói B (`#C`: Opt-in 2-Mode Talent Discovery API + Invite + Public CV Inline Preview)
- **Branch:** `jobvibe_dev1_initialization` (synced from `feature/wave8-pack-b-kanban-talent-discovery@9b08dd1`)
- **Code Commit SHAs:** `4b1e0d3` (initial `TASK-23`) + `bc1348c` (review fixes `P1-1` & `P3-1` — `13` files total, strictly within `backend/**`, `0` Flyway migrations)
- **Trạng thái:** `DONE (P1-1 & P3-1 Fixed — Unit / MockMvc Controller / ArchUnit / Spotless / PG17 Integration Re-Verified — Ready for Re-Review)`

---

## 2. Nội dung đã làm

### 1. Public CV Inline Preview (`CandidateProfileController` & `SecurityConfig`)
- Cập nhật `GET /v2/public/candidate-profiles/{key}/cvs/{id}` nhận `@RequestParam(defaultValue = "false") boolean inline` và gọi `ProfileFileResponse.of(profiles.sharedAsset(key, "cv", CoreValues.id(id)), inline)`.
- Khi `inline=true` (và file PDF hợp lệ), server trả `Content-Disposition: inline` + `Content-Type: application/pdf` + `X-Content-Type-Options: nosniff`; mặc định `inline=false` vẫn giữ nguyên hành vi tải attachment như cũ.
- **Fix `P1-1` (`SecurityConfig.java`):** Bổ sung `inlineCvPreviewMatcher()` (`PathPatternRequestMatcher.withDefaults()`, `HttpMethod.GET` khớp đúng 4 route xem trước CV `?inline=true`: `/v2/public/candidate-profiles/*/cvs/*`, `/v2/me/cvs/*/download`, `/v2/enterprise/applications/*/cv`, `/v2/enterprise/submissions/*/cv`) kèm `DelegatingRequestMatcherHeaderWriter` / `NegatedRequestMatcher` để chỉ khi `inline=true` trên 4 route CV mới trả `X-Frame-Options: SAMEORIGIN` + `Content-Security-Policy: default-src 'self'; object-src 'self'; frame-ancestors 'self'`, còn lại mọi endpoint `/v1/**`, `/v2/**` và `?inline=false` vẫn khóa chặt `DENY` / `default-src 'none'; frame-ancestors 'none'`.

### 2. Opt-in 2-Mode Talent Discovery (`enterprise` package — `0` DB Migration)
- **Fix `P3-1` (`TalentDiscoveryMatcher.skillsMatch`):** Thay phép kiểm `contains` thô trên chuỗi `>= 3` ký tự bằng `containsWholeTerm(...)` theo ranh giới ký tự chữ/số (kèm `SKILL_SYNONYMS`) để loại bỏ false positive (`Java` không khớp `JavaScript`, `RAG` không khớp `Storage`, `API` không khớp `FastAPI`).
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
Tổng **13 files** strictly trong `backend/**` (`0` file `frontend/**`, `0` file `deployment/**`, `0` Flyway migration mới):

- `backend/src/main/java/edu/hcmute/careersim/common/config/SecurityConfig.java` *(fix P1-1 targeted framing headers cho `?inline=true`)*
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

## 5. Lệnh & bài test đã chạy (Post-Final-Edit `@ bc1348c`)
1. **Spotless + Security/Controller/Unit/PG17 Suite (`task-5765`):**
   `cd backend; .\mvnw.cmd spotless:check test "-Dtest=CandidateProfilePublicCvControllerTest,GuidanceControllerTest,ApplicationEvaluationControllerTest,EnterpriseTalentDiscoveryControllerTest,EnterpriseTalentDiscoveryServiceImplTest,LayerDependencyTest,Wave8PackBTalentDiscoveryIntegrationTest,Wave5AiRegionsAndCvInlineTest"`
2. **Full Non-Docker Regression + Spotless Check (`task-5773`):**
   `cd backend; .\mvnw.cmd -o spotless:check test "-Dtest=!*IntegrationTest,!*UpgradeTest,!*CvInlineTest,!AgentUsageDashboardTest,!AuthenticationContractTest,!AgentExperienceUpgradeTest,!CareerSimulationApplicationTests,!LocalCareerQuizBootstrapTest"`
3. **Secret Hygiene Scan:**
   `.\scripts\Check-NoSecrets.ps1`
*(Các lần chạy trước đó trước `bc1348c`: `Wave2FollowAndProjectionsIntegrationTest` `3/3`, `Wave4RecruitmentV4IntegrationTest` `3/3`, `AgentUsageDashboardTest` `10/10` trên PG17 cũng đã xanh.)*

---

## 6. Kết quả & evidence (gồm browser user-test)
- **Targeted + Security + PG17 Suite (`task-5765` @ `bc1348c`):** `31 run, 0 failures, 0 errors, 0 skipped` (`BUILD SUCCESS`; gồm `CandidateProfilePublicCvControllerTest` `1/1`, `GuidanceControllerTest` `7/7`, `ApplicationEvaluationControllerTest` `5/5`, `EnterpriseTalentDiscoveryControllerTest` `1/1`, `EnterpriseTalentDiscoveryServiceImplTest` `4/4`, `Wave8PackBTalentDiscoveryIntegrationTest` `1/1` PG17 `17.10`, `Wave5AiRegionsAndCvInlineTest` `2/2` PG17 `17.10`, `LayerDependencyTest` `10/10`, `spotless:check` giữ `522` files sạch).
- **Full Non-Docker Regression (`task-5773` @ `bc1348c`):** `543 run, 0 failures, 0 errors, 4 skipped` (`BUILD SUCCESS`; `4` skipped là live-API tests thiếu API key: `GeminiEmbeddingProviderTest` 1, `GeminiSynGuidanceLiveTest` 2, `OpenAiSynGuidanceLiveTest` 1).
- **Check-NoSecrets (`task-5773` @ `bc1348c`):** `PASS` — zero real secrets or `.env` files across `1377` files.
- **Browser User-Test:** `NOT_RUN` (frontend `TASK-24` + Nginx framing config do DEV2/Coordinator xử lý; sẵn sàng nghiệm thu full-stack `<iframe>` khi ghép PR).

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
1. Coordinator (`65251c69-3dfe-424e-b594-41455585e437`) / DEV2 nghiệm thu lại `TASK-23` (`bc1348c` + handoff commit), ghép với `TASK-24` và Nginx framing rule lên `feature/wave8-pack-b-kanban-talent-discovery` để chạy CI & Playwright/browser E2E full-stack trước khi mở PR vào `main`.
