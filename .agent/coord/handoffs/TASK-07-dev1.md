# Handoff Report — TASK-07 (Backend Wave 4: Evaluation Depth, PDF CV Parsing, Email Config & Templates, Notifications, Re-apply, Delete Empty Job, Demo Company Data)

## 1. Task ID & Trạng thái
- **Task ID:** `TASK-07` (`[WAVE-4][TASK-07]`, `TASK-07-backend-enterprise-eval-email-reapply.md`)
- **Owner:** DEV1 (`Hydrogen XHigh`, branch `jobvibe_dev1_initialization`, conversation `b4db6a6c-7e11-4023-9db3-a55516af2c07`)
- **Coordinator:** Neon High (`65251c69-3dfe-424e-b594-41455585e437`) — contract locked via `[CONTRACT-LOCK][WAVE-4]` (`e9eeb84`, `.agent/coord/BOARD.md`)
- **Trạng thái:** **`SELF_TESTED` / Ready for Cross-Review (`REVIEW_READY`)**
- **Phạm vi tuân thủ:** Đồng bộ từ `jobvibe_refactor_plan@e9eeb84`; chỉ chỉnh sửa `backend/**` và `.agent/coord/handoffs/TASK-07-dev1.md`. Tuyệt đối không sửa `frontend/**`, không sửa `V1–V51`, không chạy `docker compose down -v`, và không đụng volume `careersimfresh`.

---

## 2. Nội dung đã làm

### 2.1 Hạ tầng bảo mật, Mail dependency & Flyway `V52` (`SecretCipher`, `pom.xml`, `V52`, `demo-participation.sql`)
- **`backend/pom.xml`:** Bổ sung `org.eclipse.angus:jakarta.mail` (được `spring-boot-starter-parent:3.5.14` quản lý tại phiên bản `2.0.5`, chạy offline đầy đủ).
- **`common/security/SecretCipher.java`:** Mã hóa đối xứng **AES-256-GCM** kèm AAD (`jobvibe:enterprise-email:<enterpriseId>`), ưu tiên `app.email.encryption-key` → `app.agent-model-credential-key` → SHA-256 suy diễn từ `app.auth.jwt.signing-key` (và khóa ephemeral trong bộ nhớ khi `allow-ephemeral-key=true` trong test).
- **`V52__enterprise_recruitment_v4_foundation.sql` & `demo-participation.sql` parity:**
  - Duyệt sẵn `JobVibe Demo Company` (`verification_status='VERIFIED'`, `publishing_status='ENABLED'`) và bật `membership_status='ACTIVE'`, `publishing_permission=true` cho `hr@jobvibe.test` khi tồn tại.
  - Seed **3 công việc IT PUBLISHED** cho `JobVibe Demo Company`:
    1. `jobvibe-demo-backend-developer-intern` (`Backend Developer Intern`, TP. Hồ Chí Minh, Hybrid, Intern, 8M–12M VND, 90 min, 2 task `PRACTICAL` + 1 task `SCREENING_QUIZ` 3 câu hỏi + Rubric 100%).
    2. `jobvibe-demo-ai-engineer-intern` (`AI Engineer Intern`, TP. Hồ Chí Minh, Hybrid, Intern, 10M–15M VND, 90 min, 2 `PRACTICAL` + 1 `SCREENING_QUIZ` + Rubric 100%, **0 submission**).
    3. `jobvibe-demo-ai-engineer-senior` (`AI Engineer Senior`, TP. Hồ Chí Minh, Hybrid, Senior, $2,500–$4,000 USD, 120 min, 2 `PRACTICAL` + 1 `SCREENING_QUIZ` + Rubric 100%, **0 submission**).
  - Seed mẫu email mặc định (`INVITE`, `REJECT`) trong `enterprise_email_template` cho `JobVibe Demo Company`.
  - Thêm cột `candidate_profile.phone` (`varchar(40) NOT NULL DEFAULT ''`, seed `'0908 123 456'` nếu trống cho `student@jobvibe.test` và `student01@gmail.com`).
  - Thay ràng buộc unique cứng `uq_simulation_enrollment_student_version` bằng partial unique index `uq_simulation_enrollment_active_student_version ... WHERE status <> 'COMPLETED'` để cho phép re-apply sau khi hoàn thành mà vẫn chặn trùng active attempt; bổ sung `attempt_number`, `resubmitted_after_review`, `applicant_name`, `applicant_email`, `applicant_phone`, `applicant_note`.
  - Mở rộng check constraint `application_review_event.stage` thành `('REVIEWING', 'REVIEWED', 'INVITED', 'NOT_SUITABLE')`.
  - Bổ sung các cột đánh giá 3 trụ & giao email trên `application_ai_evaluation` (`fit_signal`, `fit_summary`, `work_takeaway`, `quiz_takeaway`, `quiz_summary_json`, `email_delivery_status`, `email_delivery_error`).
  - Tạo 3 bảng mới: `enterprise_email_config`, `enterprise_email_template`, `candidate_notification` (index `(student_id, created_at DESC, id DESC)`).
  - Cập nhật an toàn 3 hàm trigger (`core_version_immutable`, `core_guard_scenario_content`, `guard_learning_content`) để chỉ cho phép `DELETE` trong phạm vi transaction có `SET LOCAL careersim.allow_empty_delete = 'on'` và kiểm tra xác thực `0` enrollment.
