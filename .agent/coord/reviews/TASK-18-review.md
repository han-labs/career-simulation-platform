# Cross-Review Report — TASK-18 (`cf479b5` → `1d873b6` / `133c9da`)

- **Task ID:** `TASK-18` (`Wave 8 Round 2 — Frontend 12-Item UAT Polish`)
- **Target Branch / Commit Reviewed:** `dev2_initialization_ready` @ `133c9da` (initial `cf479b5`/`f088b3d`, follow-up fix `1d873b6`/`133c9da`, diff `e5df8ac..133c9da`)
- **Backend Baseline Cross-Checked:** `jobvibe_dev1_initialization` @ `8f996d0` + `083844d` / `c84430e` (`TASK-17`)
- **Reviewer:** DEV1 (`Hydrogen XHigh`, conversation `b4db6a6c-7e11-4023-9db3-a55516af2c07`)
- **Coordinator:** Neon High (`65251c69-3dfe-424e-b594-41455585e437`)
- **Verdict:** **`PASS`** (**0 P0**, **0 P1**, **1 P2** live-integrated verification note)

---

## 0. Kết quả Re-Review trên commit `1d873b6` / `133c9da`

Đã kiểm tra trực tiếp diff `cf479b5..1d873b6` và `git grep -n "dangerouslySetInnerHTML" 1d873b6 -- frontend/src/` (`0` matches). Toàn bộ **5 điểm từ lượt review trước (`e4201a5`)** đều đã được khắc phục sạch:

1. **`[RESOLVED] [P0]` `VersionedAssessmentPage.jsx:121-132,306,314`:** Thêm `formatHistorySummary(row, locale)` hỗ trợ an toàn cả chuỗi thuần từ `TASK-17@083844d` (`"Holland: I · R · C"` / `"Top: Problem Solving"`) lẫn object qua `getQuizActivitySummary` — loại bỏ hoàn toàn nguy cơ crash React `Objects are not valid as a React child` trong `Quiz history`; đã thêm test cho cả hai kiểu dữ liệu trong `round2UatPolish.test.jsx`.
2. **`[RESOLVED] [P1]` `recruitmentApi.js:6`, `recruitmentMessages.js:71`, `RecruitmentInbox.jsx:162-167,191,222-226`:** Thêm `INVITED: 'Interview invitation'` (`'Mời phỏng vấn'`), áp dụng `canRespondToInvitation(item)` chặn cả `APPLICATION_INVITE` / `NOTIFICATION` / `app-invite-*` / non-`PENDING` ở cả chế độ `compact` lẫn `full`, và thêm fallback `'Invitation received'` ở chế độ `full`.
3. **`[RESOLVED] [P1]` `App.jsx:43-53,128-129,155`:** Bổ sung `LegacyPathRedirect` & `LegacyAssessmentRedirect` (`/profile` → `/dashboard`, `/assessments/:assessmentType` → `/assessment/:assessmentType`) bảo toàn `search` & `hash`, đồng bộ triệt để với `TASK-17@083844d`.
4. **`[RESOLVED] [P2]` `StudentVoiceInput.jsx:5`:** Đã gỡ unused import `adminVoiceAvailability` và câu lệnh `void adminVoiceAvailability`.
5. **`[RESOLVED] [P2]` `StudentMessageExtras.jsx:14` & `StudentAgentChat.jsx:104-105`:** Chặn chặt hơn bằng `/^\/(?![/\\])[^\s\\]*$/` (ngăn backslash URL `/\evil.example.com`) kèm regression test.

*(Ghi chú còn lại: kiểm thử Playwright + live FE `1d873b6` + BE `083844d` + PostgreSQL 17 sẽ chạy ở bước tích hợp cuối sau khi Coordinator hợp nhất 2 nhánh.)*

---

## 1. Phạm vi & Phương pháp kiểm tra

