# TASK-18 (DEV2 — Frontend): Wave 8 Round 2 Comprehensive UAT Polish (12 Items)

- **Owner:** DEV2 (`5bea377b-3036-4fb5-94e9-0e99b48c5218`, branch `dev2_initialization_ready`)
- **Scope:** `frontend/**` ONLY (never modify `backend/**`!)
- **Base sync:** First run `git merge jobvibe_refactor_plan` in your worktree to pull the latest integrated Wave 8 Round 1 state (`0a7953c` + Wave 8 Round 2 task briefs).
- **Hard Rules:**
  - Read `.agent/lessons-learned.md`, `.agent/AGENTS.md`, and `.agent/coord/BOARD.md` (Wave 8 Round 2 contracts).
  - ZERO `dangerouslySetInnerHTML`. Full VI + EN i18n coverage. Consistent JobVibe design system tokens.
  - Every single one of the 12 UAT items below was directly observed by the Product Owner on screenshots — do NOT skip or partially implement any item!

---

## Deliverables (All Frontend UAT Items)

### 1. Voice STT Clear Availability State (UAT #1 & #2)
- **`StudentVoiceInput.jsx`:**
  - Re-check `voiceStatus(id)` not only when `visible` becomes true, but also on `window.focus` (throttled cleanly) so when Admin saves a Groq key, switching back to Candidate tab activates the mic immediately without F5.
  - When `!provider`: read `status?.reason` (`NOT_CONFIGURED` vs `REGION_DISABLED`) and show a helpful tooltip/aria-label (e.g. `"Voice input is not configured yet (Admin → Voice Settings)"` or `"Voice input is currently disabled"`), instead of cryptic `"Voice input unavailable"`.
- **`AgentPreview.jsx`:**
  - Check `GET /v2/admin/jobi-voice` on mount & on `window.focus`!
  - If `available === false`, disable the Preview Mic button cleanly with tooltip & concise inline caption `"Configure a Groq/OpenAI key in Voice Settings to enable voice in Preview"` instead of letting Admin record audio and fail with a generic `503 Speech-to-text service is currently unavailable` banner!

### 2. Jobi Agent Clickable Quick-Jump Action Buttons (UAT #3)
- **`StudentAgentChat.jsx` / `StudentMessageExtras.jsx`:**
  - Read `item.content?.actionLinks` (array of `{ label, route }`).
  - Validate client-side too that `route` starts with `/` (never external URL!).
  - Render compact, sleek pill/outline quick-jump buttons directly under the assistant reply (e.g., `→ View My Applications`, `→ View AI Engineer Intern`, `→ View Career Quizzes`) that call React Router `navigate(link.route)` smoothly (closing floating mobile sheet if needed).