- **`MigrationPreflightService` & `AgentExperienceUpgradeTest`:** Nâng ngưỡng kiểm chứng schema lên `V20–V52` (`migrationsExecuted == 9`, version `"52"`).

### 2.2 Candidate Phone, Re-apply & Delete Empty Scenario
- **`CandidateProfileContracts`, `CandidateProfileDao`:** Thêm `phone` vào `Edit` (giữ constructor 11 & 15 tham số), `Details` (giữ constructor 14 tham số), read/save với fallback `COALESCE(to_jsonb(candidate_profile)->>'phone','')` tương thích schema cũ. Public profile (`/v2/public/candidate-profiles/{key}`) **không** lộ `phone`.
- **`ScenarioAuthoringController`, `ScenarioAuthoringServiceImpl`, `ScenarioDao`:** Bổ sung `DELETE /v2/enterprise/scenarios/{scenarioId}` — khóa row `FOR UPDATE`, kiểm tra quyền sở hữu `ENTERPRISE`, trả `409 CONFLICT` nếu có bất kỳ enrollment nào, ngược lại xóa toàn bộ cây dữ liệu theo thứ tự FK ngược trong transaction với `SET LOCAL careersim.allow_empty_delete = 'on'`.
- **`EnrollmentController`, `EnrollmentServiceImpl`, `EnrollmentDao`, `ScenarioContracts.Enrollment`:**
  - Hỗ trợ cả `POST /v2/scenario-versions/{id}/enrollments` lẫn alias `POST /v2/enrollments` nhận `scenarioVersionId`, `cvId` / `cvSubmissionId`, `applicantName`, `applicantEmail`, `applicantPhone`, `applicantNote`, `resubmit`.
  - Khi `resubmit = true` và chưa có attempt active (`<> 'COMPLETED'`), tạo lượt mới với `attempt_number = max + 1` và `resubmitted_after_review = true` nếu lượt trước đã được HR review/đánh giá. Khi `resubmit = false`, **giữ nguyên bất biến CV đã pin lúc nộp** (`CorePackageAIntegrationTest` invariant).
  - `GET /v2/enrollments?scenarioVersionId=...` lọc theo version, sắp xếp `attempt_number DESC, id DESC`. Dùng `to_jsonb(e)` trong `EnrollmentDao.owned` để tương thích ngược tuyệt đối với mọi bài test nâng cấp từ `V17–V20`.