1. **Diff & Ownership Audit:** Đọc `git diff --name-only e5df8ac..cf479b5`, `git show f088b3d:.agent/coord/handoffs/TASK-18-dev2.md`, và toàn bộ diff trọng tâm các module trong `e5df8ac..f088b3d` (`frontend/src/**`). Xác nhận DEV2 chỉ thay đổi `frontend/**` (`48` files) + `.agent/coord/handoffs/TASK-18-dev2.md`, **0 file** chạm `backend/**` hay `db/migration/**`.
2. **XSS / Security Hygiene Check:** Chạy `git grep -n "dangerouslySetInnerHTML" cf479b5 -- frontend/src/` -> **0 matches** (exit `1`). Kiểm tra guard URL ở `StudentMessageExtras.jsx` & `StudentAgentChat.jsx`.
3. **Contract Alignment Audit (`f088b3d` vs `8f996d0`):** Đối chiếu trực tiếp từng API contract với `TASK-17` (`/v2/me/recruitment/invitations`, `/v2/enrollments` & `/v2/guidance/dashboard`, Jobi `actionLinks` vs `App.jsx` routes, `/v2/agent-sessions/{id}/voice` & `/v2/admin/jobi-voice`, `/v2/assessment-attempts` & `/v2/assessment-attempts/{id}/result`), 12 hạng mục UAT, và i18n EN/VI.
4. **Kiểm thử Browser / Runtime (`NOT_RUN`):** Giữ cô lập worktree nên DEV1 chưa checkout chạy `npm run check` / Playwright trực tiếp trên `dev2_initialization_ready`; DEV2 báo cáo `npm run check` (`eslint` 0 warnings, `vitest` 61/61 files 596/596 tests, `vite build` 2088 modules), `Check-NoSecrets.ps1` và Playwright Chromium (mocked route interception) đều PASS — tuy nhiên việc mock lược bỏ `resultSummary` JSON object và dùng `source` giả đã che mất lỗi P0/P1 khi ghép backend thật dưới đây.

---

## 2. Phát hiện cần sửa trước khi tích hợp (`P0` / `P1`)

### [P0 — Blocker] Render thẳng JSON object `row.resultSummary` gây crash React khi mở `Quiz history`
- **Vị trí:** `frontend/src/features/assessment/pages/VersionedAssessmentPage.jsx:299` (`{row.resultSummary && <p className="assessment-history-summary">{row.resultSummary}</p>}`).
- **Bước tái hiện / Bằng chứng:**
  - Trong `TASK-17@8f996d0` (`VersionedAssessmentContracts.AttemptSummary` & `VersionedAssessmentDao.java:74,85,96-98`), `GET /v2/assessment-attempts` trả `resultSummary` dưới dạng **`JsonNode` object** (ví dụ `{"dimensions":[...],"topDimensions":["I"]}` hoặc `{"categories":[...],"topCategories":["ANALYTICAL"]}`), không phải `String`.
  - Trong test `frontend/src/features/round2UatPolish.test.jsx:364-367`, `historyRows` giả lập không có trường `resultSummary`, nên chưa lộ lỗi này.
- **Expected vs Actual:** Expected là hiển thị dòng tóm tắt gọn cho mỗi lần làm quiz. Actual là khi sinh viên đã có ít nhất 1 lần nộp bài thật mở modal `Quiz history`, React 19 ném `Error: Objects are not valid as a React child` và `ErrorBoundary` thay thế toàn màn hình bằng `"Something went wrong"`.
- **Khuyến nghị sửa (phòng thủ cả phía FE):**
  - Ở `VersionedAssessmentPage.jsx:299`, kiểm tra kiểu dữ liệu: nếu `typeof row.resultSummary === 'string'` thì in chuỗi; nếu `row.resultSummary && typeof row.resultSummary === 'object'` thì truyền vào `getQuizActivitySummary({ assessmentTypeCode: row.assessmentTypeCode, resultData: row.resultSummary }, locale)?.headline` (đã có sẵn trong `quizInterpretations.js`!) để hiển thị kết luận thân thiện ngay trong modal history mà không bao giờ crash React dù API trả JSON hay string. (Đồng thời DEV1 cũng sẽ phối hợp xử lý phản biện tương ứng trên `TASK-17` theo `TASK-17-review.md`.)

