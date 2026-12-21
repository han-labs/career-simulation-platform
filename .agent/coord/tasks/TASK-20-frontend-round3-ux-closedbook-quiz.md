# TASK-20 (DEV2 — Frontend): Wave 8 Round 3 — UX Polish, Unified Employer Responses, Server-Anchored Closed-Book & Quiz Answer Key

- **Owner:** DEV2 (`5bea377b-3036-4fb5-94e9-0e99b48c5218`, branch `dev2_initialization_ready`)
- **Scope:** `frontend/**` ONLY (never modify `backend/**`!)
- **Base sync:** First run `git merge jobvibe_refactor_plan` in your worktree to pull `e286269` + Wave 8 Round 3 briefs.
- **Hard Rules:**
  - Read `.agent/lessons-learned.md`, `.agent/AGENTS.md`, and `.agent/coord/BOARD.md` (Wave 8 Round 3 contracts).
  - ZERO `dangerouslySetInnerHTML`. Full VI + EN i18n coverage. Keep all existing + new Vitest suites green.

---

## Deliverables (6 Focused Frontend Workstreams)

### 1. `Recommended for you` — Single-Row Horizontal Scroll on Narrow Viewports (UAT #1)
- **`RecommendedJobsSection.jsx` + `recommendations.css`:**
  - In `variant="horizontal"` (Jobs page): when viewport narrows (tablet/mobile or smaller window), keep cards on **ONE single horizontally scrollable row** (`display: flex; flex-wrap: nowrap; overflow-x: auto; scroll-snap-type: x mandatory; gap: 14px;`) with clean card `flex: 0 0 min(290px, 82vw); scroll-snap-align: start;` and subtle thin scrollbar — NEVER wrap cards into a tall multi-row stack!
  - Keep `variant="compact-vertical"` on Profile page cleanly stacked vertically under Skills as already approved.

### 2. My Activity Polish — Clean Skills, Compact Button, Remove 3-Metric Card (UAT #2 & #3)
- **`CoreDashboardPage.jsx` + `profiles.css`:**
  - **Practiced skills:** Remove the `×4`, `×2` count badges completely from the rendered pills! (Keep the count + recency sorting logic internally to pick the Top 10 skills only.)
  - **Remove the 3-metric summary card** (`5 Enrollments | 5 Completions | 1 Quizzes completed`) from the right column completely!
  - **Compact `View submitted work` button:** Reduce button padding, font-size, and min-width (`btn-sm` / compact proportions, e.g., `height: 32px; padding: 0 12px; font-size: 12.5px`) so it sits cleanly and proportionally on each row without dominating the card!

### 3. Upgrade `Recruitment invitations` → `Employer responses` (Phản hồi từ doanh nghiệp) with Search, Filter & Sort (UAT #4)
- **`RecruitmentInbox.jsx` + `recruitmentApi.js` + `recruitmentMessages.js`:**
  - Rename the My Activity card header from `Recruitment invitations` to **`Employer responses`** (VI: **`Phản hồi từ doanh nghiệp`**).
  - Support ALL statuses cleanly with distinct compact pills:
    - `INVITED` / `PENDING` / `ACCEPTED` → blue/green badge (`Interview invitation` / `Mời phỏng vấn`, `Invitation accepted` / `Đã chấp nhận`)
    - `NOT_SUITABLE` / `DECLINED` → muted rose/slate badge (`Polite rejection` / `Từ chối lịch sự`)
    - `FEEDBACK` → soft indigo badge (`HR feedback` / `Nhận xét HR`)
  - **Compact inline list (My Activity right column):** Show ONLY the **3 most recent** items, low text (Job Title, Company Name, Status badge, short Date/Time). Clicking any row opens its clean detail `Dialog` modal (full HR message + link to the job if `scenarioSlug` exists).
  - **"View all" (`Xem thêm`) Modal/Drawer:** When there are > 3 items (or via a clean `"View all"` button in the card header/footer), open a clean, low-text modal featuring:
    - Compact **Search input** (filters by job title, company name, or message)
    - Compact **Category filter pills** (`All` / `Invited` / `Not suitable` / `Feedback`)
    - Compact **Sort dropdown** (`Newest` / `Oldest`)
    - Clicking any item opens/expands its full HR message cleanly!

### 4. Closed-Book Hardening — Server-Anchored Countdown, Copy/PrintScreen Guard, Retake Feedback & HR Wizard Settings (UAT #6)
- **A. Server-Anchored Countdown Timer (`CoreSimulationPage.jsx`):**
  - Replace local `useState(0)` elapsed counter for Closed-Book attempts with a **server-anchored countdown** calculated from `enrollment.deadlineAt` (or `enrollment.startedAt + (closedBookPolicy?.timeLimitMinutes ?? estimatedMinutes ?? 45) * 60_000`)!
  - Exiting and re-entering the page NEVER resets the clock!
  - Display clear remaining countdown (`MM:SS`, turning amber `< 5 min` and red `< 1 min`).
  - When countdown reaches `00:00`: lock further editing in the task form, show a clear inline/modal notice (`"Time limit reached. Please review and submit your saved work."`), and let the candidate submit their saved draft!
