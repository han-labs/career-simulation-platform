# TASK-28 (DEV2 — Frontend): Wave 8 Gói B Round 3 — Unified Profile Layout (Shared CVs + Customizable IT Links + Quiz Conclusions Inside Grid) & Sleek Talent Discovery Cards

- **Owner:** DEV2 (`frontend/**`)
- **Base Branch to Merge First:** `feature/wave8-pack-b-kanban-talent-discovery` (`git merge feature/wave8-pack-b-kanban-talent-discovery` on `dev2_initialization_ready` first!)
- **Zero Backend Changes** & **Keep Exact 3-Item Enterprise Sidebar**.
- **Safety:** Zero `dangerouslySetInnerHTML`, strict `https?://` check before rendering clickable external `<a href>`, `target="_blank" rel="noopener noreferrer"`, full EN + VI i18n.

---

## Scope & Exact Requirements

### 1. Customizable IT Profile Links Component (`ProfileLinksCard.jsx` + Editor Modal) — LinkedIn & GitHub Best Practice
- Create a clean, reusable `frontend/src/features/profiles/ProfileLinksCard.jsx` following LinkedIn & GitHub profile link best practices:
  - Displays directly **BELOW `Shared CVs`** and **ABOVE `Self-reported skills`** in the right column of BOTH **Candidate Profile Overview (`/dashboard`)** AND **Public Profile (`/profiles/:key`)**!
  - Same `.profile-section-head` typography & icon styling (`17.92px / 600`) as `About me`, `Shared CVs`, and `Self-reported skills`.
  - Renders compact, clickable link rows/chips with smart platform icons (using `lucide-react`: `Github`, `Linkedin`, `Globe`, `Code2`, `Palette`, `BookOpen`, `Terminal`, `ExternalLink`) + crisp label + clean shortened domain/handle (e.g. `github.com/giahan` — truncated cleanly with `ellipsis`, `min-width: 0`, zero overflow!).
  - **Candidate Customization (`editable` prop on `/dashboard` Overview):**
    - Show a compact icon edit/add button (`Pencil` / `Plus`) in the card header opening a clean **`Manage links`** Dialog:
      - Quick platform presets for diverse IT roles (**GitHub**, **LinkedIn**, **Portfolio**, **GitLab**, **Kaggle**, **Hugging Face**, **Figma**, **Dribbble / Behance**, **LeetCode**, **Blog / Dev.to**, **Custom link**).
      - Add/edit/remove up to **8 links** (Label + `https://...` URL validation), saving cleanly via the existing `PUT /v2/me/candidate-profile` (`links` field in payload, preserving all other profile fields & revision headers!).
    - On Public Profile (`/profiles/:key`), hide the card cleanly if `p.links` is empty (no empty noise for HR).

### 2. Unify Candidate Profile Overview (`/dashboard`) & Public Profile (`/profiles/:key`) — Fix Image 1 Full-Width Overflow & Quiz Conclusions!
- **Public Profile (`SharedCandidateProfilePage` in `CandidateProfilePage.jsx`):**
  - **FIX IMAGE 1 OVERFLOW:** Move BOTH **`Experience and practiced skills`** AND **`Career quiz highlights`** **INSIDE the right column** of `CandidateSummary` (`afterSkills` slot) — NEVER render them full-width below the 2-column `.profile-summary-grid`!
  - **Right-column order on Public Profile:**
    1. `Shared CVs` (prominent card, icon-only Eye + Download, zero overflow)
    2. `Links` (`ProfileLinksCard`, clickable IT links right under `Shared CVs`!)
    3. `Self-reported skills`
    4. `Experience and practiced skills` (compact card inside right column, matching `.profile-section-head` typography!)
    5. `Career quiz highlights` (compact card inside right column, matching `.profile-section-head` typography!)
  - **Real Quiz Conclusions (instead of lonely `"INTERESTS"` tag!):**
    - Render `p.quizHighlights` (falling back cleanly to `p.completedQuizzes` + `quizInterpretations.js` if `quizHighlights` is empty): show the friendly Quiz Name (e.g., `Career Interests (RIASEC)`), crisp result badge/headline (e.g., `I · R · A`), and 1–2 line concise conclusion text!
