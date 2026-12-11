# TASK-12 — Wave 6 Frontend: Student Quiz & Completion UX, ATS CV–JD Highlight Modal, Rubric & Quiz AI Cards, HR Guardrails (Bulk/Re-send/Expired/Archive) & Enterprise AI Metering

- **Owner:** DEV2 (`frontend/**`)
- **Branch / Worktree:** `dev2_initialization_ready`
- **Base Commit:** Merge latest `jobvibe_refactor_plan` (Wave 6 contract lock)
- **Exclusive Ownership:** `frontend/**` and `.agent/coord/handoffs/TASK-12-dev2.md` ONLY. **Do NOT touch `backend/**`.**
- **Skill & Design Requirement:** Apply **`ui-ux-pro-max`**. Keep everything **friendly, intuitive, consistent with JobVibe's clean navy/blue design system**, responsive Desktop + Mobile, and 100% EN/VI translated in `discoveryMessages.js` (`translate.test.js` MUST pass with 0 missing strings!).
- **Review Process:** Full standard process restored for Wave 6 (Independent Cross-Review with DEV1 after `[REVIEW_READY]`).

---

## 1. Part A — Student Attempt, Quick Quiz & Post-Completion UX (PO Screenshots 1–4)

### A1. Fix Quick Screening Quiz Radio Alignment (`CoreSimulationPage.jsx` / `ScreeningQuizForm` & CSS — PO Screenshot 1)
- Fix the broken misaligned staggered radio options in `Quick quiz for HR`!
- Style each radio option as a crisp, full-width clickable **option card** (`display: flex; align-items: flex-start; gap: 12px; text-align: left; padding: 12px 14px; border: 1px solid #e2e8f0; border-radius: 10px; cursor: pointer`) with radio input anchored cleanly at the top-left (`flex: 0 0 auto; margin-top: 2px`), highlighted blue border/tint when selected, and responsive cleanly on Mobile (`390px`) & Desktop (`1440px`).
- Style text/short-answer quiz questions cleanly with crisp labels, helper text, and generous input styling.

### A2. Redesign Application Completed Screen (`CoreSimulationResultsPage.jsx` & CSS — PO Screenshots 2, 3, 4)
- **Compact, executive confirmation hero (Screenshot 2):**
  - Replace the oversized 4-line serif `<h1>` with a clean, balanced confirmation card: crisp green check badge, concise main title (`Application submitted!` / `Đã nộp hồ sơ ứng tuyển!`), clear subtitle (`Your CV and Job Explore submission have been sent to {companyName} for {jobTitle}.` / `Hồ sơ, CV và bài Khám phá công việc của bạn đã được gửi tới {companyName} cho vị trí {jobTitle}.`), and concise meta pill (`Submitted at ...`, `Attempt #N`).
- **Remove raw `/certificate` HTML link (`Screenshot 3`):**
  - Remove the ugly `View participation record` link pointing to `/api/v2/completions/{id}/certificate`!
  - Replace with a clean in-app **`View submitted work`** (`Xem lại bài đã nộp`) button that opens an in-app **Submission Summary Modal** (fetching `GET /v2/enrollments/{id}/submission-summary`) showing the submitted CV filename, every completed task's submitted text/links/files, and Quiz answers cleanly!
- **Remove cluttered 4-button `Revoke permission` block from Confirmation screen (`Screenshot 4`):**
  - Do NOT display the 4 noisy `Revoke permission · ...` buttons right below the completion summary! (When applying, the candidate already explicitly consented in `JobApplyModal`.)
  - Instead, place a tiny, respectful 1-line note with a subtle collapsible disclosure (`Manage data sharing preferences` / `Quản lý quyền chia sẻ hồ sơ`) collapsed by default — keeping `RecruitmentConsent` accessible ONLY if the user explicitly expands it, so the confirmation screen stays clean while preserving 100% of privacy controls & tests!
- **Clear Primary CTAs:**
  - `Track application status` (`/dashboard?tab=applications`), `View in Activity` (`/dashboard?tab=activity`), `Browse more jobs` (`/simulations`).
- **Candidate Activity Tab (`/dashboard?tab=activity`):**
  - Ensure completed job experiences / applications appear cleanly in `Activity` with a 1-click **`View submitted work`** button opening the exact same in-app Submission Summary Modal!

---

## 2. Part B — Upgraded 3-Pillar HR AI Evaluation UI & Hide Generic AI Feedback Draft (PO Screenshot 5)

