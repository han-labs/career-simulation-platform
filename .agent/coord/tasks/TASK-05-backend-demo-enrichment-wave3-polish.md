# TASK-05 — Backend Wave 3: V51 Demo Student & Company Profile Enrichment + Wave 2 P2 Polish

- **Owner:** DEV1 (Hydrogen XHigh)
- **Independent Reviewer:** DEV2
- **Coordinator:** Neon High
- **Reference:** `.agent/coord/BOARD.md` (read Wave 3 contracts first!)
- **Sync first:** Run `git merge jobvibe_refactor_plan` in `jobvibe_dev1_initialization` so you start from integrated Wave 2 (`c824594`) + Wave 3 specs.

---

## 1. Objective & Scope

Prepare clean, rich demo data and close out the remaining Wave 2 backend P2 polish items before merging `jobvibe_refactor_plan` to `main`:
1. **Append-only Flyway `V51__enrich_demo_student_and_wave3_polish.sql`** (`V1–V50` untouched!, safe & idempotent on fresh DB, `jobvibe-refactor:18580`, AND `careersimfresh:8080`):
   - Enrich existing demo student accounts (`student@jobvibe.test`, `student01@gmail.com`) **ONLY if those accounts exist and their profile fields are currently blank/empty** (NEVER overwrite real user edits!).
   - Enrich `JobVibe Demo Company` (`hr@jobvibe.test`'s enterprise) **ONLY if it exists and its company profile fields are currently blank/empty**.
   - Fix the remaining EN location string in `datacom-software-development` (`"Binh Thanh District, TP. Hồ Chí Minh"` → `"Binh Thanh District, Ho Chi Minh City"`).
   - Update `MigrationPreflightService` (`V20–V51`) and `AgentExperienceUpgradeTest` (`8`, `"51"`).
2. **Backend Wave 2 P2 Polish:**
   - `CompanyFollowDao.followedCount`: align with `list(student)` by joining `public.enterprise` (`verification_status='VERIFIED' AND publishing_status='ENABLED'`).
   - `ApplicationTrackingContracts.Entry` & `ApplicationTrackingDao`: add optional `JsonNode translations` (filtered to public `title`/`targetRole`) and `boolean companyHasLogo` (from `company_profile.logo_asset_id IS NOT NULL`), preserving 9-arg and 19-arg backward-compatible constructors!
3. **Also check `LocalCareerQuizBootstrap` / demo bootstrap:** Inspect how `student@jobvibe.test` and `JobVibe Demo Company` are created on a fresh Compose start (they may be seeded by the `bootstrap` test/runner AFTER Flyway V51 runs on a brand new DB!). **IMPORTANT CHECK:** If `student@jobvibe.test` is created AFTER Flyway runs on a fresh DB, enrich BOTH in `V51` (for existing DBs like `jobvibe-refactor:18580` & `careersimfresh:8080`) AND in the local demo bootstrap class (if it exists in `backend/src/test/**` or `backend/src/main/**`) so BOTH fresh stacks and upgraded stacks get the rich demo student & company profile! Report what you find in your pre-code `[ACK]`!

---

## 2. Exclusive File Ownership (DO NOT touch `frontend/**`)

- `backend/src/main/resources/db/migration/V51__enrich_demo_student_and_wave3_polish.sql` (NEW, append-only; **NEVER modify V1–V50**)
- `backend/src/main/java/edu/hcmute/careersim/enterprise/dao/CompanyFollowDao.java`
- `backend/src/main/java/edu/hcmute/careersim/simulation/dto/ApplicationTrackingContracts.java`
- `backend/src/main/java/edu/hcmute/careersim/simulation/dao/ApplicationTrackingDao.java`
- `backend/src/main/java/edu/hcmute/careersim/system/migration/MigrationPreflightService.java`
- Local demo bootstrapper (if located in `backend/src/**` — inspect first!)
- `backend/src/test/java/edu/hcmute/careersim/**` (`AgentExperienceUpgradeTest`, `CompanyFollowServiceTest`, `Wave3DemoAndPolishIntegrationTest`, etc.)

---

## 3. Detailed Specification

### 3.1 `V51__enrich_demo_student_and_wave3_polish.sql`
1. **Rich Demo Student Profile Enrichment (non-destructive, conditional):**
   - Look up existing `app_users` where `lower(email) IN ('student@jobvibe.test', 'student01@gmail.com')` AND `role = 'STUDENT'`.
   - Check the exact schema of `candidate_profile` and `app_users.profile_json` (inspect `V35`, `V37`, `CandidateProfileDao.java` first!).
   - Only fill blank/empty fields (NEVER overwrite non-empty user edits):
     - `headline`: `'Final-year Software Engineering Student · Backend & Full-Stack'`
     - `about`: Rich, authentic 2-paragraph bio (HCM-UTE Software Engineering senior passionate about building practical web systems with Java Spring Boot, React, and PostgreSQL; actively seeking Junior/Fresher IT roles with hands-on Job Explore challenges).
     - `location`: `'TP. Hồ Chí Minh'`
     - `skills`: JSON array `["Java", "Spring Boot", "React", "TypeScript / JS", "PostgreSQL", "REST API", "Docker", "Git"]`
     - `education` (on `app_users` or `candidate_profile` per actual schema): school `'HCM-UTE (Ho Chi Minh City University of Technology and Education)'`, major `'Software Engineering'`, period `'2022 – 2026'`, GPA `'3.55 / 4.0'`.
     - `projects`: 2 concrete projects with title, role, summary & tech stack (e.g. *JobBoard Micro-Portal*, *Campus Event Check-in Web App*).
   - If the demo student currently has `0` rows in `candidate_saved_scenario` (check exact table name!), seed 2 published saved jobs (`vietcloud-frontend-react-engineer`, `datacom-software-development` if those slugs exist).
   - If the demo student currently has `0` rows in `student_company_follow`, seed 2 verified followed companies (`VietCloud Systems`, `Datacom` if they exist and are `VERIFIED` + `ENABLED`).
2. **Rich Demo Company Profile Enrichment (`JobVibe Demo Company`):**
   - Look up `enterprise` where `name = 'JobVibe Demo Company'`. If present, upsert/enrich `company_profile` ONLY for blank/empty fields (`about`, `industry = 'Software & Digital Product Engineering'`, `company_size = '120–200 employees'`, `location = 'Thu Duc City, Ho Chi Minh City, Vietnam'`, `website = 'https://demo.jobvibe.example.vn'`).
3. **Fix Remaining EN Copy Nitpick:**
   - Inside `DISABLE/ENABLE TRIGGER guard_scenario_version`, update `datacom-software-development` `job_description` replacing `'Binh Thanh District, TP. Hồ Chí Minh'` with `'Binh Thanh District, Ho Chi Minh City'`.

### 3.2 `CompanyFollowDao.followedCount`
- Update `followedCount(long student)` to join `public.enterprise e ON e.id = f.enterprise_id WHERE f.student_id = ? AND e.verification_status = 'VERIFIED' AND e.publishing_status = 'ENABLED'` so it stays 100% consistent with `list(student)`.

### 3.3 `ApplicationTrackingContracts.Entry` & `ApplicationTrackingDao`
- Add optional `JsonNode translations` (sanitized to public `title` / `targetRole` per locale — NEVER `instructions` or private fields!) and `boolean companyHasLogo` (`cp.logo_asset_id IS NOT NULL` via `LEFT JOIN public.company_profile cp ON cp.enterprise_id = s.enterprise_id`).
- Preserve existing 9-arg and 19-arg constructors so all existing tests stay source-compatible!

---

## 4. Acceptance Criteria & Definition of Done

- [ ] `V51__enrich_demo_student_and_wave3_polish.sql` is append-only (`V1–V50` untouched), idempotent on fresh DB (V1→V51) AND upgrade from V50 (preserving any custom user-edited fields!).
- [ ] Demo student (`student@jobvibe.test`) gets rich profile data + 2 saved jobs + 2 followed companies on both existing V50 DB upgrade AND fresh local demo bootstrap (if applicable).
- [ ] `JobVibe Demo Company` gets rich company profile metadata when blank.
- [ ] `datacom-software-development` EN JD has zero `"TP. Hồ Chí Minh"` remaining.
- [ ] `CompanyFollowDao.followedCount` ignores non-verified/disabled enterprises cleanly.
- [ ] `GET /v2/me/applications` returns optional `translations` (`title`/`targetRole` only) and `companyHasLogo` without breaking pagination or privacy.
- [ ] `cd backend; .\mvnw.cmd spotless:apply verify` passes 100% (`0` failures, `0` errors, ArchUnit `10/10`, Spotless clean).
- [ ] Live PG17 + HTTP verification on V50→V51 upgrade (without touching `careersimfresh` volumes!).
- [ ] Handoff written to `.agent/coord/handoffs/TASK-05-dev1.md`, committed to `jobvibe_dev1_initialization`, and `[REVIEW_READY][TASK-05]` sent to Coordinator (`65251c69-3dfe-424e-b594-41455585e437`).
