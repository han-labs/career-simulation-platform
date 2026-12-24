# TASK-24 (DEV2 — Frontend): Wave 8 Gói B — Compact HR Kanban (#A), Spacious 2-Mode Opt-in Talent Discovery (#C) & Public Profile Shared CVs Upgrade

- **Owner:** DEV2 (`frontend/**`)
- **Base Branch to Merge First:** `feature/wave8-pack-b-kanban-talent-discovery` (run `git merge feature/wave8-pack-b-kanban-talent-discovery` on `dev2_initialization_ready` first!)
- **Zero Backend Changes** & **No New Sidebar Items:** Keep the exact 3-item Enterprise sidebar (`Job Posts`, `Candidates & evaluation`, `Company profile`) matching the POSE report. Place **Talent Discovery** as a clean sub-tab inside `Candidates & evaluation` (`EnterpriseAnalyticsPage.jsx`).
- **Safety:** Zero `dangerouslySetInnerHTML`, full EN + VI i18n, zero PII exposure.

---

## Scope & Exact Requirements

### 1. `#A` Compact HR Pipeline Kanban (`CandidateParticipants.jsx`, `enterpriseAnalytics.css`, i18n)
- Add a **crisp, ultra-compact segmented view toggle (`Table | Kanban`)** right in the `CandidateParticipants` toolbar (small icon + short 1-word label, e.g., `Table2` / `Columns3` icons; **NO bulky/wordy controls**, default = `Table` so existing layout & tests stay 100% intact!).
- When switched to **`Kanban`** view:
  - Render a clean 4-column responsive horizontal board matching the exact 4 recruitment pipeline stages:
    1. **Submitted** (`SHARED` or unset stage)
    2. **Reviewing** (`REVIEWING`)
    3. **Reviewed / Not Suitable** (`REVIEWED`, `NOT_SUITABLE` — distinguish clearly with subtle status chip)
    4. **Invited** (`INVITED`)
  - Show a crisp count pill in each column header.
  - Each Kanban card stays clean & scannable:
    - Candidate name + submission date
    - Fit / Rubric / CV match chip (if evaluated) + subtle warning icon badge when Closed-Book interruptions are present
    - Compact quick icon actions: Preview CV (if attached), View Work Sample (if non-CV-only), and **Evaluate** button opening the existing `EvidenceEvaluationDrawer`.
    - Live stage sync: when HR updates review stage / decision in `EvidenceEvaluationDrawer`, the card immediately moves to the matching Kanban column via `rowPatches`!

### 2. `#C` Spacious, Modern 2-Mode Opt-in Talent Discovery (`EnterpriseAnalyticsPage.jsx`, NEW `TalentDiscoveryView.jsx`, `talentDiscovery.css`, i18n)
- Inside `EnterpriseAnalyticsPage.jsx` (when `!scenarioId`, top of *Candidates & evaluation*):
  - Add clean horizontal workspace tabs: **`Applicants & Pipeline`** (default) | **`Talent Discovery`** (sync with `?view=talent` URL param cleanly so refresh preserves the tab, while keeping existing `/enterprise/analytics` default on `Applicants & Pipeline`!).
