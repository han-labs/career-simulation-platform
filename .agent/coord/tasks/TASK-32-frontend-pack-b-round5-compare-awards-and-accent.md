# TASK-32 (DEV2 — Frontend): Wave 8 Gói B Round 5 — Top-Card Blue Accent Symmetry, "Skills" Rename, Certifications & Awards Card & Visual CV↔JD Compare in Match Details Modal

- **Owner:** DEV2 (`frontend/**`)
- **Base Branch to Merge First:** `feature/wave8-pack-b-kanban-talent-discovery` (`git merge feature/wave8-pack-b-kanban-talent-discovery` on `dev2_initialization_ready` first!)
- **Zero Backend Changes** & **Keep Exact 3-Item Enterprise Sidebar**.
- **Safety:** Zero `dangerouslySetInnerHTML`, strict `https?://` check on external `<a href>`, `target="_blank" rel="noopener noreferrer"`, full EN + VI i18n.

---

## Scope & Exact Requirements

### 1. Top-Card Blue Accent Symmetry & `"Skills"` Rename (Fix Image 1!)
- **`CandidateSummary.jsx`, `CandidateProfilePage.jsx`, `profiles.css`, i18n (`profileMessages.js`):**
  - **Top blue accent symmetry:** On BOTH **Candidate Overview (`/dashboard`)** AND **Public Profile (`/profiles/:key`)**, give the **top card of the right column** (**`Shared CVs`**) the `.profile-panel--accent-blue` top blue accent stripe so it visually aligns symmetrically with **`About me`** on the top of the left column!
  - Remove `.profile-panel--accent-blue` from the `Skills` card whenever `beforeSkills` (`Shared CVs`) is rendered above it, keeping `Skills` a clean flat white `.profile-panel` (only apply `.profile-panel--accent-blue` to `Skills` if `beforeSkills` is null/absent!).
  - Rename heading **`Self-reported skills`** → **`Skills`** (VI: **`Kỹ năng`**) cleanly in `CandidateSummary.jsx` (keep i18n clean & update any affected test assertions in `profiles.test.jsx` / `round4UatFeatures.test.jsx`).

### 2. Certifications, Scholarships & Awards Card (`ProfileCredentialsCard.jsx` — Overview & Public Profile)
- Create a clean, airy, minimalist `frontend/src/features/profiles/ProfileCredentialsCard.jsx` matching JobVibe's flat editorial `.profile-panel` style (single white card, subtle hairline dividers `#f1f5f9`, NO heavy nested inner bordered boxes!):
  - Displays on BOTH **Candidate Overview (`/dashboard`)** AND **Public Profile (`/profiles/:key`)** in the left column right below **`Projects`** (`afterProjects`, before custom `ExtraSections`) so left & right columns stay beautifully balanced!
  - Renders each item with a crisp icon (`Award` / `Medal` / `GraduationCap` based on `kind`: `CERTIFICATION`, `AWARD`, `SCHOLARSHIP`, `HONOR`), bold title, muted `issuer · year`, subtle kind pill, and optional safe external credential link icon (`https?://` validated!).
  - **Candidate Editable (`editable` prop on `/dashboard` Overview):**
    - Compact `+ Add` / `Pencil` icon button in the header opening a clean **`Manage certifications & awards`** Dialog (Kind selector `Certification | Award | Scholarship | Honor`, Title, Issuer, Year, optional URL, up to 10 items) saving cleanly via existing `PUT /v2/me/candidate-profile` (`credentials` field in `updateCandidateFields`, preserving `links` & `extraSections` & revision headers, and adjusting `+ Add section` max slots cleanly so total `extra_sections` array stays `<= 6`!).
  - On Public Profile (`/profiles/:key`), hide cleanly if `p.credentials` is empty.

### 3. Upgrade `TalentMatchDetailsDialog.jsx` — Holistic 4-Pillar HR Breakdown + Visual Side-by-Side CV ↔ JD Comparison!
- Keep the **outside of `.talent-card` super clean & uncluttered** (do NOT undo Round 4 minimalism!).
- Inside **`TalentMatchDetailsDialog.jsx`** (opened when clicking **`Match details`** on a JD Match card):
  - Add a crisp **2-tab switcher** at the top of the modal (compact segmented pills):
    - **Tab 1 — `Match breakdown` (VI: `Phân tích độ khớp`, default):**
      - Overall Match % + Fit Tier + `CV analyzed` / `No shared CV` pill.
      - **4 Holistic HR Progress Bars** (consuming `breakdown.skillScore/50`, `breakdown.contextScore/25`, `breakdown.qualificationScore/15`, `breakdown.distinctionsScore/10` — with graceful fallback to 3-bar view if legacy payload lacks `qualificationMax`):
        1. **Core Job Capability & Skills** (`/50`)
        2. **Projects, Experience & Nice-to-Have** (`/25`)
        3. **Education & GPA** (`/15`)
        4. **Certifications, Awards & Badges** (`/10`)
      - **HR Standout Signals** strip (compact crisp pills from `match.standoutSignals`, e.g., `GPA 3.55 / 4.0`, `Quantified projects`, `Awards / Certs`, `Job Explore badge` — only shown if non-empty!).
      - **Skill Provenance Matrix** (`Verified in CV`, `Nice-to-have matched`, `Listed on profile only`, `Missing / to probe in interview`) + concise `Key match reasons`.
    - **Tab 2 — `Compare CV & JD` (VI: `Đối sánh CV & JD`):**
      - Reuses the exact clean visual highlighted-snippet comparison pattern from `CvJdCompareModal.jsx` (shared safe `HighlightedSnippet` rendering `<mark className="ats-highlight">` — ZERO `dangerouslySetInnerHTML`!):
      - 2 clean side-by-side columns (1-col on mobile): **JD Requirements** (`match.jdHighlights`) ↔ **Candidate CV Evidence** (`match.cvHighlights`), plus a quick **`Preview full CV`** button right inside if `candidate.sharedCvs[0]` exists (opening `?inline=true` preview seamlessly)!
  - Keep modal footer crisp with **`View profile`** and **`Invite`**.

---

## Verification & Handoff Requirements
1. Update/add Vitest tests covering:
   - `CandidateSummary` / `CandidateProfilePage`: `Shared CVs` has top blue accent (`profile-panel--accent-blue`), heading says `Skills` (not `Self-reported skills`), `ProfileCredentialsCard` renders & edits certifications/awards cleanly on Overview and hides when empty on Public Profile.
   - `TalentMatchDetailsDialog`: renders 4-pillar HR bars (`50/25/15/10`), `standoutSignals`, `niceToHaveMatched`, AND switches cleanly to `Compare CV & JD` tab showing highlighted JD ↔ CV snippets.
2. Run `npm run check` (`VITEST_MAX_WORKERS=2`) — 0 ESLint warnings, 100% Vitest PASS, clean `vite build`.
3. Run Playwright Chromium E2E verifying Desktop (`1440x900`) & Mobile (`390x844`):
   - Top blue accent symmetry (`About me` left == `Shared CVs` right), `Skills` label, `Certifications & Awards` card crisp & flat, `Match details` modal tabs (`Match breakdown` & `Compare CV & JD`) working with zero overflow and zero console errors.
4. Commit cleanly on `dev2_initialization_ready`, write `.agent/coord/handoffs/TASK-32-dev2.md`, and ping Coordinator (`65251c69-3dfe-424e-b594-41455585e437`) with `[REVIEW_READY]`.
