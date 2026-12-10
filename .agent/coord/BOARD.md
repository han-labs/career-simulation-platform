# JobVibe Revision — Coordination Board

- **Branch:** `jobvibe_refactor_plan` (base: `main@70c35ed`, PR #39)
- **Coordinator:** Gemini 4 Neon (High)
- **DEV1:** Hydrogen XHigh (`b4db6a6c-7e11-4023-9db3-a55516af2c07`, branch `jobvibe_dev1_initialization`)
- **DEV2:** Hydrogen XHigh (`5bea377b-3036-4fb5-94e9-0e99b48c5218`, branch `dev2_initialization_ready`)
- **Reference branch (DO NOT TOUCH):** `feature/jobvibe-job-discovery`

---

## Wave 1 Status (COMPLETED & ACCEPTED — commit `43433b8`)

| Task ID | Owner | Reviewer | Status | Summary |
|---|---|---|---|---|
| [TASK-01](tasks/TASK-01-backend-catalog-seed.md) | DEV1 | DEV2 | `DONE` (`308f8ff`, rev `5e8bb4f`) | Backend catalog filters/sort/`totalCount` + `V49` 15 VN IT jobs |
| [TASK-02](tasks/TASK-02-frontend-discovery-jobs-detail.md) | DEV2 | DEV1 | `DONE` (`e56435f`, rev `cd57598`) | Landing, IT Jobs, Job Detail redesign + UI/UX Pro Max + EN/VI |

---

## Wave 2 (Round 2 — Strict PO UAT Fixes + Company Follow + Quizzes + Candidate Profile)

### Locked Shared API Contracts (Wave 2 — DEV1 produces, DEV2 consumes)

#### 1. Follow Company API (Student-only private + Public follower count)
- **`GET /v2/me/followed-companies`** (`STUDENT` only, 401/403 otherwise):
  ```json
  {
    "success": true,
    "data": [
      {
        "enterpriseId": "3",
        "name": "VietCloud Systems",
        "industry": "Cloud Infrastructure & SaaS",
        "companySize": "180–250 employees",
        "location": "District 7, Ho Chi Minh City",
        "website": "https://vietcloud.example.vn",
        "logo": false,
        "companyLogoUrl": null,
        "openJobCount": 2,
        "followedAt": "2026-12-10T11:30:00Z"
      }
    ]
  }
  ```
- **`PUT /v2/me/followed-companies/{enterpriseId}`** (`STUDENT` only): idempotent follow. Returns `ApiResponse<Boolean>` (`true`). 404 if enterprise does not exist or is not verified/published. Max 100 follows per student (422/400 if exceeded).
- **`DELETE /v2/me/followed-companies/{enterpriseId}`** (`STUDENT` only): idempotent unfollow. Returns `ApiResponse<Boolean>` (`true`).
- **`GET /v2/public/company-profiles/{id}` (`CompanyProfileContracts.Published`):**
  - Keep all existing fields (`name`, `about`, `industry`, `location`, `website`, `logo`, `cover`, `experiences`, `companySize`) AND add:
    - `long followerCount` (total students currently following this enterprise).
    - `String enterpriseId` (convenience string ID).
    - Enriched `experiences` (`CompanyProfileContracts.Experience`): extend `ExperienceMetadata` (or `Experience`) with full recruitment fields matching `ScenarioContracts.Metadata` so Company Profile renders the exact same rich `JobListingCard` as IT Jobs:
      - `title`, `careerTrack`, `difficulty`, `estimatedMinutes`, `translations`, `targetRole` (existing)
      - **NEW additive fields on `ExperienceMetadata`:** `experienceLevel`, `workMode`, `location`, `salaryMin`, `salaryMax`, `salaryCurrency`, `salaryNegotiable`, `applicationDeadline`, `experienceMode`, `skills` (List<String>)
      - **NEW additive fields on `Experience`:** `enterpriseId`, `enterpriseName`, `taskOutline` (List<ScenarioContracts.TaskOutline>)
- **`GET /v2/enterprises/me/profile` (`CompanyProfileContracts.Owner`):** add `long followerCount` (backward-compatible constructor preserved).
- **STRICT PRIVACY GUARANTEE:** `GET /v2/public/candidate-profiles/{key}` MUST NEVER include saved jobs or followed companies!

#### 2. Enriched Candidate Applications Tracking (`GET /v2/me/applications`)
Extend `ApplicationTrackingContracts.Entry` additively (preserving 9-arg constructor):
- Existing: `reference`, `title`, `company`, `versionNumber`, `sharedAt`, `sharingActive`, `reviewStartedAt`, `reviewedAt`, `invitedAt`
- **NEW optional fields:** `slug`, `enterpriseId`, `companyLogoUrl`, `location`, `workMode`, `salaryMin`, `salaryMax`, `salaryCurrency`, `salaryNegotiable`, `experienceMode`
- Frontend gracefully handles null/missing additive fields if backend hasn't populated them on legacy rows.

#### 3. Wave 1 P2 Backend Upgrades Included in Wave 2
- `ScenarioReadDao.search`: symmetric HCM alias matching (`tp ho chi minh`, `ho chi minh`, `ho chi minh city`, `hcm`, `hcmc`, `tphcm`) so all HCM variants match cleanly.
- `ScenarioContracts.TaskOutline`: additive `JsonNode translations` containing ONLY public localized keys (`title`, `workplaceContext` under `vi` — NEVER `instructions`, `modelAnswer`, or `rubric`).
- `V50__company_follows_and_enriched_companies.sql`: append-only migration creating `student_company_follow`, enriching all 6 seeded companies (`about`, `industry`, `company_size`, `location`, `website`), and fixing `"in TP. Hồ Chí Minh"` → `"in Ho Chi Minh City"` in EN JD for `datacom-software-development`.

---

## Wave 2 Task Status & Strict File Ownership

| Task ID | Owner | Reviewer | Status | Exclusive File Ownership |
|---|---|---|---|---|
| [TASK-03](tasks/TASK-03-backend-follow-company-projections.md) | DEV1 | DEV2 | `DONE` (merged `1cd4865`, rev `17d3493`) | `backend/**` (`V50__*.sql`, company follow API, enriched company & application projections, P2 backend polish, backend tests) |
| [TASK-04](tasks/TASK-04-frontend-ux-polish-company-quizzes-profile.md) | DEV2 | DEV1 | `DONE` (merged `0c2f0bd`, rev `09debbc`) | `frontend/**` (Landing hero + How It Works, IT Jobs banner/filters/cards, Job Detail layout/bullets/heart, Company Profile + Follow, Career Quizzes guest-friendly redesign, Candidate Profile Saved/Following/Applications, Breadcrumbs, AuthPromptDialog, JobApplyModal copy, frontend tests & i18n) |

### Wave 2 Coordinator Acceptance Summary (2026-12-10)
- **Integrated Branch:** `jobvibe_refactor_plan` (clean 0-conflict merge of DEV1 `09debbc` + DEV2 `17d3493`; Flyway `V1–V49` untouched, append-only `V50`).
- **Automated Gates (Integrated):**
  - `frontend`: `npm run check` → `PASS` (`eslint --max-warnings=0` 0 warnings, `56/56` test files / `549/549` Vitest tests, `vite build` 1.53s).
  - `backend`: `.\mvnw.cmd verify` → `BUILD SUCCESS` (`651` tests, `0` failures, `0` errors, `7` opt-in skips; `Wave2FollowAndProjectionsIntegrationTest` 3/3 including V49→V50 upgrade; `LayerDependencyTest` 10/10; `spotless:check` 450/450 clean).
- **Live Integrated Browser E2E:**
  - Coordinator isolated verification (`http://127.0.0.1:18192/`, PG17 `V1–V50`): `PASS` across Desktop (`1440×900`) & Mobile (`390×844`), EN & VI for Landing 1-line Hero + `How It Works` + `AuthPromptDialog`, IT Jobs dark-navy search banner (`44px` aligned) + inline `Sort by` + compact Specialty checkboxes (`5 -> 13`) + inline `Job Explore` radios + decluttered `JobListingCard` (no `View job`, clickable company name, Heart), Job Detail (Company Card above Position Highlights, stripped company tags from Position Hero, round JD bullets, localized VI `TaskOutline`, no `Back to jobs`), Company Profile (`+ Follow`, `followerCount`, rich `About`, `JobListingCard`, no `Back to catalog`), Career Quizzes Guest view (`0` error alerts).
  - Authenticated Student E2E (same-origin Vite proxy + PG17 `V1–V50`, DEV1 cross-review `09debbc`): `PASS` for `+ Follow` / `Unfollow` persistence across F5 (`2 -> 3 -> 2`), Save Heart sync (`/companies/3`, `/simulations`, `/dashboard?tab=saved`), enriched `/dashboard?tab=applications` with centered 4-column stepper (`362/601/840/1079`), and `/profiles/:key` privacy (`0` private tabs/sections).
  - *Note on Docker image rebuild:* Rebuilding `jobvibe-refactor` via `JobVibe.ps1` hit Docker Hub TLS clock mismatch (`current time 2026-12-10 is after 2026-03-13` on `maven:3.9.11-eclipse-temurin-17` metadata pull) due to future Windows clock; existing `careersimfresh:8080` and `jobvibe-refactor:18580` volumes remain completely intact.

> **ZERO OVERLAP RULE:** DEV1 touches ONLY `backend/**` (+ `.agent/coord/handoffs/TASK-03-dev1.md`). DEV2 touches ONLY `frontend/**` (+ `.agent/coord/handoffs/TASK-04-dev2.md`). Neither DEV modifies files owned by the other!
