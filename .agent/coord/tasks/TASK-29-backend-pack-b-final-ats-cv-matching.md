# TASK-29 (DEV1 — Backend): Wave 8 Gói B Final Polish — CV-First ATS Hybrid Matching Engine (HR & Candidate Symmetry) + Bounded CV Text Cache

- **Owner:** DEV1 (`backend/**`)
- **Base Branch to Merge First:** `feature/wave8-pack-b-kanban-talent-discovery` (`git merge feature/wave8-pack-b-kanban-talent-discovery` on `jobvibe_dev1_initialization` first!)
- **Schema Rule:** **ZERO Flyway migrations** (`V1–V55` frozen).
- **Backward Compatibility:** Keep all existing DTO constructors via overloads so no existing tests break.

---

## Scope & Exact Requirements

### 1. Bounded In-Memory CV Text Cache (`EnterpriseTalentDiscoveryDao.java`)
- Add a clean bounded LRU/Concurrent cache (e.g., max 256 entries, keyed by `fileAssetId + ":" + checksum`) inside `EnterpriseTalentDiscoveryDao` (or a small helper component) so PDFBox `Loader.loadPDF` parses each candidate's Default/Visible Shared CV PDF **once** instead of re-parsing disk PDFs on every HR search!
- Always cap extracted plain text at `6000` chars and NEVER serialize raw CV text into any API DTO.

### 2. True CV-First ATS Hybrid Matching Engine (`TalentDiscoveryMatcher.java` + `EnterpriseTalentDiscoveryContracts.java`)
Upgrade `TalentDiscoveryMatcher.evaluateMatch(...)` to follow **production ATS CV-first principles** (deterministic, `<15ms`, 0 LLM calls per search, zero double-counting!):
- **Pillar 1 — CV ↔ JD Core Fit (`70 pts` max — Primary Source!):**
  - **Required JD Skills in CV (`45 pts`):**
    - Check every required JD skill (with bidirectional `SKILL_SYNONYMS` + whole-term boundary matching) directly inside `defaultSharedCvText` FIRST → `matchedFromCv` (full `1.0` credit per skill).
    - For skills NOT found in CV, check `selfReportedSkills` → `matchedFromProfileOnly` (`0.65` credit per skill, **deduplicated** — never double-counts skills already found in CV!).
    - Any remaining JD skill → `missingSkills`.
  - **Full JD ↔ CV Lexical/TF-IDF Content Similarity (`25 pts`):**
    - Extract stopword-filtered, diacritic-folded significant terms (plus synonym expansion) from the **full Job Description + Target Role + Career Track** and compute weighted term-coverage / IDF-like overlap directly against `defaultSharedCvText` (when CV text is readable).
    - When the candidate has **no readable Shared CV**, this sub-score is `0` (and `cvAnalyzed = false`, explicitly noted in `reasons` as `"No readable shared CV uploaded — preliminary score based on public profile only"` so HR immediately understands why!).
- **Pillar 2 — Non-Duplicated Profile & Projects Complement (`15 pts` max):**
  - Evaluate ONLY **additional non-overlapping** role/domain/project alignment from `headline`, `major`, `educationLevel`, and `projects` (stripping terms already credited in CV so overlapping profile text is NOT double-counted!).
- **Pillar 3 — Professionalism, Readiness & Badges (`15 pts` max):**
  - **Profile Professionalism (`5 pts`):** well-structured public profile (headline + about >= 40 chars + >= 1 project + >= 1 IT link).
  - **CV Readiness (`5 pts`):** visible shared CV attached & readable.
  - **Job Explore Badge (`5 pts`):** supplementary bonus when candidate has verified Job Explore activity/practiced skills (future-ready badge slot!).
- **Explainable `MatchSummary` & `ScoreBreakdown` (Backward-Compatible Additive Fields):**
  - Update `ScoreBreakdown` (keep 6-arg constructor compatible! `skillScore/skillMax` → `cvFitScore/70`, `contextScore/contextMax` → `profileComplementScore/15`, `readinessScore/readinessMax` → `readinessScore/15`, summing strictly to `matchPercent` `0..100`!).
  - Add clean optional additive fields on `MatchSummary` (keeping existing 5-arg & 6-arg constructors intact via overloads!):
    - `boolean cvAnalyzed` (`true` if default/visible shared CV text was extracted and scored)
    - `List<String> matchedFromCv` (subset of `matchedSkills` verified directly in CV)
    - `List<String> matchedFromProfileOnly` (subset of `matchedSkills` found only on profile, not in CV)
    - `String summaryLine` (concise 1-line HR summary, e.g. `"CV matches 4/5 JD skills · Strong backend stack alignment"` or `"No shared CV — preliminary profile match"`).
  - Fit tiers: `STRONG_MATCH` (>= 75), `GOOD_FIT` (>= 50), `EXPLORING` (< 50).
  - Ensure `EnterpriseTalentDiscoveryServiceImpl` passes `jobDescription` (already loaded on scenario version!) into `SelectedJob` / `evaluateMatch(...)` so full JD ↔ CV lexical similarity uses the real JD text!

### 3. Candidate-Side Symmetry Upgrade (`JobRecommendationEngine.java`)
- Align the **40% Skill & CV Match** pillar inside `JobRecommendationEngine.java` so Candidate Job Recommendations share the **same CV-first ATS rigor** as HR Talent Discovery:
  - Prefer skills verified in `signals.cvText()` (`1.0` full weight) over unbacked profile-only skills (`0.8` weight, deduplicated — no double-counting) when `signals.hasCv() && !signals.cvText().isBlank()`.
  - Blend a bounded **JD ↔ CV lexical similarity** signal into the 40% Skill & CV pillar when both `cvText` and `job.jobDescription()` are present, while keeping all existing Candidate weights (`40/20/15/15/10`), auto-reweighting, cold-start behavior, and existing `JobRecommendation*Test` assertions green!

---

## Verification & Handoff Requirements
1. Run `.\mvnw.cmd spotless:apply spotless:check`.
2. Add/update unit & PG17 tests verifying:
   - A candidate whose **Default Shared CV** matches JD skills + JD text scores **higher** than an identical candidate with only self-reported profile skills and no CV, with `cvAnalyzed = true`, `matchedFromCv` populated, `matchedFromProfileOnly` deduplicated, and `ScoreBreakdown` (`70/15/15`) summing strictly to `matchPercent`.
   - In-memory CV text cache avoids redundant disk/PDFBox reads for the same `(fileAssetId, checksum)`.
   - `JobRecommendationEngine` tests (`JobRecommendation*Test`) + `Wave8PackBTalentDiscoveryIntegrationTest` (PG 17.10) + `LayerDependencyTest` (`10/10`) + `MigrationInventoryTest` (`0` migrations) ALL PASS!
3. Commit cleanly on `jobvibe_dev1_initialization`, write `.agent/coord/handoffs/TASK-29-dev1.md`, and ping Coordinator (`65251c69-3dfe-424e-b594-41455585e437`) with `[REVIEW_READY]`.
