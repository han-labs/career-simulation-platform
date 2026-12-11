# Cross-Review Report — `TASK-08` (Frontend Wave 4: Enterprise Overhaul, 3-Pillar Fit, Email Delivery & Candidate Re-apply)

- **Reviewer:** DEV1 (`jobvibe_dev1_initialization`)
- **Reviewed Target:** `dev2_initialization_ready` @ `2d44a3834dd3bbe96b3ddbd57f24cef562aa6b8d` (diff `e9eeb84..2d44a383`, 50 files changed: `49` trong `frontend/**` + `.agent/coord/handoffs/TASK-08-dev2.md`)
- **Backend Baseline đối chiếu:** `TASK-07` @ `5128592d5f216ec0d63f49d1d5ca264fc8463c7e` (Flyway `V52`, `spring.jackson.deserialization.fail-on-unknown-properties: true` trong `backend/src/main/resources/application.yml:16-18`)
- **Verdict:** **`REQUEST_CHANGES`** *(Chưa đạt tích hợp end-to-end: phát hiện `4` lỗi `P0` lệch contract FE ↔ BE gây HTTP `400 Bad Request` hoặc mất hiển thị dữ liệu khi nối backend `TASK-07@5128592`, cùng `1` lỗi `P1` và `2` ghi chú `P2`)*

---

## 1. Executive Summary

Về mặt giao diện, bố cục, UX/a11y, i18n EN/VI, phòng thủ XSS và phần lớn luồng nghiệp vụ (`JobWizardPage`, `Recruitment management` + `DELETE` 409, `Analytics` 2 tầng + `CV` download + `PATCH /stage`, `CandidateEditor` + `JobApplyModal` + `Re-apply` + `Applications`), `TASK-08@2d44a383` hoàn thiện rất tốt, không vi phạm file ownership (`0` file ngoài `frontend/**` và handoff).

Tuy nhiên, đối chiếu từng payload request và từng response field giữa code `frontend/**` tại `2d44a383` với DTO/Controller Java thực tế của `TASK-07@5128592` cho thấy **nhiều điểm dùng lại tên trường từ bản nháp `BOARD.md` cũ** thay vì contract Java chốt cuối:
- Do backend bật `spring.jackson.deserialization.fail-on-unknown-properties: true`, các request `PUT /v2/enterprise/email-config`, `POST/PUT /v2/enterprise/email-templates`, `POST /v2/enterprise/applications/{id}/decision`, và `POST /v2/enterprise/applications/bulk-decision` đều sẽ bị Jackson từ chối **`400 Bad Request`**.
- Phía hiển thị response: đọc `EmailTemplate`, `BulkDecisionResponse`, `hasSecret` trên `EmailConfig`, và đặc biệt cấu trúc lồng của `quizAnswers` + `originalWorkSample` trong `WorkSampleModal` / `EvidenceEvaluationDrawer` không khớp schema BE trả ra, dẫn tới trống danh sách template và trắng toàn bộ Q&A Quiz.
- Sở dĩ `562` tests của DEV2 pass là vì mock trong `EnterpriseAnalyticsPage.test.jsx`, `EvidenceEvaluationDrawer.test.jsx`, và `AppShell.test.jsx` đang giả lập theo tên field nháp cũ (`hasSecret`, `kind`/`type`, `subject`, `body`, `processed`, `taskPosition`, `name`, `question`/`answer`) chưa đối chiếu runtime với `TASK-07`.

---

## 2. Ma trận đối chiếu Contract, Bảo mật & PO Requirements (`TASK-07@5128592` × `TASK-08@2d44a383`)

