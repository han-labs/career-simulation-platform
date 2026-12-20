# Cross-Review Report — TASK-17 (`8f996d0` / `a1c5805`) vs TASK-18 (`cf479b5` / `f088b3d`)

- **Reviewer:** DEV2 (`dev2_initialization_ready`)
- **Reviewed Commit / Branch:** `8f996d0` (code) & `a1c5805` (handoff) on `jobvibe_dev1_initialization` (read-only audit via `git diff e5df8ac..a1c5805` & `git show a1c5805:.agent/coord/handoffs/TASK-17-dev1.md`)
- **Compared Against:** `cf479b5` / `f088b3d` (`TASK-18` frontend) & `App.jsx` routing
- **Verdict:** **`CHANGES_REQUESTED`** (**2 P1 integration blockers**, 2 P2 non-blocking/verification notes)

---

## 1. Contract & Alignment Matrix

| Check | Backend (`TASK-17`) | Frontend (`TASK-18`) | Result |
|---|---|---|---|
| **1. Unified Invitations (`/v2/me/recruitment/invitations` & `/v2/student/invitations`)** | Hợp nhất `recruitment_invitation` + `candidate_notification(kind='APPLICATION_INVITE')` (`sentAt`, `source='APPLICATION_INVITE'\|'RECRUITMENT_INVITATION'`, `responseStatus='INVITED'` cho app-invite, `scenarioSlug`, dedup, newest-first). `respond(...)` chặn `app-invite-*` sạch bằng `CoreValues.invalid`. | `RecruitmentInbox.jsx` (`variant="compact"`) gọi `/v2/me/recruitment/invitations`, dùng `sentAt` & `scenarioSlug` cho card + modal `View job`, fallback an toàn label khi không phải `PENDING`. (Ghi chú P2-1 về `responseLabels` `'INVITED'` & guard `source`). | **PASS (P2 note)** |
| **2. `GET /v2/enrollments` & `/v2/guidance/dashboard`** | `ScenarioContracts.Enrollment` thêm `enterpriseName`, `enterpriseLogoUrl`, `scenarioSlug` (giữ đủ overloads); `EnrollmentDao.list` khi `after <= 0` sort `COALESCE(completed_at, started_at, enrolled_at) DESC, id DESC`. | `CoreDashboardPage.jsx` đọc trực tiếp `enterpriseName`, `enterpriseLogoUrl`, `scenarioSlug` trên từng `enrollment` và merge với `completions`. | **PASS** |
| **3. Jobi `actionLinks` allowlist & fallback** | Schema đóng `actionLinks` (tối đa 3 items) và sanitize control chars / external URL. **Tuy nhiên `ALLOWED_ACTION_ROUTE` & `deriveActionLinks` lại phát hành `/profile`, `/profile?tab=applications`, `/assessments`, `/assessments/{code}`, `/how-it-works` không tồn tại trong `App.jsx`!** | `StudentMessageExtras.jsx` & `StudentAgentChat.jsx` điều hướng trực tiếp qua router tới `link.route` (`^\/(?!\/)[^\s]*$`). Khi người dùng click các CTA này trên app thật sẽ rơi vào trang **404 Page not found**. | **FAIL (`P1-2`)** |
| **4. Voice `Availability.reason` & 503 messages** | `JobiVoiceController` trả `{ available, provider, reason }` (`REGION_DISABLED` / `NOT_CONFIGURED` / `null`) và 503 message rõ ràng không lộ key. | `jobiVoiceApi.js`, `StudentVoiceInput.jsx`, `AgentPreview.jsx` khớp chính xác `"REGION_DISABLED"` & `"NOT_CONFIGURED"` trên cả Student chat và Admin Preview. | **PASS** |
| **5. Assessment History & `/v2/assessment-attempts/{id}/result`** | `/assessment-attempts/{id}/result` trả đúng mọi `attempt` đã `SUBMITTED` thuộc owner. **Tuy nhiên `VersionedAssessmentDao.history` gán raw JSON `r.result_data::text` vào `JsonNode resultSummary` (`AttemptSummary`).** | `VersionedAssessmentPage.jsx` render `{row.resultSummary}` trực tiếp trong JSX dưới dạng chuỗi mô tả tóm tắt -> sẽ ném lỗi React **`Objects are not valid as a React child`** khi chạy với `TASK-17` thật! | **FAIL (`P1-1`)** |
| **6. Migrations, Security & Scope Hygiene** | `git diff --name-only e5df8ac..a1c5805` xác nhận **0** thay đổi trong Flyway `V1–V55`; không lộ key/PII trong log hay response; SQL đều tham số hóa. Testcontainers suite chưa chạy trên local do Docker dừng (`P2-2`). | 0 `dangerouslySetInnerHTML`, `Check-NoSecrets.ps1` PASS. | **PASS (`P2-2` note)** |

