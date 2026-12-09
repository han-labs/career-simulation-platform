# JobVibe Revision Wave 1 — Coordination Board

- **Branch:** `jobvibe_refactor_plan` (base: `main@70c35ed`, PR #39)
- **Coordinator:** Gemini 4 Neon (High)
- **DEV1:** Hydrogen XHigh — Backend Catalog API, Search/Filter/Sort & V49 VN IT Recruitment Data Enrichment
- **DEV2:** Hydrogen XHigh — Frontend Redesign (Landing Page, IT Jobs, Job Detail) with UI/UX Pro Max & EN/VI i18n
- **Reference branch (DO NOT TOUCH):** `feature/jobvibe-job-discovery` (separate worktree, kept as reference only)

---

## Product Direction (Approved by Product Owner — 2026-12-10)

JobVibe is an **IT Recruitment platform with optional/attached practical Job Explore** (*"Beyond the CV. Experience the role."*).
- **Primary identity:** Professional IT recruitment platform (comparable in clarity, visual hierarchy, and scannability to TopCV, LinkedIn, Indeed).
- **Secondary differentiator:** Practical **Job Explore / Khám phá công việc** (short representative work tasks built from the JD) so candidates experience real work and HR receives concrete work evidence beyond CV screening.
- **Canonical terminology (STRICT across UI, EN & VI):**
  - **NEVER** use `"simulation"` / `"simulations"` / `"Forage"` in candidate-facing recruitment copy.
  - **NEVER** use `"experience"` / `"kinh nghiệm"` to mean the practical job preview task (causes confusion with years of experience!). Use:
    - EN: **`Job Explore`** / **`Explore task`** / **`CV + Job Explore`** / **`CV only`**
    - VI: **`Khám phá công việc`** / **`Bài khám phá`** / **`CV + Khám phá công việc`** / **`Chỉ nộp CV`**
  - **Duration formatting:** Always display Job Explore duration in **hours** (e.g., `~1h`, `~1.5h`, `~2h` / `~1 giờ`, `~1,5 giờ`, `~2 giờ`), NEVER raw minutes like `390 minutes`.
  - **Landing Page card rule:** Keep Landing Page featured job cards strictly recruitment-focused (**NO** Job Explore duration / task count badges on Landing Page cards, so candidates are not intimidated before clicking).
  - **IT Jobs card rule:** Show a tasteful, restrained Explore tag (e.g., `Có bài Khám phá · ~1.5h` vs `Chỉ nộp CV`) that adds value without overshadowing recruitment essentials (title, company, salary, location, level, skills).
  - **Job Detail rule:** Compact, balanced title (fix oversized H1 bug), NO course-style summary blurb under H1, NO cropped logos (`object-fit: contain`), and **strict tab separation**:
    - Tab 1 (`Mô tả công việc (JD)` / `Job Description (JD)`): clean editorial text layout (NOT choppy inner cards!), NO task outline mixed into JD.
    - Tab 2 (`Khám phá công việc` / `Job Explore`): dedicated preview of practical tasks, duration in hours, open/closed book, skills practiced, and CV-first Apply flow.

---

## Locked Shared API Contract (DEV1 produces, DEV2 consumes)

### 1. `GET /v2/scenarios?paged=true`
Existing params preserved: `q`, `careerTrack`, `difficulty`, `industry`, `experienceLevel`, `workMode`, `experienceMode`, `sort`, `cursor`, `limit`.

**Additive params (all optional, backward-compatible):**
- `location` (`string`, max 120): case-insensitive substring match against `scenario_version.location` (and `"Remote"` matches `work_mode = 'REMOTE'` OR `location ILIKE '%remote%'`).
- `hasExplore` (`boolean`, optional):
  - `true` → `experience_mode <> 'CV_ONLY'` (jobs that include Job Explore)
  - `false` → `experience_mode = 'CV_ONLY'` (CV-only jobs)
- `maxMinutes` (`integer`, optional, range `1..1440`): filters `estimated_minutes <= maxMinutes` (applied to Explore jobs, i.e. `experience_mode <> 'CV_ONLY' AND estimated_minutes <= maxMinutes`).
- `sort` allowed values: `ID_ASC`, `TITLE_ASC`, `DURATION_ASC`, `NEWEST`, `DEADLINE_ASC`, **`SALARY_DESC`** (new: highest normalized salary first, `USD * 25000` vs `VND`, negotiable/unspecified last).
- `q` search scope expanded: case-insensitive match across `v.title`, `v.target_role`, `v.summary`, `e.name` (company name), `v.location`, and `v.skills_json::text`.

**Response (`CatalogPage`):**
```json
{
  "success": true,
  "data": {
    "items": [ /* ScenarioContracts.Summary[] */ ],
    "nextCursor": "opaque-or-null",
    "totalCount": 15
  }
}
```
Note: `totalCount` is additive; frontend gracefully falls back to `items.length` if absent.

### 2. `GET /v2/scenarios` (non-paged, used by Landing Page)
- Keep existing route & response shape (`Summary[]`), default `limit=20` (enough to return all ~15 enriched IT jobs for Landing Page location quick-filtering + slideshow).
- `Summary` already includes: `id`, `slug`, `scenarioVersionId`, `enterpriseId`, `enterpriseName`, `industryCode`, `metadata` (with `title`, `targetRole`, `careerTrack`, `summary`, `introduction`, `learningObjectives`, `difficulty`, `estimatedMinutes`, `translations`, `researchAllowed`, `experienceLevel`, `workMode`, `location`, `salaryMin`, `salaryMax`, `salaryCurrency`, `salaryNegotiable`, `applicationDeadline`, `jobDescription`, `experienceMode`, `skills`), `media`, `taskOutline`, `skills`.

### 3. Bilingual JD Support in `metadata.translations`
- `metadata.jobDescription` holds English structured JD text (Markdown headings + bullet lists).
- `metadata.translations.vi.jobDescription` holds Vietnamese structured JD text.
- `metadata.translations.vi.title`, `targetRole`, `summary`, `introduction`, `careerTrack`, `location` hold Vietnamese localizations where applicable.
- Frontend uses `localized(metadata, locale, 'jobDescription') || metadata.jobDescription` so switching EN/VI updates the JD cleanly!

---

## Task Status & Strict File Ownership

| Task ID | Owner | Reviewer | Status | Exclusive File Ownership |
|---|---|---|---|---|
| [TASK-01](tasks/TASK-01-backend-catalog-seed.md) | DEV1 | DEV2 | `DONE` (merged `308f8ff`, reviewed `5e8bb4f`) | `backend/**` (catalog controller, simulation DAO/DTO, Flyway `V49__*.sql`, backend tests) |
| [TASK-02](tasks/TASK-02-frontend-discovery-jobs-detail.md) | DEV2 | DEV1 | `DONE` (merged `e56435f`, reviewed `cd57598`) | `frontend/src/features/landing/**`, `frontend/src/features/simulations/**`, `frontend/src/shared/i18n/discoveryMessages.js` |

### Wave 1 Coordinator Acceptance Summary (2026-12-10)
- **Integrated Branch:** `jobvibe_refactor_plan` (clean 0-conflict merge of DEV1 + DEV2 over `main@70c35ed`).
- **Automated Gates (Integrated):**
  - `frontend`: `npm ci && npm run check` → `PASS` (`eslint --max-warnings=0` 0 warnings, `56/56` test files / `546/546` Vitest tests, `vite build` 1.04s).
  - `backend`: `.\mvnw.cmd verify` → `BUILD SUCCESS` (`642` tests, `0` failures, `0` errors, `7` opt-in skips; `VnItRecruitmentCatalogV49IntegrationTest` 3/3 including V48→V49 upgrade; `LayerDependencyTest` 10/10; `spotless:check` 442/442 clean).
  - `docker compose config --quiet` (with `JWT_SIGNING_KEY`): exit `0`.
- **Live Browser E2E Verification:** Verified on isolated PG17 (`V1–V49`) + integrated backend + integrated frontend across Desktop (`1440×900`) & Mobile (`390×844`), EN & VI (`0` console errors, `0` unexpected HTTP `>=400`, `0` horizontal overflow). Existing `careersimfresh` (`:8080`) volumes untouched.

> **ZERO OVERLAP RULE:** DEV1 touches ONLY `backend/**` (and API docs if needed). DEV2 touches ONLY `frontend/**`. Neither DEV edits files owned by the other!

---

## Lifecycle Gate

`READY` → `IN_PROGRESS` → `SELF_TESTED` (automated + real browser/API evidence) → `CROSS_REVIEW` → `FIX_RETEST` (if needed) → `INTEGRATED` → `WHOLE_BRANCH_REVIEW` (Coordinator) → `DONE`.

## Coordination Artifacts
- Task specs: `.agent/coord/tasks/`
- Developer handoffs: `.agent/coord/handoffs/`
- Cross-review reports: `.agent/coord/reviews/`
