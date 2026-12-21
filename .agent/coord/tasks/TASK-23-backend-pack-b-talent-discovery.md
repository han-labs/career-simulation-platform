# TASK-23 (DEV1 — Backend): Wave 8 Gói B — Opt-in Talent Discovery API (2 Modes + JD Match + Invite) & Public CV Inline Preview

- **Owner:** DEV1 (`backend/**`)
- **Base Branch to Merge First:** `feature/wave8-pack-b-kanban-talent-discovery` (run `git merge feature/wave8-pack-b-kanban-talent-discovery` on `jobvibe_dev1_initialization` first!)
- **Schema Rule:** **ZERO Flyway migrations** (`V1–V55` frozen).
- **Privacy & Security Rule:** Strictly **Opt-In Only** (`candidate_profile.public_key IS NOT NULL`). **ZERO private PII** (never return email, phone, address, unshared CVs, unshared activity, or unshared quizzes). Strict `ENTERPRISE` active membership + scenario ownership enforcement.

---

## Scope & Exact Contracts

### 1. Public CV Inline Preview (`CandidateProfileController.java`)
- In `backend/src/main/java/edu/hcmute/careersim/identity/controller/CandidateProfileController.java`:
  - Update `GET /v2/public/candidate-profiles/{key}/cvs/{id}` to accept `@RequestParam(defaultValue = "false") boolean inline` and return `ProfileFileResponse.of(profiles.sharedAsset(key, "cv", CoreValues.id(id)), inline)`.
  - Preserves existing default behavior (`inline=false` attachment download) while enabling safe inline browser modal preview (`inline=true`).

### 2. Opt-in Talent Discovery API (`enterprise` package — 0 DB migrations)
Create clean layered components under `edu.hcmute.careersim.enterprise` (respecting ArchUnit `LayerDependencyTest` package rules!):
- `EnterpriseTalentDiscoveryController`
- `EnterpriseTalentDiscoveryService` + `EnterpriseTalentDiscoveryServiceImpl`
- `EnterpriseTalentDiscoveryDao`
- `EnterpriseTalentDiscoveryContracts`

#### Endpoint 1: `GET /v2/enterprise/talent-discovery`
- **Auth:** `EnterpriseAccess` active enterprise member (`401` unauthenticated, `403` non-enterprise or inactive membership).
- **Query Params:**
  - `q` (optional `String`, trimmed max 120 chars — matches case-insensitively across `display_name`, `headline`, `major`, `school_name`, `about`, `skills`, `projects`, and visible `practiced_skills`)
  - `skill` (optional `String`, max 80 chars — filters candidates having matching self-reported OR visible practiced skill, case-insensitive)
  - `educationLevel` (optional `String`, max 80 chars)
  - `hasCv` (optional `Boolean` — when `true`, only candidates with `>= 1` visible shared CV: `candidate_cv.removed_at IS NULL AND candidate_cv.is_visible = true`)
  - `hasPracticedSkills` (optional `Boolean` — when `true`, only candidates with `show_activity = true` AND `>= 1` earned practiced skill)
  - `scenarioId` (optional `String` — **Mode 2: Match by Job / JD!** Parse via `CoreValues.id(...)`, verify scenario belongs to the authenticated enterprise (`403`/`404` if not owned!))
  - `sort` (optional `String`: `relevance` [default], `match_desc`, `practiced_desc`, `recent`, `name_asc`; invalid value -> `CoreValues.invalid(...)`)
  - `page` (default `0`, `>= 0`), `size` (default `12`, bounded `1..30`)
- **Strict SQL Visibility & Privacy Gate:**
  - Query ONLY `app_users u JOIN student_profiles sp ON sp.user_id = u.id JOIN candidate_profile cp ON cp.student_id = u.id WHERE u.role = 'STUDENT' AND u.active = true AND cp.public_key IS NOT NULL`.
  - Respect `cp.show_activity`: only return `practicedSkills` and `completedExperienceCount` when `cp.show_activity = true` (else empty list / `0`).
  - Respect `cp.show_quizzes`: only return `completedQuizTypes` when `cp.show_quizzes = true` (else empty list).
  - Return `sharedCvs`: ONLY `candidate_cv` rows with `removed_at IS NULL AND is_visible = true` (`id`, `title`).
  - **NEVER project or return** `email`, `phone`, `studentId` (use `publicKey` UUID as the external candidate identifier!), private CVs, or private quiz scores.
- **Mode 2 Deterministic Explainable JD Match (when `scenarioId` is provided):**
  - Load the enterprise's owned scenario latest published (or active) version: `title`, `targetRole`, `careerTrack`, `skills` (`scenario_version.skills` JSONB / task skills), and `description` / `jd`.
  - Compute transparent, deterministic `match` object per candidate (0 black-box AI):
    - Normalize required skills from the Job Post + extract key IT stack keywords from title/track if `skills` list is sparse.
    - Match against candidate's self-reported `skills` + visible `practicedSkills` (verified practiced skills earn a small reliability boost).
    - Add bounded alignment points for major/headline/project keyword overlap and shared CV readiness.
    - Output `matchPercent` (`0..100`), `fitTier` (`STRONG_MATCH` >= 75, `GOOD_FIT` >= 50, `EXPLORING` < 50), `matchedSkills` (`List<String>`), `missingSkills` (`List<String>`), `reasons` (`List<String>` concise explainable bullets).
  - When `scenarioId` is present and `sort` is `relevance` or `match_desc`, sort by `matchPercent DESC`, then `practicedSkills.size() DESC`, then `displayName ASC`.
