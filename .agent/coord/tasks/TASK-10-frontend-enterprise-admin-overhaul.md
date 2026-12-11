# TASK-10 — Wave 5 Frontend: Enterprise UX Overhaul, CV Preview & 3-Pillar Toggle Drawer, Email Preview & Admin Studio/AI Regions

- **Owner:** DEV2 (`frontend/**`)
- **Branch / Worktree:** `dev2_initialization_ready`
- **Base Commit:** Merge latest `jobvibe_refactor_plan` (Wave 5 contract lock)
- **Exclusive Ownership:** `frontend/**` and `.agent/coord/handoffs/TASK-10-dev2.md` ONLY. **Do NOT touch `backend/**`.**
- **Skill Requirement:** Apply **`ui-ux-pro-max`** design discipline (clear hierarchy, crisp spacing, consistent navy `#103458` + blue `#2563eb` tokens, responsive Desktop + Mobile, zero clutter, full EN/VI i18n in `discoveryMessages.js`).
- **Wave 5 Special Process Note (PO-approved):** Skip peer cross-review this round to save quota. Perform **extra-thorough self-verification** (`npm run check` 0 lint warnings + all Vitest pass + Vite build + real Playwright/Chromium browser verification on ALL changed Enterprise & Admin screens) before sending `[REVIEW_READY][TASK-10]` to Coordinator.

---

## 1. Part A — Enterprise / HR Overhaul

### A1. Shorter Tab 1 Name (`EnterpriseLayout.jsx`, `Breadcrumbs.jsx`, `EnterpriseWorkspace.jsx`, `WizardStepPreview.jsx`)
- Rename `Recruitment management` → **`Job Posts`** (VI: **`Tin tuyển dụng`**) in Enterprise Sidebar, main heading, breadcrumbs, and Step 4 completion CTA **`Back to Job Posts`** (VI: **`Về Tin tuyển dụng`**).
- Keep the 3-tab Enterprise Sidebar: `Job Posts`, `Candidates & evaluation`, `Company profile` + `View guide`.