---

## 2. Detailed Findings

### [P1-1 — Blocker] `AttemptSummary.resultSummary` là `JsonNode` (raw `result_data`), gây crash React runtime khi mở `Quiz history`
- **Vị trí:**
  - `backend/src/main/java/edu/hcmute/careersim/assessment/dao/VersionedAssessmentDao.java:74, 83-94`
  - `backend/src/main/java/edu/hcmute/careersim/assessment/dto/VersionedAssessmentContracts.java:73`
  - Consumer phía frontend: `frontend/src/features/assessment/pages/VersionedAssessmentPage.jsx` (`{row.resultSummary && <p className="assessment-history-summary">{row.resultSummary}</p>}`)
- **Thực tế trong code:** `VersionedAssessmentDao.history(long owner)` select `r.result_data::text AS result_summary` rồi parse thành JSON Object/Tree (`CoreValues.json(rawSummary)`) vào trường `JsonNode resultSummary` (ví dụ `{"dimensions":[...],"topDimensions":["I"]}`). Tuy nhiên trong `TASK-17-dev1.md`, tên trường `resultSummary` dễ hiểu nhầm là chuỗi text tóm tắt.
- **Tác động:** Khi ghép `TASK-17` + `TASK-18` và mở dialog **Quiz history** có ít nhất 1 bài quiz đã nộp, React sẽ throw `Error: Objects are not valid as a React child (found: object with keys ...)` và làm sập UI vào `ErrorBoundary`.
- **Hướng khắc phục:**
  - **Phía Backend (`TASK-17`):** Trả `String resultSummary` là chuỗi tóm tắt ngắn an toàn (ví dụ trích top dimensions/categories như `"Top: I · R"` hoặc `"Top: Analytical"`), hoặc đổi tên field JSON thô thành `JsonNode resultData` (nếu cần giữ object) để đúng ngữ nghĩa `Summary`.
  - *(Song song khuyến nghị DEV2 khi nhận fix: vẫn bọc guard `typeof row.resultSummary === 'string' ? ... : getQuizActivitySummary(...)` ở frontend để chống crash tuyệt đối ở mọi phiên bản API.)*

### [P1-2 — Blocker] `StudentOutputValidator.deriveActionLinks` & allowlist trỏ tới route không tồn tại (`/profile`, `/assessments`, `/how-it-works`) gây 404
- **Vị trí:**
  - `backend/src/main/java/edu/hcmute/careersim/guidance/agent/domain/StudentOutputValidator.java:194-196, 253, 256, 261`
  - `backend/src/main/resources/guidance/prompts/student-actions-v7.txt:19`
  - `frontend/src/app/App.jsx:94-133` (danh sách route thật của React Router)
