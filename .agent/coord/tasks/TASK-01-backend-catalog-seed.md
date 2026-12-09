# TASK-01 — Backend Catalog Search/Filter API + V49 VN IT Recruitment Data Enrichment

- **Owner:** DEV1 (Hydrogen XHigh)
- **Independent Reviewer:** DEV2
- **Coordinator:** Neon High
- **Reference:** `.agent/coord/BOARD.md` (read first for locked API contract & product direction)

---

## 1. Objective & Scope

Upgrade JobVibe's public IT jobs catalog backend and database seed so that:
1. Candidates can search and filter IT jobs realistically by **keyword** (title, role, company, location, skills), **location**, **career track**, **experience level**, **work mode**, **Job Explore presence (`hasExplore`)**, **Explore max duration (`maxMinutes`)**, and sort by **salary (`SALARY_DESC`)**, newest, closing soon, or duration, with accurate `totalCount`.
2. All **9 existing published scenarios** are enriched in place (without losing their existing tasks, deliverables, learning policies, slugs, or enrollments!) into realistic Vietnam IT market job postings with structured bilingual JDs (EN + VI), VND/USD salaries, VN locations, work modes, experience levels, realistic hour-scale Explore durations, and tech skills — removing legacy `"job simulation on Forage"` course wording.
3. **6 new realistic Vietnam IT recruitment jobs** (4 `RECRUITMENT` with practical Explore tasks + 2 `CV_ONLY` jobs) are seeded idempotently under realistic synthetic Vietnamese tech companies so both Landing Page, IT Jobs filters (Location, Level, Work Mode, Explore vs CV-only, Duration), and Job Detail look rich and authentic.

---

## 2. Exclusive File Ownership (DO NOT touch `frontend/**`)

- `backend/src/main/java/edu/hcmute/careersim/catalog/controller/VersionedCatalogController.java`
- `backend/src/main/java/edu/hcmute/careersim/catalog/service/**` (if signature pass-through needed)
- `backend/src/main/java/edu/hcmute/careersim/simulation/dto/ScenarioContracts.java`
- `backend/src/main/java/edu/hcmute/careersim/simulation/dao/ScenarioReadDao.java`
- `backend/src/main/java/edu/hcmute/careersim/simulation/dao/ScenarioDao.java` (only if needed for catalog mapping/skills/translations)
- `backend/src/main/resources/db/migration/V49__enrich_vn_it_recruitment_catalog.sql` (NEW, append-only; **NEVER modify V1–V48!**)
- `backend/src/test/java/edu/hcmute/careersim/**` (unit + integration tests)

> **Pre-code check:** Before coding, inspect `VersionedCatalogService` and all callers of `CatalogQuery` and `CatalogPage`, plus all existing tests touching `V32` / 9 seeded scenarios / `VersionedCatalogControllerTest` / `ScenarioReadDao` so you catch any breaking assumptions early! If anything in this spec conflicts with existing tests or invariants, report your critique before editing.

---

## 3. Technical Specification & Contracts

### 3.1 Catalog Search API (`GET /v2/scenarios?paged=true`)
Update `VersionedCatalogController`, `ScenarioContracts.CatalogQuery`, `ScenarioContracts.CatalogPage`, and `ScenarioReadDao.search`:
1. **New optional query parameters** (keep existing constructors/methods backward-compatible via overloads!):
   - `location` (`@RequestParam(required = false) String location`): max length 120.
     - If `location` equals `"remote"` (case-insensitive): match `v.work_mode = 'REMOTE' OR lower(COALESCE(v.location, '')) LIKE '%remote%'`.
     - Otherwise: case-insensitive match against `COALESCE(v.location, '')` (also handle common Vietnamese/ASCII normalization or matching e.g. `TP. Hồ Chí Minh` / `Ho Chi Minh`, `Hà Nội` / `Ha Noi`, `Đà Nẵng` / `Da Nang` gracefully — check `unaccent` availability or clean normalized helper/OR patterns without requiring extra PG extensions!).
   - `hasExplore` (`@RequestParam(required = false) Boolean hasExplore`):
     - `true` → `COALESCE(v.experience_mode, 'EXPLORATION') <> 'CV_ONLY'`
     - `false` → `v.experience_mode = 'CV_ONLY'`
   - `maxMinutes` (`@RequestParam(required = false) Integer maxMinutes`):
     - Validate `1 <= maxMinutes <= 1440` (400 Bad Request if invalid).
     - Filters `COALESCE(v.experience_mode, 'EXPLORATION') <> 'CV_ONLY' AND v.estimated_minutes <= ?`.