### 3. `Recommended for you` Compact Redesign — Jobs Page + Profile Page Under Skills (UAT #4 & #12)
- **`RecommendedJobsSection.jsx` + `recommendations.css`:**
  - **Jobs page (`variant="horizontal"` default):**
    1. Make the entire section noticeably shorter and tighter vertically (reduced header/card padding, tight metadata rows, compact 1–2 line summary).
    2. **REMOVE** the `"Profile & skill match"` pill badge completely.
    3. **REMOVE** the clutter strip showing `"14 profile skills"`, `"CV uploaded"`, AND the verbose warning `"AI coaching insights are unavailable right now (daily limit or AI settings inactive). Showing deterministic job matches."`.
    4. **Header action buttons (aligned to the far right, cleanly styled to match system UI):**
       - Replace `"AI Coaching Insights"` button with a crisp **circular icon-only Refresh button** (`RefreshCw` icon with spin animation while loading, tooltip `"Refresh AI recommendations"`).
       - Replace `"^ Collapse"` button with a crisp **icon-only Chevron button** (`ChevronUp` / `ChevronDown` rotating smoothly 180° via CSS transform on open/collapse!).
    5. **`"Why this job?"` Modal/Popover instead of downward card stretch:** Clicking `"Why this job?"` opens a clean, compact **`Dialog` modal** showing the visual match breakdown (score tier, factor bars/scores, matched skills, missing skills to grow, AI coaching insight when available, and a `"View job →"` CTA) — NEVER expanding the card vertically downwards!
  - **Profile page (`CandidateProfilePage.jsx` — UAT #12):**
    - Support `variant="compact-vertical"` on `RecommendedJobsSection`: renders a super-compact vertical stack of recommended jobs (using the exact same sleek system styling, right-aligned icon buttons, and `"Why this job?"` modal!).
    - Mount `<RecommendedJobsSection variant="compact-vertical" />` inside `CandidateProfilePage.jsx` **directly underneath the Skills section** (not stretched horizontally!).

### 4. Admin AI Usage Dashboard — Clean Modern SaaS Redesign (UAT #5)
- **`AgentUsagePage.jsx` + `usageDashboard.css` + `AiRegionLogsDialog.jsx`:**
  - De-clutter & balance the entire page like a modern SaaS analytics dashboard:
    - Remove verbose multi-line subtitles, redundant explanatory paragraphs, and duplicated metrics.
    - Crisp top bar: concise title `"AI Usage"` + compact Time Range segmented pill (`24h | 7d | 30d`).
    - Compact single-row **Platform KPI Strip** (5–6 scannable metric tiles: Requests, Success %, Fallback %, Tokens, Est. Cost, Avg Latency — concise labels, big bold values).
    - **5 AI Regions Grid:** Clean compact cards (2–3 cols responsive) showing ONLY essential scannable stats (Status dot, Region name, Provider/Model pill, Requests, Success/Fallback ratio, Tokens/Cost, Latency) + a compact **"Details"** button that opens the clean drill-down modal/drawer (`AiRegionLogsDialog`) with outcome filter & logs! (Don't dump walls of text inline on the main page.)
    - **Enterprise AI Consumption:** Clean compact table grouped by company, with subtle expand chevron to reveal per-region breakdown.
    - Keep `usageDashboard.test.jsx` updated and passing cleanly!

### 5. Real Email Settings Feedback Placement (UAT #6)
- **`EmailSettingsDialog.jsx`:**
  - Move the `"Email configuration saved."`, test-email success, and error `<FeedbackPanel>` **down right beside/above the bottom action buttons** (`Test email` / `Save`) instead of way up at the top of the dialog so HR sees immediate feedback right where they click!

### 6. Simulation / Job Explore Workspace & Completion Polish (UAT #7 — Image 6)
- **`CoreSimulationPage.jsx`, `CoreSimulationResultsPage.jsx` & simulation CSS:**
  1. **Eliminate excessive top empty whitespace & unbalanced header:** Tighten vertical spacing between breadcrumbs, attempt header bar (`← Exit`, job title, draft status, timer), and the `Progress update` notice so they align cleanly to the exact same container width as the workspace below (both DURING attempt and AFTER completion!).
  2. **Fix Submit confirmation modal backdrop side strips:** Inspect the modal/dialog CSS (`Dialog.jsx` / `dialog::backdrop` / simulation modal overlay) — ensure the dark backdrop covers `100vw × 100vh` (`inset: 0; position: fixed; max-width: none; max-height: none;`) with ZERO bright strips on the left/right edges!
  3. **Style `"View submitted work"` button:** Replace the unstyled plain button with the design-system `<Button variant="secondary">` (with subtle icon) so it looks crisp and cohesive.
  4. **Remove `"Manage data sharing preferences"` block** from the simulation/completion screen cleanly as requested.

### 7. My Activity Complete Overhaul (UAT #8)
- **`CoreDashboardPage.jsx` (and its CSS / subcomponents):**
  1. **Two-Column Balanced Layout:**
     - **Right Sidebar Column:**
       - **Top:** Combine the **3 metric KPI cards** into **1 single unified compact summary card** (3 clean stat cells side-by-side in one card) placed **above Skills**.
       - **Middle — Skills:** Show ONLY the **top 10 most-earned & newest skills** as compact, neatly sized pills (with small count badge if earned multiple times).
       - **Bottom — Recruitment Invitations (below Skills):** Compact list powered by the unified `GET /v2/student/invitations` (which now includes BOTH legacy invitations AND HR `Invite to interview` notifications!).
         - Refresh button is **icon-only** (`RefreshCw`, no text!).
         - Each invitation item is compact: **Job Title, Company Name, Date/Time** (+ subtle status pill). Clicking an item opens a clean **`Dialog` modal** showing the full invitation letter & HR details + quick link to the job!
     - **Left Main Column:**
       - **Section 1 — Unified Applications & Job Explore (Merge Enrollments + Completions into ONE section!):**
         - **NO duplicate Enrollments vs Completions lists!** Merge by `enrollmentId` (newest-first).
         - **REMOVE the task progress bar.**
         - Every card/row has a **strictly uniform, aligned layout** regardless of short or long job titles (`display: grid` / fixed alignment slots + 2-line title clamp):
           - **Small Company Avatar** (logo image or 2-letter monogram fallback) + **Company Name**
           - **Clickable Job Title** (navigates straight to `/simulations/{slug}`)
           - **Submitted / Applied Date & Time**
           - **Ultra-compact task badge** (e.g. `2/2 tasks` or `CV only`)
           - **Styled `"View submitted work"` button** cleanly aligned in the exact same position on every row!
         - **Pagination:** **5 items per page**, with compact `<` / `>` arrow buttons underneath; when total pages `> 2`, also render compact page numbers (`1`, `2`, `3`...).
       - **Section 2 — Assessment Results:**
         - **Deduplicate by quiz type:** If the user completed the same quiz multiple times/versions, show **ONLY the latest attempt per quiz** in My Activity!
         - **Pagination:** **3 items per page** with the same compact `<` / `>` arrows (+ page numbers if `> 2` pages).
         - **Content format:** Do **NOT** display raw score fractions like `14 / 15`! Display: **Quiz Name**, **Completed Date/Time**, and the **highlighted key conclusion / top trait summary** (matching item #8 below!) + click to open full quiz result.

### 8. Career Quizzes Results & Interactive History Overhaul — ALL 4 Quizzes (UAT #9 — Image 7)
- **`VersionedAssessmentPage.jsx`, `CareerQuizPage.jsx`, `CareerQuizResult.jsx`, `ProfileAssessmentResult.jsx`, `AssessmentResult.jsx`:**
  1. **Clean, Uncluttered Result Header:**
     - **Remove** `"Back to assessment selection"` button at the top.
     - **Remove** `"Saved on the server."` banner — keep ONLY the compact `Saved result · <date/time>` indicator.
     - Turn `"Reload saved work"` into a crisp **icon-only Refresh button** (`RefreshCw`, tooltip `"Reload"`).
     - **Working Interactive `"Quiz history"`:** Clicking `"Quiz history"` opens a clean history list/drawer of all past submitted attempts for that quiz; **clicking any past attempt loads its actual saved result via `GET /v2/assessment-attempts/{id}/result`** and displays it in full with a clear `"Viewing past attempt (date) — Return to latest"` bar!
  2. **Rich Deterministic Narrative Conclusions for ALL 4 Career Quizzes** (create a dedicated clean VI + EN catalog e.g. `frontend/src/features/assessment/data/quizInterpretations.js`):
     - Cover **ALL 4 quizzes**: **RIASEC**, **Interests Quiz** (Analytical, Creative, Collaborative, Organizing, etc.), **Abilities / Strengths Quiz**, and **Work Activities Quiz**.
     - For each result, display a rich, readable **narrative interpretation card** (not just 2 words!) containing:
       - **Highlighted Profile / Type Headline** (e.g., *"Người Tổ Chức Hệ Thống (Organizing)"* or *"Mã RIASEC: I-R-C — Tư duy Phân tích & Kỹ thuật"*)
       - **2–3 sentences explaining strengths, work style, and what this means for an IT student**
       - **Suggested IT Roles / Tracks to explore** (as crisp tags)
       - **Actionable next exploration suggestion**
     - Export a helper `getQuizActivitySummary(attempt, lang)` so **My Activity → Assessment Results** displays the exact same highlighted conclusion instead of raw `X/Y` numbers!

### 9. HR Real Evaluation Action Cluster Layout (UAT #10 — Image 5)
- **`EvidenceEvaluationDrawer.jsx` + `evidenceDrawer.css`:**
  - Compact the `Submitted: <date>`, `View CV`, stage dropdown (`Employer reviewing`), `Invite to interview`, and `Polite rejection` controls into a tight, balanced horizontal toolbar (wrapping cleanly on narrow screens) instead of 3 stretched vertical rows.

### 10. Unified Professional Error / Unauthorized / 403 / 404 / Fallback Screens (UAT #11 — Image 4)
- Create a reusable **`frontend/src/shared/ui/StatusStateView.jsx`** + **`statusStateView.css`**:
  - Modern, centered card layout with soft icon badge (Lock, SearchX, AlertTriangle, ShieldAlert, WifiOff), clear hierarchy (concise title + helpful 1–2 line guidance), and properly styled JobVibe `<Button>` primary/secondary CTAs (`Sign in`, `Go to Home`, `Browse IT Jobs`, `Try again`).
  - Full VI + EN localization.
- Apply **`StatusStateView`** consistently across ALL fallback/error/auth/404 screens in the app:
  - `App.jsx` (404 Not Found route + React ErrorBoundary fallback + role-restricted 403 route guards)
  - `CandidateProfilePage.jsx` (replaces the ugly Image 4 `"My profile / Your profile could not be loaded / Sign in"`!)
  - `CoreDashboardPage.jsx`, `EnterpriseWorkspace.jsx`, `Admin*` unauthorized / load-failed states!

---

## Verification & Handoff Protocol
1. Run `cd frontend && npm run check` (ESLint `0` warnings + ALL Vitest suites + `vite build`; use `VITEST_MAX_WORKERS=2` if needed on Windows).
2. Run `.\scripts\Check-NoSecrets.ps1` — `0` leaks & `0` `dangerouslySetInnerHTML`.
3. Commit cleanly on `dev2_initialization_ready`, write `.agent/coord/handoffs/TASK-18-dev2.md`, and send `[REVIEW_READY]` with commit SHA to DEV1 (`b4db6a6c-7e11-4023-9db3-a55516af2c07`) and Coordinator (`65251c69-3dfe-424e-b594-41455585e437`).
