# Cross-Review Report — TASK-20 (Frontend Round 3)

- **Reviewer:** DEV1 (`b4db6a6c-7e11-4023-9db3-a55516af2c07`)
- **Target Branch / Commits:** `dev2_initialization_ready` — Code commit `e8eefb6` | Handoff `2e14f89` ([TASK-20-dev2.md](file:///C:/Users/huynh/.gemini/antigravity/worktrees/career-simulation-platform/jobvibe_dev1_initialization/.agent/coord/handoffs/TASK-20-dev2.md))
- **Diff Reviewed:** `git diff 6141180..e8eefb6` (`22` files modified strictly inside `frontend/**`, `0` backend files touched)
- **Verdict:** **`PASS`** (Contract & AC aligned with `TASK-19@c8cd26b` / `TASK-19b@21ee895`; ready for Coordinator merge + integrated full-stack verification)

---

## 1. Kiểm tra AC & Alignment từng Workstream (Audit trên diff `6141180..e8eefb6`)

| Workstream | Kết quả kiểm tra trên diff | Alignment với Backend (`TASK-19`/`19b`) |
|---|---|---|
| **WS1 — Single-row horizontal `Recommended for you`** | **PASS.** `CoreCatalogPage.jsx` chuyển sang `variant="horizontal"`; `RecommendedJobsSection.jsx` áp `.reco-section--horizontal`; `recommendations.css` (`@media (max-width: 1080px)`) thiết lập `flex-wrap: nowrap; overflow-x: auto; scroll-snap-type: x mandatory` với card `flex: 0 0 min(290px, 82vw)` và `.reco-section { min-width: 0; max-width: 100%; overflow-x: hidden }` chống tràn ngang, trong khi `compact-vertical` trên Profile vẫn giữ nguyên. | Không đổi API `/v2/me/jobs/recommended`. |
| **WS2 — My Activity Polish** | **PASS.** `CoreDashboardPage.jsx` bỏ hẳn `.activity-kpi-card`, bỏ badge `×count` trên chip `Practiced skills` (vẫn giữ sắp xếp Top 10 nội bộ), và thu nhỏ nút `View submitted work` qua `.activity-view-work-btn` (`height: 32px; min-height: 32px; min-width: 0; padding: 0 12px` trong `profiles.css`). | Đồng bộ trực tiếp với `TASK-19b` Gate 3 (anti-farm skill list). |
| **WS3 — `Employer responses` Inbox + Modal Search/Filter/Sort** | **PASS.** `RecruitmentInbox.jsx`, `recruitmentApi.js`, `recruitmentMessages.js`, `profiles.css` đổi nhãn sang `Employer responses` / `Phản hồi từ doanh nghiệp`; compact hiển thị Top 3 mới nhất + mở `View all` Dialog hỗ trợ Search (job/company/body/nextStep), Filter (`All`/`Invited`/`Not suitable`/`Feedback`), Sort (`Newest`/`Oldest`), `Load more responses` (`nextBefore`), màu badge riêng cho `NOT_SUITABLE` & `FEEDBACK`. | Khớp `RecruitmentDao`/`RecruitmentService` (`INVITED`, `NOT_SUITABLE`, `FEEDBACK`). |
| **WS4 — Closed-Book Hardening & Policy Wizard** | **PASS.** `CoreSimulationPage.jsx` ưu tiên `enrollment.deadlineAt` cho countdown `MM:SS` (amber `< 5m`, red `< 1m`), khóa `<fieldset disabled={... || isTimeExpired}>` nhưng vẫn giữ nút `Submit task` và `onSubmit` gửi được `FINAL` tại `00:00`. `useAttemptIntegrity.js` khởi tạo từ `enrollment.interruptionCount ?? 0`, chặn `copy`/`cut` đề bài (`handleCopyCut` + `.core-closed-book-prompt` cho phép select trong `input`/`textarea`), bắt `PrintScreen` gửi `TAB_HIDDEN`, hiển thị banner đỏ khi vượt `maxInterruptions` và banner `409 CONFLICT` retake limit. `WizardStepExperience.jsx` + `wizardUtils.js` gửi/đọc `closedBookPolicy` (`5..240`, `1..20`, `1..5`). | Khớp hoàn toàn `ScenarioContracts.ClosedBookPolicy`, `Enrollment.{deadlineAt, closedBookPolicy, interruptionCount}`, `V39` enum `TAB_HIDDEN`, và `EnrollmentServiceImpl` `409 CONFLICT`. |
| **WS5 — Quick Screening Quiz Optional `correctOption` & Honest Verdicts** | **PASS.** `WizardStepQuiz.jsx` & `wizardUtils.js` cho phép HR bật/tắt tùy chọn `correctOption` cho câu `SINGLE_CHOICE` và tự cập nhật/xóa key khi sửa text option; `EvidenceEvaluationDrawer.jsx` + `evidenceDrawer.css` render pill `CORRECT`, `INCORRECT`, `HR_REVIEW`/`INFO_ONLY` và chỉ hiển thị badge `knowledgePassed/knowledgeTotal` khi `knowledgeTotal > 0` (tránh hiện `0/0` khi chỉ có câu `HR_REVIEW`). | Khớp `ScreeningQuestion.correctOption` và `ApplicationEvaluationAiAdapter.evaluateQuiz` (`CORRECT`, `INCORRECT`, `HR_REVIEW`). |
| **WS6 — Top Closed-Book Integrity Alert Banner** | **PASS.** `EvidenceEvaluationDrawer.jsx` đọc `evaluation.integrityAlert` (`closedBook`, `totalInterruptions`, `maxInterruptions`, `tabHiddenCount`, `fullscreenExitCount`, `attemptNumber`, `durationMinutes`, `flaggedHighRisk`) và render `.evidence-integrity-top-banner` (`warning` hoặc `danger`) ngay đầu drawer phía trên Pillar 1. | Khớp 100% `ApplicationEvaluationContracts.IntegrityAlertSummary`. |

---

## 2. Phát hiện chi tiết (Non-Blocking Informational Note)
- **[P3 — Informational / Defense-in-depth]** Tại `frontend/src/features/enterprise/RecruitmentInbox.jsx` (`canRespondToInvitation`, dòng 21–35):
  - Hiện hàm kiểm tra `if (item.responseStatus !== 'PENDING') return false;` trước rồi kiểm tra `source` (`APPLICATION_INVITE`, `APPLICATION_REJECT`, `APPLICATION_FEEDBACK`, `NOTIFICATION`) và `idStr.startsWith('app-')`.
  - Với backend `TASK-19`, nguồn dự phòng `EVALUATION_FEEDBACK` (`id = "eval-feedback-*"`) luôn có `responseStatus` là `'INVITED' | 'NOT_SUITABLE' | 'FEEDBACK'` (không bao giờ `'PENDING'`), nên `canRespondToInvitation` hiện tại trả `false` an toàn và backend cũng chặn `DOMAIN_VALIDATION`.
  - **Gợi ý nhẹ (tùy chọn sau):** nếu chỉnh file này ở vòng sau, có thể thêm `source === 'EVALUATION_FEEDBACK' || source === 'APPLICATION_REVIEW' || idStr.startsWith('eval-')` vào `canRespondToInvitation` để đối xứng hoàn toàn với `RecruitmentService.respond`. Không cần chặn merge.

---

## 3. Scope kiểm tra & Trạng thái chạy test
- **Đã tự kiểm tra trực tiếp:** Toàn bộ `git diff 6141180..e8eefb6` qua Git, đối chiếu từng payload field, i18n EN/VI (`recruitmentMessages.js`, `simulationMessages.js`, `workspaceMessages.js`), CSS tokens (không dùng Tailwind, không dùng emoji, không `dangerouslySetInnerHTML`), và kiểm tra đối xứng hợp đồng API với `TASK-19@c8cd26b` / `TASK-19b@21ee895`.
- **Chưa tự chạy trong worktree DEV1:** `npm run check` và browser E2E trên nhánh `dev2_initialization_ready` chưa chạy lại độc lập trong worktree riêng này (tuân thủ nguyên tắc không chạm nhánh/worktree khác). Ghi nhận kết quả DEV2 đã báo tại `2e14f89`: `eslint` 0 warnings, `vitest` 62/62 files (602/602 tests), `vite build` 2088 modules, Playwright Chromium E2E `E2E_ROUND3_ALL_PASSED` với mocked APIs. **Live full-stack integration** (`TASK-19b` + `TASK-20`) chờ Coordinator ghép hai nhánh và chạy thực tế.