2. **Expanded `q` search**:
   - Match case-insensitively against: `v.title`, `v.target_role`, `v.summary`, `e.name` (enterprise name), `COALESCE(v.location, '')`, and `COALESCE(v.skills_json::text, '')` (plus `COALESCE(v.translations::text, '')` so Vietnamese search keywords match too!).
3. **New sort option `SALARY_DESC`**:
   - Allow `sort` in `{"ID_ASC", "TITLE_ASC", "DURATION_ASC", "NEWEST", "DEADLINE_ASC", "SALARY_DESC"}`.
   - Sort key expression for `SALARY_DESC`: normalized monthly VND equivalent:
     ```sql
     CASE
       WHEN v.salary_negotiable = true OR (v.salary_max IS NULL AND v.salary_min IS NULL) THEN -1::bigint
       WHEN upper(COALESCE(v.salary_currency, 'VND')) = 'USD' THEN COALESCE(v.salary_max, v.salary_min, 0) * 25000
       ELSE COALESCE(v.salary_max, v.salary_min, 0)
     END
     ```
     Sort DESC, tie-break `s.id DESC`, and ensure cursor pagination works accurately with this `bigint` sort key!
4. **`totalCount` on `CatalogPage`**:
   - Add `long totalCount` to `CatalogPage(List<Summary> items, String nextCursor, long totalCount)` with a 2-arg compatibility constructor.
   - Compute `totalCount` using the exact same `WHERE` predicates (without cursor / `LIMIT`) so the UI displays `"Tuyển dụng X việc làm IT"` accurately on every page and filter combination.
5. **Cursor fingerprint**:
   - Include `location`, `hasExplore`, `maxMinutes` in the cursor fingerprint so tampering/mismatched cursors return 400 `BAD_REQUEST` just like existing filters.
6. **Non-paged `GET /v2/scenarios`**:
   - Verify default `limit=20` returns all ~15 published IT scenarios with complete `metadata` (including `salaryMin/Max/Currency/Negotiable`, `location`, `workMode`, `experienceLevel`, `experienceMode`, `applicationDeadline`, `skills`, `translations`, `jobDescription`), `media`, `taskOutline`, `skills`.

### 3.2 Flyway Migration `V49__enrich_vn_it_recruitment_catalog.sql`
**Safety & Idempotency Rules (CRITICAL):**
- Append-only `V49` — **NEVER modify V1–V48**.
- Must succeed cleanly on BOTH:
  - A fresh PostgreSQL database migrated V1 → V49 (used by CI & tests), AND
  - An existing local `careersimfresh` database that already has V1–V48 + extra user/HR-created scenarios and enrollments!
- Use the approved pattern from `V25`/`V27`: wrap updates to existing published `scenario_version` rows with `ALTER TABLE public.scenario_version DISABLE TRIGGER guard_scenario_version;` ... `ENABLE TRIGGER guard_scenario_version;` (and for inserting the 6 new published scenarios with tasks/policies, disable/re-enable triggers strictly within the migration transaction, OR insert as DRAFT → add tasks/policies → publish cleanly, then sync sequences with `setval`!).
- Preserve all existing `scenario.id`, `slug`, `scenario_version.id`, `simulation_task`, `task_deliverable_definition`, `task_learning_policy`, `scenario_learning_policy`, `card_image_url`, `hero_image_url`, `company_logo_url`, and `simulation_enrollment` rows!

