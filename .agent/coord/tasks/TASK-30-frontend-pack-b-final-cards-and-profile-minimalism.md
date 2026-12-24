# TASK-30 (DEV2 — Frontend): Wave 8 Gói B Final Polish — Clean Minimalist Talent Discovery Cards + Match Details Modal & Airy Profile Overview Right-Column Cards

- **Owner:** DEV2 (`frontend/**`)
- **Base Branch to Merge First:** `feature/wave8-pack-b-kanban-talent-discovery` (`git merge feature/wave8-pack-b-kanban-talent-discovery` on `dev2_initialization_ready` first!)
- **Zero Backend Changes** & **Keep Exact 3-Item Enterprise Sidebar**.
- **Safety:** Zero `dangerouslySetInnerHTML`, full EN + VI i18n, zero PII exposure.

---

## Scope & Exact Requirements

### 1. Clean, Uncluttered Talent Discovery Cards + Dedicated `Match details` Modal (`TalentDiscoveryView.jsx`, `talentDiscovery.css`, i18n)
- **REMOVE noisy metadata from outside every `.talent-card` (BOTH Free Browse & JD Match modes!):**
  - **DO NOT render clickable link icons** (`GitHub` / `Portfolio` / `LinkedIn`) on the outside of Talent Discovery cards.
  - **DO NOT render project counts** (`2 projects`) or **completed quiz names/tags** (`INTERESTS`, etc.) on the outside of Talent Discovery cards.
- **Make the outside of `.talent-card` crisp, minimal, and scannable:**
  - **Header:** 40–42px Avatar + Name + 1-line Headline + 1-line School/Major/City + (in JD mode) clean **Match % + Fit Tier** badge on top-right.
  - **Body (concise highlights ONLY — zero bulky breakdown lines or stacked text walls on the card face!):**
    - **In Free Browse mode:** 1-line compact about/focus summary (clamped max 2 lines) + up to 5 crisp skill chips (`+N`).
    - **In JD Match mode:**
      - 1 concise highlight line (`match.summaryLine` or fallback `"CV matches X/Y JD skills"`).
      - Compact single chip row: matched skills (green, max 4) + subtle missing count chip (`+N missing` if any) — or if 0 matched, top 4 profile skills (neutral chips) so HR immediately sees the candidate's stack.
      - **NO inline `Skills 36/65 · Role 7/20 · Readiness 8/15` wall on the card face** — move detailed scoring into the clean **`Match details`** modal!
  - **Footer (1 tight, balanced horizontal row):**
    - Left side: compact `1 CV` badge (if `sharedCvs.length > 0`) + (in JD mode) a compact quiet button **`Match details`** (VI: **`Chi tiết khớp`**) with a small chart/info icon.
    - Right side: tightly grouped compact buttons — **Bookmark icon** + **`View profile`** + **`Invite`**.
- **Clean `Match details` Modal (sibling of `"Why this job?"` modal on Candidate Recommended Jobs!):**
  - Clicking **`Match details`** opens a crisp `Dialog` titled `{candidate.displayName} — {selectedJob.title}` showing:
    1. **Overall Match % + Fit Tier** badge + `CV analyzed` / `No shared CV (profile-only)` status pill.
    2. **3-Pillar Transparent ATS Breakdown** (clean horizontal progress bars):
       - **CV ↔ JD Core Fit** (`breakdown.skillScore / breakdown.skillMax`, e.g. `54 / 70`)
       - **Profile & Projects Complement** (`breakdown.contextScore / breakdown.contextMax`, e.g. `11 / 15`)
       - **Readiness & Badges** (`breakdown.readinessScore / breakdown.readinessMax`, e.g. `10 / 15`)
    3. **Skill Provenance Breakdown (Zero Double-Counting):**
       - **Verified in CV** (`match.matchedFromCv`, green pills)
       - **Listed on profile only** (`match.matchedFromProfileOnly`, blue/slate pills — only shown if non-empty)
       - **Missing / to probe in interview** (`match.missingSkills`, subtle amber pills)
    4. **Key Match Reasons** (`match.reasons` concise bullets) + footer quick actions (`View profile` & `Invite`).

### 2. Airy, Minimalist Right-Column Profile Cards — Remove Heavy Multi-Layer Boxing (`profiles.css`, `CandidateProfilePage.jsx`, `ProfileLinksCard.jsx`)
- Apply to BOTH **Candidate Overview (`/dashboard`)** AND **Public Profile (`/profiles/:key`)**:
  - **Eliminate heavy "box-inside-tinted-box-inside-card" clutter** on **`Shared CVs`**, **`Links`**, **`Career quiz highlights`**, and **`Experience and practiced skills`**:
    - Every section uses ONE clean outer `.profile-panel` (matching the clean, airy visual style of `About me` & `Self-reported skills`, subtle `1px solid var(--line)` border, crisp white background — remove loud tinted double-borders and thick inner bordered card wrappers!).
    - Inside **`Shared CVs`**: clean flat rows separated by subtle hairline dividers (`border-top: 1px solid #f1f5f9`), soft hover highlight, crisp truncated CV title (`min-width: 0; overflow: hidden; text-overflow: ellipsis`) + compact icon-only `Eye` & `Download` buttons.
    - Inside **`Links`**: clean airy flat rows with hairline dividers (no heavy individual rounded border boxes around every link!), crisp platform icon + label + muted subtle host/handle + subtle external arrow on hover.
    - Inside **`Career quiz highlights`**: clean airy flat items with hairline dividers (no heavy nested boxes!), quiz title + compact highlight pill + 1–2 line conclusion.
    - Generous, balanced breathing room (`padding: 18px 20px`, consistent `gap: 14px` between panels) so the entire Overview & Public Profile feels calm, cohesive, and LinkedIn/GitHub-grade!

---

## Verification & Handoff Requirements
1. Update/add Vitest tests (`round5PackBFeatures.test.jsx`, `profiles.test.jsx`) verifying:
   - Talent Discovery cards do NOT render external link icons, project counts, or quiz tags outside the card.
   - `Match details` button opens the breakdown modal displaying CV ↔ JD Fit (`70`), Profile Complement (`15`), Readiness (`15`), `matchedFromCv`, `matchedFromProfileOnly`, and `missingSkills`.
   - Airy minimalist right-column cards on both Candidate Overview and Public Profile preserve zero-overflow truncation, icon-only CV preview/download, and editable Links modal.
2. Run `npm run check` (`VITEST_MAX_WORKERS=2`) — 0 ESLint warnings, 100% Vitest PASS, clean `vite build`.
3. Run Playwright Chromium E2E verifying Desktop (`1440x900`) & Mobile (`390x844`):
   - Talent Discovery cards show zero link icons / zero quiz tags / zero project counts outside the card, and `Match details` modal opens cleanly.
   - Public Profile & Candidate Overview right-column cards have zero overflow, aligned widths, and clean airy flat rows.
4. Commit cleanly on `dev2_initialization_ready`, write `.agent/coord/handoffs/TASK-30-dev2.md`, and ping Coordinator (`65251c69-3dfe-424e-b594-41455585e437`) with `[REVIEW_READY]`.
