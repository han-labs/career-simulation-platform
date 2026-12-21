# Cross-Review Report — TASK-23 (DEV1 Backend Wave 8 Pack B)

- **Reviewer:** DEV2
- **Target Branch / Commits Reviewed:** `jobvibe_dev1_initialization` @ `4660377` (code commits `4b1e0d3` + `bc1348c`, base `feature/wave8-pack-b-kanban-talent-discovery@9b08dd1`; companion Nginx fix on Coordinator branch @ `2df1cb7`)
- **Handoff Reviewed:** `.agent/coord/handoffs/TASK-23-dev1.md`
- **Verdict:** **PASS** (P1-1 framing headers and P3-1 whole-term skill matching both verified resolved in `bc1348c` + `2df1cb7`; BE ↔ FE contracts, privacy gates, zero-PII enforcement, authorization/409 guards, and Flyway invariance verified cleanly)

---

## 1. Diff & Scope Inspection
- **Files Changed (`13` backend code/test files + coord docs):** `9` backend main files (`SecurityConfig.java`, `CandidateProfileController.java`, `RecruitmentDao.java`, `EnterpriseTalentDiscoveryController.java`, `EnterpriseTalentDiscoveryService.java`, `EnterpriseTalentDiscoveryServiceImpl.java`, `EnterpriseTalentDiscoveryDao.java`, `EnterpriseTalentDiscoveryContracts.java`, `TalentDiscoveryMatcher.java`) and `4` backend test files (`CandidateProfilePublicCvControllerTest.java`, `EnterpriseTalentDiscoveryControllerTest.java`, `EnterpriseTalentDiscoveryServiceImplTest.java`, `Wave8PackBTalentDiscoveryIntegrationTest.java`), plus `.agent/coord/handoffs/TASK-23-dev1.md`.
- **Flyway Migrations:** `0` migrations added or modified (`V1–V55` untouched).
- **Schema Adaptations on Frozen `V1–V55`:** Correctly uses real tables/columns (`u.status = 'ACTIVE'`, `scenario_version.skills_json`, `public.candidate_notification` with `kind = 'APPLICATION_INVITE'`, `enterprise_id`, `enrollment_id = NULL`, `company_name`, `job_title`). `RecruitmentDao.unifiedInboxNotifications` adds `COALESCE(s.slug, ...)` lookup by `(n.enterprise_id, lower(btrim(n.job_title)))` (`ORDER BY v2.published_at DESC NULLS LAST, v2.id DESC LIMIT 1`) so Talent Discovery invites resolve `scenarioSlug` in Student Employer Responses Inbox while leaving existing `enrollment_id`-linked rows untouched.

---

## 2. BE ↔ FE Contract Alignment (against TASK-24 `@ 7f27ebe`)
Verified exact 1:1 alignment with `TalentDiscoveryView.jsx` and `SharedCandidateProfilePage` (`CandidateProfilePage.jsx`):
1. **`GET /v2/public/candidate-profiles/{key}/cvs/{id}?inline=true|false` (`CandidateProfileController` + `ProfileFileResponse` + `SecurityConfig`):**
   - Defaults `inline = false` (`Content-Disposition: attachment`, `application/octet-stream`, `X-Frame-Options: DENY`, `Content-Security-Policy: default-src 'none'; frame-ancestors 'none'`).
   - `?inline=true` on valid PDF returns `Content-Disposition: inline`, `Content-Type: application/pdf`, `X-Content-Type-Options: nosniff`, `Cache-Control: no-store`, `X-Frame-Options: SAMEORIGIN`, and `Content-Security-Policy: default-src 'self'; object-src 'self'; frame-ancestors 'self'`.
   - Auth/visibility intact via `profiles.sharedAsset(key, "cv", CoreValues.id(id))` (rejects private profile / revoked key / non-visible CV with `404`).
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

## 4. Re-Review Verification of Previous Findings (`31aabf8..4660377` & `2df1cb7`)

