# TASK-22 (DEV2 — Frontend): Wave 8 Round 4 — UI Polish, Cute Jobi Mascot, All 6 Admin Tools & Modern AI Usage Dashboard + Audit Print/CSV

- **Owner:** DEV2 (`frontend/**`)
- **Branch:** `dev2_initialization_ready` (sync from `jobvibe_refactor_plan` first via `git merge jobvibe_refactor_plan`)
- **Zero Backend Changes:** Consume additive `TASK-21` backend contracts gracefully (handle `month` bucket unit, `range=24h|7d|30d|1y|all`, custom `from`/`to`, and `sort=newest|oldest|latency_desc|cost_desc`).
- **Safety:** Zero `dangerouslySetInnerHTML`. Neutralize CSV formula injection (`=`, `+`, `-`, `@`, tab/CR) in exported CSV cells. Full EN + VI i18n coverage.

---

## Scope & Exact Requirements

### 1. My Activity — Uniform `Jobs & applications` Card Alignment
- Files: `frontend/src/features/guidance/pages/CoreDashboardPage.jsx`, `frontend/src/features/profiles/profiles.css`, i18n messages.
- Shorten button text from `"View submitted work"` → **`"Submitted work"`** (VI: **`"Bài đã nộp"`**), compact fixed width (`white-space: nowrap`, crisp padding).
- Move the `Completed` / status chip (`<ProfileStatus value={item.status} />`) OFF the job title line and place it cleanly on the metadata line (`21 Dec 2026, 14:01 · 3/3 tasks · Completed`) as a **slim, compact, understated inline chip** (`font-size: 0.72rem; padding: 2px 8px; font-weight: 600;`).
- Ensure EVERY row in `Jobs & applications` has uniform vertical/horizontal alignment and clean spacing regardless of whether the job title wraps to 1 or 2 lines.

### 2. Profile Overview — Compact `Recommended for you` & `Self-reported skills`
- Files: `frontend/src/features/simulations/components/RecommendedJobsSection.jsx`, `frontend/src/features/simulations/simulations.css`, `frontend/src/features/profiles/CandidateSummary.jsx`, `frontend/src/features/profiles/profiles.css`.
- On Profile Overview (`variant="profile"` / under Skills): make `Recommended for you` compact so **only 2–3 cards are visible at once**, inside a clean vertically scrollable list (`max-height: 320px; overflow-y: auto; padding-right: 4px;` with subtle thin scrollbar). Keep the Jobs page horizontal single-row scroll behavior intact!
- Shrink `Self-reported skills` pills (`padding: 4px 10px; font-size: 0.8rem;`) to match the crisp compact scale of `Practiced skills`.

### 3. Notification Bell Badge Alignment Fix
- File: `frontend/src/shared/layout/NotificationBell.css`.
- Fix `.notif-bell-badge` so the red count circle is dead-center and perfectly round for 1-digit counts (and neatly pill-shaped for 2+ digits):
  ```css
  .notif-bell-badge {
    position: absolute;
    top: 3px;
    right: 3px;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    box-sizing: border-box;
    min-width: 19px;
    height: 19px;
    padding: 0 4px;
    border-radius: 999px;
    background: #dc2626;
    color: #ffffff;
    font-size: 0.7rem;
    font-weight: 700;
    line-height: 1;
    font-variant-numeric: tabular-nums;
    border: 2px solid #ffffff;
  }
  ```

### 4. Jobi Cute Round Mascot, Avatars, Sharp Header Contrast & Smooth Animations
- Files: NEW `frontend/src/features/agents/JobiMascot.jsx`, `StudentAgentLauncher.jsx`, `StudentAgentChat.jsx`, `studentAgent.css` (and Admin Preview header/bubbles if straightforward).
- Design `JobiMascot.jsx`: a clean, cute, friendly, round inline SVG companion mascot tailored to JobVibe's navy/blue palette (uncluttered, expressive eyes & gentle smile, crisp at `18px`, `26px`, `30px` — no busy clutter or tiny illegible details).
- Display `JobiMascot` in 3 spots:
  1. **Floating round launcher button** (replacing `Bot + Sparkles` icons).
  2. **Chat window header** right beside the `"Jobi"` title.
  3. **Tiny mini-avatar (`20px`)** right beside the `"Jobi"` label on every assistant message bubble (greeting, completed responses, streaming response).
- **Sharper, richer chat styling (JobVibe brand tone):**
  - Give `.student-chat-header` a crisp, rich high-contrast JobVibe brand gradient (`linear-gradient(135deg, #0d2444 0%, #005b99 100%)`) with crisp white title & clean translucent white-tinted header action icons (`rgba(255,255,255,0.14)` hover).
  - Sharpen popup border/elevation and assistant vs user message bubble contrast so the chat window looks crisp and intentional (no washed-out pale grey header).
- **Smooth open/close pop transitions:**
  - Animate `.student-agent-popup` smoothly between `data-state="closed"` and `data-state="open"` using `opacity` + `transform: translateY(14px) scale(0.94)` → `translateY(0) scale(1)` (`transform-origin: bottom right`, `transition: opacity 200ms ease, transform 240ms cubic-bezier(0.22, 1, 0.36, 1)`), using `visibility: hidden; pointer-events: none;` instead of abrupt `display: none` so both opening AND clicking `X` animate smoothly! Respect `@media (prefers-reduced-motion: reduce)`.