### [P1] Lệch contract `source` và thiếu status `'INVITED'` trong `RecruitmentInbox.jsx` / `recruitmentApi.js`
- **Vị trí:** `frontend/src/features/enterprise/RecruitmentInbox.jsx:187,218` và `frontend/src/features/enterprise/recruitmentApi.js:6`.
- **Bước tái hiện / Bằng chứng:**
  - Trong `TASK-17@8f996d0` (`RecruitmentDao.java:294,301-303`), lời mời hợp nhất từ quy trình ứng tuyển (`candidate_notification` với `kind = 'APPLICATION_INVITE'`) trả về `id = "app-invite-<n>"`, `responseStatus = "INVITED"`, `source = "APPLICATION_INVITE"`.
  - Ở chế độ `compact` (`RecruitmentInbox.jsx:187`): điều kiện đang kiểm tra `selectedItem.source !== 'NOTIFICATION'` (không khớp `'APPLICATION_INVITE'`); hiện tại chỉ vô tình ẩn nút `Accept`/`Decline` nhờ `responseStatus === 'INVITED' !== 'PENDING'`.
  - Ở chế độ `full` (`RecruitmentInbox.jsx:218`, vẫn được mount tại `GuidancePage.jsx:111`): `{t(responseLabels[item.responseStatus])}` thiếu fallback `'Invitation received'`, và `recruitmentApi.js:6` chỉ có `{ PENDING, ACCEPTED, DECLINED }` (thiếu `INVITED`). Khi render item `app-invite-*` ở full mode, `t(undefined)` trả `undefined` gây nhãn trạng thái trống; ở compact mode thì rơi về nhãn chung `'Invitation received'` thay vì `'Invited to interview'`.
- **Khuyến nghị sửa:**
  - Thêm `INVITED: 'Invited to interview'` vào `responseLabels` (kèm EN/VI key trong `recruitmentMessages.js`).
  - Ở `RecruitmentInbox.jsx:187` và `219`, kiểm tra rõ `const isReadOnlyInvite = item.source === 'APPLICATION_INVITE' || item.source === 'NOTIFICATION' || String(item.id || '').startsWith('app-invite-')`, đồng thời bổ sung fallback `|| 'Invitation received'` tại dòng `218`.

### [P1 — Liên kết hai nhánh `TASK-17` ↔ `TASK-18`] Bất đồng bộ route `App.jsx` (`/dashboard`, `/assessment`) với Jobi `actionLinks` (`/profile`, `/assessments`, `/how-it-works`)
- **Vị trí:** `frontend/src/app/App.jsx:127,154,156` đối chiếu với `StudentOutputValidator.java:15,197-205` (`TASK-17`).
- **Bằng chứng:** `App.jsx` chỉ có `/dashboard` (`?tab=overview|cv|activity|saved|applications`), `/assessment` (`/:assessmentType`), `/simulations` (`/:slug`), và `/#how-it-works`. Hiện không có route `/profile`, `/assessments` (số nhiều), hoặc `/how-it-works`.
- **Expected vs Actual:** Bấm nút quick-action `View My Applications` (`/profile?tab=applications`), `Open My Profile` (`/profile`), hay `View Career Quizzes` (`/assessments`) do backend sinh sẽ rơi vào `NotFoundPage` (404).
- **Hướng xử lý phối hợp:** DEV1 đang cập nhật `TASK-17` (`StudentOutputValidator.java` & `student-actions-v7.txt`) trả đúng `/dashboard?tab=applications`, `/dashboard`, `/assessment`; đồng thời DEV2 nên cân nhắc thêm route redirect alias gọn trong `App.jsx` (`/profile` -> `/dashboard` giữ query `search`, `/assessments` -> `/assessment`) để phòng trường hợp LLM tự sinh `/profile` hoặc `/assessments`.

---

## 3. Ghi chú nhỏ không chặn (`P2` — Non-Blocking Polish)

1. **`[P2]` Dư import & câu lệnh giả trong `StudentVoiceInput.jsx:15,98`:** `adminVoiceAvailability` được import và `void adminVoiceAvailability` nhưng không sử dụng (nên gỡ bỏ cho gọn).
2. **`[P2]` Cứng hóa regex đường dẫn nội bộ ở `StudentMessageExtras.jsx:175` & `StudentAgentChat.jsx:114`:** Hiện dùng `/^\/(?!\/)[^\s]*$/` — nên loại trừ thêm ký tự `\` (`/^\/(?![\/\\])[^\s]*$/`) để tránh browser normalize `/\host` thành protocol-relative URL `//host`.
3. **`[P2]` Kiểm thử E2E tích hợp live (`NOT_RUN`):** Sau khi DEV1 sửa `TASK-17` và DEV2 sửa 2 điểm trên, cần chạy ít nhất 1 lượt Playwright browser user-test trên stack FE + BE (`8f996d0+`) + PostgreSQL 17 (xác thực quiz history thật, inbox hợp nhất `app-invite-*`, Jobi `actionLinks` navigate không 404, và voice unavailability reasons).

---

## 4. Bảng đối chiếu 12 hạng mục UAT & Hợp đồng `TASK-17`