**Part A — Enrich the 9 existing published scenarios (by `slug`):**
Update ONLY where the slug exists (`hpe-software-engineering`, `datacom-service-desk`, `datacom-introduction-to-cloud`, `datacom-partnering-with-ai`, `hpe-presales`, `hpe-digital-sales`, `datacom-automation-ai-accelerator`, `datacom-cyber-security-operations`, `datacom-software-development`):
- Replace course-style titles/summaries (remove `"on Forage"`, `"job simulation"`) with realistic IT job postings while preserving the Explore tasks & domain alignment:
  - e.g. `hpe-software-engineering` → `Backend Software Engineer (Java / Spring Boot)`, TP. Hồ Chí Minh, `HYBRID`, `Junior`, `20M–32M VND`, `120` min (2h), `RECRUITMENT`
  - `datacom-software-development` → `Junior Software Developer (Web & Bug Triage)`, TP. Hồ Chí Minh, `HYBRID`, `Fresher`, `14M–22M VND`, `90` min (1.5h), `RECRUITMENT`
  - `datacom-introduction-to-cloud` → `Cloud Support & DevOps Engineer`, Hà Nội, `HYBRID`, `Fresher`, `15M–24M VND`, `90` min (1.5h), `RECRUITMENT`
  - `datacom-cyber-security-operations` → `SOC & Cybersecurity Analyst`, Hà Nội, `ONSITE`, `Junior`, `$1,000–$1,600 USD`, `120` min (2h), `RECRUITMENT`
  - `datacom-automation-ai-accelerator` → `AI Automation & Workflow Engineer`, TP. Hồ Chí Minh, `REMOTE`, `Mid-level`, `$1,500–$2,400 USD`, `120` min (2h), `RECRUITMENT`
  - `datacom-partnering-with-ai` → `AI Product & Operations Specialist`, Đà Nẵng, `HYBRID`, `Junior`, `16M–26M VND`, `90` min (1.5h), `RECRUITMENT`
  - `datacom-service-desk` → `IT Service Desk & Support Engineer`, TP. Hồ Chí Minh, `ONSITE`, `Fresher`, `12M–18M VND`, `60` min (1h), `RECRUITMENT`
  - `hpe-presales` → `Technical Presales Consultant (Cloud & Infra)`, Hà Nội, `HYBRID`, `Mid-level`, `$1,600–$2,600 USD`, `120` min (2h), `RECRUITMENT`
  - `hpe-digital-sales` → `B2B IT Solutions Account Executive`, TP. Hồ Chí Minh, `HYBRID`, `Junior`, `Negotiable`, `90` min (1.5h), `RECRUITMENT`
- Populate rich, natural, structured **English `job_description`** AND **Vietnamese `translations.vi.jobDescription`** (sections: About the Role / Tổng quan vị trí, Key Responsibilities / Trách nhiệm chính, Requirements / Yêu cầu ứng viên, Benefits / Quyền lợi & Đãi ngộ, Working Schedule / Thời gian & Địa điểm) — realistic Vietnam IT market prose, clean bullets, zero lorem ipsum, zero Forage mentions!
- Populate `skills_json` (5–7 concrete IT skills per role) and `application_deadline` in `2027-02` to `2027-04`.
- Ensure `translations.vi` also has clean `title`, `targetRole`, `summary`, `introduction`, `careerTrack`, `jobDescription`.
- Also enrich existing `enterprise` / `company_profile` rows (if missing `about`, `industry`, `company_size`, `headquarters`, `website`) cleanly without overwriting user-edited data.