- **B. Copy / Cut / Text Selection & PrintScreen Deterrence (`useAttemptIntegrity.js` + `CoreSimulationPage.jsx`):**
  - In Closed-Book restricted mode:
    - Block `copy` and `cut` events on the task prompt/workspace (with polite non-blocking inline warning `"Copying question content is disabled in Closed-Book mode"`).
    - Apply `user-select: none` CSS class on the Closed-Book task brief/instructions container (NEVER on the candidate's own `<textarea>`/`<input>` so typing & editing remain smooth!).
    - Detect `PrintScreen` keydown → display an integrity warning toast AND record an integrity event cleanly.
  - Initialize `interruptionCount` from `enrollment.interruptionCount ?? 0` (server persisted!) so refreshing never resets the count to 0!
  - When `interruptionCount > (closedBookPolicy?.maxInterruptions ?? 3)`: display a prominent serious red warning banner to the candidate (`"Warning: Interruption limit exceeded (X/3). Your attempt integrity flag will be highlighted to HR."`).
- **C. Clean Retake Limit Error Handling (`CoreSimulationPage.jsx`):**
  - When backend returns `409 CONFLICT` on Closed-Book retake limit (`maxAttempts`), render a clean, clear informative message explaining that this Closed-Book assessment allows limited attempts and linking cleanly to their existing submitted work.
- **D. HR Job Wizard — Closed-Book Settings (`EnterpriseWorkspace.jsx` / `WizardStepTasks.jsx`):**
  - When HR toggles **Closed-Book** (`researchAllowed = false`), reveal a compact, clean **Closed-Book policy** row with 3 optional numeric fields prefilled with safe defaults:
    - `Time limit (min)` (default `45`, min `5`, max `240`)
    - `Max interruptions before alert` (default `3`, min `1`, max `20`)
    - `Max attempts` (default `1`, min `1`, max `5`)
  - Send `closedBookPolicy: { timeLimitMinutes, maxInterruptions, maxAttempts }` cleanly on save/publish inside job metadata!

### 5. Quick Screening Quiz — Optional Correct Answer Key in Job Wizard + Honest Verdict Display (UAT #6)
- **`WizardStepQuiz.jsx`:**
  - For multiple-choice (`SINGLE_CHOICE`) screening questions, add a clean optional control next to each option (or compact `"Mark correct answer (optional)"` toggle/radio) so HR can designate a **`correctOption`** for knowledge questions, OR leave it unselected for logistics/open screening questions (update the subtitle from `"Not graded"` to `"Optional answer key: mark a correct option for knowledge checks, or leave blank for HR logistics questions."`).
- **`EvidenceEvaluationDrawer.jsx`:**
  - Render Quiz verdicts accurately:
    - `CORRECT` → green pill (`Correct` / `Đúng`)
    - `INCORRECT` → red pill (`Incorrect` / `Sai`)
    - `HR_REVIEW` / `INFO_ONLY` → neutral slate pill (`HR Info` / `Thông tin HR`)

### 6. HR Evaluation Drawer — Prominent Top Closed-Book Integrity Alert Banner (UAT #6)
- **`EvidenceEvaluationDrawer.jsx` + `evidenceDrawer.css`:**
  - Read `evaluation.integrityAlert` (`closedBook`, `totalInterruptions`, `tabHiddenCount`, `fullscreenExitCount`, `maxInterruptions`, `attemptNumber`, `durationMinutes`, `flaggedHighRisk`).
  - Whenever `integrityAlert?.closedBook && (integrityAlert.totalInterruptions > 0 || integrityAlert.flaggedHighRisk)`:
    - Render a crisp, unmistakable **Integrity Alert Banner at the VERY TOP of the Evaluation Drawer** (right below candidate header, BEFORE Pillar 1 CV match!):
      - Amber warning when `1 <= totalInterruptions <= maxInterruptions`: `"Closed-Book integrity notice: X focus/screen interruption(s) recorded (Tab/window: A · Fullscreen exit: B) · Attempt #N."`
      - Red high-risk alert when `flaggedHighRisk === true` (`totalInterruptions > maxInterruptions`): `"High-risk Closed-Book alert: X interruptions exceeded threshold (max Y) — review submission carefully in interview."`
  - Keep existing integrity details cleanly consistent with zero contradiction.

---

## Verification & Handoff Protocol
1. Run `cd frontend && npm run check` (ESLint `0` warnings + ALL Vitest suites + `vite build`; use `VITEST_MAX_WORKERS=2` if needed on Windows).
2. Run `.\scripts\Check-NoSecrets.ps1` — `0` leaks & `0` `dangerouslySetInnerHTML`.
3. Commit cleanly on `dev2_initialization_ready`, write `.agent/coord/handoffs/TASK-20-dev2.md`, and send `[REVIEW_READY]` with commit SHA to DEV1 (`b4db6a6c-7e11-4023-9db3-a55516af2c07`) and Coordinator (`65251c69-3dfe-424e-b594-41455585e437`).