### 2.3 Email Configuration, Email Templates & In-App Candidate Notifications
- **`enterprise` package (đảm bảo ranh giới ArchUnit không phụ thuộc `simulation`):**
  - `GET/PUT /v2/enterprise/email-config`: Không bao giờ trả raw password/API key (chỉ trả `hasSmtpPassword`, `hasResendApiKey`, `configured`); khi `PUT` để trống secret sẽ giữ nguyên secret mã hóa trước đó.
  - `POST /v2/enterprise/email-config/test`: Gửi test email thật qua **SMTP (Jakarta Mail)** hoặc **Resend HTTP API** (`HttpClient`, timeout 5s, có cấu hình `app.email.resend-base-url`), chống header injection (`\r`, `\n`, control chars).
  - `GET/POST/PUT/DELETE /v2/enterprise/email-templates`: Tự động seed mẫu mặc định nếu doanh nghiệp chưa có template; hỗ trợ thay thế biến `{{candidateName}}`, `{{jobTitle}}`, `{{companyName}}`, `{{feedback}}`.
  - Expose internal boundary `EnterpriseEmailDispatchAccess` trong `enterprise.access`.
- **`simulation` Notifications (`/v2/me/notifications`):**
  - `GET /v2/me/notifications` (`Cache-Control: no-store`), `POST /v2/me/notifications/{id}/read`, `POST /v2/me/notifications/read-all`.

### 2.4 Sửa lỗi P0 `submitted_deliverable`, Đánh giá 3 trụ AI/PDFBox, Decision Engine, Analytics & Tracking
- **`ApplicationEvaluationDao` & `ApplicationEvaluationServiceImpl` & `ApplicationEvaluationAiAdapter`:**
  - Sửa bug P0 bảng không tồn tại `task_submission_item` → truy vấn đúng `public.submitted_deliverable` + `task_deliverable_definition` + `file_asset` + `task_learning_policy`, tách riêng `SCREENING_QUIZ` (parse câu hỏi + lựa chọn từ `instructions` JSON và câu trả lời từ `content_json`) và `originalWorkSample` nguyên văn.
  - Trích xuất text thật từ PDF CV qua Apache PDFBox 3.0.8 (`Loader.loadPDF` + `PDFTextStripper`, tối đa 15.000 ký tự, strip PII trước Gemini, fallback về `candidate_profile`/`student_profiles` nếu PDF lỗi/thiếu).
  - Đánh giá 3 trụ (CV vs JD %, Practical Explore work, Screening Quiz) kèm fallback tất định thông minh tính thật % khớp kỹ năng JD và `fitSignal` (`HIGH_FIT` / `MODERATE_FIT` / `NEEDS_REVIEW`) + tuyên bố chỉ mang tính tham khảo.
  - Tự động ghi nhận sự kiện `REVIEWING` khi HR mở `/evaluation`; hỗ trợ `PATCH /v2/enterprise/applications/{enrollmentId}/stage` (`REVIEWING`, `REVIEWED`, `INVITED`, `NOT_SUITABLE`); hỗ trợ `GET /v2/enterprise/applications/{enrollmentId}/cv` cho cả `RECRUITMENT` lẫn `CV_ONLY`.
  - `POST /v2/enterprise/applications/{enrollmentId}/decision` & `POST /v2/enterprise/applications/bulk-decision` (tối đa 50 hồ sơ, mỗi hồ sơ một transaction `REQUIRES_NEW` độc lập): cập nhật đánh giá + review stages + `recruitment_invitation` (khi `SHORTLISTED` có completion), luôn tạo `candidate_notification`, gửi email thật khi `sendEmail=true` & config hợp lệ, trả trạng thái trung thực `SENT | IN_APP_ONLY | FAILED`.
- **`ScenarioAnalyticsController` / `Service` / `Dao`:** Mặc định `sort=OLDEST`, thêm `size` (`20` mặc định, giữ tương thích chữ ký 5/6-arg), bổ sung `totalCount`, làm giàu `AnalyticsProgram` (`applicantsCount`, `applicationDeadline`, `companyName`, `status`, `createdAt`) và `AnalyticsParticipant` (giữ nguyên guard `share_profile` trên `displayName` và contact fields).
- **`ApplicationTrackingContracts` / `Dao` / `Service`:** Bổ sung `enrollmentId`, `hrDecision`, `hrFeedback` (chỉ lộ khi `feedback_sent_at IS NOT NULL`), `attemptNumber`, `resubmittedAfterReview` và `invitedAt = COALESCE(invitation.delivered_at, invited_ev.occurred_at)` (giữ nguyên constructor 9, 19, 21 tham số).
- **`GlobalExceptionHandler`:** Ghi log `log.error` đầy đủ khi gặp unexpected 5xx exception để không nuốt stacktrace khi vận hành.

