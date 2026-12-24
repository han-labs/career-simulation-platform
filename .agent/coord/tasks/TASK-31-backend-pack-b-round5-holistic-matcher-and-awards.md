# TASK-31 (DEV1 — Backend): Wave 8 Gói B Round 5 — HR-Grade Holistic CV↔JD Matcher (4 Dimensions + Visual Highlights) & Zero-Migration Certifications/Awards

- **Owner:** DEV1 (`backend/**`)
- **Base Branch to Merge First:** `feature/wave8-pack-b-kanban-talent-discovery` (`git merge feature/wave8-pack-b-kanban-talent-discovery` on `jobvibe_dev1_initialization` first!)
- **Schema Rule:** **ZERO Flyway migrations** (`V1–V55` frozen).
- **Backward Compatibility:** Keep ALL existing DTO constructors/fields via overloads so zero existing tests break.

---

## Scope & Exact Requirements

### 1. Zero-Migration Certifications, Scholarships & Awards (`CandidateProfileContracts`, `CandidateProfileDao`, `CandidateProfileServiceImpl`)
- **`CandidateProfileContracts.java`:**
  - Add `public record Credential(@NotBlank @Size(max = 120) String title, @Size(max = 100) String issuer, @Size(max = 20) String year, @Size(max = 24) String kind, @Size(max = 500) String url)`:
    - `kind` normalized allowlist: `CERTIFICATION`, `AWARD`, `SCHOLARSHIP`, `HONOR` (default `CERTIFICATION`).
    - Optional `url`: if non-blank, strictly validate `http://` or `https://` + non-blank host (reuse `validateHttpUrl`, rejecting `javascript:`/`data:` with `422`).
  - Add `@Size(max = 10) List<@NotNull @Valid Credential> credentials` to `Edit` (keep existing constructor overloads defaulting `credentials = null` — meaning preserve `current.credentials()` when omitted!).
  - Add `List<Credential> credentials` to `Details` and `Published` (keep existing constructor overloads defaulting `List.of()`).
- **Zero-Migration Persistence (`CandidateProfileDao`):**
  - Respect DB check constraint: `CHECK (jsonb_typeof(extra_sections) = 'array' AND jsonb_array_length(extra_sections) <= 6)`.
  - Store credentials as at most 1 reserved element `{"kind":"PROFILE_CREDENTIALS","items":[...]}` inside `candidate_profile.extra_sections` alongside optional `{"kind":"PROFILE_LINKS","items":[...]}` (remaining slots `6 - reservedCount` available for user custom `extraSections`, cleanly validated in `CandidateProfileServiceImpl`!).
  - On read (`splitExtraSections`), hide BOTH `PROFILE_LINKS` and `PROFILE_CREDENTIALS` from `extraSections` and project them into `Details.links` and `Details.credentials`!

### 2. HR-Grade Holistic 4-Dimension CV↔JD Matcher + Visual Side-by-Side Comparison Snippets (`TalentDiscoveryMatcher.java`, `EnterpriseTalentDiscoveryContracts.java`, `EnterpriseTalentDiscoveryServiceImpl.java`)
Upgrade `TalentDiscoveryMatcher.evaluateMatch(...)` to evaluate candidates the way a real Senior Technical Recruiter / HR evaluates a CV against a JD (**100% deterministic, `<15ms`, 0 LLM calls per search, PII-redacted snippets!**):
- **4 Transparent HR Evaluation Dimensions (Total = `100` pts, strictly summing to `matchPercent`):**
  1. **Core Job Capability & Must-Have Skills (`50 pts` — Highest Priority: "Can they do the job?"):**
     - Required JD skills verified directly in **Default/Shared CV** (`1.0×`, deduplicated fallback to Profile `0.65×`) + Full JD ↔ CV core responsibility/tech TF-weighted similarity.
  2. **Projects, Practical Experience & Nice-to-Have Fit (`25 pts`):**
     - Detects **nice-to-have / preferred / bonus** requirements from JD (lines/sections mentioning `nice to have`, `preferred`, `bonus`, `plus`, `advantage`, `ưu tiên`, `điểm cộng`, plus secondary IT tools) and checks matches in CV & non-duplicated projects → `niceToHaveMatched`.
     - Evaluates **practical experience & project depth** in CV + non-duplicated profile projects (shipped systems, internship/work experience cues, quantified metrics like `%`, `ms`, `p95`, `x`, users/tests/endpoints, architecture/production impact — never double-counting CV text already credited!).
  3. **Education, Academic Standing & GPA (`15 pts`):**
     - Parses **GPA** cleanly from CV text & `educationLevel` (supports `GPA 3.55/4.0`, `GPA: 3.6`, `3.7 / 4`, `8.5/10`, converting 10-scale cleanly to 4-scale for comparison).
     - Checks against JD GPA requirement if stated in JD (e.g., `GPA >= 3.2` or `>= 3.0`), awards full credit when meeting/exceeding JD threshold or strong academic standing (`>= 3.2/4.0`), plus degree/major relevance (`Software Engineering`, `Computer Science`, `IT`, `AI/Data`, etc.).
  4. **Certifications, Awards, Scholarships & Badges (`10 pts`):**
     - Detects & credits **certifications, scholarships, hackathon/ICPC/research/Dean's List awards** from **CV text + Profile `credentials`** (deduplicated!) + **CV readability & professionalism** + optional **Job Explore badge** (supplementary!).