- Build **`TalentDiscoveryView.jsx`** + **`talentDiscovery.css`** with a **spacious, modern, airy recruitment discovery layout** (matching JobVibe's Candidate Jobs Discovery quality — NOT cramped!):
  - **Clean 2-Mode Switcher + Unified Search Bar:**
    - **Mode 1 — Free Discovery (`Browse candidates`):**
      - Prominent search bar (keyword: name, headline, major, skill, project)
      - Clean horizontal filter bar: **Skill** filter (text or quick chips from `availableSkills`), **Education level** dropdown, **Has Shared CV** pill toggle, **Has Practiced Skills** pill toggle, and **Sort** dropdown (`Most relevant | Most practiced skills | Recently active | Name`).
    - **Mode 2 — Match by Job / JD (`Match to a Job Post`):**
      - Crisp **Select Job Post** dropdown populated from the enterprise's own `programs` list (`scenarioId`).
      - Displays a clean compact summary strip of the selected Job's required skills.
      - Calls `GET /v2/enterprise/talent-discovery?scenarioId=...&sort=match_desc` (plus optional keyword/CV filters!).
  - **Spacious Responsive Candidate Cards Grid (`2` columns on desktop `>= 1024px`, `1` column below):**
    - Clean card header: Avatar (`/api/v2/public/candidate-profiles/{publicKey}/media/avatar` with crisp initials fallback), Candidate Name, Headline, Education (`schoolName · major · graduationYear`) & public Location.
    - In **JD Match mode**: prominent **Match % badge** (`Strong match` emerald / `Good fit` blue / `Exploring` slate), crisp **Matched skills** chips (green tint) + subtle **Skills to probe** chips (amber tint), plus a concise 1-line match reason.
    - In **Free Discovery mode**: crisp compact **Skills** chips (up to 6 + `+N`) + verified **Practiced skills** badge + **Shared CVs** indicator badge (`1 CV`, `2 CVs`).
    - Clean card footer actions:
      - **`View profile`** link opening `/profiles/{publicKey}` in a new tab (`target="_blank" rel="noopener noreferrer"`) so HR never loses their search/filter state!
      - **`Invite to apply`** button (disabled/badged `Invited` if `invitedForSelectedJob` is true) opening a clean lightweight **Invite Candidate Dialog** (choose one of the enterprise's open Jobs — pre-selected in JD Match mode — plus optional short note up to 500 chars → calls `POST /v2/enterprise/talent-discovery/{publicKey}/invite` and shows crisp inline success/conflict feedback).
  - Clean 1-line privacy note: *"Only candidates who enabled Public Profile are shown here. Private contact details remain protected."*
  - Clean empty states (when no opt-in candidates match filters, with `Clear filters` button) & pagination bar.

### 3. Public Profile (`/profiles/:key`) — Prominent `Shared CVs` Above `Self-reported skills` with Icon-Only Actions
- Files: `frontend/src/features/profiles/CandidateSummary.jsx`, `frontend/src/features/profiles/CandidateProfilePage.jsx`, `frontend/src/features/profiles/profiles.css`.
- Add optional `beforeSkills = null` prop to `CandidateSummary.jsx`, rendering `{beforeSkills}` directly **ABOVE** the `Self-reported skills` `<section>` in the right column (keep `CandidateProfilePage` untouched — only `SharedCandidateProfilePage` uses `beforeSkills`!).
- In `SharedCandidateProfilePage()` (`/profiles/:key`):
  - Remove the old plain `Shared CVs` section from the bottom of the page.
  - Pass a visually prominent, clean **`Shared CVs`** card via `beforeSkills` right above `Self-reported skills` (with accent header, `FileText` icon, crisp borders/surface highlight so HR spots it immediately!):
    - Each CV row shows: document icon + CV title + **compact icon-only action buttons (NO text labels on buttons!)**:
      - **`Eye` icon button** (`aria-label={t('Preview CV')}`, `title={t('Preview CV')}`) → opens a clean inline PDF/document preview modal (reusing `CvPreviewModal` or `Dialog` + `<iframe src="/api/v2/public/candidate-profiles/{key}/cvs/{id}?inline=true">` with clean download fallback!).
      - **`Download` icon button** (`aria-label={t('Download CV')}`, `title={t('Download CV')}`) → downloads `/api/v2/public/candidate-profiles/{key}/cvs/{id}` cleanly (`<a download>` or direct link).

---

## Verification & Handoff Requirements
1. Add/update Vitest tests covering:
   - `CandidateParticipants` / `EnterpriseAnalyticsPage`: compact `Table | Kanban` toggle (default `Table`, 4 Kanban columns, stage card rendering) + `Applicants & Pipeline | Talent Discovery` tab switch.
   - `TalentDiscoveryView`: Free Discovery filters/sort, JD Match mode (`scenarioId`, match badge, matched/missing skills), View profile link (`/profiles/{publicKey}`), Invite modal flow (`POST /v2/enterprise/talent-discovery/{publicKey}/invite` success & 409 conflict).
   - `SharedCandidateProfilePage`: `Shared CVs` rendered directly above `Self-reported skills` with icon-only Preview (`Eye`, `?inline=true`) and Download (`Download`) buttons (zero visible text inside buttons, accessible `aria-label`).
2. Run `npm run check` (`VITEST_MAX_WORKERS=2`) — 0 ESLint warnings, 100% Vitest pass, clean `vite build`.
3. Run Playwright Chromium smoke check on built `dist` verifying Desktop (`1440x900`) & Mobile (`390x844`) for Kanban, Talent Discovery (both modes), and Public Profile `Shared CVs`.
4. Commit cleanly on `dev2_initialization_ready`, write `.agent/coord/handoffs/TASK-24-dev2.md`, and ping Coordinator (`65251c69-3dfe-424e-b594-41455585e437`) with `[REVIEW_READY]`.