### 2.5 `[FIX-DIRECTIVE][TASK-07]` Post-Cross-Review (`[P0-1]` & `[P1-1]`)
- **`[P0-1]` Opt-in Apply Consent (`EnrollmentController`, `ScenarioContracts.EnrollRequest`, `EnrollmentServiceImpl`, `ConsentService` / `ConsentServiceImpl`):**
  - Thêm field tùy chọn `Boolean recruitmentConsentAccepted` vào `EnrollmentController.EnrollInput` và `ScenarioContracts.EnrollRequest` (giữ nguyên constructor 1-arg và 8-arg tương thích ngược).
  - Bổ sung `ConsentService.grantApplicationConsentsInTransaction(long owner, long enterpriseId)` (`@Transactional(propagation = Propagation.MANDATORY)` trong `ConsentServiceImpl`) để tự động cấp đồng thời 4 quyền (`PROFILE_SHARE`, `COMPLETION_SHARE`, `SUBMISSION_SHARE`, `RECRUITMENT_CONTACT`) **trong cùng transaction** của `EnrollmentServiceImpl.enroll` khi `Boolean.TRUE.equals(request.recruitmentConsentAccepted())`, tránh deadlock khóa `app_users FOR UPDATE` và giữ nguyên hành vi legacy khi field vắng mặt hoặc `false`.
  - Hỗ trợ cả `POST /v2/scenario-versions/{id}/enrollments` lẫn `POST /v2/enrollments`, bao gồm job 0-task `CV_ONLY` (lập tức `COMPLETED` + hiển thị ở HR `analytics/participants` + tải được CV và hiện ở `/v2/me/applications`).
- **`[P1-1]` Gate `RECRUITMENT_CONTACT` trong `ApplicationEvaluationDao.loadOwnedContext` & `ApplicationEvaluationServiceImpl.decideSingleInternal`:**
  - `loadOwnedContext` chỉ trả `candidate_email` khi có `consent_grant` `RECRUITMENT_CONTACT` đang hiệu lực (ngược lại trả `NULL` thay vì fallback sang `u.email`) và chỉ trả `candidate_name` khi có `PROFILE_SHARE` hoặc `RECRUITMENT_CONTACT` (ngược lại trả `'Candidate'`).
  - `ApplicationEvaluationServiceImpl.decideSingleInternal` kiểm tra `if (invite && context.candidateEmail() != null)` trước khi đồng bộ `recruitment_invitation`; `decide` / `bulkDecide` trả trung thực `emailStatus = "IN_APP_ONLY"` và gửi **0 email ngoài** khi `RECRUITMENT_CONTACT` chưa cấp hoặc đã thu hồi.

---

## 3. File thay đổi

