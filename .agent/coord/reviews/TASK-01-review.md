# Cross-Review Report — TASK-01 (`jobvibe_dev1_initialization@308f8ff`)

## 1. Verdict & Metadata
- **Verdict:** **`PASS`** (with 4 minor non-blocking `P2` recommendations for follow-up hardening/Wave 2)
- **Task ID:** `TASK-01` (`backend-catalog-seed`)
- **Author:** DEV1 (`b4db6a6c-7e11-4023-9db3-a55516af2c07`, branch `jobvibe_dev1_initialization`, commit `308f8ff`)
- **Reviewer:** DEV2 (`5bea377b-3036-4fb5-94e9-0e99b48c5218`, branch `dev2_initialization_ready`)
- **Baseline Compared:** `33737df..308f8ff` (13 files changed) vs `.agent/coord/BOARD.md`, `.agent/coord/tasks/TASK-01-backend-catalog-seed.md`, `.agent/coord/handoffs/TASK-01-dev1.md`, and frontend `TASK-02@e56435f`

---

## 2. Scope, Ownership & Architecture Compliance

| Check | Result | Evidence |
|---|---|---|
| Zero overlap with DEV2 (`frontend/**` untouched) | **PASS** | `git diff --stat 33737df..308f8ff` contains only `backend/**` (12 files) and `.agent/coord/handoffs/TASK-01-dev1.md`. |
| Flyway `V1–V48` immutability | **PASS** | `git diff --name-only 33737df..308f8ff -- backend/src/main/resources/db/migration/` returns solely `V49__enrich_vn_it_recruitment_catalog.sql`. |
| Out-of-original-list backend edits justified | **PASS** | `CompletionDao.java:29-36` adds `started_at=COALESCE(started_at,?)` in `complete()` so immediate `CV_ONLY` completion from `EnrollmentServiceImpl.enroll()` satisfies `ck_simulation_enrollment_dates`; `MigrationPreflightService.java:37-43` and `AgentExperienceUpgradeTest.java` extend supported schema ceiling `V48 → V49`. |
| Modular monolith & non-disclosure | **PASS** | Controller delegates cleanly to `VersionedCatalogService`; `ScenarioDao.publicSummary` (`627-663`) exposes only `TaskOutline(id, position, title, workplaceContext, required, taskType)` and merged public skills while stripping `instructions`, `modelAnswer`, `rubric`, and `provenance`. |

---

## 3. Contract & Frontend (`TASK-02@e56435f`) Integration Checklist

| Contract / Integration Point | Status | Verification Summary |
|---|---|---|
| Query params (`location`, `hasExplore`, `maxMinutes`, `SALARY_DESC`, `q`, `careerTrack`, `experienceLevel`, `workMode`, `cursor`, `limit`) | **PASS** | `VersionedCatalogController.java:68-99` binds all optional params cleanly while preserving legacy 7-arg & 10-arg `search(...)` overloads and `CatalogQuery` backward constructors. |
| Accurate `totalCount` on paged responses | **PASS** | `ScenarioReadDao.java:197-200` runs `SELECT count(*)` using the exact `whereClause` before cursor/limit filtering and populates `CatalogPage(..., totalCount)`. |
| `SALARY_DESC` normalization & keyset cursor stability | **PASS** | `ScenarioReadDao.java:20-25, 207-223` converts USD (`* 25000`), places `salary_negotiable = true` or NULL bounds last (`(-1)::bigint`), tie-breaks deterministically on `s.id DESC`, and fingerprints `location`, `hasExplore`, `maxMinutes` in cursor validation. |
| Validation & SQL injection safety | **PASS** | `ScenarioReadDao.java:53-73, 86-102` enforces `400 BAD_REQUEST` for invalid ranges/allowlists/cursor mismatch (`maxMinutes <= 0` or `> 1440`, `location.length() > 120`, bad `sort`, mismatched cursor); `expression`/`cast` are allowlist-switched and all predicates use parameterized `?` args. |
| Expanded `q` search without JSON key leaks | **PASS** | `ScenarioReadDao.java:124-136` folds Vietnamese diacritics (`Normalizer` + `translate(...)`) and explicitly selects `translations->'vi'->>'title' \| 'targetRole' \| 'summary' \| 'careerTrack' \| 'location'` rather than casting raw `translations::text`. |
| `V49` idempotency, triggers, FK & sequence sync | **PASS** | `V49` (`1084` lines) disables/enables `guard_scenario_version` inside Flyway tx, preserves existing IDs/tasks/deliverables/policies/enrollments/logos/images (`ON CONFLICT DO NOTHING` / conditional updates), inserts `DRAFT -> PUBLISHED` for 4 `RECRUITMENT` + 2 `CV_ONLY` jobs, uses valid `career_skill` codes, and resets all 6 identity sequences via `setval(...)`. |
| Frontend `TASK-02` compatibility (`DiscoverySection`, `CoreCatalogPage`, `JobDetailView`, `CompanyAvatar`) | **PASS** | Verified directly: all 13 `career_track` values exist in `discoveryMessages.js` / `messages.js` / `simulationMessages.js`; all 5 `experience_level` values match `CoreCatalogPage.jsx`; all `location` (`TP. Hồ Chí Minh`, `Hà Nội`, `Đà Nẵng`) & `work_mode='REMOTE'` match `jobPresentation.js`; all EN/VI JD `## ` headings parse in `FormattedJobDescription`; `null` logo/card images fall back cleanly to `CompanyAvatar` initials and CSS gradient hero slides. |
| No `"Forage"` / `"job simulation"` wording leaks | **PASS** | Python scan of all 1084 lines of `V49` confirms zero occurrences of `Forage` or `job simulation` in public copy; existing `V32` task `datacom-introduction-to-cloud` task 1 retains `'Simulate your first day at work with Datacom'` in `workplace_context` (intentionally untouched `simulation_task`, contains neither `"Forage"` nor `"job simulation"`). |