### 5. Admin Agent Studio — Expose ALL 6 Domain Tools Compactly
- Files: `frontend/src/features/admin/agents/agentConfiguration.js`, `AgentConfigurationForm.jsx`, `agentBuilder.css`, i18n messages.
- Add `'profile.me'` and `'jobs.recommend'` to `agentTools` in `agentConfiguration.js` so all 6 backend-supported tools appear as checkboxes in Admin Studio:
  - `kb.search` — Knowledge search
  - `assessment.lookup` — Career quizzes
  - `simulation.explore` — Jobs & application guide
  - `simulation.myEvidence` — Candidate applications & activity
  - `profile.me` — Candidate profile & skills
  - `jobs.recommend` — AI job recommendations
- Keep descriptions crisp (1 short line each) and render the tool cards in a **compact 2-column grid** (`grid-template-columns: repeat(2, minmax(0, 1fr))` on desktop, 1-col on narrow screens) to save vertical space.
- Update `jobiConfiguration()` in `agentConfiguration.js`: warm conversational prompt default, enable all 5–6 appropriate tools (including `profile.me`, `jobs.recommend`), and set `maxToolCalls: 6` so Jobi has room for multi-tool reasoning.

### 6. Admin AI Usage Dashboard Overhaul + Colorful Charts + Print Audit Report & CSV Export
- Files: `frontend/src/features/admin/agentPlatform/AgentUsagePage.jsx`, `frontend/src/features/admin/usage/UsageTrend.jsx`, `UsageExecutions.jsx`, `usageDashboard.js`, `usageDashboard.css`, `usageFormat.js`, `frontend/src/shared/i18n/usageMessages.js`, `usageDashboard.test.jsx`.
- **Eliminate Contradicting Duplicate KPIs:**
  - **REMOVE** the redundant/contradicting bottom 4 KPI cards (`Requests`, `Estimated Cost`, `Average Latency`, `Failed / Refused` for `agent-usage` only) in `AgentUsagePage.jsx`! Keep ONE unified, crystal-clear top **Platform AI Overview (All 5 Regions)** KPI strip (with clear label showing active reporting window).
- **Clean, Flexible Time Window Controls (ONE unified control, no duplicate range dropdown):**
  - Replace `Last 366 days` with clean preset buttons: **`24h | 7d | 30d | 1Y | All time | Custom`**.
  - When `Custom` is clicked, reveal compact inline `From` & `To` `<input type="date">` pickers + `Apply` button, passing ISO `from` & `to` to BOTH `/v2/admin/ai-regions` and `/v2/admin/agent-usage?view=dashboard`.
  - For `All time`: call `/v2/admin/ai-regions?range=all` and `/v2/admin/agent-usage?view=dashboard` with a multi-year window (e.g. `2024-01-01T00:00:00.000Z` to `now`, within 3660d limit).
  - Remove the duplicate `Time range` `<select>` from the bottom Jobi Execution Audit filter bar!
- **Modern Colorful Chart & Compact Outcome Health:**
  - In `UsageTrend.jsx`: **DELETE** `<details>View trend values</details>` completely!
  - Render a **multi-status stacked bar chart** using each bucket's `succeeded` (emerald `#10b981`), `refused` (amber `#f59e0b`), `failed` (rose `#ef4444`), and `cancelled`/`pending` (slate `#94a3b8`) counts, with subtle horizontal gridlines, Y-axis scale ticks (`0`, mid, max), crisp color legend, formatted X-axis labels (`hour`, `day`, AND `month` e.g. `Dec 2026`), and clear hover tooltips showing exact breakdown.
  - Redesign **`Outcome health`** into a **sleek compact card** with a **multi-color horizontal segmented bar** + compact inline status pills with counts & percentages (no giant vertical stacked boxes).
- **Jobi Agent Execution Audit Section + Sorting:**
  - Label the lower section clearly as **"Jobi Agent Execution Audit"** (scoped distinctly from Platform 5 Regions above).
  - Add a **Sort** selector (`Newest` / `Oldest` / `Highest latency` / `Highest cost`, passing `sort` query param to `/v2/admin/agent-usage?view=dashboard`) right alongside Agent / Provider / Model / Outcome filters in a crisp single-row toolbar.
- **Audit Report Print & CSV Export:**
  - Add **`Export CSV`** and **`Print report`** buttons in the `AI Usage` header:
    - `Export CSV`: downloads a clean UTF-8 BOM CSV (`jobvibe-ai-usage-report-YYYY-MM-DD.csv`) containing Platform Summary, 5 AI Functional Regions breakdown, Enterprise Consumption breakdown, and loaded Jobi Execution Audit rows (zero PII/secrets; formula-injection safe!).
    - `Print report`: triggers `window.print()` with polished `@media print` CSS (hides app sidebar/nav/buttons/filters/pagination, prints formal executive header with title, generated date, reporting window, KPI summary, 5 AI Regions table, Enterprise Consumption table, and Execution Audit table cleanly on A4).

---

## Verification & Handoff Requirements
1. Update/add Vitest tests covering:
   - `usageDashboard.test.jsx` (unified KPIs with no contradicting bottom 4 cards, `24h/7d/30d/1Y/All time/Custom` range controls, stacked chart without `View trend values`, `sort` param, CSV export helper + formula sanitization).
   - `agentBuilder` / `agentConfiguration` tests (all 6 tools rendered and selectable).
   - `CoreDashboardPage` (`Submitted work` label + compact layout), `StudentAgentLauncher` / `StudentAgentChat` (Jobi mascot rendered).
2. Run `npm run check` (`VITEST_MAX_WORKERS=2`) — 0 ESLint warnings, 100% Vitest pass, clean production build.
3. Commit cleanly on `dev2_initialization_ready`.
4. Write handoff to `.agent/coord/handoffs/TASK-22-dev2.md` and ping Coordinator (`65251c69-3dfe-424e-b594-41455585e437`) with `[REVIEW_READY]`.