| Loại | Đường dẫn | Tóm tắt thay đổi |
|---|---|---|
| Modified | `backend/pom.xml` | Thêm `org.eclipse.angus:jakarta.mail` |
| Added | `backend/src/main/java/edu/hcmute/careersim/common/security/SecretCipher.java` | Mã hóa/giải mã AES-256-GCM với AAD cho mật khẩu SMTP & Resend API key |
| Modified | `backend/src/main/java/edu/hcmute/careersim/common/exception/GlobalExceptionHandler.java` | Log unexpected exception ở `handleUnexpected` |
| Added | `backend/src/main/resources/db/migration/V52__enterprise_recruitment_v4_foundation.sql` | Migration append-only Wave 4 (schema email, notifications, re-apply, 3-pillar eval, trigger delete an toàn, seed Demo Company & 3 IT jobs) |
| Modified | `backend/src/test/resources/jobvibe/demo-participation.sql` | Đồng bộ duyệt Demo Company, 3 Demo IT jobs, email templates & phone demo student khi fresh boot |
| Modified | `backend/src/main/java/edu/hcmute/careersim/system/migration/MigrationPreflightService.java` | Nâng tập phiên bản hỗ trợ lên `V20–V52` |
| Modified | `backend/src/test/java/edu/hcmute/careersim/guidance/agent/AgentExperienceUpgradeTest.java` | Cập nhật kỳ vọng upgrade lên `9` migrations, `"52"` |
| Modified | `backend/src/main/java/edu/hcmute/careersim/identity/dto/CandidateProfileContracts.java`, `CandidateProfileDao.java`, `service/ConsentService.java`, `service/impl/ConsentServiceImpl.java` | Thêm `phone` (`to_jsonb` fallback) & `grantApplicationConsentsInTransaction` (4 quyền ứng tuyển trong tx) |
| Added | `backend/src/main/java/edu/hcmute/careersim/enterprise/dto/EnterpriseEmailContracts.java`, `access/EnterpriseEmailDispatchAccess.java`, `dao/EnterpriseEmailDao.java`, `service/EnterpriseEmailService.java`, `service/impl/EnterpriseEmailSender.java`, `service/impl/EnterpriseEmailServiceImpl.java`, `controller/EnterpriseEmailController.java` | Toàn bộ luồng cấu hình SMTP/Resend, template email CRUD & gửi email an toàn |
| Added | `backend/src/main/java/edu/hcmute/careersim/simulation/dto/CandidateNotificationContracts.java`, `dao/CandidateNotificationDao.java`, `service/CandidateNotificationService.java`, `service/impl/CandidateNotificationServiceImpl.java`, `controller/CandidateNotificationController.java` | API thông báo ứng viên (`/v2/me/notifications*`) |
| Modified | `backend/src/main/java/edu/hcmute/careersim/simulation/dto/ScenarioContracts.java`, `ApplicationEvaluationContracts.java`, `ApplicationTrackingContracts.java`, `domain/ApplicationReviewStage.java` | Mở rộng DTO & stage tracking tương thích ngược |
| Modified | `backend/src/main/java/edu/hcmute/careersim/simulation/dao/ScenarioDao.java`, `EnrollmentDao.java`, `ScenarioAnalyticsDao.java`, `ApplicationEvaluationDao.java`, `ApplicationTrackingDao.java` | Truy vấn xóa job rỗng, re-apply, analytics v4, P0 `submitted_deliverable` + quiz + CV download + decision + tracking |
| Modified | `backend/src/main/java/edu/hcmute/careersim/simulation/adapter/ApplicationEvaluationAiAdapter.java` | Nâng cấp đánh giá 3 trụ Gemini + fallback tất định tính `%` kỹ năng JD |
| Modified | `backend/src/main/java/edu/hcmute/careersim/simulation/service/ScenarioAuthoringService.java`, `impl/ScenarioAuthoringServiceImpl.java`, `EnrollmentService.java`, `impl/EnrollmentServiceImpl.java`, `ScenarioAnalyticsService.java`, `ApplicationEvaluationService.java`, `impl/ApplicationEvaluationServiceImpl.java`, `ApplicationTrackingService.java` | Nghiệp vụ xóa job 0-enrollment, re-apply giữ CV pinning, PDFBox CV extraction, auto-`REVIEWING`, stage, single/bulk decision |
| Modified | `backend/src/main/java/edu/hcmute/careersim/simulation/controller/ScenarioAuthoringController.java`, `EnrollmentController.java`, `ScenarioAnalyticsController.java`, `ApplicationEvaluationController.java` | Endpoints Wave 4 (`DELETE /scenarios/{id}`, `POST /enrollments`, `?scenarioVersionId`, `?size`, `PATCH /stage`, `GET /cv`, `POST /decision`, `POST /bulk-decision`) |
| Added / Modified | `EnterpriseEmailSenderAndCipherTest.java`, `EnterpriseEmailControllerTest.java`, `CandidateNotificationControllerTest.java`, `ApplicationEvaluationControllerTest.java`, `SimulationWorkflowTest.java`, `Wave4RecruitmentV4IntegrationTest.java` | Unit tests (gồm `recruitmentConsentAccepted` & fallback), `@WebMvcTest` và PG17 end-to-end integration tests (`CV_ONLY` + `RECRUITMENT` opt-in & thu hồi `RECRUITMENT_CONTACT`) |

