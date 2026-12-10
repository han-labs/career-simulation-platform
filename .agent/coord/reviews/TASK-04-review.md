# Cross-Review Report — `TASK-04` (Frontend UX Polish, Company Follow, Career Quizzes & Profile Tabs)

- **Reviewer:** DEV1 (`jobvibe_dev1_initialization` @ `1cd4865`)
- **Reviewed Target:** `dev2_initialization_ready` @ `0c2f0bd` (`c56afc5..0c2f0bd`, 35 files changed)
- **Integrated Backend Baseline:** `TASK-03` @ `1cd4865` (Flyway `V1`–`V50` on PostgreSQL 17)
- **Verdict:** **`PASS`** *(Approved for Wave 2 integration/merge; 4 non-blocking P2 follow-up notes documented below)*

---

## 1. Executive Summary

`TASK-04` delivers a clean, cohesive overhaul across all 7 requested UX flows (`AuthPromptDialog`, Landing Hero & `How It Works`, `IT Jobs` navy search banner & compact filters, `JobListingCard`, `JobDetailView` & `JobApplyModal` Step 2, `PublicCompanyProfilePage` `+ Follow` + `followerCount` + rich job cards, `VersionedAssessmentPage` Guest-safe access, and `CandidateProfilePage` `Saved Jobs` / `Following` / `Applications` tabs with centered 4-column stepper).

In addition to auditing the full `c56afc5..0c2f0bd` diff and running `npm run check` (`eslint --max-warnings=0`, `vitest run`, `vite build`) plus a full `createTranslator('vi')` dictionary audit, DEV1 compiled and booted an **integrated Wave 2 stack** (`TASK-03@1cd4865` Spring Boot JAR + `PG17 V1–V50` on port `18299`/`15435` wired to `TASK-04@0c2f0bd` Vite on port `18298`) and executed real Chromium Playwright E2E + responsive visual verification across Desktop (`1440×900`, `1150×800`, `1120×800`) and Mobile (`390×844`) in EN and VI.

Zero `P0` or `P1` blockers were found. API schemas, DTO fields, error handling, EN/VI i18n, `/profiles/:key` privacy boundaries, and DB persistence align cleanly between `TASK-03` and `TASK-04`.

---

## 2. Contract & Functional Alignment Matrix (`TASK-03@1cd4865` × `TASK-04@0c2f0bd`)