- **Visual Side-by-Side CV ↔ JD Comparison Snippets (PII-Redacted!):**
  - Add `public record CompareSnippet(String text, List<String> matchedTerms)` to `EnterpriseTalentDiscoveryContracts.java`.
  - Add additive fields to `MatchSummary` (preserving ALL existing constructors via overloads!):
    - `List<String> niceToHaveMatched` (max 6)
    - `List<String> standoutSignals` (max 6 concise HR highlights, e.g., `"GPA 3.55 / 4.0"`, `"Quantified project impact"`, `"2 certifications/awards"`, `"Job Explore badge"`)
    - `List<CompareSnippet> jdHighlights` (top 3–4 crisp requirement lines from JD with matched terms for `<mark>` highlighting!)
    - `List<CompareSnippet> cvHighlights` (top 3–4 crisp matching evidence lines from Default/Shared CV — projects, stack, GPA, awards — **strictly scrubbing emails, phone numbers, and street addresses** before returning!)
  - Add a clean 4-pillar `HolisticBreakdown` (or additive fields on `ScoreBreakdown`: keep existing `skillScore/skillMax`=`50`, `contextScore/contextMax`=`25`, `readinessScore/readinessMax`=`25` OR add `int qualificationScore, int qualificationMax, int distinctionsScore, int distinctionsMax` with backward-compatible 6-arg overload!) so BOTH legacy consumers and the new 4-bar HR breakdown modal work seamlessly!
    - Specifically: make `ScoreBreakdown` hold `(int skillScore, int skillMax, int contextScore, int contextMax, int readinessScore, int readinessMax, int qualificationScore, int qualificationMax, int distinctionsScore, int distinctionsMax)` where:
      - `skillScore / skillMax` = Core Capability (`/50`)
      - `contextScore / contextMax` = Projects, Experience & Nice-to-Have (`/25`)
      - `qualificationScore / qualificationMax` = Education & GPA (`/15`)
      - `distinctionsScore / distinctionsMax` = Certifications, Awards & Badges (`/10`)
      - `readinessScore / readinessMax` = `qualificationScore + distinctionsScore` / `25` (so 3-bar fallback `skill + context + readiness` ALSO sums cleanly to `matchPercent`, AND 4-bar view `skill + context + qualification + distinctions` sums strictly to `matchPercent`!).
      - Provide the exact 6-arg backward-compatible constructor!

---

## Verification & Handoff Requirements
1. Run `.\mvnw.cmd spotless:apply spotless:check`.
2. Add/update unit & PG17 integration tests verifying:
   - `Credential` save/read round-trip via `PUT /v2/me/candidate-profile` & `GET /v2/public/candidate-profiles/{key}` (rejecting `javascript:` URL with `422`, hidden from `extraSections`, enforcing V37 `<= 6` combined array length).
   - Holistic 4-pillar scoring (`50/25/15/10`) sums strictly to `matchPercent`, credits GPA, nice-to-have skills, quantified projects, and certifications/awards accurately, and produces PII-scrubbed `cvHighlights` + `jdHighlights`.
   - `Wave8PackBTalentDiscoveryIntegrationTest` (PG 17.10), `CandidateProfileCustomizationTest`, `EnterpriseTalentDiscoveryServiceImplTest`, `EnterpriseTalentDiscoveryControllerTest`, `LayerDependencyTest` (`10/10`), `MigrationInventoryTest` (`1/1`) ALL PASS!
3. Commit cleanly on `jobvibe_dev1_initialization`, write `.agent/coord/handoffs/TASK-31-dev1.md`, and ping Coordinator (`65251c69-3dfe-424e-b594-41455585e437`) with `[REVIEW_READY]`.