---

## 4. AC đã đáp ứng

| AC trong `TASK-07` & `BOARD.md` | Trạng thái | Bằng chứng |
|---|---|---|
| `V52` append-only (`V1–V51` nguyên vẹn), schema mới + `demo-participation.sql` parity, `JobVibe Demo Company` được duyệt + 3 job IT chuẩn (2 job AI 0 submission) + phone + templates | **PASS** | `Wave4RecruitmentV4IntegrationTest` (`v51ToV52Upgrade...` & `fullWave4EndToEnd...`) + live JAR boot PG17 (`FLYWAY_HEAD=52`) |
| `CandidateProfile` `phone` lưu/đọc & không lộ trên public profile; `DELETE /v2/enterprise/scenarios/{scenarioId}` xóa khi 0 enrollment (`200`) & chặn (`409`) khi có enrollment | **PASS** | `Wave4RecruitmentV4IntegrationTest` |
| `POST /v2/enrollments` & `resubmit=true` (`attemptNumber`, `resubmittedAfterReview`), `GET /v2/enrollments?scenarioVersionId=`, giữ nguyên bất biến CV đã pin khi `!resubmit` | **PASS** | `Wave4RecruitmentV4IntegrationTest` + `CorePackageAIntegrationTest#selectedCvStaysPinnedOnFinalWorkAndRequiresCurrentEmployerPermission` + `SimulationWorkflowTest` + `SecurityCoreUpgradeIntegrationTest` |
| Fix P0 `submitted_deliverable`, PDFBox parse PDF CV, 3-pillar evaluation (`cvMatchPercent`, `fitSignal`, `originalWorkSample`, `quizAnswers`), auto-`REVIEWING`, `PATCH /stage`, `GET /applications/{id}/cv` | **PASS** | `Wave4RecruitmentV4IntegrationTest` + `ApplicationEvaluationControllerTest` + `ApplicationEvaluationAiAdapterTest` |
| `enterprise/email-config` (SecretCipher AES-256-GCM, không lộ secret), `email-templates` CRUD, SMTP & Resend thật, `POST /decision` & `POST /bulk-decision`, `GET/POST /me/notifications*`, tracking `hrDecision` / `hrFeedback` / `invitedAt` | **PASS** | `EnterpriseEmailSenderAndCipherTest` + `EnterpriseEmailControllerTest` + `CandidateNotificationControllerTest` + `Wave4RecruitmentV4IntegrationTest` |
| `[FIX-DIRECTIVE]` Opt-in `recruitmentConsentAccepted` (`CV_ONLY` & `RECRUITMENT`) + Privacy gate `RECRUITMENT_CONTACT` cho email ngoài (`IN_APP_ONLY` khi thu hồi) | **PASS** | `SimulationWorkflowTest#recruitmentConsentAcceptedGrantsApplicationConsentsOnlyWhenTrue` + `Wave4RecruitmentV4IntegrationTest#applyWithRecruitmentConsentCoversCvOnlyAndRecruitmentAndRevokingContactStopsExternalEmail` |
| `.\mvnw.cmd -o spotless:apply verify`, ArchUnit `LayerDependencyTest`, `docker compose config --quiet` | **PASS** | Maven `667` run (`0` fail, `0` error, `7` skipped), `LayerDependencyTest` `10/10`, `Spotless` `468` clean, Compose exit `0` |

---

## 5. Lệnh & bài test đã chạy