- **Response DTO (`DiscoveryResponse`):**
  - `mode`: `"JD_MATCH"` (when `scenarioId` set) or `"FREE_BROWSE"`
  - `selectedJob`: nullable `{ scenarioId, title, targetRole, careerTrack, requiredSkills: List<String> }`
  - `total`: `long`, `page`: `int`, `size`: `int`, `totalPages`: `int`
  - `availableSkills`: `List<String>` (top distinct public skills across opt-in pool for quick filter chips, max 20)
  - `items`: `List<CandidateCard>`:
    - `publicKey` (UUID string)
    - `displayName`, `headline`, `schoolName`, `educationLevel`, `major`, `graduationYear`, `location` (public location only, never phone/email!)
    - `hasAvatar` (`boolean`, true if `cp.avatar_id IS NOT NULL`)
    - `skills` (`List<String>`, max 12)
    - `practicedSkills` (`List<String>`, when `show_activity = true`)
    - `completedExperienceCount` (`int`, when `show_activity = true`)
    - `completedQuizTypes` (`List<String>`, when `show_quizzes = true`)
    - `projectCount` (`int`)
    - `sharedCvs` (`List<SharedCvRef>`: `{ id, title }`)
    - `invitedForSelectedJob` (`boolean` — true if this enterprise already sent a discovery invite to this candidate for `selectedJob.scenarioId`)
    - `match`: nullable `{ matchPercent, fitTier, matchedSkills, missingSkills, reasons }`

#### Endpoint 2: `POST /v2/enterprise/talent-discovery/{publicKey}/invite`
- **Auth:** `EnterpriseAccess` active enterprise member (`401`/`403`).
- **Body (`InviteRequest`):** `{ scenarioId: String (required), message: String (optional, max 500 chars) }`
- **Behavior:**
  - Verify `scenarioId` belongs to the authenticated enterprise and is published/open (`403`/`404` otherwise).
  - Verify target candidate exists, is active `STUDENT`, and currently has `cp.public_key = :publicKey` (`404` if private/revoked — never leaks existence of private users!).
  - Deduplicate/anti-spam: check if a discovery invitation notification already exists for `(candidate, enterprise, scenario)` within the last 7 days (e.g., via `user_notification` `type = 'APPLICATION_INVITE'` and matching `metadata_json` `scenarioId` + `enterpriseId`); if so return `409 CONFLICT` (`"You have already invited this candidate to this job recently."`).
  - Insert an in-app notification into `public.user_notification` (`type = 'APPLICATION_INVITE'`, title/body naming the Enterprise + Job title + optional HR note, `action_url = '/simulations/' + slug`, `metadata_json` containing `enterpriseId`, `enterpriseName`, `scenarioId`, `scenarioTitle`, `scenarioSlug`, `source = 'TALENT_DISCOVERY'`).
  - Return `InviteResponse`: `{ invited: true, publicKey, scenarioId, sentAt }`. (ZERO private candidate email/phone exposed in response!)

---

## Architecture & Verification Requirements
1. Verify `LayerDependencyTest` (ArchUnit) passes cleanly — keep cross-module queries cleanly inside `enterprise` DAO/adapters or via existing `access` interfaces without violating module boundaries!
2. Run `.\mvnw.cmd spotless:apply spotless:check`, unit/controller tests for `EnterpriseTalentDiscoveryController`, `EnterpriseTalentDiscoveryServiceImpl`, `CandidateProfileController` (`inline=true`), and `LayerDependencyTest`.
3. Add a PG17 integration test verifying:
   - Private students (`public_key IS NULL`) NEVER appear in `/v2/enterprise/talent-discovery`.
   - Public students (`public_key IS NOT NULL`) DO appear with ZERO email/phone/private CV leakage, respecting `show_activity` & `show_quizzes`.
   - Mode 2 (`scenarioId`) computes deterministic `matchPercent`, `matchedSkills`, `missingSkills`, and blocks foreign enterprise `scenarioId` (`403`/`404`).
   - `POST /v2/enterprise/talent-discovery/{publicKey}/invite` delivers in-app `APPLICATION_INVITE` notification and rejects duplicate spam (`409`).
   - `GET /v2/public/candidate-profiles/{key}/cvs/{id}?inline=true` returns `Content-Disposition: inline`.
4. Commit cleanly on `jobvibe_dev1_initialization`, write `.agent/coord/handoffs/TASK-23-dev1.md`, and ping Coordinator (`65251c69-3dfe-424e-b594-41455585e437`) with `[REVIEW_READY]`.