| Hạng mục / Endpoint | FE tại `2d44a383` | BE tại `5128592` | Kết quả |
|---|---|---|---|
| **`POST /v2/scenario-versions/{id}/enrollments`** | `JobApplyModal.jsx:197-205`, `CoreSimulationPage.jsx` gửi `{ cvId, applicantName, applicantEmail, applicantPhone, applicantNote, resubmit }` | `EnrollmentController.EnrollInput` + `EnrollmentServiceImpl` | **PASS** |
| **`GET /v2/enrollments?scenarioVersionId=`** | `CoreSimulationPage.jsx` đọc array/items, `status`, `attemptNumber`, `applicant*` | `EnrollmentController.list` + `ScenarioContracts.Enrollment` | **PASS** |
| **`PUT /v2/me/candidate-profile`** | `profileApi.js:53-62`, `CandidateEditor.jsx`, `CandidateProfileDialog.jsx` (`phone` max 40) | `CandidateProfileContracts.Edit` | **PASS** |
| **Privacy `/profiles/:key`** | `CandidateProfilePage.jsx` (`SharedCandidateProfilePage`), `CandidateProfileDialog.jsx` | `CandidateProfileContracts.Published` (không có `phone`) | **PASS** |
| **`DELETE /v2/enterprise/scenarios/{id}`** | `EnterpriseWorkspace.jsx:confirmDeleteJob` + xử lý `409` → `Hide job instead` | `ScenarioAuthoringController.deleteScenario` | **PASS** |
| **`GET /v2/enterprises/{id}/analytics` & `/participants`** | `EnterpriseAnalyticsPage.jsx`, `CandidateParticipants.jsx` (`OLDEST`, `size=10/20`, `totalCount`, đủ 28 field `AnalyticsParticipant`) | `ScenarioAnalyticsController`, `ScenarioAnalyticsDao` | **PASS** |
| **`GET /v2/enterprise/applications/{id}/cv`** | `recruitmentApi.js:17-26` | `ApplicationEvaluationController.applicationCv` | **PASS** |
| **`PATCH /v2/enterprise/applications/{id}/stage`** | `EvidenceEvaluationDrawer.jsx:90-95` (`{ stage }`: `REVIEWING\|REVIEWED\|INVITED\|NOT_SUITABLE`) | `ApplicationEvaluationContracts.StageUpdateRequest` | **PASS** |
| **`GET /v2/enterprise/applications/{id}/evaluation`** | `WorkSampleModal.jsx`, `EvidenceEvaluationDrawer.jsx` | `ApplicationEvaluationContracts.ApplicationEvaluation` | **FAIL (`P0-4`)** |
| **`GET/PUT /v2/enterprise/email-config`** | `EmailSettingsDialog.jsx` | `EnterpriseEmailContracts`, `EnterpriseEmailServiceImpl` | **FAIL (`P0-1`)** |
| **`POST /v2/enterprise/email-config/test`** | `EmailSettingsDialog.jsx:99` (`{ toEmail }` → `sent, message`) | `EnterpriseEmailContracts.EmailTestRequest/Result` | **PASS** |
| **`GET/POST/PUT/DELETE /v2/enterprise/email-templates`** | `EmailTemplatesDialog.jsx`, `DecisionEmailDialog.jsx` | `EnterpriseEmailContracts.EmailTemplate*` | **FAIL (`P0-2`)** |
| **`POST .../decision` & `/bulk-decision`** | `DecisionEmailDialog.jsx` | `ApplicationEvaluationContracts.*Decision*` | **FAIL (`P0-3`)** |
| **`GET/POST /v2/me/notifications*`** | `NotificationBell.jsx` (`unreadCount, items, body, readAt, createdAt`) | `CandidateNotificationContracts` (`kind` vs `type`) | **PARTIAL (`P1-1`)** |
| **`GET /v2/me/applications`** | `Applications.jsx` (`hrDecision, hrFeedback, attemptNumber, resubmittedAfterReview, invitedAt`) | `ApplicationTrackingContracts.Entry` | **PASS** |
| **Wizard & Deliverable Schema (`JSON` + Quiz)** | `JobWizardPage.jsx` autosave, Step 1 toolbar/preview, Step 2 5 frameworks/brief/open-closed/`JSON` schema, Step 3 presets | `ScenarioAuthoringServiceImpl`, `DeliverableValidator` | **PASS** |
| **XSS, Sidebar 3 tab, Fit wording** | `FormattedJobDescription.jsx` + `TaskRichText.jsx` (inert `<template>` + URL protocol check), `EnterpriseLayout.jsx` (3 tab), `"Fit assessment"` / `"Mức độ phù hợp"` (không dùng `"Result"`) | — | **PASS** *(trừ `P2-1` link work sample)* |

---

## 3. Chi tiết các vấn đề phát hiện

### [P0-1] `EmailSettingsDialog.jsx`: Sai provider `'NONE'`, gửi field thừa `smtpStartTls` (400 Bad Request), và đọc sai `hasSecret`
- **Vị trí:**
  - `frontend/src/features/enterprise/EmailSettingsDialog.jsx:18, 35, 41-42, 65, 72, 78, 130, 148, 194, 197, 202, 215, 218, 236`
  - Liên quan: `frontend/src/features/enterprise/DecisionEmailDialog.jsx:165`
