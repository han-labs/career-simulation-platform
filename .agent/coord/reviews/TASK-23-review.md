# Cross-Review Report — TASK-23 (DEV1 Backend Wave 8 Pack B)

- **Reviewer:** DEV2
- **Target Branch / Commit:** `jobvibe_dev1_initialization` @ `31aabf8` (code commit `4b1e0d3`, base `feature/wave8-pack-b-kanban-talent-discovery@9b08dd1`)
- **Handoff Reviewed:** `.agent/coord/handoffs/TASK-23-dev1.md`
- **Verdict:** **CHANGES_REQUESTED** (1 blocking P1 framing/security-header bug breaks inline CV `<iframe src>` preview in browsers; all Talent Discovery opt-in queries, deterministic matching, privacy gates, notification/inbox sync, Flyway invariance, and BE ↔ FE DTO contracts pass cleanly)

---

## 1. Diff & Scope Inspection
- **Files Changed (`13` total):** `8` backend main files (`CandidateProfileController.java`, `RecruitmentDao.java`, `EnterpriseTalentDiscoveryController.java`, `EnterpriseTalentDiscoveryService.java`, `EnterpriseTalentDiscoveryServiceImpl.java`, `EnterpriseTalentDiscoveryDao.java`, `EnterpriseTalentDiscoveryContracts.java`, `TalentDiscoveryMatcher.java`), `4` backend test files (`CandidateProfilePublicCvControllerTest.java`, `EnterpriseTalentDiscoveryControllerTest.java`, `EnterpriseTalentDiscoveryServiceImplTest.java`, `Wave8PackBTalentDiscoveryIntegrationTest.java`), and `1` handoff doc (`.agent/coord/handoffs/TASK-23-dev1.md`). `+2817/-3`.
- **Flyway Migrations:** `git diff feature/wave8-pack-b-kanban-talent-discovery..jobvibe_dev1_initialization -- backend/src/main/resources/db/migration/` is empty — **zero migrations added or modified** (`V1–V55` untouched).
- **Schema Adaptations on Frozen `V1–V55`:** Correctly uses real tables/columns (`u.status = 'ACTIVE'`, `scenario_version.skills_json`, `public.candidate_notification` with `kind = 'APPLICATION_INVITE'`, `enterprise_id`, `enrollment_id = NULL`, `company_name`, `job_title`). `RecruitmentDao.unifiedInboxNotifications` cleanly adds a `COALESCE(s.slug, ...)` lookup by `(n.enterprise_id, lower(btrim(n.job_title)))` (`ORDER BY v2.published_at DESC NULLS LAST, v2.id DESC LIMIT 1`) so Talent Discovery invites resolve `scenarioSlug` in Student Employer Responses Inbox while leaving existing `enrollment_id`-linked rows untouched.

---

## 2. BE ↔ FE Contract Alignment (against TASK-24 `@ 7f27ebe`)
Verified exact 1:1 alignment with `TalentDiscoveryView.jsx` and `SharedCandidateProfilePage` (`CandidateProfilePage.jsx`):
1. **`GET /v2/public/candidate-profiles/{key}/cvs/{id}?inline=true|false` (`CandidateProfileController` + `ProfileFileResponse`):**
   - Defaults `inline = false` (`Content-Disposition: attachment`, `application/octet-stream`); `?inline=true` on valid PDF returns `Content-Disposition: inline`, `Content-Type: application/pdf`, `X-Content-Type-Options: nosniff`, `Cache-Control: no-store`.
   - Auth/visibility intact via `profiles.sharedAsset(key, "cv", CoreValues.id(id))` (rejects private profile / revoked key / non-visible CV with `404`).
   - *(See **P1-1** below regarding `X-Frame-Options` & `CSP frame-ancestors` blocking `<iframe>` rendering in browsers.)*
2. **`GET /v2/enterprise/talent-discovery`:**
   - Query params match `TalentDiscoveryView.jsx` identically: `q` (<= 120), `skill` (<= 80), `educationLevel` (<= 80), `hasCv`, `hasPracticedSkills`, `scenarioId`, `sort` (`relevance`, `match_desc`, `practiced_desc`, `recent`, `name_asc`; invalid -> `DOMAIN_VALIDATION`), `page` (>= 0), `size` (default `12`, clamped `1..30`).
   - Response DTO matches UI fields 1:1: `mode` (`"FREE_BROWSE" | "JD_MATCH"`), `selectedJob` (`scenarioId`, `title`, `targetRole`, `careerTrack`, `requiredSkills`), `total`, `page`, `size`, `totalPages`, `availableSkills` (capped at `20`), `items` (`publicKey`, `displayName`, `headline`, `schoolName`, `educationLevel`, `major`, `graduationYear`, `location`, `hasAvatar`, `skills`, `practicedSkills`, `completedExperienceCount`, `completedQuizTypes`, `projectCount`, `sharedCvs[{id,title}]`, `invitedForSelectedJob`, `match{matchPercent,fitTier,matchedSkills,missingSkills,reasons}`).
