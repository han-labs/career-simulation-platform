# TASK-03 — Backend: Follow Company API, Enriched Company & Application Projections, V50 Migration & Wave 1 P2 Polish

- **Owner:** DEV1 (Hydrogen XHigh)
- **Independent Reviewer:** DEV2
- **Coordinator:** Neon High
- **Reference:** `.agent/coord/BOARD.md` (read Wave 2 locked contracts first!)
- **Sync first:** Run `git merge jobvibe_refactor_plan` in `jobvibe_dev1_initialization` so you start from integrated Wave 1 + Wave 2 specs.

---

## 1. Objective & Scope

Deliver all backend foundations for JobVibe Revision Wave 2:
1. **Follow Company feature** (Student-only private follow list + toggle endpoints + public company `followerCount`).
2. **Enriched Company Profile & Jobs projection** so `/companies/:id` has full company metadata (`industry`, `companySize`, `location`, `website`, rich `about`, `followerCount`) AND its open jobs return full recruitment fields (`salary*`, `location`, `workMode`, `experienceLevel`, `experienceMode`, `applicationDeadline`, `skills`, `taskOutline`, `enterpriseId`, `enterpriseName`) matching IT Jobs cards.
3. **Enriched Candidate Applications projection** (`GET /v2/me/applications`) returning optional job summary fields (`slug`, `enterpriseId`, `companyLogoUrl`, `location`, `workMode`, `salary*`, `experienceMode`) so Candidate Profile Applications cards look rich and link cleanly to the job & company.
4. **Append-only Flyway `V50__company_follows_and_enriched_companies.sql`** (`V1–V49` untouched!): creates `student_company_follow`, enriches all 6 seeded companies with rich realistic IT company details, and fixes the EN JD wording `"in TP. Hồ Chí Minh"` → `"in Ho Chi Minh City"`.
5. **Wave 1 P2 Backend Polish:** symmetric HCM location alias in `ScenarioReadDao`, safe public `translations` (`title`, `workplaceContext` only) on `TaskOutline`, and removing duplicate lookup in `ScenarioAuthoringServiceImpl.find(slug)`.

---

## 2. Exclusive File Ownership (DO NOT touch `frontend/**`)

- `backend/src/main/resources/db/migration/V50__company_follows_and_enriched_companies.sql` (NEW, append-only; **NEVER modify V1–V49**)
- `backend/src/main/java/edu/hcmute/careersim/enterprise/**` (CompanyFollowController/Service/Dao/Contracts + `CompanyProfileContracts`, `CompanyProfileServiceImpl`, `CompanyProfileDao`)
- `backend/src/main/java/edu/hcmute/careersim/profiles/CompanyExperienceProjection.java`
- `backend/src/main/java/edu/hcmute/careersim/simulation/**` (`ApplicationTrackingContracts`, `ApplicationTrackingDao`, `ScenarioReadDao`, `ScenarioDao`, `ScenarioContracts`, `ScenarioAuthoringServiceImpl`)
- `backend/src/main/java/edu/hcmute/careersim/system/migration/MigrationPreflightService.java` (bump ceiling to `V50`)
- `backend/src/test/java/edu/hcmute/careersim/**` (update `AgentExperienceUpgradeTest` to `7`/`"50"` + add comprehensive unit/controller/integration/privacy tests!)

> **Pre-code audit:** Check `LayerDependencyTest` (ArchUnit rules!) before placing `CompanyFollowController` / `CompanyFollowService` / `CompanyFollowDao` so package boundaries (`enterprise`, `profiles`, `simulation`, `identity`) pass 100% cleanly! If you spot any conflict or better design, send `[CRITIQUE]` to Coordinator (`65251c69-3dfe-424e-b594-41455585e437`) before coding.

---

## 3. Detailed Specification