- **Khế ước BE (`TASK-07@5128592`):**
  - `EnterpriseEmailServiceImpl.java:27, 46, 68`: chỉ chấp nhận `PROVIDERS = Set.of("DISABLED", "SMTP", "RESEND")` (không có `'NONE'`).
  - `EnterpriseEmailContracts.java:27-37` (`EmailConfigUpdateRequest`): tên field là **`smtpTls`**, KHÔNG có `smtpStartTls`.
  - `EnterpriseEmailContracts.java:13-25` (`EmailConfigResponse`): trả **`smtpTls`**, **`hasSmtpPassword`**, **`hasResendApiKey`** (KHÔNG có `smtpStartTls` hay `hasSecret`).
- **Nguyên nhân & Tác động:**
  1. Gửi `provider: 'NONE'` bị BE từ chối `400 ("Unsupported email provider.")`.
  2. Gửi `smtpStartTls` bị Jackson từ chối **`400 Bad Request`** trên mọi lệnh `PUT /v2/enterprise/email-config` do `fail-on-unknown-properties: true`.
  3. Đọc `cfg.hasSecret` luôn là `false` và `cfg.smtpStartTls !== false` luôn là `true`, khiến HR không giữ được mật khẩu/API key đã mã hóa khi cập nhật tên/port (`required={!hasSecret}` chặn submit) và luôn thấy checkbox TLS bị bật sai.
- **Cách sửa cụ thể:**
  - Đổi `'NONE'` → `'DISABLED'` tại `EmailSettingsDialog.jsx` và `DecisionEmailDialog.jsx:165` (`!emailConfig.configured || emailConfig.provider === 'DISABLED'`).
  - Đổi toàn bộ `smtpStartTls` → **`smtpTls`** ở GET (`cfg.smtpTls !== false`) và PUT payload (`smtpTls: ...`).
  - Theo dõi riêng `hasSmtpPassword` (`Boolean(cfg.hasSmtpPassword)`) và `hasResendApiKey` (`Boolean(cfg.hasResendApiKey)`), dùng `const hasSecret = provider === 'SMTP' ? hasSmtpPassword : provider === 'RESEND' ? hasResendApiKey : false` và cập nhật lại từ `saved` sau `PUT`.

---

### [P0-2] `EmailTemplatesDialog.jsx` & `DecisionEmailDialog.jsx`: Lệch tên field request/response cho `/v2/enterprise/email-templates`
- **Vị trí:**
  - `frontend/src/features/enterprise/EmailTemplatesDialog.jsx:42, 57-61, 112, 149, 188-192`
  - `frontend/src/features/enterprise/DecisionEmailDialog.jsx:48, 60-65, 73-78, 88-91`
- **Khế ước BE (`TASK-07@5128592`):**
  - `EnterpriseEmailContracts.java:43-59`:
    - `EmailTemplateResponse` trả **`templateType`**, **`subjectTemplate`**, **`bodyTemplate`**, **`defaultTemplate`**.
    - `EmailTemplateUpsertRequest` nhận **`templateType`**, `name`, **`subjectTemplate`**, **`bodyTemplate`**, **`defaultTemplate`** (có `@JsonAlias("isDefault")`, nhưng KHÔNG nhận `kind`, `subject`, `body`).
- **Nguyên nhân & Tác động:**
  - `POST/PUT /v2/enterprise/email-templates` tại `EmailTemplatesDialog.jsx:112` gửi `{ kind, name, subject, body, isDefault }` → Jackson ném **`400 Bad Request`** (`UnrecognizedPropertyException`), không thể tạo/sửa bất kỳ mẫu email nào.
  - Đọc list từ `GET` tìm `kind`, `subject`, `body`, `isDefault` đều ra `undefined` → lọc loại mẫu ra 0 kết quả, `DecisionEmailDialog` `matchingTemplates` luôn `[]`, mở sửa mẫu thấy subject/body trắng, badge ghi `"undefined"`.
- **Cách sửa cụ thể:**
  - Payload gửi `POST`/`PUT`: `{ templateType: kind, name: name.trim(), subjectTemplate: subject.trim(), bodyTemplate: body.trim(), defaultTemplate: isDefault }`.
  - Ở cả hai file, thay mọi chỗ đọc `tpl.kind` → `tpl.templateType`, `tpl.subject` → `tpl.subjectTemplate`, `tpl.body` → `tpl.bodyTemplate`, `tpl.isDefault` → `Boolean(tpl.defaultTemplate ?? tpl.isDefault)`.

---