### A2. `Job Posts` Table Redesign (`EnterpriseWorkspace.jsx`, `enterpriseHub.css`)
- Make the list a **clean, structured data table** with explicit columns:
  1. **`#`** (row index `1, 2, 3…`),
  2. **`Jobs`** (clickable job title + compact meta subtitle + **compact Job Explore pill showing Compass icon + duration ONLY**, e.g. `🧭 1.5h` / `🧭 90m` — **DO NOT repeat the job title or `V1` inside the pill!** For `CV-only`, show subtle `CV-only` pill),
  3. **`Status`** (`Open`, `Draft`, `Closed`),
  4. **`Applicants`** (**number only** inside a clean clickable count pill, e.g. `1` / `0` — do NOT repeat the word `"Applicants"` inside every cell!),
  5. **`Deadline`**,
  6. **`Actions`** (**compact icon-only buttons** with clear `title` and `aria-label`: `Edit` (`Pencil`), `Preview` (`ExternalLink`), `Hide`/`Reopen` (`EyeOff`/`Eye`), `Delete` (`Trash2`) — keeping Delete's 409 Hide fallback intact).

### A3. Job Creation & Edit Wizard Polish (`JobWizardPage.jsx`, `WizardStepDetails.jsx`, `WizardStepExperience.jsx`, `WizardStepPreview.jsx`, `jobWizard.css`)
- **Full 4-Step Numbered Stepper visible from the start** (both Create and Edit modes — crisp circular step badges + labels: `1. Job details`, `2. Job Explore & Rubric`, `3. Screening Quiz`, `4. Preview & publish`). When `CV-only` is selected, Steps 2 & 3 remain visible in the stepper as muted/skipped (`Skipped · CV-only`) instead of vanishing.
- **Persistent `CV + Job Explore` | `CV-only` Mode Bar across ALL steps:** Place a clear, persistent segmented switcher (`CV + Job Explore` vs `CV-only`) in the top summary bar visible on Step 1, Step 2, Step 3, and Step 4 so HR can effortlessly switch modes at any time without hunting for `"Include a Job Experience with this job?"` buried at the bottom of Step 1! Remove the buried duplicate dropdown from the bottom of Step 1.
- **Step 2 (`WizardStepExperience.jsx`) Cleanup:**
  - **Remove** the redundant `"Confirm tech stack & skills"` block (already edited in Step 1 JD!).
  - **Remove** the redundant `"Experience mode"` `<select>` dropdown above the `Open-book` / `Closed-book` cards (the two cards alone are cleaner and clearer!).
  - **Restyle `HR internal rubric`** to match JobVibe's clean design system: proper labeled fields (`Criterion`, `Weight (%)`, `Evaluation notes / guide` multiline textarea so text never truncates awkwardly), aligned delete button, crisp `Total: 100%` badge, and clean `+ Add criterion` button.
- **Step 4 (`WizardStepPreview.jsx`) Save Draft vs Save & Publish:**
  - **Remove** the floating `"Draft saved."` banner card above the completion screen!
  - On Step 4 Preview, show two clear actions:
    - **`Save draft`** (`Lưu bản nháp`) → saves without publishing and opens the completion state with heading **`Job post saved!`** (`Đã lưu tin tuyển dụng!`), friendly reminder note (*"This job post is saved as a draft. Remember to publish it when you are ready so candidates can view and apply."*), and actions **`Continue editing`** + **`Back to Job Posts`**.
    - **`Save & Publish`** (`Lưu & Đăng tuyển`) → saves & publishes and opens **`Job post published!`** (`Đã đăng tin tuyển dụng!`) with `Copy job link`, `View public post`, and **`Back to Job Posts`**.

### A4. `Candidates & evaluation` Level 1 Table (`EnterpriseAnalyticsPage.jsx`, `enterpriseAnalytics.css`)
- **Remove** the repetitive briefcase icon on every row!
- Render a clean **structured table** with explicit headers:
  - **`#`** (`1, 2, 3…`),
  - **`ID`** (`#18`, `#17`…),
  - **`Jobs`** (Job title + small company name & specialty underneath in one column),
  - **`Deadline`**,
  - **`Status`**,
  - **`Applicants`** (most visually prominent colored clickable badge/pill showing count + arrow, e.g. `1 applicant →`).
- Make the **entire row clickable** (and keyboard-accessible) to navigate into Level 2 Applicants list!

### A5. `Candidates & evaluation` Level 2 Applicants List & Inline PDF CV Viewer (`CandidateParticipants.jsx`, `CvPreviewModal.jsx`, `recruitmentApi.js`, `enterpriseAnalytics.css`)
- **Remove** the subtitle `"Review CVs, verbatim Job Explore answers, Fit assessment, and deliver real invitations or feedback."`
- **Clean 2-Row Toolbar Layout:**
  - **Row 1 (Header row):** Left = `Applicants` heading; Right = `Email Settings` + `Email Templates` + **icon-only blue Refresh button** (`RefreshCw` icon colored brand blue `#2563eb`, `aria-label={t('Refresh')}`, `title={t('Refresh')}`, NO `"Refresh"` text!).
  - **Row 2 (Controls row):** Left = compact Search input + compact Search button + Sort select + `10 / 20` page-size select; Right = compact `Bulk invite (N)` + `Bulk reject (N)` buttons (fits cleanly in 2 crisp rows!).
- **Inline PDF CV Viewer (`CvPreviewModal.jsx` + `recruitmentApi.js`):**
  - Add helper `getCandidateCvInlineHref(candidateRow)` returning `${API_BASE_URL}/v2/enterprise/applications/${ref}/cv?inline=true` (and keep `getCandidateCvHref` for download).
  - Clicking **`View CV` (`PDF`)** in the table OR in the Fit Drawer opens a clean **`CvPreviewModal`** displaying the PDF inline in an `<iframe>` (with `Open in new tab` and `Download PDF` fallback actions in header/footer) so HR can actually view candidate PDF CVs smoothly!

### A6. 3-Pillar `Fit assessment` (`Mức độ phù hợp`) Drawer Polish (`EvidenceEvaluationDrawer.jsx`, `evidenceDrawer.css`)
- **Orderly Top Action Bar:** Replace the cluttered stacked header (`Submitted: ... / Employer reviewing / Invite / Polite rejection`) with 2 crisp aligned rows:
  - Row 1: Left = `Submitted: <date>` + Attempt badge + `View CV` button; Right = compact `Application stage` `<select>`.
  - Row 2: Evenly aligned action buttons (`Invite to interview` primary, `Polite rejection` secondary).
- **Summary-First + Collapsible `<details>` Toggles + Circular SVG CV-Match Ring:**
  - **Overall Assessment Card:** Concise `fitSignal` pill + overall AI fit summary across all 3 pillars.
  - **Pillar 1 — CV–JD Match (Reference):** Render a **clean circular SVG Donut/Ring Chart** showing `XX%` right in the center (color-coded emerald/amber/slate) beside AI summary, matched skills chips, and gaps to verify!
  - **Pillar 2 — Job Explore Work Sample:** Show AI rubric takeaway + structured rubric summary right on the surface; place the full verbatim candidate answers inside a clean collapsible `<details className="evidence-toggle">` (`View detailed candidate answers` / `Xem chi tiết bài làm gốc`)!
  - **Pillar 3 — Quick Screening Quiz:** Show concise AI `quizTakeaway` summary on the surface; place the full Q&A list inside a clean collapsible `<details className="evidence-toggle">` (`View detailed quiz responses` / `Xem chi tiết câu trả lời Quiz`) (plus a quick `Open work modal` link)!
- **Separate AI Feedback Suggestion Box:**
  - Clicking `Draft feedback with AI` generates the draft into its **own dedicated suggestion card/textbox** (`AI Feedback Suggestion`) with an explicit **`Use in email / Add to feedback`** (`Chèn vào phản hồi`) button (and `Dismiss`), so HR reviews AI's suggestion separately and chooses whether to add it!

### A7. Email Templates & Simplified Live-Preview Decision Dialog (`EmailTemplatesDialog.jsx`, `DecisionEmailDialog.jsx`)
- **`EmailTemplatesDialog.jsx`:**
  - Support Create / Edit / Delete templates, **basic formatting toolbar** (`Bold`, `Bullets`, clickable variable insertion chips `{{candidateName}}`, `{{jobTitle}}`, `{{companyName}}`, `{{feedback}}`), and **1-click `Set as default`** (`Đặt làm mặc định`) button + `Default` badge!
- **`DecisionEmailDialog.jsx` (Invite / Reject / Bulk):**
  - Clear **2-Mode Switcher**:
    1. **`Use Email Template` (Default):** Automatically selects the enterprise's **default template** for the chosen decision (`INVITE` or `REJECT`); lets HR switch between saved templates via dropdown; renders a **clean Email Preview card** (`Subject` + `Body`) with **all `{{variables}}` interpolated AND visually highlighted** (e.g. subtle tinted `<mark>`/`<span>` pills on replaced candidate name, job title, company name, feedback) so HR scans & verifies before sending!
    2. **`Write Custom Message`:** Clean subject + message textarea with basic formatting toolbar (`Bold`, `Bullets`, variable chips) + live preview!
  - Include a clean **separate AI Feedback Suggestion box** (`Generate AI feedback` → shows in its own preview box → `Insert into email` button if HR likes it; if HR skips it, sends template as-is without forcing manual config!).
  - Keep exact Backend DTO contract: `decision: "SHORTLISTED" | "NOT_SUITABLE"`, `feedbackText` (non-blank), `sendEmail`, `templateId`, `customSubject`, `customBody` (+ `enrollmentIds` for bulk).

---

## 2. Part B — Admin Studio Overhaul

### B1. Admin Studio Shell, Header, Breadcrumbs, Reload & Black Card Titles (`AppShell.jsx`, `AdminStudioLayout.jsx`, `KnowledgeStudioPage.jsx`, `AgentBuilderPage.jsx`, `adminStudio.css`, `knowledgeStudio.css`)
- **`AppShell.jsx:92`:** **Remove** the `"Admin Studio"` text link next to the JobVibe logo (`admin-header-label`)!
- **`AdminStudioLayout.jsx` & `adminStudio.css`:** Align `<Breadcrumbs role="ADMIN" compact />` cleanly **to the left** with consistent horizontal padding across ALL 3 tabs (`Knowledge Bases`, `AI Agents`, `AI Usage`) — fix the right-floating breadcrumb!
- **`KnowledgeStudioPage.jsx` (& `AgentBuilderPage.jsx`):** Make the `Reload` button **icon-only** (`RefreshCw` icon with `aria-label={t('Reload')}` and `title={t('Reload')}`, no visible `"Reload"` label text!).
- **`knowledgeStudio.css` & `adminStudio.css`:** Change Knowledge Base & Agent card titles from blue to **dark charcoal/black (`#0f172a`)** (preserving clean contrast and subtle hover feedback).

### B2. Fix Jobi Preview & Publish Deadlock (`AgentPreview.jsx`, `PublishAssignPanel.jsx`)
- **Root cause fixed:** Currently in `AgentPreview.jsx`, when `!chatId` (no preview conversation started yet) or when the open chat is pinned to an older version (`transcript.conversation.configurationId !== selected.id`), `!transcript?.canSend` disables both the composer textarea and the Send button — even after Admin clicks a Quick Action prompt chip!
- **Fix:**
  - Keep composer textarea and Send button **enabled** whenever `selected` exists, `agent.status !== 'ARCHIVED'`, `!busy`, `!running`, and `!(chatId && transcript && !transcript.canSend && transcript.conversation?.configurationId === selected.id)`.
  - Inside `send(event)`: if `!chatId` OR `transcript?.conversation?.configurationId !== selected.id`, **automatically create a new preview conversation for `selected.id`** (`platformCommand(base, { requestId, configurationId: selected.id })`), then immediately send the user's message to that newly created conversation!
  - In the empty state (`!chatId`), render a clear **`Start preview chat`** button alongside the guidance copy, and in the version-mismatch warning banner add a 1-click **`Start preview for v{selected.versionNumber}`** button!
  - Ensure `onExecution?.(...)` fires when preview execution completes so `PublishAssignPanel` automatically updates readiness and enables **`Publish version N`** cleanly!

### B3. `AI Usage` Responsive Layout & AI Functional Regions Management (`AgentUsagePage.jsx`, `AiRegionConfigDialog.jsx`, `AiRegionLogsDialog.jsx`, `usageDashboard.css`)
- **Fix Responsive Zoom-Out Bug (`usageDashboard.css` & `AgentUsagePage.jsx`):**
  - Ensure `.admin-studio-content .ai-usage` fills the full content width cleanly (`width: 100%; max-width: none; margin: 0; padding: var(--studio-gutter) var(--studio-gutter) 48px`) — do NOT let `.core-flow` crush the page to the left when zoomed out!
- **Add `AI Functional Regions` (`Phân vùng tính năng AI`) Section** right above the global KPIs / Trend / Global Execution Log table (keeping ALL existing KPIs, Trend, Outcome Health, Filters, and Global Execution Log table intact!):
  - Calls **`GET /v2/admin/ai-regions?range={request.range}`** (gracefully handles loading/empty/error states).
  - Renders a responsive card grid (1–3 columns depending on viewport) for each AI region (`JOBI_AGENT`, `ENTERPRISE_JD_GENERATOR`, `HR_FIT_EVALUATION`, `JOBI_VOICE`, `CAREER_GUIDANCE`) showing:
    - Region name & concise description,
    - Status badge (`Active` / `Disabled`),
    - Active provider & model badge (`provider · modelName`),
    - Compact metric strip (`Requests`, `Fallback`, `Failed`, `Avg latency`),
    - Two crisp action buttons:
      1. **`View logs`** → opens **`AiRegionLogsDialog`** fetching `GET /v2/admin/ai-regions/{regionKey}/logs?limit=25` (clean table of recent timestamp, provider, model, outcome badge, latency, reference, summary).
      2. **`Configure API / Model`** → opens **`AiRegionConfigDialog`** calling `PUT /v2/admin/ai-regions/{regionKey}/config` and `POST /v2/admin/ai-regions/{regionKey}/test`!
         - Exact PUT JSON body: `{ provider, modelName, baseUrl, apiKey, clearApiKey, enabled, timeoutMs }` (`provider`: `SYSTEM_DEFAULT | GEMINI | OPENAI | GROQ | DISABLED`).
         - Shows masked `API key saved` badge when `hasApiKey: true`; leaving `apiKey` blank preserves the stored encrypted secret!
         - Includes `Test configuration` button displaying honest `ok` / `message` result + `Save configuration` button!

---

## 3. Verification & Deliverables (DoD)
- Update/add all new EN→VI translations in `frontend/src/shared/i18n/discoveryMessages.js` (`translate.test.js` MUST pass with 0 missing strings!).
- Update/add unit & component tests for: `EnterpriseWorkspace`, `JobWizardPage`, `EnterpriseAnalyticsPage`, `EvidenceEvaluationDrawer`, `AppShell`, `AgentPreview`, `AgentUsagePage` (including AI regions & config modal).
- Run `cd frontend; npm run check` — **0 ESLint warnings, 100% Vitest PASS, Vite build PASS**.
- Run real browser self-test (Playwright/Chromium on Desktop + Mobile) covering BOTH Enterprise HR flows and Admin Studio (`Knowledge Bases`, `AI Agents` Preview auto-start, `AI Usage` zoom/responsive + AI Regions cards/modals) with `0` console errors.
- Commit cleanly on `dev2_initialization_ready`, write `.agent/coord/handoffs/TASK-10-dev2.md`, and send `[REVIEW_READY][TASK-10]` with commit SHA + test evidence to Coordinator (`65251c69-3dfe-424e-b594-41455585e437`).