- **Candidate Own Overview (`CandidateProfilePage` `/dashboard` tab `overview`):**
  - Align the right column cleanly with Public Profile (plus `Recommended for you`!):
    1. **`Shared CVs` card** (compact card showing default/shared CVs with icon-only Eye inline preview & Download, plus tiny icon/link to manage in `My CVs` tab; if no CVs yet, compact prompt to upload in `My CVs`).
    2. **`Links` card** (`ProfileLinksCard` with `editable` button to customize IT links!).
    3. **`Self-reported skills`**
    4. **`Recommended for you`** (compact 2–3 scrollable vertical cards).

### 3. Redesign Talent Discovery Cards & Fix Filter Font Consistency (Fix Image 2!)
- **`TalentDiscoveryView.jsx` & `talentDiscovery.css`:**
  - **Fix Filter Label Font Inconsistency:** Ensure ALL filter labels (`Skill filter`, `Education level`, `Sort by`, `Quick skills`), `<input>`, and `<select>` strictly inherit `font-family: inherit`, uniform label size (`0.78rem`), `font-weight: 600`, `color: #475569`.
  - **Eliminate Dead Whitespace Inside `.talent-card` (Image 2 fix):**
    - Remove `justify-content: space-between` from `.talent-card`! Use clean `display: flex; flex-direction: column; gap: 10px;` with `margin-top: auto` ONLY on `.talent-card-footer`.
    - Tighter, LinkedIn-Recruiter-grade information density:
      - **Header:** 42px avatar + Name + 1-line Headline + compact 1-line Education/Location + right-aligned Match % pill (JD mode).
      - **Body:**
        - **JD Match mode:** 1-line concise match summary + crisp subtle breakdown strip (`Skills 36/65 · Role 7/20 · CV/Badge 8/15`); compact inline `Matched` (green pills) + `To probe` (amber pills, max 4 + `+N`); **AND when `matchedSkills` has fewer than 3 items**, show a compact **`Top skills`** row of the candidate's own profile skills (max 4 neutral pills) so cards like Khoa & Ngoc immediately showcase their actual stack (`Java`, `Spring Boot`, `React`, `Playwright`) instead of awkward blank space!
        - **Free Browse mode:** compact 2-line bio/about snippet + up to 6 skill pills (`+N`) so every card is balanced and informative.
      - **Footer (1 compact row):** left side shows compact signal pills (`1 CV`, optional `Job Explore` badge, + tiny clickable GitHub/Portfolio icon links if `candidate.links` exist!); right side tightly groups **Bookmark icon + `View profile` + `Invite`**.
  - **Clarify Supplementary Filter Pill:**
    - Keep **`Has Shared CV`** prominent; label `hasPracticedSkills` cleanly as **`Job Explore badge`** (VI: **`Huy hiệu Job Explore`**) with clear tooltip *"Optional supplementary signal: candidates who also completed Job Explore & shared activity"*, never implying it replaces Profile Skills or Default CV!

---

## Verification & Handoff Requirements
1. Update/add Vitest tests covering:
   - `ProfileLinksCard` rendering, safe URL validation (`javascript:` blocked), and Candidate Overview link editor saving via `PUT /v2/me/candidate-profile`.
   - `SharedCandidateProfilePage`: `Shared CVs` + `Links` + `Experience and practiced skills` + `Career quiz highlights` (showing actual conclusion text!) ALL inside `.profile-summary-grid` (zero full-width stretched cards below!).
   - `CandidateProfilePage` Overview: `Shared CVs` + editable `Links` + `Self-reported skills` + `Recommended for you` aligned cleanly.
   - `TalentDiscoveryView`: consistent filter label styles, top profile skills shown on low-JD-match cards (no blank chasm), `Job Explore badge` label, and clickable link icons in footer.
2. Run `npm run check` (`VITEST_MAX_WORKERS=2`) — 0 ESLint warnings, 100% Vitest PASS, clean `vite build`.
3. Run Playwright Chromium E2E verifying Desktop (`1440x900`) & Mobile (`390x844`):
   - Public Profile right column holds `Shared CVs`, `Links`, `Self-reported skills`, `Experience and practiced skills`, and `Career quiz highlights` cleanly aligned inside the right column (`width` matches `Self-reported skills`, zero full-width stretch!).
   - Talent Discovery cards have crisp uniform vertical density and consistent filter font family.
4. Commit cleanly on `dev2_initialization_ready`, write `.agent/coord/handoffs/TASK-28-dev2.md`, and ping Coordinator (`65251c69-3dfe-424e-b594-41455585e437`) with `[REVIEW_READY]`.