### [P0-3] `DecisionEmailDialog.jsx`: Sai payload `POST .../decision` & `/bulk-decision` (400 Bad Request) và đọc sai `BulkDecisionResponse`
- **Vị trí:** `frontend/src/features/enterprise/DecisionEmailDialog.jsx:134-156, 179-198`
- **Khế ước BE (`TASK-07@5128592`):**
  - `ApplicationEvaluationContracts.java:117-132`: cả `ApplicationDecisionRequest` và `BulkDecisionRequest` yêu cầu:
    - `decision`: `@NotBlank @Pattern(regexp = "SHORTLISTED|NOT_SUITABLE")` *(không nhận `'INVITE'`/`'REJECT'`)*.
    - `feedbackText`: `@NotBlank @Size(max = 5000)` *(bắt buộc non-blank; BE lưu làm `hrFeedback` hiển thị trên `/dashboard?tab=applications` và thế vào biến `{{feedback}}`)*.
    - `sendEmail`, `templateId`, `customSubject` (`@Size(max=300)`), `customBody` (`@Size(max=10000)`). *(KHÔNG có `subject`, `body` — `fail-on-unknown-properties: true` trả `400`).*
  - `ApplicationEvaluationContracts.java:150-151` (`BulkDecisionResponse`): `{ total, succeededCount, failedCount, results: [{ enrollmentId, succeeded, status, emailStatus, message }] }` *(không có `emailSentCount`, `processedCount`, `processed`)*.
- **Nguyên nhân & Tác động:**
  - Gửi quyết định đơn lẻ hay hàng loạt đều trả `400 Bad Request` (`subject`/`body` unknown, `decision` sai regex, thiếu `feedbackText`).
  - Với bulk response, `result.emailSentCount` và `result.processedCount` luôn `undefined` nên UI không hiển thị số lượng đã xử lý và báo sai trạng thái `"IN_APP_ONLY"` dù mail đã `SENT`.
- **Cách sửa cụ thể:**
  - Map `decision: decision === 'INVITE' ? 'SHORTLISTED' : 'NOT_SUITABLE'`.
  - Gửi đúng keys `{ decision: mappedDecision, feedbackText, sendEmail, templateId: selectedTemplateId || null, customSubject: subject.trim().slice(0, 300), customBody: body.trim().slice(0, 10000) }` (đảm bảo `feedbackText` luôn non-blank, lấy từ `initialFeedback?.trim()` hoặc nội dung composer ≤ 5000 ký tự, hoặc thêm ô nhập riêng ghi chú phản hồi ứng viên).
  - Đọc kết quả bulk từ `result.total` / `result.succeededCount` / `result.failedCount` và `result.results?.some(r => r.succeeded && r.emailStatus === 'SENT')` (và kiểm tra `r.emailStatus === 'FAILED'` hoặc `!r.succeeded`).

---

### [P0-4] `WorkSampleModal.jsx` & `EvidenceEvaluationDrawer.jsx`: Lệch schema `quizAnswers` và `originalWorkSample` khiến mất toàn bộ Q&A Quiz và tên deliverable
- **Vị trí:**
  - `frontend/src/features/enterprise/WorkSampleModal.jsx:16-26, 63-68` (dùng chung trong `EvidenceEvaluationDrawer.jsx:299`)
  - `frontend/src/features/enterprise/EvidenceEvaluationDrawer.jsx:318-323`
- **Khế ước BE (`TASK-07@5128592`):**
  - `ApplicationEvaluationContracts.java:23-42` & `ApplicationEvaluationDao.java:244-328`:
    - `quizAnswers` là `List<QuizAnswerEvidence>`: `[{ taskTitle, questions: [{ questionId, questionText, options, selectedAnswer }] }]`.
    - `originalWorkSample` dùng `position` (thay vì `taskPosition`) và mỗi deliverable dùng `definitionName` (thay vì `name`).
- **Nguyên nhân & Tác động:**
  - FE render `qa.question` và `qa.answer` trực tiếp trên phần tử cha `QuizAnswerEvidence`, khiến cả **WorkSampleModal** lẫn **EvidenceEvaluationDrawer (Pillar 3)** chỉ render thẻ rỗng (`<dt></dt><dd>—</dd>`).
  - Mỗi deliverable hiện tiêu đề fallback `"Submission"` vì đọc `deliv.name` thay cho `deliv.definitionName`, và `task.taskPosition` rơi về `idx + 1`.