### B1. ATS Multi-Factor CV–JD Match & Interactive Comparison Modal (`EvidenceEvaluationDrawer.jsx`, `CvJdCompareModal.jsx`, `evidenceDrawer.css`)
- In **Pillar 1 (`1. CV–JD Match (Reference)`)**:
  - Keep the circular SVG Donut (`XX%`), make it **clickable** (with a clear subtle button **`Compare CV & JD`** / **`Đối chiếu chi tiết CV & JD`** right next to it!).
  - Show a compact 4-bar breakdown preview (`Core skills`, `Stack & tools`, `Role & level`, `Project depth`) when `evaluation.cvMatchDetails` is present.
  - Clicking the donut or `Compare CV & JD` opens **`CvJdCompareModal`**:
    - Top: 4 weighted ATS sub-score bars + concise `methodologyNote`.
    - Keyword matrix: `Matched` (green chips), `Partial` (amber chips), `Missing / Verify` (rose/slate chips).
    - **2-Column Side-by-Side Highlights:** Left = `JD Requirements Snippets` (`jdHighlights`), Right = `Matched CV Evidence Snippets` (`cvHighlights`) — with **every term in `matchedTerms` visually highlighted (`<mark class="ats-highlight">`)** so HR verifies why the score is `XX%` in 5 seconds!

### B2. Real Rubric-Driven Work Sample Card (`EvidenceEvaluationDrawer.jsx`, `evidenceDrawer.css`)
- In **Pillar 2 (`2. Job Explore Work Evaluation`)**:
  - Display a crisp **Executive Summary** (`workExecutiveSummary` or `workTakeaway`) + **`Weighted Rubric Fit: XX/100`** badge (`rubricWeightedScore`) right at the top!
  - Render each rubric criterion cleanly with:
    - Criterion name + weight badge (`40%`) + **Score & Rating Pill** (`8/10 · Strong`, `6/10 · Adequate`, `4/10 · Partial`, `2/10 · Missing` — color-coded!),
    - Criterion-specific `evidenceQuote` (clean blockquote),
    - Concise `Strength` (`strengthNote`) and `Gap / Verify` (`gapNote`) lines — NO more generic `"Verify in work sample"` boilerplate!
  - Keep full verbatim candidate answers neatly inside the collapsible `<details>` toggle (`View detailed candidate answers`).

### B3. Quick Screening Quiz Card — Logistics Quick Facts vs Knowledge Score (`EvidenceEvaluationDrawer.jsx`)
- In **Pillar 3 (`3. Quick Screening Quiz`)**:
  - When `evaluation.quizSummary` is present:
    - Render a crisp **`HR Quick Facts`** bullet/grid card for `quickFacts` (availability, work mode, expected salary, questions for HR, etc.) so HR scans logistics in 3 seconds!
    - Render a compact **`Knowledge Check`** pill (`{knowledgePassed}/{knowledgeTotal} aligned`) + concise per-question verdicts when `knowledgeTotal > 0`!
  - Keep full Q&A neatly inside the collapsible `<details>` toggle (`View detailed quiz responses`).