3. **`POST /v2/enterprise/talent-discovery/{publicKey}/invite`:**
   - Accepts `{ scenarioId (@NotBlank @Size(max=40)), message (@Size(max=500)) }`, rejects unknown JSON properties (`422 INVALID_BODY`), returns `InviteResponse(invited, publicKey, scenarioId, sentAt)`.

---

## 3. Privacy-by-Design, Security & Authorization Audit
- **Opt-In SQL Gate:** `EnterpriseTalentDiscoveryDao.findOptInCandidates()` restricts strictly to `WHERE u.role = 'STUDENT' AND u.status = 'ACTIVE' AND cp.public_key IS NOT NULL`. `findOptInCandidateByKey(publicKey)` enforces the same gate (`404 NotFoundException` when private/revoked/inactive).
- **Zero Private PII:** `CandidateCard` and `OptInCandidateRow` never project or serialize `email`, `phone`, `contact_email`, `show_contact_email`, or internal `studentId` (external identifier is `publicKey` UUID only). Shared CVs filter `removed_at IS NULL AND is_visible = true`.
- **`show_activity` & `show_quizzes` Privacy Enforcement:** Verified in `EnterpriseTalentDiscoveryServiceImpl.discover(...)`: when `showActivity == false`, `practicedSkills` is `List.of()`, `completedExperienceCount` is `0`, `skillFrequency`/`availableSkills` excludes hidden practiced skills, `matchesQuery`/`matchesSkill`/`evaluateMatch`/`baseRelevanceScore` receive empty practiced data, and `hasPracticedSkills=true` skips the candidate. When `showQuizzes == false`, `completedQuizTypes` is `List.of()`.
- **Enterprise Auth & Ownership:** `EnterpriseAccess.mine(actor)` enforces `role = 'ENTERPRISE'`, `requireMember` enforces active membership (`403` otherwise). Both `discover(scenarioId)` and `invite(scenarioId)` enforce `scenario.enterpriseId() == enterpriseId` (`403 FORBIDDEN` on foreign scenario, `404` if missing). `invite(...)` additionally enforces `AVAILABLE` + `PUBLISHED` (`409 CONFLICT` on archived/draft) and 7-day deduplication (`409 CONFLICT`), writing an `AuditWriter` entry without PII.

---

## 4. Findings

### P1 (Blocking Integration Defect)
1. **P1-1 — Inline CV `<iframe>` preview blocked by `X-Frame-Options: DENY` & `CSP frame-ancestors 'none'` on `GET /v2/public/candidate-profiles/{key}/cvs/{id}?inline=true`**
   - **Location:**
     - `backend/src/main/java/edu/hcmute/careersim/common/config/SecurityConfig.java:68-73`
     - `deployment/nginx/default.conf:69-87` & `frontend/nginx.conf:24-37` *(sibling infra config)*
   - **Reproduction:** Open any public profile `/profiles/:key` having a shared PDF CV (`TASK-24` `SharedCandidateProfilePage`), click the **`Preview CV`** (`Eye`) icon button to open `<iframe src="/api/v2/public/candidate-profiles/{key}/cvs/{id}?inline=true">`.
   - **Expected:** Browser renders the inline PDF inside the modal `<iframe>` in both Vite local dev (`:5173 -> :8080`) and Docker/Nginx (`:80`), returning `X-Frame-Options: SAMEORIGIN` and `Content-Security-Policy: default-src 'self'; object-src 'self'; frame-ancestors 'self'` alongside `Content-Disposition: inline`.
   - **Actual:**
     - `SecurityConfig.java:68-73` sends `X-Frame-Options: DENY` and `Content-Security-Policy: default-src 'none'; frame-ancestors 'none'` on **every** API response, and DEV1's `CandidateProfilePublicCvControllerTest` / `Wave8PackBTalentDiscoveryIntegrationTest` only asserted `Content-Disposition` / `Content-Type` / `X-Content-Type-Options`.
     - Furthermore, `deployment/nginx/default.conf:69` and `frontend/nginx.conf:24` only override `X-Frame-Options` & `CSP` for `^/api/v2/(enterprise/(applications|submissions)/[^/]+/cv|me/cvs/[^/]+/download)$` (added in Wave 5 commit `51ddcc6`) and **omit** `public/candidate-profiles/[^/]+/cvs/[^/]+`.
     - As a result, browsers refuse to load the PDF inside the `<iframe>` preview modal in **both** Vite dev and Docker/Prod Nginx.
   - **Recommended Fix:**
     - In `SecurityConfig.java` (DEV1), configure a targeted header writer for `GET /v2/public/candidate-profiles/*/cvs/*` (and the `?inline=true` CV preview routes) when `inline=true` (setting `X-Frame-Options: SAMEORIGIN` and `Content-Security-Policy: default-src 'self'; object-src 'self'; frame-ancestors 'self'`) while preserving `DENY` / `frame-ancestors 'none'` for all other routes (`GuidanceControllerTest` still passes), and add header assertions in `CandidateProfilePublicCvControllerTest`!
     - Also extend `deployment/nginx/default.conf:69` & `frontend/nginx.conf:24` regex (`|public/candidate-profiles/[^/]+/cvs/[^/]+`) for production Nginx parity.