| Area / Endpoint Contract | Implementation in `0c2f0bd` | Verification Status | Evidence / Notes |
| --- | --- | --- | --- |
| `GET/PUT/DELETE /v2/me/followed-companies` | `profileApi.js` (`followedCompanies`, `followedCompany`), `PublicCompanyProfilePage`, `FollowedCompanies` (`CandidateProfilePage.jsx`) | `PASS` | HTTP `200`, `0` alerts, `+ Follow` -> `Following`, `followerCount` increments live and persists across F5 reload; `Following` tab lists followed companies in EN/VI & `Unfollow` reverts company page (`2` -> `3` -> `2`). `404 -> []` fallback; `500` displays alert + retry. |
| `GET /v2/public/company-profiles/{id}` (`followerCount`, `enterpriseId`, enriched `experiences[]`) | `CompanyProfilePage.jsx`, `normalizeJobCardItem()` (`jobPresentation.js:200-238`), `JobListingCard.jsx` | `PASS` | `/companies/3` (`VietCloud Systems`, `2` open positions) & `/companies/2` (`Datacom`, `6` open positions) render `JobListingCard` with salary badge, location, experience level, work mode, deadline, `Job Explore · ~...h` / `CV only`, and live Save Heart toggle. Zero `Back to catalog` link. |
| `GET /v2/me/applications` (enriched metadata + links + stepper) | `Applications.jsx` (`ApplicationCard`), `applications.css` | `PASS` | Verified live with `vietcloud-senior-devops-engineer` (`$2,200 – $3,400 · Ho Chi Minh City · Remote` EN / `$2,200 – $3,400 · TP. Hồ Chí Minh · Từ xa (Remote)` VI) and `finpulse-product-manager-fintech`. `View job post` & `View company page` links, `"Track application"` toggle, and centered 4-column stepper (`dotCenterX === liCenterX`: `362`, `601`, `840`, `1079`, rail `top: 11px`) work cleanly on Desktop & Mobile (`390×844`). |
| `GET /v2/scenarios` (HCM symmetric alias, sort, Specialty checkboxes, Job Explore filter) | `CoreCatalogPage.jsx`, `SimulationCatalog.jsx`, `jobCatalog.css` | `PASS` | Search banner slots + Search button align at `44px` (`top: 135px`); `Sort by` aligns inline (`sortSameRow: true`); `By specialty` shows `5` tracks then expands to `13` via `Show more`; `Job Explore` radio rows have `0px` border (`height: 30px`); `Ho Chi Minh City` filter matches `TP. Hồ Chí Minh` jobs & persists across F5 (`8` jobs); search `React` shows `"1 IT Job available"`. |
| `GET /v2/scenarios/{slug}` (`TaskOutline.translations`, JD, Company Card, Apply Step 2) | `JobDetailView.jsx`, `CoreSimulationPage.jsx`, `JobApplyModal.jsx` | `PASS` | Verified `/simulations/vietcloud-frontend-react-engineer`: no `Back to jobs`, no company row in Hero, right sidebar places Company Card above Position Highlights without long `.job-company-about`, bottom-right icon-only Heart button (`innerText: ""`), `11` round JD dots, Apply Step 2 shows `"Ready for Job Explore"`, `"~1.5h"`, `"Start Job Explore"`. Verified `/simulations/datacom-software-development` in VI renders clean `TaskOutline` (`"Rà soát phần mềm"`, `"Tìm nguyên nhân gốc rễ và sửa lỗi"`). |
| Guest Career Quizzes (`/assessment`) | `useVersionedAssessment.js`, `VersionedAssessmentPage.jsx`, `assessment.css` | `PASS` *(runtime empty-state)* / `NOT_VERIFIED` *(live 4-card runtime)* | On isolated PG17 without `LocalCareerQuizBootstrapTest` (Compose identity guard), Guest sees `0` error alerts (`alertsCount: 0`), `Optional self-discovery` badge, and Guest hint (`useVersionedAssessment.js:32` catches `401` on `/v2/me`). 4-card `Start quiz` / `Quiz history` `AuthPromptDialog` verified by code review (`VersionedAssessmentPage.jsx:55-77, 96-117`) + `VersionedAssessmentPage.test.jsx` (`26` passing tests) + DEV2 Compose run. |
| Public Shared Profile (`/profiles/:key`) privacy boundary | `CandidateProfilePage.jsx:266-295` (`SharedCandidateProfilePage`) | `PASS` | Verified live on `/profiles/ecec00e1-afb4-4d46-952b-85498be74bcd` after enabling public sharing via `Edit profile`: `tabsCount: 0`, `hasSavedHeading: 0`, `hasFollowingHeading: 0`, `alerts: 0`, `overflow: false`. No private saved jobs, followed companies, or applications leak. |
| Landing (`/`) Hero & `How It Works` + `AuthPromptDialog` | `DiscoverySection.jsx`, `JourneySection.jsx`, `AuthPromptDialog.jsx`, `homeDiscovery.css` | `PASS` | Hero H1 (`40.6px`, `1` line) and subtitle (`24.5px`, `1` line) fit on single lines in EN & VI at `1440×900` with `0` horizontal overflow even right at the `1120px` `@media` boundary (`1120 === 1120`, `1150 === 1150`). Guest clicking `Track applications` opens `AuthPromptDialog`. |
| Ownership & Scope Isolation | Changed file paths (`35` files) | `PASS` | Zero changes in `backend/**`, Flyway migrations, `AccountPage`, Admin Studio, HR Job Wizard, Evidence Drawer, or Student Agent workspace. |

---

## 3. Detailed Findings

Zero `P0` (critical/blocker) or `P1` (major functional/security regression) issues found. The 4 items below are **non-blocking `P2` improvements** recommended for post-merge cleanup or Wave 3 polish:

### [P2-1] Stale `followerDelta` can leak briefly or on error across SPA navigation between companies
- **Location:** `frontend/src/features/profiles/CompanyProfilePage.jsx:343, 353-367, 371` (`PublicCompanyProfilePage`)
- **Reproduction:**
  1. Sign in as a `STUDENT` and open `/companies/3`.
  2. Click `+ Follow` -> `followerDelta` becomes `+1`.
  3. Navigate via client-side `<Link>` directly to another company `/companies/4` while `/v2/me/followed-companies` is still loading or returns an error (`.catch(...)` at line `363`).
- **Expected:** `displayFollowers` for `/companies/4` immediately reflects `/companies/4`'s own `p.followerCount` without carrying over `/companies/3`'s `followerDelta`.
- **Actual:** `setFollowerDelta(0)` is only called inside `.then(...)` at line `360`; while the request is in flight (or if `.catch` runs at lines `363-365`), `followerDelta` stays `+1` from the previous company.
- **Suggested Fix:** Reset `setFollowerDelta(0)` immediately at the start of `useEffect(..., [role, id])` (or store `{ [targetEnterpriseId]: delta }`).

### [P2-2] `JobDetailView` difficulty fallback uses `t(metadata.difficulty)` instead of `formatDifficultyLabel(...)`
- **Location:** `frontend/src/features/simulations/components/JobDetailView.jsx:813` (vs `JobListingCard.jsx:118`)
- **Reproduction:** Render a job in `vi` locale where `metadata.experienceLevel` is empty/null and `metadata.difficulty === 'BEGINNER'`.
- **Expected:** Displays `'Người mới'` consistently with `JobListingCard` (which uses `formatDifficultyLabel('BEGINNER', t)` mapping `'BEGINNER' -> 'Beginner'` -> `'Người mới'`).
- **Actual:** Verified via `createTranslator('vi')` audit that `'BEGINNER'` has no direct key in the merged i18n dictionary (`createTranslator('vi')('BEGINNER') === 'BEGINNER'`). All 15 seeded Wave 1/2 jobs set `experienceLevel`, so none hit this today, but custom enterprise drafts omitting `experienceLevel` with `difficulty: 'BEGINNER'` will show raw `'BEGINNER'` in VI on Job Detail.
- **Suggested Fix:** Replace `metadata.experienceLevel || t(metadata.difficulty)` at line `813` with `metadata.experienceLevel || formatDifficultyLabel(metadata.difficulty, t)`.