---

## 4. Findings by Severity

No **`P0`** (Blocker) or **`P1`** (Major) issues found. Non-blocking **`P2`** observations:

1. **[`P2`] Asymmetric `TP. Hồ Chí Minh` vs `"HCM"`/`"HCMC"`/`"Ho Chi Minh City"` matching (`ScenarioReadDao.java:161-183`)**
   - **Root cause:** `location` only triggers the `OR` alias expansion when the incoming query param is `"hcm"`, `"hcmc"`, `"tp hcm"`, or `"tphcm"`. Frontend `extractLocationOptions()` (`jobPresentation.js`) canonicalizes HCM variants to `"TP. Hồ Chí Minh"`, which falls into the strict `else` branch (`strpos(..., 'tp ho chi minh') > 0`).
   - **Impact:** All 15 seeded `V49` rows match cleanly today because every HCM row stores exact `'TP. Hồ Chí Minh'`. However, a future HR-authored job storing `'Hồ Chí Minh'`, `'Ho Chi Minh City'`, or `'TP.HCM'` would be missed when filtering with `'TP. Hồ Chí Minh'`.
   - **Recommendation:** Include `'tp ho chi minh'`, `'ho chi minh'`, and `'ho chi minh city'` in the HCM alias normalization branch in a follow-up wave.

2. **[`P2`] `TaskOutline` omits Vietnamese `translations` (`ScenarioContracts.java` & `ScenarioDao.java:640-651`)**
   - **Detail:** `V49` seeds `translations.vi` (`title`, `workplaceContext`) for the 4 new `RECRUITMENT` jobs, and `JobDetailView.jsx:662-663` already reads `localized(tk, locale, 'title' | 'description')`, gracefully falling back to EN because `TaskOutline` only exposes EN `title` and `description`. Adding an optional `JsonNode translations` (filtered to public `title`/`workplaceContext`) later would complete VI localization on the Explore preview tab without leaking `instructions`.

3. **[`P2`] Minor query redundancy in `ScenarioAuthoringServiceImpl.find(slug)` (`ScenarioAuthoringServiceImpl.java:567-573`)**
   - **Detail:** `find(slug)` calls `dao.version(v, false)`, then `dao.catalog(scenarioId - 1, 1)` (which already invokes `publicSummary` and loads `version` + `skills` per item), and then calls `dao.publicSummary(s, version)` again. Harmless functionally, good candidate to streamline later.

4. **[`P2`] Spring parameter type mismatch vs domain `400` (`GlobalExceptionHandler.java:37-49`)**
   - **Detail:** Already transparently documented by DEV1 in `TASK-01-dev1.md`: malformed numeric query types like `maxMinutes=abc` return HTTP `422` via `MethodArgumentTypeMismatchException`, while domain checks (`maxMinutes=0`, `1441`, invalid `sort`, oversized `location`, bad cursor) return `400 BAD_REQUEST`.

---

## 5. Verification Performed & Honest Scope Boundaries

- **Verified directly by DEV2 (code, SQL, test & contract audit on `308f8ff`):**
  - Full Git diff inspection across all 13 changed files (`33737df..308f8ff`), plus callers (`CompletionServiceImpl`, `EnrollmentServiceImpl`, `GlobalExceptionHandler`).
  - Python static verification of `V49` SQL (`1084` lines): zero `"Forage"` / `"job simulation"` wording, trigger disable/re-enable pair, 6 `setval(...)` resets, all 18 `task_skill` FK references present in `V1–V49`, 13/13 `career_track` keys and JD `## ` headings aligned with frontend `TASK-02`.
  - Audited new/updated tests (`VersionedCatalogControllerTest`, `VersionedCatalogControllerWebTest`, `AgentExperienceUpgradeTest`, `VnItRecruitmentCatalogV49IntegrationTest`), confirming real assertions for all filters, multi-page `SALARY_DESC` cursor pagination without overlap, `400` negative cases, non-disclosure, E2E completion of all 6 new jobs, and stateful `V48 → V49` upgrade preservation.
- **Not re-executed locally by DEV2 (`NOT_RUN` on `dev2_initialization_ready`):**
  - `cd backend; .\mvnw.cmd verify` and live HTTP+PostgreSQL boot on `308f8ff` were **not** re-run in DEV2's worktree to preserve strict workspace/branch isolation (`dev2_initialization_ready` must not merge `jobvibe_dev1_initialization` before Coordinator integration). Runtime execution cited in `TASK-01-dev1.md` (`Tests run: 642, Failures: 0, Errors: 0, Skipped: 7` + live PG17 container queries) rests on DEV1's reported logs and test source inspection.
  - Full-stack Browser E2E pairing `frontend@e56435f` with `backend@308f8ff` (`NOT_VERIFIED` until merge).

---

## 6. Recommendation
Recommend Coordinator **accept and integrate `TASK-01@308f8ff`** together with `TASK-02@e56435f`, then run the integrated full-stack smoke + real browser E2E (`Landing` + `IT Jobs` + `Job Detail` + `Apply / CV_ONLY & RECRUITMENT` flows across Desktop/Mobile and EN/VI). Address the symmetric `"TP. Hồ Chí Minh"` location alias and `TaskOutline` VI translations in a subsequent minor polish pass.