### P3 (Non-blocking Nits / Caveats)
1. **P3-1 — Substring skill matching false positives (`TalentDiscoveryMatcher.skillsMatch` lines 347–350):**
   - `left.contains(right) || right.contains(left)` for strings of length `>= 3` matches unrelated skills such as `"Java"` ↔ `"JavaScript"` (`"javascript".contains("java")`), `"RAG"` ↔ `"Storage"`, or `"API"` ↔ `"FastAPI"`. Switching fallback matching to whole-token/boundary checks (leaving explicit aliases in `SKILL_SYNONYMS`) avoids noisy false-positive skill badges.
2. **P3-2 — Title-based 7-day invite cooldown / inbox slug lookup (`EnterpriseTalentDiscoveryDao` lines 298–335, `RecruitmentDao` lines 282–292):**
   - Because frozen V52 `candidate_notification` lacks `scenario_id`, 7-day deduplication (`hasRecentInvite`, `findRecentlyInvitedStudentIds`) and fallback `scenario_slug` match by `(enterprise_id, lower(btrim(job_title)))`. If an enterprise publishes two scenarios with identical titles (within 7 days) or edits a scenario title after inviting, cooldown/slug resolution follows the shared title. Acceptable zero-migration trade-off (`scenario_version.title` is `varchar(180)` <= `job_title` `varchar(220)`, so no truncation mismatch occurs).

---

## 5. Verification Status During Review
- **Inspected:** Full commit diff `feature/wave8-pack-b-kanban-talent-discovery..jobvibe_dev1_initialization` (`13` files), `.agent/coord/handoffs/TASK-23-dev1.md`, `CandidateProfileController`, `RecruitmentDao`, `ProfileFileResponse`, `SecurityConfig`, `deployment/nginx/default.conf`, `frontend/nginx.conf`, and `TASK-24` frontend callers (`TalentDiscoveryView.jsx`, `CandidateProfilePage.jsx`).
- **Local Test Re-execution (`NOT_RUN`):** Local Maven/PG17 tests were not re-executed on DEV2 host (`com.docker.service = Stopped`, and kept `dev2_initialization_ready` worktree untouched per workspace ownership discipline).
- **DEV1 Handoff-Reported Evidence (`.agent/coord/handoffs/TASK-23-dev1.md`):**
  - Targeted + PG17 (`task-5583`): `30 run, 0 failures, 0 errors, 0 skipped` (`Wave8PackBTalentDiscoveryIntegrationTest` `1/1`, `AgentUsageDashboardTest` `10/10`, `LayerDependencyTest` `10/10`, `EnterpriseTalentDiscoveryControllerTest` `1/1`, `EnterpriseTalentDiscoveryServiceImplTest` `3/3`, `CandidateProfilePublicCvControllerTest` `1/1`, `RecruitmentServiceInboxTest` `3/3`, `MigrationInventoryTest` `1/1`, `spotless:check` `522` files).
  - Non-Docker Regression (`task-5593` part 1): `542 run, 0 failures, 0 errors, 4 skipped` (live API key skips).
  - Wave 2 + Wave 4 PG17 IT (`task-5593` part 2): `6 run, 0 failures, 0 errors, 0 skipped`.
  - `Check-NoSecrets.ps1`: `PASS` (`1365` files).
- **Next Gate:** Fix P1-1 framing headers (`SecurityConfig.java` + Nginx regex parity), re-run `CandidateProfilePublicCvControllerTest` / `GuidanceControllerTest` / `Wave8PackBTalentDiscoveryIntegrationTest` + full browser modal check (`<iframe src="...?inline=true">`).
