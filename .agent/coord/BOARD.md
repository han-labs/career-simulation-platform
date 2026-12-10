# JobVibe Revision — Coordination Board

- **Branch:** `jobvibe_refactor_plan` (base: `main@70c35ed`, PR #39)
- **Coordinator:** Gemini 4 Neon (High)
- **DEV1:** Hydrogen XHigh (`b4db6a6c-7e11-4023-9db3-a55516af2c07`, branch `jobvibe_dev1_initialization`)
- **DEV2:** Hydrogen XHigh (`5bea377b-3036-4fb5-94e9-0e99b48c5218`, branch `dev2_initialization_ready`)
- **Reference branch (DO NOT TOUCH):** `feature/jobvibe-job-discovery`

---

## Completed Waves

| Wave | Tasks | Status | Final Commit |
|---|---|---|---|
| Wave 1 | `TASK-01` (DEV1), `TASK-02` (DEV2) | `DONE` | `43433b8` |
| Wave 2 | `TASK-03` (DEV1), `TASK-04` (DEV2) | `DONE` | `c824594` |

---

## Wave 3 (Pre-Main-Merge Polish: Header Avatar Menu, Job Card Polish, Candidate Profile, Career Quizzes & Enterprise Workspace)

### Locked Shared API Contracts (Wave 3 — DEV1 produces, DEV2 consumes)

1. **`V51__enrich_demo_student_and_wave3_polish.sql`** (append-only; `V1–V50` untouched):
   - Enriches existing local demo student accounts (`student@jobvibe.test`, `student01@gmail.com`) **only when profile fields are currently blank/empty** (`headline`, `about`, `location`, `skills`, `education`, `projects`) + seeds 2 sample saved jobs & 2 sample followed companies if currently 0, so Student Profile showcases full rich data immediately on demo login.
   - Enriches `JobVibe Demo Company` (`hr@jobvibe.test`'s enterprise) **only when `about`/`industry`/`location`/`company_size`/`website` are currently blank**, so Enterprise Company Profile is populated out of the box.
   - Fixes remaining EN copy nitpick in `datacom-software-development` (`"Binh Thanh District, TP. Hồ Chí Minh"` → `"Binh Thanh District, Ho Chi Minh City"`).
2. **`ApplicationTrackingContracts.Entry` (additive optional fields, backward-compatible constructors):**
   - Add optional `JsonNode translations` (containing public `vi.title` / `vi.targetRole` from `scenario_version.translations`) so Candidate Profile → Applications job titles localize smoothly in EN/VI.
   - Populate `companyLogoUrl` fallback to `"/v2/public/company-profiles/" + enterpriseId + "/media/logo"` when `company_profile.logo_asset_id IS NOT NULL` and `v.company_logo_url IS NULL` (or expose `boolean companyHasLogo` cleanly — let's keep `companyLogoUrl` consistent with `FollowedCompany`: if `v.company_logo_url` is set use it; else if `cp.logo_asset_id IS NOT NULL` return `null` with `boolean companyHasLogo` OR return existing `companyLogoUrl` + `boolean companyHasLogo` so frontend builds `profileAsset('/v2/public/company-profiles/' + enterpriseId + '/media/logo')` safely!).
   - **Locked field names on `ApplicationTrackingContracts.Entry`:** existing 19 fields + optional `JsonNode translations` + `boolean companyHasLogo` (with backward-compatible 9-arg & 19-arg constructors!).
3. **`CompanyFollowDao.followedCount`:**
   - Count only follows referencing `VERIFIED` + `ENABLED` enterprises so `followedCount` matches `list(student)` 100%.

### Wave 3 Task Status & Strict File Ownership

| Task ID | Owner | Reviewer | Status | Exclusive File Ownership |
|---|---|---|---|---|
| [TASK-05](tasks/TASK-05-backend-demo-enrichment-wave3-polish.md) | DEV1 | DEV2 | `DONE` (merged `aad75da`, rev `f602f4f`) | `backend/**` (`V51__*.sql`, `CompanyFollowDao`, `ApplicationTrackingDao`, `ApplicationTrackingContracts`, `MigrationPreflightService`, backend tests) |
| [TASK-06](tasks/TASK-06-frontend-header-profile-quizzes-enterprise.md) | DEV2 | DEV1 | `DONE` (merged `05fc7ef`, rev `bcb812b` + Coordinator scroll fix) | `frontend/**` (Header + Account Avatar Dropdown, IT Jobs pagination scroll + card/logo polish, Candidate Profile zoom fix + merged Saved & Following tab + Agent memory cleanup, Career Quizzes & Results redesign, Enterprise Workspace unified navy theme + `Explore Library` rename + `/enterprise/guide` page + Company Profile layout fix, frontend tests & i18n) |

### Wave 3 Coordinator Acceptance Summary (2026-12-10)
- **Integrated Branch:** `jobvibe_refactor_plan` (0-conflict merge of DEV1 `bcb812b` + DEV2 `f602f4f`, plus Coordinator post-render pagination scroll fix in `CoreCatalogPage.jsx`; Flyway `V1–V50` untouched, append-only `V51`).
- **Automated Gates (Integrated):**
  - `frontend`: `npm run check` → `PASS` (`eslint --max-warnings=0` 0 warnings, `57/57` test files / `556/556` Vitest tests, `vite build` 1.52s).
  - `backend`: `.\mvnw.cmd verify` → `BUILD SUCCESS` (`653` tests, `0` failures, `0` errors, `7` opt-in skips; `Wave3DemoAndPolishIntegrationTest` 2/2 including V50→V51 upgrade; `LayerDependencyTest` 10/10; `spotless:check` 451/451 clean).
- **Live Browser E2E on `http://localhost:18580` (`jobvibe-refactor`, PG17 `V1–V51` + 4 Career Quizzes + Demo Accounts):**
  - `PASS` across Desktop (`1440×900`), Zoom-out (`1920×1200`), and Mobile (`390×844`), EN & VI, Guest + Student (`student@jobvibe.test`) + Enterprise HR (`hr@jobvibe.test`): `0` console errors, `0` unexpected HTTP `>=400`, `0` horizontal overflow.
  - Verified Header order (`How it works` last) + circular `AccountAvatarMenu` across roles; IT Jobs vibrant monograms, tight title–company spacing, experience requirement pills, and `Next page` / `First page` auto-scroll (`scrollY = 0px`); Career Quizzes navy hero + 4 cards (plus DEV1 live 42-question RIASEC SVG Radar submission); Student Profile `V51` rich data + zero zoom-out bloat (`tabs = 48px`) + merged `Saved & Following` tab (`2 | 2`) + no `Agent memory` Hero button; Enterprise `Explore Library` / `Kho bài Khám phá`, `/enterprise/guide` 5-section accordion, unified headers, and `/enterprise/profile` layout + `V51` `JobVibe Demo Company`.
  - `careersimfresh:8080` and `feature/jobvibe-job-discovery` remain completely untouched.

> **ZERO OVERLAP RULE:** DEV1 touches ONLY `backend/**` (+ `.agent/coord/handoffs/TASK-05-dev1.md`). DEV2 touches ONLY `frontend/**` (+ `.agent/coord/handoffs/TASK-06-dev2.md`).