1. `cd backend; .\mvnw.cmd -o spotless:apply verify` → Exit `0` (`07:10 min`): `Tests run: 667, Failures: 0, Errors: 0, Skipped: 7`; `LayerDependencyTest`: `10/10`; `CorePackageAIntegrationTest`: `45/45`; `SimulationWorkflowTest`: `17/17`; `Wave4RecruitmentV4IntegrationTest`: `3/3`; `spotless:check`: `468` files clean; `JaCoCo`: `589` classes analyzed; built `career-simulation-platform-0.1.0-SNAPSHOT.jar`.
2. `$env:JWT_SIGNING_KEY = "..."; docker compose config --quiet` → Exit `0`.
3. Live packaged JAR boot test (ở lần verify `TASK-07` trước fix-directive; schema `V52` và config khởi động không đổi — `java -jar backend\target\career-simulation-platform-0.1.0-SNAPSHOT.jar --server.port=18399` kết nối container PG17 tạm `task07-live-check` port `15439`, đã dọn dẹp sạch sau khi đo):
   - `/api/health` → `200`, `status: "UP"`, `aiMode: "optional-with-required-fallback"`.
   - `flyway_schema_history` max version → `52`.
   - `/api/v2/scenarios?limit=50` → `200`, `CATALOG_COUNT=15`.

---

## 6. Kết quả & Evidence
- **Maven full gate:** `667` tests executed, **0 failures, 0 errors**. **7 tests skipped** là các test `@EnabledIf` tùy chọn môi trường ngoài (`LocalCareerQuizBootstrapTest`: 2, `StudentAgentIntegrationTest`: 1, `GeminiEmbeddingProviderTest`: 1, `GeminiSynGuidanceLiveTest`: 2, `OpenAiSynGuidanceLiveTest`: 1).
- **ArchUnit (`LayerDependencyTest`):** `10/10` pass — bảo đảm `enterprise` không phụ thuộc `simulation` (`EnterpriseEmailDispatchAccess` tách boundary sạch sẽ).
- **Spotless:** `0` vi phạm format trên toàn bộ `468` file Java.

---

## 7. Phần chưa chạy (nếu có)
- **Giao diện trình duyệt (Frontend UI Wave 4 `TASK-08`):** Chưa chạy browser E2E qua frontend React của `TASK-08` vì `TASK-08` thuộc scope song song của DEV2; toàn bộ API Wave 4 đã được kiểm chứng qua real HTTP calls tới Spring Boot + PostgreSQL 17 trong `Wave4RecruitmentV4IntegrationTest` và live JAR boot.
- **SMTP TLS live server ngoài internet / Gemini live API key:** Đã kiểm chứng Resend HTTP payload thật qua `com.sun.net.httpserver.HttpServer` nội bộ và logic SMTP `jakarta.mail` unit/validation; chưa gửi mail ra SMTP server internet thật.

---

## 8. Known issues / Rủi ro
- `docker compose config --quiet` yêu cầu `JWT_SIGNING_KEY` trong môi trường hoặc `.env` (khi `.env` chưa được khởi tạo trong worktree).
- Khi mở rộng hoặc sửa cột trên bảng cốt lõi được các integration test nâng cấp phiên bản cũ dùng lại (`SecurityCoreUpgradeIntegrationTest --spring.flyway.target=20`), cần duy trì pattern `to_jsonb(...)` fallback nếu DAO có thể chạy ở schema phiên bản trước `V52`.

---

## 9. Ảnh hưởng module liên quan
- `identity` (`CandidateProfile*`, `EnrollmentCvSelector`), `enterprise` (Email config/templates & internal access `EnterpriseEmailDispatchAccess`), `simulation` (Authoring delete, Enrollment/Reapply, Analytics v4, 3-pillar Evaluation/Decision, Candidate Notifications, Application Tracking), `system` (`MigrationPreflightService`, Flyway `V52`).
- Toàn bộ constructor/endpoint cũ đều được giữ tương thích ngược; toàn bộ `667` test được thực thi đều xanh (`7` test môi trường ngoài skip theo điều kiện `@EnabledIf`).

---

## 10. Đề xuất tiếp theo
- Coordinator / DEV2 có thể dùng nhánh `jobvibe_dev1_initialization` để cross-review `TASK-07`, đồng bộ contract với `TASK-08` Frontend, và thực hiện Integrated Browser QA cho toàn bộ luồng Wave 4.