### [P2-3] `ApplicationCard` negotiable salary display & VI job-title scope note
- **Location:** `frontend/src/features/profiles/Applications.jsx:22, 35`
- **Observed Behavior:**
  - Line `22` passes `{ fallbackToNegotiable: false }` to `formatSalary(...)`, so negotiable CV-only roles (observed on `finpulse-product-manager-fintech` with `salaryNegotiable: true`) show `"Hanoi · Hybrid"` without `"Negotiable"` / `"Thỏa thuận"`, unlike `JobListingCard` and `JobDetailView`.
  - Line `35` renders `entry.title` directly because `ApplicationTrackingContracts.Entry` in `TASK-03` does not currently include `translations`, so job titles inside `Applications` remain English when switching to VI (`"Senior DevOps & Platform Engineer (Kubernetes / AWS)"`) while metadata/stepper labels translate cleanly. Both items match current Wave 2 DTO contracts; consider aligning if PO requests negotiable labels or translated titles on Applications later.

### [P2-4] Lint-suppression `void` statements left in two touched components
- **Location:** `frontend/src/features/landing/components/JourneySection.jsx:61-62` (`void legacyIcons`), `frontend/src/features/profiles/CompanyProfilePage.jsx:446` (`void CompanyAvatar`)
- **Suggested Fix:** Remove the dead references cleanly in a future pass instead of silencing unused-variable checks with `void`.

---

## 4. Verification Commands & Evidence Observed by DEV1

1. **Automated Frontend Gate (`0c2f0bd` extracted read-only with `HEAD` Flyway `V1–V50` migrations):** **`PASS`**
   - `npm ci --no-audit --no-fund`: `220` packages installed cleanly.
   - `eslint . --max-warnings=0`: **0 errors, 0 warnings**.
   - `vitest run`: **56 passed (56) test files, 549 passed (549) tests** (`36.14s`), including `landingFlows.test.jsx` (`14`), `coreBrowse.test.jsx` (`22`), `JobDetailView.test.jsx` (`1`), `VersionedAssessmentPage.test.jsx` (`26`), `profiles.test.jsx` (`9`), `jobPresentation.test.js` (`6`).
   - `vite build`: **built in `960ms`** (`index-BM7F-CE_.css` `259.16 kB`, `index-BnsbAgJx.js` `713.19 kB`).
2. **Automated VI i18n Key Coverage Check (`createTranslator('vi')` across 17 changed source files):** **`PASS`**
   - **0** untranslated literal `t('...')` keys found.
3. **Integrated Browser QA (Playwright Chromium against `TASK-03@1cd4865` backend + `PG17 V1–V50` + `TASK-04@0c2f0bd` Vite, `VITE_CORE_V2_ENABLED=true`, `VITE_AGENT_PLATFORM_ENABLED=true`):** **`PASS`** *(with 1 tooling note & external CDN sandbox caveats)*
   - *Tooling Note:* `browser` subagent (`webview_browser`) was `BLOCKED` by Hub window requirement (`conversation is not open in any Hub window`), so DEV1 executed full headless Chromium Playwright E2E + screenshot inspection directly.
   - `page_errors`: **0** across all desktop & mobile routes.
   - API failures: **0** unexpected `500` or Wave-2 `404` errors (`401` observed only on unauthenticated background `/api/v2/me` session probes, handled gracefully).
   - Sandbox external-network limits (`NOT_VERIFIED` external assets only): `https://cdn.theforage.com/...` returned `net::ERR_CERT_AUTHORITY_INVALID` and Google Maps embed iframe aborted/timed out in sandboxed network; local monogram avatars (`VS`, `FT`) and layouts rendered cleanly.
   - Mobile `390×844` horizontal overflow (`scrollWidth === innerWidth === 390`, **`overflow: false`**) verified across all checked routes: `/`, `/simulations`, `/simulations/vietcloud-frontend-react-engineer`, `/companies/3`, `/assessment`, `/dashboard?tab=applications` (empty & populated), and `/dashboard?tab=following`.

---

## 5. Verdict & Next Steps

**`PASS` — Approved for Coordinator merge/integration.**
1. Coordinator can merge `TASK-03@1cd4865` and `TASK-04@0c2f0bd` for Wave 2 integration (no blocking backend/frontend contract mismatches).
2. Optional non-blocking `P2` items (`P2-1`..`P2-4`) can be folded into Wave 3 polish if prioritized.