- **Thực tế trong code:**
  - `StudentOutputValidator` đang emit fallback CTA links:
    - `"/profile?tab=applications"` (`View My Applications`) — **404** (route thật là `/dashboard?tab=applications`)
    - `"/profile"` (`Open My Profile`) — **404** (route thật là `/dashboard`)
    - `"/assessments"` (`View Career Quizzes`) — **404** (route thật là `/assessment` — số ít!)
  - Đồng thời `ALLOWED_ACTION_ROUTE` & prompt `student-actions-v7.txt` hướng dẫn model sinh `/profile`, `/assessments/{code}`, `/how-it-works` — toàn bộ các path này đều rơi vào `<Route path="*" element={<NotFoundPage />} />` vì `App.jsx` chỉ đăng ký:
    - `/simulations` và `/simulations/:slug`
    - `/dashboard` (kèm `?tab=overview|cv|activity|saved|following|applications`)
    - `/assessment` và `/assessment/:assessmentType`
    - `/` (landing / how it works)
- **Tác động:** Nút Quick Action của Jobi trên giao diện Student Chat dẫn thẳng người dùng tới trang lỗi **404 Page not found**.
- **Hướng khắc phục:** Sửa `ALLOWED_ACTION_ROUTE`, `deriveActionLinks`, prompt `student-actions-v7.txt` và `StudentOutputValidatorActionLinksTest` dùng đúng canonical routes của frontend:
  - `/simulations`, `/simulations/[a-z0-9-]+`
  - `/dashboard`, `/dashboard\\?tab=(overview|cv|activity|saved|following|applications)`
  - `/assessment`, `/assessment/[A-Za-z0-9_-]+` (khớp code như `RIASEC`, `INTERESTS`, `ABILITIES`, `WORK_ACTIVITIES`)
  - `/` (nếu cần trang chủ).

### [P2-1 — Informational / Integration Polish] Trạng thái `"INVITED"` & `source = "APPLICATION_INVITE"` trong Invitations
- **Vị trí:** `RecruitmentDao.java:727-737` & `RecruitmentService.java:958-962` vs `RecruitmentInbox.jsx` & `recruitmentApi.js`.
- **Chi tiết:** `applicationInviteInbox` trả `id = "app-invite-<n>"`, `responseStatus = "INVITED"`, `source = "APPLICATION_INVITE"`. Backend đã bảo vệ đúng ở `PUT respond(...)`. Phía frontend `TASK-18` hiện hiển thị fallback `"Invitation received"` cho `"INVITED"` và chỉ hiện nút Accept/Decline khi `'PENDING'`. Khi tích hợp có thể bổ sung key `'INVITED': 'Invited to interview'` vào `recruitmentApi.js` / `recruitmentMessages.js` và nới guard frontend check `!String(id).startsWith('app-invite-')` cho đồng bộ hoàn toàn.

### [P2-2 — Verification Note] Chưa chạy SQL DAO mới trên PostgreSQL 17 thật (Testcontainers)
- **Vị trí:** `.agent/coord/handoffs/TASK-17-dev1.md` Section 7 (`RecruitmentDao.applicationInviteInbox`, `EnrollmentDao.companyMetadata` / `list`, `VersionedAssessmentDao.history`).
- **Chi tiết:** Các unit test mock `JdbcTemplate` (39/39 targeted, 513/513 non-Docker) và `MigrationInventoryTest` đều PASS, song 28 integration classes dùng PostgreSQL 17 (`*IntegrationTest`) bị `BLOCKED` do `com.docker.service` tắt trên máy local. Cần chạy `cd backend; .\mvnw.cmd verify` sau khi DEV1 sửa 2 điểm P1 trên môi trường có Docker chạy để xác nhận thực thi SQL thật trên PG17.

---

## 3. Kết luận
**`CHANGES_REQUESTED`.** Kiến trúc bảo mật, bảo toàn `V1–V55`, overload tương thích ngược, Voice `reason` và Enrollment company metadata của `TASK-17` đạt chất lượng tốt; tuy nhiên cần DEV1 chỉnh **2 lỗi P1 (`P1-1` kiểu dữ liệu/format của `AttemptSummary.resultSummary` và `P1-2` canonical route `/dashboard` & `/assessment` trong `StudentOutputValidator` + prompt)** trước khi tích hợp cùng `TASK-18`.