- **Cách sửa cụ thể:**
  - Đọc `quizAnswers` theo cấu trúc nhóm lồng `group.questions`:
    ```js
    const flatQuizItems = (quizAnswers || []).flatMap(item =>
      Array.isArray(item?.questions)
        ? item.questions.map(q => ({
            question: q.questionText || q.questionId,
            answer: q.selectedAnswer,
          }))
        : item?.question ? [item] : [],
    )
    ```
  - Trong `OriginalWorkBlocks`: đọc `task.position ?? task.taskPosition ?? idx + 1` và `deliv.definitionName || deliv.name || t('Submission')`, đổi key thành `${deliv.definitionName || deliv.name || dIdx}-${dIdx}`.

---

### [P1-1] `NotificationBell.jsx`: `decisionTone()` kiểm tra `item.type` thay vì `item.kind`
- **Vị trí:** `frontend/src/shared/layout/NotificationBell.jsx:16-21` (và mock `frontend/src/shared/layout/AppShell.test.jsx:428, 439`)
- **Khế ước BE (`TASK-07@5128592`):** `CandidateNotificationContracts.java:9-20` trả `kind: "APPLICATION_INVITE" | "APPLICATION_REJECT"` (không có `item.type` hay `item.hrDecision`).
- **Tác động:** Nếu HR đổi tiêu đề email không chứa từ `"INVIT"`/`"REJECT"` (ví dụ tiêu đề tiếng Việt thuần), `decisionTone` luôn trả `'neutral'` thay vì xanh (`invited`) / xám (`closed`).
- **Cách sửa cụ thể:** Bổ sung `item?.kind` vào dòng 17:
  `const raw = `${item?.kind || ''} ${item?.type || ''} ${item?.hrDecision || ''} ${item?.title || ''}`.toUpperCase()`
  *(cùng lưu ý nhỏ ở dòng 207: BE đặt `resolvedSubject` vào `item.title`, có thể giữ nguyên hoặc ưu tiên nhãn gọn theo `item.kind` và hiển thị subject như tiêu đề dòng).*

---

### [P2-1] `WorkSampleModal.jsx`: Thiếu lọc protocol `https?://` trên `deliv.contentUrl`
- **Vị trí:** `frontend/src/features/enterprise/WorkSampleModal.jsx:31-41`
- **Nguyên nhân & Tác động:** `<a href={deliv.contentUrl}>` đưa thẳng chuỗi `contentUrl` vào `href`. Dù `DeliverableValidator` backend chỉ cho `https` với format `URL`, frontend nên bọc kiểm tra `new URL(...)` cho `http:`/`https:` (tương tự `safeWebsiteUrl` ở `JobDetailView.jsx`) để phòng thủ sâu chống `javascript:` URI nếu có dữ liệu lạ trong DB.

### [P2-2] Mock fixtures trong unit test FE đang phản ánh schema nháp `BOARD.md` cũ thay vì DTO thật `TASK-07@5128592`
- **Vị trí:**
  - `frontend/src/features/enterprise/EnterpriseAnalyticsPage.test.jsx` (`hasSecret`, `type`, `subject`, `body`, `processed`, `emailSentCount`, `taskPosition`, `name`, `question`, `answer`)
  - `frontend/src/features/enterprise/EvidenceEvaluationDrawer.test.jsx` (`taskPosition`, `name`, `question`, `answer`)
  - `frontend/src/shared/layout/AppShell.test.jsx` (`type` thay vì `kind`)
- **Tác động:** Khi DEV2 cập nhật `P0-1..4` và `P1-1`, bắt buộc cập nhật đồng bộ mock trong 3 file test này theo đúng JSON schema thực tế của `TASK-07@5128592`.

---

## 4. Hướng dẫn bước tiếp theo cho DEV2

1. Sửa dứt điểm 4 lỗi `P0` (`P0-1` đến `P0-4`) + `P1-1` + `P2-1/P2-2` trên nhánh `dev2_initialization_ready`.
2. Chạy lại `cd frontend; npm run check` (đảm bảo `0` warning ESLint, toàn bộ Vitest pass với mock schema thật của `TASK-07`, build Vite xanh) + test lại nhanh kịch bản `DecisionEmailDialog` / `EmailSettingsDialog` / `EmailTemplatesDialog` / `WorkSampleModal` / `EvidenceEvaluationDrawer`.
3. Gửi lại `[REVIEW_READY][TASK-08]` để Coordinator và DEV1 verify chéo, sau đó tiến hành tích hợp full-stack thật với `TASK-07@5128592`.