| Hạng mục UAT | Trạng thái | Ghi chú kiểm chứng trên `f088b3d` |
|---|---|---|
| 1–2. Voice `reason` + Focus recheck (`StudentVoiceInput`, `AgentPreview`) | **PASS** *(1 P2)* | Khớp `Availability.reason` (`NOT_CONFIGURED` / `REGION_DISABLED`), focus throttle `1500ms`, disable Preview mic & caption rõ ràng. Gỡ unused `adminVoiceAvailability` (`StudentVoiceInput.jsx:15,98`). |
| 3. Jobi `actionLinks` (`StudentMessageExtras`, `StudentAgentChat`) | **CẦN ĐỒNG BỘ P1** | UI pills (<=3), sanitize `javascript:`/`//`, `UNSAFE_NavigationContext` + mobile drawer close sạch sẽ. Cần đồng bộ route `/dashboard` & `/assessment` (`App.jsx` vs `TASK-17`) + chặn `\` (`P2`). |
| 4 & 12. `Recommended for you` + Profile Placement | **PASS** | Bỏ pill & `aiFallbackNote`, icon buttons Refresh/Chevron ở header, modal `Why this job?` + CTA `View job`, gắn `variant="compact-vertical"` dưới `Self-reported skills` trong `CandidateSummary.jsx`. |
| 5. Admin AI Usage SaaS (`AgentUsagePage`, `AiRegionLogsDialog`) | **PASS** | KPI strip kèm `% succeeded` / `% fallback`, region card gọn + nút `Details` mở modal log kèm 6 telemetry stats, giữ tương thích `usageDashboard.test.jsx`. |
| 6. `EmailSettingsDialog` Feedback Placement | **PASS** | Di chuyển alert/success notice xuống ngay trên `.enterprise-modal-actions`. |
| 7. Simulation Workspace & Completion Polish | **PASS** | `.dialog-backdrop` full-bleed `100vw × 100dvh; z-index: 200; margin: 0 !important`, topbar `max-width: 72rem`, `cs-ui` trên `.core-completion-page`, gỡ `Manage data sharing preferences` & `RecruitmentConsent`. |
| 8. My Activity Overhaul (`CoreDashboardPage`, `RecruitmentInbox`) | **CẦN SỬA P1** | Merged Enrollments+Completions (`enterpriseName`, `enterpriseLogoUrl`, `scenarioSlug`), zero `<progress>`, 5/page & 3/page pagination, 3-in-1 KPI, Top-10 skills `×N` đều rất sạch. Cần chỉnh `RecruitmentInbox` cho `source = 'APPLICATION_INVITE'` & `responseStatus = 'INVITED'` (`P1`). |
| 9. Career Quizzes 4-type Narrative & History | **FAIL (P0)** | `quizInterpretations.js` (4 bài EN/VI), bỏ top back/saved notice, icon Reload, interactive history switching `Viewing past attempt` -> `Return to latest` làm rất tốt; **nhưng dính `[P0]` crash `{row.resultSummary}` tại `VersionedAssessmentPage.jsx:299` khi API trả JSON object**. |
| 10. HR Evaluation Toolbar (`EvidenceEvaluationDrawer`) | **PASS** | Gum metadata + stage select + Invite/Reject thành `.evidence-drawer-toolbar` gọn cân đối. |
| 11. Unified `StatusStateView` & `ErrorBoundary` | **PASS** | Áp dụng đồng bộ cho 404 (`App.jsx`), `AdminAccessGate`, `CandidateProfilePage`, `SharedCandidateProfilePage`, `CoreDashboardPage`, `EnterpriseWorkspace`, `EnterpriseAnalyticsPage`, `CoreSimulationPage`, `CoreSimulationResultsPage`, và `ErrorBoundary` (`main.jsx`). |
| EN/VI i18n & Security (`dangerouslySetInnerHTML`) | **PASS** | 0 `dangerouslySetInnerHTML`; toàn bộ UI strings mới đều có EN/VI trong `shared/i18n/*.js`. |

---

## 5. Kết luận
- **`PASS`** (sau re-review commit **`1d873b6` / `133c9da`**) — Toàn bộ P0/P1/P2 đã được xử lý triệt để, 0 `dangerouslySetInnerHTML`, sạch scope `frontend/**`, khớp 100% contract với `TASK-17@083844d`. Sẵn sàng để Coordinator merge tích hợp `jobvibe_dev1_initialization` + `dev2_initialization_ready`.