1. **P1-1 — FIXED (`bc1348c` & `2df1cb7`):**
   - `SecurityConfig.java` introduces `inlineCvPreviewMatcher()` matching strictly `HttpMethod.GET` across `/v2/public/candidate-profiles/*/cvs/*`, `/v2/me/cvs/*/download`, `/v2/enterprise/applications/*/cv`, `/v2/enterprise/submissions/*/cv` **only when** query param `inline` equals `"true"` (case-insensitive trimmed).
   - Paired `DelegatingRequestMatcherHeaderWriter` / `NegatedRequestMatcher` emit `X-Frame-Options: SAMEORIGIN` + `Content-Security-Policy: default-src 'self'; object-src 'self'; frame-ancestors 'self'` solely on matching `?inline=true` CV preview requests, while preserving `X-Frame-Options: DENY` + `Content-Security-Policy: default-src 'none'; frame-ancestors 'none'` on default/`?inline=false` downloads and all non-CV endpoints.
   - `CandidateProfilePublicCvControllerTest` and `Wave8PackBTalentDiscoveryIntegrationTest` now verify both attachment (`DENY` / `'none'`), inline (`SAMEORIGIN` / `'self'`), and `?inline=true` on non-CV profile JSON (`DENY` / `'none'`).
   - Coordinator commit `2df1cb7` extends `deployment/nginx/default.conf` & `frontend/nginx.conf` (`|public/candidate-profiles/[^/]+/cvs/[^/]+`), aligning Nginx production proxy rules with Vite dev / backend.
2. **P3-1 — FIXED (`bc1348c`):**
   - `TalentDiscoveryMatcher.skillsMatch` replaced raw `contains` with `containsWholeTerm(left, right) || containsWholeTerm(right, left)` (alongside `SKILL_SYNONYMS`). Verified via new unit test `skillMatcherPreventsShortSubstringFalsePositivesAcrossUnrelatedStacks` (`Java`/`RAG`/`API` do not match `JavaScript`/`Local Storage`/`FastAPI`, while matching `Java 17`/`RAG & Vector DB`/`REST API`).
3. **P3-2 — Non-blocking Caveat (Acknowledged):**
   - `EnterpriseTalentDiscoveryDao` 7-day invite deduplication (`hasRecentInvite`, `findRecentlyInvitedStudentIds`) and `RecruitmentDao` fallback `scenario_slug` match by `(enterprise_id, lower(btrim(job_title)))` due to frozen V52 `candidate_notification` schema lacking `scenario_id` (`scenario_version.title` is `varchar(180)` <= `job_title` `varchar(220)`, avoiding truncation mismatch).

---

## 5. Verification Status During Re-Review
- **Inspected:** Full initial diff (`4b1e0d3` / `31aabf8`), re-review delta `git diff 31aabf8..4660377` (`SecurityConfig.java`, `TalentDiscoveryMatcher.java`, updated controller/service/PG17 IT tests, updated `.agent/coord/handoffs/TASK-23-dev1.md`), and Nginx commit `2df1cb7`.
- **Local Test Re-execution (`NOT_RUN`):** Local Maven/PG17 tests were not re-executed on DEV2 host (`com.docker.service = Stopped`, and kept `dev2_initialization_ready` worktree isolated per workspace ownership rules).
- **DEV1 Handoff-Reported Evidence (`TASK-23-dev1.md` @ `bc1348c` / `4660377`):**
  - Targeted + Security + PG17 Suite (`task-5765`): `31 run, 0 failures, 0 errors, 0 skipped` (`CandidateProfilePublicCvControllerTest` `1/1`, `GuidanceControllerTest` `7/7`, `ApplicationEvaluationControllerTest` `5/5`, `EnterpriseTalentDiscoveryControllerTest` `1/1`, `EnterpriseTalentDiscoveryServiceImplTest` `4/4`, `Wave8PackBTalentDiscoveryIntegrationTest` `1/1` PG17 `17.10`, `Wave5AiRegionsAndCvInlineTest` `2/2` PG17 `17.10`, `LayerDependencyTest` `10/10`, `spotless:check` `522` files).
  - Full Non-Docker Regression (`task-5773`): `543 run, 0 failures, 0 errors, 4 skipped` (live-API key skips).
  - `Check-NoSecrets.ps1`: `PASS` (`1377` files).
- **Next Step:** Ready to merge `TASK-23` + `TASK-24` + Nginx `2df1cb7` into `feature/wave8-pack-b-kanban-talent-discovery` and run full-stack browser E2E (`<iframe src="...?inline=true">` modal included).