### 3.1 Migration `V50__company_follows_and_enriched_companies.sql`
- **Idempotent on BOTH fresh DB (V1→V50) and existing V49 DB (including `careersimfresh`):**
  1. `CREATE TABLE IF NOT EXISTS public.student_company_follow`:
     - `student_id bigint NOT NULL REFERENCES public.app_users(id) ON DELETE CASCADE`
     - `enterprise_id bigint NOT NULL REFERENCES public.enterprise(id) ON DELETE CASCADE`
     - `created_at timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP`
     - `CONSTRAINT pk_student_company_follow PRIMARY KEY (student_id, enterprise_id)`
     - `CREATE INDEX IF NOT EXISTS ix_student_company_follow_enterprise ON public.student_company_follow(enterprise_id)`
  2. **Enrich `public.company_profile` for the 6 seeded enterprises** (by enterprise `name` — `Hewlett Packard Enterprise`, `Datacom`, `VietCloud Systems`, `FinPulse Tech Vietnam`, `NovaAI Labs`, `HanRiver Digital`):
     - Ensure a `company_profile` row exists (`INSERT ... ON CONFLICT (enterprise_id) DO UPDATE`) and populate realistic, complete, rich IT company details **only when missing/blank or still default short seed text** (preserve any custom HR-edited content on non-seeded enterprises!):
       - Rich 2-paragraph `about` (mission, engineering culture, Vietnam IT office/impact, why candidates love working there)
       - `industry` (e.g. `Enterprise Cloud & Infrastructure`, `IT Services & Digital Engineering`, `Cloud Infrastructure & SaaS`, `Fintech & Digital Banking`, `Applied AI & Machine Learning`, `Software Quality & Digital Engineering`)
       - `company_size` (e.g. `1,000+ employees (APAC & Vietnam)`, `5,900+ employees (APAC)`, `180–250 employees`, `300–500 employees`, `80–120 employees`, `120–180 employees`)
       - `location` (clear realistic Vietnam / APAC headquarters address, e.g. `District 1, Ho Chi Minh City, Vietnam`, `Cau Giay District, Hanoi, Vietnam`, `Hai Chau District, Da Nang, Vietnam`, etc.)
       - `website` (valid `https://...` URLs)
  3. Fix EN copy nitpick from Wave 1: update `job_description` on `datacom-software-development` (replacing `'in TP. Hồ Chí Minh'` with `'in Ho Chi Minh City'` cleanly inside `DISABLE/ENABLE TRIGGER guard_scenario_version`).

### 3.2 Follow Company API (Architecture: Controller → Service interface → ServiceImpl → DAO)
Check `SecurityConfig.java`: `/v2/me/**` is already authenticated (`authenticated()`). Enforce `ActorAccess.requireRole(..., "STUDENT")` server-side in service (mirroring `SavedScenarioController` & `SavedScenarioServiceImpl`!).
- `GET /v2/me/followed-companies` → `List<FollowedCompany>`:
  - Fields: `enterpriseId` (String), `name`, `industry`, `companySize`, `location`, `website`, `logo` (boolean — whether uploaded `logo_asset_id` exists), `companyLogoUrl` (fallback from published scenario media if `logo` is false), `openJobCount` (count of `AVAILABLE` + `PUBLISHED` scenarios owned by this enterprise), `followedAt` (Instant).
  - Ordered by `followed_at DESC`.
- `PUT /v2/me/followed-companies/{enterpriseId}` → `ApiResponse<Boolean>` (`true`):
  - Idempotent: if already followed, return `true` without error.
  - Only allow following an enterprise that exists AND is publicly visible (`verification_status = 'VERIFIED' AND publishing_status = 'ENABLED'`), else `404 NotFoundException`.
  - Cap at 100 followed companies per student (`ApiException` / `CoreValues.invalid`).
- `DELETE /v2/me/followed-companies/{enterpriseId}` → `ApiResponse<Boolean>` (`true`):
  - Idempotent unfollow.
- **Public & Owner Company Profile (`CompanyProfileContracts.Published` & `Owner`):**
  - Add `long followerCount` (and `String enterpriseId` on `Published`) with backward-compatible constructors so existing tests continue compiling cleanly.
- **Privacy check:** Confirm `CandidateProfileServiceImpl.shared(key)` (`GET /v2/public/candidate-profiles/{key}`) NEVER returns saved jobs or followed companies. Add a dedicated test asserting this!