### B4. Temporarily Hide Generic AI Feedback Draft (`EvidenceEvaluationDrawer.jsx`, `DecisionEmailDialog.jsx`)
- Per PO explicit request: **temporarily hide/disable** the `"Draft feedback with AI"` / `"Generate AI feedback"` buttons in BOTH `EvidenceEvaluationDrawer` and `DecisionEmailDialog` (keep clean Email Templates + manual feedback composer so HR isn't shown generic boilerplate!). Do not delete backend endpoint (keep backward compatibility); simply hide the UI triggers for Wave 6!

---

## 3. Part C — Friendly HR Guardrails (Bulk Conflict, Re-send/Reversal Warning, Expired Jobs & Archive Flow)

### C1. Bulk Decision Safe-Mode Guard (`DecisionEmailDialog.jsx`)
- When `mode === 'bulk'`:
  - Automatically split `targets` into:
    - **`pendingTargets`** (candidates without a prior decision on their current attempt, OR fresh `resubmittedAfterReview` candidates), and
    - **`alreadyDecidedTargets`** (candidates already `SHORTLISTED` or `NOT_SUITABLE` on their current attempt!).
  - If `alreadyDecidedTargets.length > 0`, show a clear, friendly amber **Conflict Protection Banner**:
    - Lists count & names/old decisions (e.g., *"2 selected candidates already received a decision (Huynh Gia Han: Invited). By default they will be safely skipped."*).
    - Checkbox (UNCHECKED by default!): **`Also include & override 2 already-decided candidate(s)`** (`Bao gồm và ghi đè trạng thái của 2 ứng viên đã phản hồi trước đó`).
  - Pass **`skipAlreadyDecided: !overrideAlreadyDecided`** in `POST /v2/enterprise/applications/bulk-decision`!
  - On result summary, clearly report `Processed`, `Skipped (already decided)`, and `Failed` counts!

### C2. Single Decision Duplicate / Reversal Soft Guard (`DecisionEmailDialog.jsx`)
- When `mode === 'single'` and the candidate already has `hrDecision === 'SHORTLISTED'` or `'NOT_SUITABLE'` on the current attempt (and NOT a fresh re-apply):
  - Show a friendly amber notice banner showing their existing status + date (`decisionAt` / `feedbackSentAt`), e.g.:
    - Same direction: *"You already sent an Interview Invitation to this candidate on Dec 11, 2026. Sending again will deliver a follow-up update."*
    - Reversal (`SHORTLISTED ↔ NOT_SUITABLE`): *"Warning: This candidate was previously Invited to interview. Changing to Polite rejection will update their status and notify them."* + require ticking an explicit **`Confirm decision change`** checkbox before the Send button enables!

### C3. Expired Job Deadline UI (`JobDetailView.jsx`, `JobListingCard.jsx`, `CoreCatalogPage.jsx`, `EnterpriseWorkspace.jsx`)
- Detect `isExpired` when `applicationDeadline` is before today (`YYYY-MM-DD`).
- On Public Job Card & Job Detail: show crisp **`Expired`** (`Hết hạn nộp hồ sơ`) badge and replace Apply CTA with a clear disabled message (`Application deadline passed — no longer accepting new applications`) while keeping JD, company info, and candidate's existing submitted application viewable!
- On Enterprise `Job Posts` table: clearly show an `Expired` sub-pill next to past deadlines so HR can easily `Edit` (extend deadline), `Hide`, or `Archive`!

### C4. Friendly `Archive` Flow for Jobs With Applicants (`EnterpriseWorkspace.jsx`, `Applications.jsx`)
- In `EnterpriseWorkspace.jsx` (`Job Posts`):
  - Add **`Archived`** tab alongside `All / Open / Drafts / Closed` (`All` shows active working jobs excluding `ARCHIVED` so HR's main table stays tidy!).
  - Add compact icon-only **`Archive`** (`Archive`) action on active/closed rows and **`Restore`** (`ArchiveRestore`) action on `Archived` rows (calling `POST /v2/enterprise/scenarios/{id}/availability` with `{ status: 'ARCHIVED' }` / `{ status: 'AVAILABLE' }`).
  - When HR clicks **`Delete`** on a job that has applicants (`applicants > 0` or server returns `409`), show a clear, friendly modal explaining why jobs with applicants cannot be permanently deleted (protects candidate records & audit trail), with **2 one-click alternatives**: **`Close / Hide job`** (stop new applications, keep reviewing) OR **`Archive job`** (clean up your Job Posts list while keeping candidate history intact)!
- In Candidate `Applications.jsx`: when `entry.jobAvailability === 'ARCHIVED'` or `'SUSPENDED'`, show a subtle, friendly pill (`Job archived` / `Job closed`) without hiding the candidate's application tracker or feedback!

---

## 4. Part D — Admin `AI Usage` Enterprise Metering Section (`AgentUsagePage.jsx`, `usageDashboard.css`)
- Below the 5 **AI Functional Regions** cards in `/admin/usage`:
  - Render a clean **`Enterprise AI Consumption (Billing Readiness)`** (`Mức sử dụng AI theo Doanh nghiệp`) card/table consuming `regionsData.enterpriseUsage` (`enterpriseName`, `regionKey`, `totalRequests`, `aiRequests`, `fallbackRequests`, `totalTokens`, `estimatedCostUsd`) with empty-state copy when no enterprise AI calls have been logged in the selected window yet.

---

## 5. Verification & Deliverables (DoD)
- Add/update all new EN→VI translations in `frontend/src/shared/i18n/discoveryMessages.js` (`translate.test.js` MUST pass with 0 missing strings!).
- Update/add Vitest unit & component tests covering: Quick Quiz radio layout, `CoreSimulationResultsPage` redesign + in-app Submission Summary modal + collapsed sharing disclosure, `CvJdCompareModal` & upgraded 3-pillar drawer (no AI feedback draft button), `DecisionEmailDialog` bulk skip/override & single reversal guard, Expired job Apply block, `EnterpriseWorkspace` Archive tab & Delete-with-applicants modal, and `AgentUsagePage` Enterprise AI Metering table.
- Run `cd frontend; npm run check` — **0 ESLint warnings, 100% Vitest PASS, Vite build PASS**.
- Run real browser self-test (Playwright/Chromium Desktop + Mobile, EN/VI) covering Student Quiz/Completion/Activity, HR ATS Modal/Rubric/Bulk Guard/Archive, and Admin AI Metering with `0` console errors.
- Commit cleanly on `dev2_initialization_ready`, write `.agent/coord/handoffs/TASK-12-dev2.md`, and send `[REVIEW_READY][TASK-12]` with commit SHA + test evidence to Coordinator (`65251c69-3dfe-424e-b594-41455585e437`).
