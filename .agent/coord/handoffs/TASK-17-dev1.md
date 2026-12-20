# BÁO CÁO BÀN GIAO — TASK-17 (DEV1)

## 1. Task ID & Trạng thái
- **Task ID:** `TASK-17` (Wave 8 Round 2 — Backend UAT Fixes & Intelligence Upgrade)
- **Owner:** DEV1 (`b4db6a6c-7e11-4023-9db3-a55516af2c07`, branch `jobvibe_dev1_initialization`)
- **Commit code:** `8f996d0` + fix review `083844d` (`fix(backend): return formatted String resultSummary and canonical /dashboard & /assessment actionLinks`)
- **Trạng thái:** `READY FOR REVIEW (UNIT/MVC/ARCH/SPOTLESS PASS — TESTCONTAINERS INTEGRATION SUITE & DOCKER COMPOSE INTERPOLATION BLOCKED ON LOCAL HOST)`

---

## 2. Nội dung đã làm

1. **Workstream 1 — Unified Student Recruitment Invitations (`simulation` — UAT #8):**
   - Chẩn đoán root cause: `ApplicationEvaluationDao` ghi thông báo mời (`candidate_notification` với `kind = 'APPLICATION_INVITE'`) kể cả khi `completion_id` null hoặc email chưa gửi, còn `RecruitmentDao` trước đây chỉ đọc bảng `recruitment_invitation` nên Student không thấy lời mời từ Application Pipeline trong Hộp thư.
   - `RecruitmentContracts.Received`: bổ sung `@JsonInclude(NON_NULL) Instant sentAt, String source, String scenarioSlug` kèm constructor overload 8 tham số tương thích ngược.
   - `RecruitmentDao`: bổ sung `UnifiedInviteItem`, `legacyInboxItems(long student)`, và `applicationInviteInbox(long student)` join `candidate_notification` (`kind = 'APPLICATION_INVITE'`), `simulation_enrollment`, `scenario_version`, `scenario`, `enterprise`.
   - `RecruitmentService`: hợp nhất cả hai nguồn trong `inbox(long student, String rawBefore)` (giữ delegate `inbox(long student, long before)`), khử trùng theo `enrollmentId` hoặc `(enterprise, programTitle)`, sắp xếp mới nhất trước (`sentAt DESC`), hỗ trợ cả legacy numeric `before` lẫn offset cursor `off:<n>`, và ở `respond(long student, String rawId, String response)` trả `DOMAIN_VALIDATION` rõ nghĩa khi phản hồi item chỉ đọc `app-invite-*`.
   - `RecruitmentController`: map song song `/v2/me/recruitment/invitations` và alias `/v2/student/invitations` (cả GET list và PUT response).

2. **Workstream 2 — Enrich Enrollment Payload with Company Name, Logo & Slug (`simulation` — UAT #8):**
   - Xác minh schema `V15`/`V19`: bảng `enterprise` không có cột `logo_url`; logo nằm trên `company_profile.logo_id` (`/api/v2/public/company-profiles/{id}/media/logo`) và fallback `scenario_version.company_logo_url`.
   - `ScenarioContracts.Enrollment`: bổ sung `enterpriseName`, `enterpriseLogoUrl`, `scenarioSlug` (giữ nguyên constructor 14 và 19 tham số).
   - `EnrollmentDao`: thêm `CompanyMetadata` & `companyMetadata(long versionId)` lấy `enterprise.name`, logo URL chuẩn hóa, `scenario.slug`; cập nhật `list(owner, after, limit, null)` sắp xếp mới nhất trước (`COALESCE(e.completed_at, e.started_at, e.enrolled_at) DESC, e.id DESC`) khi `after <= 0`.
   - `EnrollmentServiceImpl`: gắn `CompanyMetadata` trong `read(...)` để phục vụ đồng bộ cả `GET /v2/enrollments` lẫn `GET /v2/guidance/dashboard`.

3. **Workstream 3 — Jobi Multi-Purpose Intelligence & Allowlisted `actionLinks` (`guidance.agent` — UAT #3):**
   - `AgentIntentRouter`: bổ sung `Intent.PUBLIC_JOB_LOOKUP` -> `"simulation.explore"` cho truy vấn việc làm đang mở, mức lương, `/simulations/<slug>`, cách ứng tuyển/quy trình ứng tuyển (dùng negative lookbehind ở `PERSONAL_APPLICATIONS` để `cách ứng tuyển`/`quy trình ứng tuyển` không bị nuốt nhầm).
   - `student-actions-v7.txt` & `AgentResponseSchema`: cập nhật prompt tổng hợp đa tool cho câu hỏi tổng thể và thêm field optional `actionLinks` (tối đa 3 phần tử `{label, route}`) riêng cho `STUDENT_CHAT` (giữ `CHAT` của Admin đóng 5 thuộc tính).
   - `StudentOutputValidator`: tách `actionLinks` trước `AgentOutputValidator.validate(...)`, lọc sạch URL ngoài allowlist canonical của `App.jsx` (`^/(?:simulations(?:/[a-z0-9-]+)?|dashboard(?:\?tab=(?:overview|cv|activity|saved|applications))?|assessment(?:/[A-Za-z0-9_-]+)?)$|^/$`, chặn `/profile`, `/assessments`, `/how-it-works`, XSS/external phishing URL), và cung cấp `deriveActionLinks(Collection<DomainEvidence>)` suy diễn CTA đúng route thật (`/dashboard?tab=applications`, `/dashboard`, `/assessment`, `/simulations/{slug}`, `/dashboard?tab=activity`).
   - `student-actions-v7.txt` & `StudentAgentServiceImpl`: đồng bộ prompt chỉ liệt kê canonical routes (`/`, `/simulations`, `/simulations/{slug}`, `/dashboard...`, `/assessment...`), mở rộng `LIVE_FRESHNESS_RECONSIDERATION` khuyến khích gọi đủ các tool liên quan với câu hỏi tổng hợp và tự động gắn deterministic `actionLinks` trong `output(...)` khi `CHAT` + `ANSWER` chưa có links.

4. **Workstream 4 — Voice Availability Reason & Clear Unconfigured Error (`guidance.agent` — UAT #1 & #2):**
   - `JobiVoiceService` & `JobiVoiceServiceImpl`: thêm `availabilityReason()` phân biệt `"REGION_DISABLED"` (tắt tại `Admin → AI Feature Regions`), `"NOT_CONFIGURED"` (chưa cấu hình STT provider/key tại `Admin → Voice Settings`), hoặc `null` khi khả dụng; cập nhật thông báo `503 SERVICE_UNAVAILABLE` trong `requireAvailable()` / `requireConnection()` chỉ rõ nơi cấu hình; giữ nguyên số lần gọi `transcriber.activeProvider()` trong `transcribe(...)`.
   - `JobiVoiceController`: thêm `String reason` vào `Availability` (giữ constructor overload 2 tham số), trả `reason` ở cả `GET /v2/agent-sessions/{id}/voice` và `GET /v2/admin/jobi-voice`.

5. **Workstream 5 — Enriched Assessment History & Historical Results (`assessment` — UAT #9):**
   - `VersionedAssessmentContracts.AttemptSummary`: bổ sung `attemptId`, `assessmentTitle`, `versionNumber`, `String resultSummary` (giữ constructor 6 tham số).
   - `AssessmentEvaluatorRegistry.summarizeResult(...)` & `VersionedAssessmentDao`: join thêm `assessment_result` trong `history(long owner)`, format `resultSummary` thành chuỗi tóm tắt đọc được an toàn (`"Holland: I · R · C"` / `"Top: Problem Solving"` — không trả raw JSON object tránh crash JSX), và sắp xếp mới nhất trước (`COALESCE(a.submitted_at, a.started_at) DESC, a.id DESC`), đảm bảo `GET /v2/assessment-attempts` có đủ summary và `GET /v2/assessment-attempts/{id}/result` trả chi tiết cho mọi attempt sở hữu đã nộp.

---

## 3. File thay đổi (Commits `8f996d0` + `083844d`)
- **Backend Main Modified (18 files):**
  - `backend/src/main/java/edu/hcmute/careersim/assessment/dao/VersionedAssessmentDao.java`
  - `backend/src/main/java/edu/hcmute/careersim/assessment/domain/AssessmentEvaluatorRegistry.java`
  - `backend/src/main/java/edu/hcmute/careersim/assessment/dto/VersionedAssessmentContracts.java`
  - `backend/src/main/java/edu/hcmute/careersim/guidance/agent/controller/JobiVoiceController.java`
  - `backend/src/main/java/edu/hcmute/careersim/guidance/agent/domain/AgentIntentRouter.java`
  - `backend/src/main/java/edu/hcmute/careersim/guidance/agent/domain/AgentResponseSchema.java`
  - `backend/src/main/java/edu/hcmute/careersim/guidance/agent/domain/StudentOutputValidator.java`
  - `backend/src/main/java/edu/hcmute/careersim/guidance/agent/service/JobiVoiceService.java`
  - `backend/src/main/java/edu/hcmute/careersim/guidance/agent/service/impl/JobiVoiceServiceImpl.java`
  - `backend/src/main/java/edu/hcmute/careersim/guidance/agent/service/impl/StudentAgentServiceImpl.java`
  - `backend/src/main/java/edu/hcmute/careersim/simulation/controller/RecruitmentController.java`
  - `backend/src/main/java/edu/hcmute/careersim/simulation/dao/EnrollmentDao.java`
  - `backend/src/main/java/edu/hcmute/careersim/simulation/dao/RecruitmentDao.java`
  - `backend/src/main/java/edu/hcmute/careersim/simulation/dto/RecruitmentContracts.java`
  - `backend/src/main/java/edu/hcmute/careersim/simulation/dto/ScenarioContracts.java`
  - `backend/src/main/java/edu/hcmute/careersim/simulation/service/RecruitmentService.java`
  - `backend/src/main/java/edu/hcmute/careersim/simulation/service/impl/EnrollmentServiceImpl.java`
  - `backend/src/main/resources/guidance/prompts/student-actions-v7.txt`
- **Backend Tests Modified (5 files):**
  - `backend/src/test/java/edu/hcmute/careersim/assessment/controller/VersionedAssessmentControllerTest.java`
  - `backend/src/test/java/edu/hcmute/careersim/guidance/agent/AgentIntentRouterTest.java`
  - `backend/src/test/java/edu/hcmute/careersim/guidance/agent/AgentResponseSchemaTest.java`
  - `backend/src/test/java/edu/hcmute/careersim/guidance/agent/JobiVoiceServiceTest.java`
  - `backend/src/test/java/edu/hcmute/careersim/guidance/agent/controller/JobiVoiceControllerTest.java`
- **Backend Tests Added (5 files):**
  - `backend/src/test/java/edu/hcmute/careersim/assessment/service/impl/VersionedAssessmentServiceHistoryTest.java`
  - `backend/src/test/java/edu/hcmute/careersim/guidance/agent/StudentOutputValidatorActionLinksTest.java`
  - `backend/src/test/java/edu/hcmute/careersim/simulation/controller/RecruitmentControllerWebTest.java`
  - `backend/src/test/java/edu/hcmute/careersim/simulation/service/RecruitmentServiceInboxTest.java`
  - `backend/src/test/java/edu/hcmute/careersim/simulation/service/impl/EnrollmentServiceCompanyMetadataTest.java`
- **Ownership compliance:** Zero chạm `frontend/**`, zero sửa/thêm Flyway migrations (`V1–V55` giữ nguyên 100%).

---

## 4. AC đã đáp ứng
- WS1 Unified Recruitment Invitations (`/v2/me/recruitment/invitations` & `/v2/student/invitations`, dedup, newest-first, `app-invite-*` validation): `PASS` (unit/WebMvcTest; SQL DAO Testcontainers PG17 `BLOCKED` do Docker dừng).
- WS2 Enriched Enrollment (`enterpriseName`, `enterpriseLogoUrl`, `scenarioSlug`, `EnrollmentDao.list` newest-first): `PASS` (unit tests; SQL DAO Testcontainers PG17 `BLOCKED` do Docker dừng).
- WS3 Jobi Multi-Purpose Intent & Allowlisted `actionLinks` (`PUBLIC_JOB_LOOKUP`, closed schema, XSS/external strip, fallback derivation): `PASS` (unit tests + schema tests).
- WS4 Voice Availability `reason` (`NOT_CONFIGURED` / `REGION_DISABLED` / `null`) & 503 actionable errors: `PASS` (unit + `JobiVoiceControllerTest`).
- WS5 Enriched Assessment History & Historical Result (`attemptId`, `assessmentTitle`, `versionNumber`, `resultSummary`, newest-first): `PASS` (unit + `VersionedAssessmentControllerTest`; SQL DAO Testcontainers PG17 `BLOCKED` do Docker dừng).

---

## 5. Lệnh & bài test đã chạy
1. `cd backend; .\mvnw.cmd -o spotless:apply spotless:check test "-Dtest=RecruitmentServiceInboxTest,RecruitmentControllerWebTest,EnrollmentServiceCompanyMetadataTest,AgentIntentRouterTest,AgentResponseSchemaTest,StudentOutputValidatorActionLinksTest,JobiVoiceServiceTest,JobiVoiceControllerTest,VersionedAssessmentControllerTest,VersionedAssessmentServiceHistoryTest"`
2. `Get-Service com.docker.service -ErrorAction SilentlyContinue | Format-Table Name, Status -AutoSize; .\scripts\Check-NoSecrets.ps1`
3. `cd backend; .\mvnw.cmd -o spotless:check test "-Dtest=!*IntegrationTest,!*UpgradeTest,!*CvInlineTest,!AgentUsageDashboardTest,!AuthenticationContractTest,!AgentExperienceUpgradeTest,!CareerSimulationApplicationTests,!LocalCareerQuizBootstrapTest"` (chạy **sau bản sửa code cuối cùng**)
4. `git status -s; docker compose config --quiet; echo "docker-compose-config:$LASTEXITCODE"`

---

## 6. Kết quả & Evidence
- `Check-NoSecrets.ps1`: **PASS** (`exit 0`, zero real secrets or `.env` files across `1335` files).
- Spotless Google Java Format (`spotless:check`): **PASS** (`506` files clean, exit `0`).
- Targeted TASK-17 Suite (`10` test classes, chạy sau bản sửa review `P1-1` & `P1-2`): **PASS** (`Tests run: 39, Failures: 0, Errors: 0, Skipped: 0`):
  - `VersionedAssessmentControllerTest`: 5/5
  - `VersionedAssessmentServiceHistoryTest`: 2/2
  - `AgentIntentRouterTest`: 3/3
  - `AgentResponseSchemaTest`: 6/6
  - `JobiVoiceControllerTest`: 6/6
  - `JobiVoiceServiceTest`: 10/10
  - `StudentOutputValidatorActionLinksTest`: 2/2
  - `RecruitmentControllerWebTest`: 1/1
  - `EnrollmentServiceCompanyMetadataTest`: 2/2
  - `RecruitmentServiceInboxTest`: 2/2
- Full Non-Docker Backend Test Suite (chạy **sau bản sửa code cuối cùng `083844d`**): **PASS** (`Tests run: 513, Failures: 0, Errors: 0, Skipped: 4`; trong đó `4` skipped là test cần live API key ngoài: `GeminiEmbeddingProviderTest` 1, `GeminiSynGuidanceLiveTest` 2, `OpenAiSynGuidanceLiveTest` 1; `LayerDependencyTest` 10/10 PASS; `MigrationInventoryTest` 1/1 PASS).
- Browser User-Test: `NOT_RUN` (TASK-17 chỉ phạm vi `backend/**`; sẽ chạy E2E trên trình duyệt sau khi ghép `TASK-18` của DEV2).

---

## 7. Phần chưa chạy (nếu có)
- **BLOCKED (`com.docker.service` trạng thái `Stopped` trên máy cục bộ):**
  - `.\mvnw.cmd verify` và toàn bộ `28` test classes `@SpringBootTest` / Testcontainers PostgreSQL 17 bị loại trừ bởi filter `*IntegrationTest`, `*UpgradeTest`, `*CvInlineTest`, `AgentUsageDashboardTest`, `AuthenticationContractTest`, `AgentExperienceUpgradeTest`, `CareerSimulationApplicationTests`, `LocalCareerQuizBootstrapTest`.
  - `docker compose config --quiet`: exit `15` do worktree chưa có `.env` cục bộ chứa `JWT_SIGNING_KEY`.

---

## 8. Known issues / Rủi ro
- Các SQL mới/cập nhật trong `RecruitmentDao.applicationInviteInbox`, `EnrollmentDao.companyMetadata` / `list`, và `VersionedAssessmentDao.history` đã được đối chiếu với Flyway V1–V55 và phủ qua mock DAO unit tests, nhưng chưa chạy trên PostgreSQL 17 thật do Docker service dừng.
- Fallback `actionLinks` dựa trên token evidence đầu tiên tìm thấy theo thứ tự ưu tiên (`EN:`, `PR:`, `QR:`, `AP:`); chất lượng link thực tế từ LLM phụ thuộc model live khi tích hợp frontend `TASK-18`.

---

## 9. Ảnh hưởng module liên quan
- Cung cấp đủ dữ liệu & contract ngược/xuôi cho `TASK-18` (DEV2): `Received.{sentAt, source, scenarioSlug}` + `/v2/student/invitations`, `Enrollment.{enterpriseName, enterpriseLogoUrl, scenarioSlug}`, `STUDENT_CHAT.actionLinks`, `Availability.reason`, và `AttemptSummary.{attemptId, assessmentTitle, versionNumber, resultSummary}` + historical `/v2/assessment-attempts/{id}/result`.
- Tương thích ngược hoàn toàn với caller/mock hiện hữu nhờ giữ nguyên toàn bộ constructor/method overloads trước đây.

---

## 10. Đề xuất tiếp theo
1. DEV1 và DEV2 thực hiện cross-review chéo (`TASK-17` <-> `TASK-18`).
2. Sau khi hợp nhất nhánh DEV1 + DEV2 ở môi trường có Docker Desktop chạy (`com.docker.service Running`) và `.env` hợp lệ, chạy `cd backend; .\mvnw.cmd verify` và thực hiện Round 2 User-Test E2E trên browser thật cho cả 5 workstreams (UAT #1, #2, #3, #8, #9).