**Part B — Seed 6 new realistic Vietnam IT recruitment jobs (idempotent by `slug`):**
Create 4 realistic synthetic Vietnamese IT companies (original names, no copyrighted real-company impersonation, clean `enterprise` + `company_profile` entries):
- e.g., **VietCloud Systems** (TP. Hồ Chí Minh), **FinPulse Tech Vietnam** (TP. Hồ Chí Minh), **NovaAI Labs** (Hà Nội), **HanRiver Digital** (Đà Nẵng).
- Check if local SVG/asset logo URLs or null monogram fallback work cleanly (do NOT link to broken external URLs!). If adding local SVG logos under `frontend/public/images/companies/` is desirable, coordinate via note — or better, keep `company_logo_url` null/verified clean data URI or SVG data URL / coordinate with DEV2 who can render crisp styled company monogram avatars when logo is absent! Wait: let's keep `company_logo_url` `NULL` for synthetic companies (so DEV2 renders crisp branded color monogram badges and zero broken image requests!) while keeping existing HPE/Datacom logos intact.
Seed 6 new IT jobs (only insert if `slug` does not already exist):
1. `vietcloud-frontend-react-engineer` (`RECRUITMENT`, TP. Hồ Chí Minh, `HYBRID`, `Junior`, `18M–28M VND`, `90` min, 2 practical Explore tasks, track `Frontend Engineering`)
2. `novaai-ml-engineer-intern` (`RECRUITMENT`, Hà Nội, `HYBRID`, `Intern`, `8M–12M VND`, `60` min, 2 practical Explore tasks, track `Artificial Intelligence`)
3. `hanriver-qa-automation-engineer` (`RECRUITMENT`, Đà Nẵng, `REMOTE`, `Junior`, `$1,000–$1,600 USD`, `90` min, 2 practical Explore tasks, track `Quality Assurance`)
4. `finpulse-data-bi-analyst` (`RECRUITMENT`, TP. Hồ Chí Minh, `ONSITE`, `Fresher`, `15M–23M VND`, `60` min, 2 practical Explore tasks, track `Data Analytics`)
5. `vietcloud-senior-devops-engineer` (`CV_ONLY`, TP. Hồ Chí Minh, `REMOTE`, `Senior`, `$2,200–$3,400 USD`, `60` min placeholder/not shown, track `Cloud & DevOps`)
6. `finpulse-product-manager-fintech` (`CV_ONLY`, Hà Nội, `HYBRID`, `Mid-level`, `Negotiable`, `60` min placeholder/not shown, track `Product Management`)

Each of the 4 `RECRUITMENT` jobs MUST have valid `scenario_learning_policy`, 2 `simulation_task` rows with `task_learning_policy` (`PRACTICAL` / `TEXT`), `task_deliverable_definition`, rich EN+VI `job_description`, `skills_json`, and realistic `introduction`/`learning_objectives` so a candidate can ACTUALLY click Apply → open the Explore workspace → complete & submit tasks end-to-end without any 500 error!

---

## 4. Acceptance Criteria & Definition of Done

- [ ] `GET /v2/scenarios?paged=true` supports `location`, `hasExplore`, `maxMinutes`, `sort=SALARY_DESC`, expanded `q` (title/role/company/location/skills), and returns accurate `totalCount`.
- [ ] Invalid query inputs (`maxMinutes <= 0`, `maxMinutes > 1440`, invalid `sort`, mismatched cursor) return clean `400 BAD_REQUEST`.
- [ ] `V49__enrich_vn_it_recruitment_catalog.sql` is append-only (V1–V48 completely untouched), runs cleanly on fresh DB AND upgrades cleanly on existing V48 DB without breaking existing enrollments/tasks/triggers.
- [ ] All 9 existing scenarios keep their slugs, tasks, deliverables, policies, and now have realistic VN IT metadata + bilingual EN/VI structured JDs + zero `"Forage"` text leaks in public catalog fields.
- [ ] All 6 new jobs (4 `RECRUITMENT` with complete playable Explore tasks + 2 `CV_ONLY`) appear in `/v2/scenarios`, open cleanly at `/v2/scenarios/{slug}`, and the 4 `RECRUITMENT` jobs can be enrolled/opened without errors.
- [ ] Backend automated gates pass:
  - Unit & controller tests for new filters/sort/`totalCount`/validation (`VersionedCatalogControllerTest`, `ScenarioReadDao` tests, migration/catalog integration test).
  - Full `cd backend; .\mvnw.cmd verify` passes (0 failures/errors; check whether any pre-existing tests asserted count=9 and update intentionally if appropriate, documenting why).
- [ ] Real runtime verification against PostgreSQL + live HTTP API (tested via isolated rehearsal or local backend): verify actual JSON responses for `GET /v2/scenarios`, `location=Ho Chi Minh`, `location=Remote`, `hasExplore=true`, `hasExplore=false`, `maxMinutes=90`, `sort=SALARY_DESC`, `q=React`, `q=VietCloud`, and `GET /v2/scenarios/{slug}`.
- [ ] Handoff report written to `.agent/coord/handoffs/TASK-01-dev1.md` with full 10-point summary & real command evidence.