### 3.3 Enriched Company Jobs & Applications Projections
1. **`CompanyProfileContracts.Experience` & `ExperienceMetadata` + `CompanyExperienceProjection`:**
   - Extend `ExperienceMetadata` with backward-compatible constructor to include:
     `experienceLevel`, `workMode`, `location`, `salaryMin`, `salaryMax`, `salaryCurrency`, `salaryNegotiable`, `applicationDeadline`, `experienceMode`, `skills`.
   - Extend `Experience` with backward-compatible constructor to include:
     `enterpriseId`, `enterpriseName`, `taskOutline` (from `ScenarioContracts.Summary`).
   - Verify `CompanyExperienceProjection.list(enterprise)` populates all these fields directly from `ScenarioCatalogAccess.companyExperiences(enterprise)` (which uses `ScenarioDao.publicSummary`!).
   - Verify `GET /v2/me/saved-scenarios` also returns complete `Summary` fields (already calls `dao.catalog(...)` -> `publicSummary`).
2. **`ApplicationTrackingContracts.Entry` & `ApplicationTrackingDao`:**
   - Add optional job fields to `Entry` (preserving 9-arg constructor):
     `slug`, `enterpriseId`, `companyLogoUrl`, `location`, `workMode`, `salaryMin`, `salaryMax`, `salaryCurrency`, `salaryNegotiable`, `experienceMode`.
   - Join `public.scenario` / `public.scenario_version` in `ApplicationTrackingDao` cleanly without changing pagination cursor (`shared_at`, `id`) or ownership filtering (`student_id = ?`).

### 3.4 Wave 1 P2 Backend Polish
1. **`ScenarioReadDao.java`:** Make HCM alias matching symmetric: if normalized location query is in `{"hcm", "hcmc", "tp hcm", "tphcm", "ho chi minh", "tp ho chi minh", "ho chi minh city"}`, match any row whose normalized location contains `"ho chi minh"` or `"hcm"`.
2. **`ScenarioContracts.TaskOutline` & `ScenarioDao.publicSummary`:** Add optional `JsonNode translations` (backward-compatible 6-arg constructor) containing ONLY sanitized public fields (`vi.title`, `vi.workplaceContext` — strip `instructions`, `modelAnswer`, `rubric`!).
3. **`ScenarioAuthoringServiceImpl.find(slug)`:** Eliminate duplicate `catalog` + `publicSummary` call cleanly while preserving identical output and non-disclosure guarantees.

---

## 4. Acceptance Criteria & Definition of Done

- [ ] `V50__company_follows_and_enriched_companies.sql` is append-only (`V1–V49` untouched), idempotent on fresh DB (V1→V50) AND upgrade from V49 without losing existing data.
- [ ] All 6 seeded companies return rich `about`, `industry`, `companySize`, `location`, `website`, `followerCount`, and enriched `experiences` (with salary, location, workMode, level, experienceMode, skills, taskOutline) via `GET /v2/public/company-profiles/{id}`.
- [ ] `GET/PUT/DELETE /v2/me/followed-companies` work end-to-end for `STUDENT`, reject Guest (`401`) and non-Student (`403`), reject nonexistent/unverified enterprise (`404`), increment/decrement `followerCount` accurately, and NEVER leak in `GET /v2/public/candidate-profiles/{key}`.
- [ ] `GET /v2/me/applications` returns enriched job fields (`slug`, `enterpriseId`, `companyLogoUrl`, `location`, `workMode`, `salary*`, `experienceMode`) without breaking existing pagination or tests.
- [ ] Symmetric HCM location search & public-only `TaskOutline.translations` (no `instructions`/`modelAnswer` leak) verified by automated tests.
- [ ] `cd backend; .\mvnw.cmd spotless:apply verify` passes 100% (`0` failures, `0` errors, ArchUnit `LayerDependencyTest` green, Spotless clean).
- [ ] Live PG17 + HTTP runtime verification covering `V49 → V50` upgrade, Follow/Unfollow lifecycle, Public Company Profile payload, Applications payload, and Public Candidate Profile privacy check (never touching `careersimfresh` volumes!).
- [ ] Handoff written to `.agent/coord/handoffs/TASK-03-dev1.md`, committed to `jobvibe_dev1_initialization`, and `[REVIEW_READY][TASK-03]` sent to Coordinator (`65251c69-3dfe-424e-b594-41455585e437`).
