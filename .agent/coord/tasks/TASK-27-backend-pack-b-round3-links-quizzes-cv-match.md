# TASK-27 (DEV1 — Backend): Wave 8 Gói B Round 3 — Customizable IT Profile Links, Public Quiz Conclusions & Profile+CV-First Talent Matching

- **Owner:** DEV1 (`backend/**`)
- **Base Branch to Merge First:** `feature/wave8-pack-b-kanban-talent-discovery` (`git merge feature/wave8-pack-b-kanban-talent-discovery` on `jobvibe_dev1_initialization` first!)
- **Schema Rule:** **ZERO Flyway migrations** (`V1–V55` frozen).
- **Backward Compatibility:** Keep ALL existing DTO constructors via overloads so zero existing tests break.

---

## Scope & Exact Requirements

### 1. Customizable IT Profile Links (Zero DB Migrations via `candidate_profile.extra_sections` JSONB)
- **`CandidateProfileContracts.java`:**
  - Add `public record ProfileLink(@NotBlank @Size(max = 40) String label, @NotBlank @Size(max = 500) String url, @Size(max = 30) String platform)`.
  - Add `@Size(max = 8) List<@NotNull @Valid ProfileLink> links` to `Edit` (keep backward-compatible overloads defaulting `links = null`, meaning preserve existing stored links when omitted so partial callers don't accidentally wipe links!).
  - Add `List<ProfileLink> links` to `Details` and `Published` (with backward-compatible constructors defaulting `links = List.of()`).
- **URL Security Validation (`CandidateProfileServiceImpl`):**
  - Strictly validate every `ProfileLink.url`: trimmed, must use `http` or `https` scheme (`URI.create(...)` with non-blank host), no control characters or whitespace, reject `javascript:`, `data:`, `vbscript:`, `file:` with `CoreValues.invalid("Enter a valid http:// or https:// link.")`.
  - Normalize `platform` to lowercase allowlisted icon key (`github`, `linkedin`, `portfolio`, `gitlab`, `kaggle`, `huggingface`, `figma`, `dribbble`, `behance`, `leetcode`, `stackoverflow`, `devto`, `medium`, `website`, `other` — fallback `"other"`).
- **Zero-Migration Persistence (`CandidateProfileDao`):**
  - Remember DB constraint: `CHECK (jsonb_typeof(extra_sections) = 'array' AND jsonb_array_length(extra_sections) <= 6)`.
  - Store user's custom `extraSections` (up to `5` items when links exist, or up to `6` when links are empty) PLUS at most 1 reserved JSON element `{"kind":"PROFILE_LINKS","items":[{"label":"...","url":"...","platform":"..."}]}` inside `candidate_profile.extra_sections`!
  - On read (`dao.get(student)`), split cleanly:
    - Items with `"kind":"PROFILE_LINKS"` → populate `Details.links` (never exposed inside `Details.extraSections`!).
    - Regular items (`title` + `content`) → populate `Details.extraSections`.
  - If `edit.links() == null`, preserve existing `current.links()` cleanly; if `edit.links() != null` (including empty list `[]`), save the updated list!
  - Also expose `List<ProfileLink> links` on `EnterpriseTalentDiscoveryContracts.CandidateCard` (backward-compatible overload defaulting `List.of()`) so HR cards can show clean GitHub/Portfolio link icons!

### 2. Real Public Quiz Conclusions (`QuizHighlight`) on `/v2/public/candidate-profiles/{key}`
- **`CandidateProfileContracts.java`:**
  - Add `public record QuizHighlight(String typeCode, String headline, String summary, Instant calculatedAt)`.
  - Add `List<QuizHighlight> quizHighlights` to `Published` (with backward-compatible constructor defaulting `List.of()`). Keep `completedQuizTypes` intact for backward compatibility!
- **`ProfileActivityAccess` & its implementation (`JdbcProfileActivityAccess` or adapter):**
  - Add a `default List<QuizHighlightView> quizHighlights(long studentId)` (or return concise record/DTO without violating ArchUnit `LayerDependencyTest`!).
  - Query the latest completed `assessment_attempt` + `assessment_result` per `assessment_type_code` for `studentId`, deriving a clean, non-private public career conclusion (using existing `AssessmentEvaluatorRegistry.summarizeResult(...)` or top dimension summary from `scores_json`/`top_dimensions`, e.g., RIASEC `"Investigative · Realistic · Artistic (I-R-A)"` or Work Style / Values / Skills conclusion).
  - Return `quizHighlights` on `Published` ONLY when `details.showQuizzes() == true` (empty list when `false`).

### 3. Profile Skills + Default/Visible Shared CV as Primary Matching Basis (Practiced Skills = Supplementary Bonus Only!)
- **Product Owner Clarification:** Profile self-reported skills + visible/default Shared CV are the **primary** basis for HR candidate filtering & JD matching. Job Explore `practicedSkills` are a **supplementary bonus/badge** (never the primary gate!).
- **`EnterpriseTalentDiscoveryDao`, `EnterpriseTalentDiscoveryServiceImpl`, `TalentDiscoveryMatcher`:**
  - For each opt-in candidate (`cp.public_key IS NOT NULL`) that has visible shared CVs (`is_visible = true AND removed_at IS NULL`), prefer `is_default = true` (fallback to latest visible CV) and safely extract bounded plain text (up to `4000` chars via existing `FileAssetService` / PDFBox / UTF-8 reader — catching any I/O or parse failure gracefully and returning `""`, never failing the request!).
  - Pass `defaultSharedCvText` into:
    1. `TalentDiscoveryMatcher.matchesQuery(...)` & `matchesSkill(...)` — so searching/filtering by a skill finds candidates who list it in **Profile Skills OR their Default/Visible Shared CV** (as well as supplementary Practiced Skills)!
    2. `TalentDiscoveryMatcher.evaluateMatch(...)` — match JD required skills against **Profile Skills + Default/Visible Shared CV** (primary `60 pts`), plus a small **supplementary badge bonus** (`+5 pts`) when also backed by a verified Job Explore practiced skill. In Readiness (`15 pts`), weight **Shared CV ready = `10 pts`** and **optional Job Explore badge = `5 pts`** (so a candidate with strong Profile Skills + Default Shared CV scores fairly even without having done a Job Explore simulation yet!).
    3. Update `reasons` cleanly to mention when skills matched via Shared CV / Profile Skills, and keep `ScoreBreakdown` summing strictly to `matchPercent` (`65 / 20 / 15` or `0 / 55 / 45`).

---

## Verification & Handoff Requirements
1. Run `.\mvnw.cmd spotless:apply spotless:check`.
2. Add/update unit & PG17 integration tests verifying:
   - `ProfileLink` save/read round-trip via `PUT /v2/me/candidate-profile` & `GET /v2/public/candidate-profiles/{key}`, rejecting `javascript:` / invalid URLs with `422`, and hiding the internal `"PROFILE_LINKS"` object from `extraSections`.
   - `Published.quizHighlights` returns real career quiz summary when `showQuizzes=true` and `[]` when `showQuizzes=false`.
   - Talent Discovery matches skills from **Default/Visible Shared CV + Profile Skills** even when `practicedSkills` is empty, while awarding supplementary bonus for practiced skills.
   - `LayerDependencyTest` (`10/10`) & `MigrationInventoryTest` (`0` migrations) PASS.
3. Run targeted unit + PG17 ITs (`Wave8PackBTalentDiscoveryIntegrationTest`, `CandidateProfile*Test`, `EnterpriseTalentDiscovery*Test`, `LayerDependencyTest`, `MigrationInventoryTest`), commit cleanly on `jobvibe_dev1_initialization`, write `.agent/coord/handoffs/TASK-27-dev1.md`, and ping Coordinator (`65251c69-3dfe-424e-b594-41455585e437`) with `[REVIEW_READY]`.
