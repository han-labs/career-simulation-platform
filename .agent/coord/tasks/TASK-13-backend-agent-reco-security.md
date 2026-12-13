# TASK-13 — Backend: Jobi Intelligence & Live Tools, Hybrid 3-Tier AI Recommendation, Model Key Pool + TTS, and SSRF/Secret/Quota Security

- **Owner:** DEV1 (`jobvibe_dev1_initialization`)
- **Reviewer:** DEV2
- **Exclusive File Ownership:** `backend/**`, `scripts/Export-SanitizedSeed.ps1`, `scripts/Check-NoSecrets.ps1`, `.agent/coord/handoffs/TASK-13-dev1.md`
- **Forbidden Paths:** `frontend/**`, `V1–V54` migrations (immutable!).
- **Locked Contracts:** See `.agent/coord/BOARD.md` → **Wave 7**.

---

## Objectives & Root Causes to Fix

1. **Fix Jobi stale/missing application & job awareness (`StudentEvidenceTools.java`):**
   - **Root bug:** `simulation.myEvidence(scope=APPLICATIONS)` currently queries `ApplicationTrackingDao.applications()` which requires legacy `COMPLETION_SHARE`/`SUBMISSION_SHARE` `consent_grant` rows, skips newer CV-only/unshared enrollments, caps at 6, and mislabels `NOT_SUITABLE` as `REVIEWED`. Meanwhile `simulation.explore` (`publicScenario()`) drops Wave 1–6 metadata (`location`, `workMode`, `experienceLevel`, `experienceMode`, `salary*`, `applicationDeadline`, `skills`) and `WF:apply` repeats outdated CareerSim text!
   - **Fix:**
     - Query ALL the student's enrollments/applications newest-first (`COALESCE(completed_at, started_at, created_at) DESC, e.id DESC`, limit 10) returning accurate `enrollmentId`, `slug`, `title`, `company`, `experienceMode`, `attemptNumber`, `resubmittedAfterReview`, `appliedAt`, `completedAt`, `jobAvailability`, `status` (`INVITED`, `NOT_SUITABLE`, `REVIEWED`, `REVIEWING`, `SUBMITTED`, `IN_PROGRESS`, `ENROLLED`), `hrDecision`, `hasFeedback`, `currentlyShared`.
     - Enrich `publicScenario()` & `publicJobExperience()` with `location`, `workMode`, `experienceLevel`, `experienceMode`, `salaryMin`, `salaryMax`, `salaryCurrency`, `salaryNegotiable`, `applicationDeadline`, `skills`, `publishedAt` (ordered newest-first) + optional filter args `location`, `workMode`, `experienceMode`, `experienceLevel`.
     - Update `WF:apply` copy to match live JobVibe cleanly.
   - **Add 2 new read-only tools (`profile.me`, `jobs.recommend`):**
     - Update `StudentEvidenceTools.NAMES` and `AgentConfigurationPolicy` (allow up to 6 tools; keep existing 4-tool configs valid!).
     - `profile.me`: owner-only `STUDENT`, exposes `headline`, `about` (max 400), `location`, `skills`, `projectTitles`, `schoolName`, `major`, `educationLevel`, `graduationYear`, `careerGoal`, `declaredInterests`, `defaultCvTitle`, `hasDefaultCv`, `savedJobsCount`, `followedCompanies` — NEVER private `phone`, `email`, or credentials!
     - `jobs.recommend`: calls `JobRecommendationService.recommendForStudent(owner, limit, query)` returning Top 5 ranked open unexpired IT jobs with match breakdown.
   - **Natural Host Prompt (`student-actions-v7.txt`) & Proactive `memorySuggestions`:**
     - Preserve `agent-platform-v1.txt`, `agent-platform-v2.txt`, `student-actions-v6.txt` untouched for historical compatibility!
     - Create `student-actions-v7.txt` with warm, concise, natural coaching guidance in EN/VI instructing Jobi to use `profile.me`, `jobs.recommend`, `simulation.myEvidence(scope=APPLICATIONS)`, and `simulation.explore`, and allowing optional `memorySuggestions: [{field, value, reason}]` (validated in `StudentOutputValidator`, max 3 sanitized items, NEVER auto-persisted!).
     - Broaden `ApplicantMemory.relevant()` so enabled preferences attach cleanly on job/career/recommendation queries (still clearly tagged `savedPreferencesNotVerifiedEvidence`).
   - **Admin Preview Sandbox (`simulateStudent: true`):**
     - Additive optional `boolean simulateStudent` on `AdminPreviewContracts.Message` (`POST /v2/admin/agents/{agent}/preview-conversations/{chat}/messages`), defaulting to `false` (preserving existing `"No Student context exists in Admin preview."` tests!).
     - When `simulateStudent == true`, `StudentEvidenceTools.previewSandbox(...)` returns clearly labeled synthetic demo student data (`SANDBOX_DEMO_STUDENT`) + live public IT catalog/recommendations without touching real student records.

2. **Hybrid 3-Tier AI Recommendation Engine (`catalog` / `simulation` / `guidance`):**
   - Implement pure domain scorer `JobRecommendationEngine` (unit-tested thoroughly!) + `JobRecommendationService` + `JobRecommendationController`:
     - `GET /v2/me/recommendations?limit=6&refreshAi=false` (`STUDENT` only) → `RecommendationContracts.RecommendationFeed`
     - `GET /v2/scenarios/{slug}/fit-preview` (`STUDENT` only) → `RecommendationContracts.JobFitPreview`
   - **5-Factor Weighted Deterministic Score (0–100, auto-reweighted when quiz/location absent):**
     - Skill & CV Match (`40%`, reusing canonical IT skill alias normalization + default PDF CV text!)
     - Role, Track & Experience Level Alignment (`20%`)
     - Location & Work Mode Fit (`15%`)
     - Behavioral & RIASEC Affinity (`15%`, followed companies, saved/completed tracks, RIASEC-to-IT-track mapping)
     - Freshness & Job Explore Bonus (`10%`)
   - Excludes expired openings (`application_deadline < NOW`) and tags `alreadyApplied: true` (demoting active/completed applications so fresh openings rank first). Handles `coldStart: true` gracefully for empty profiles.
   - Optional Tier 3 PII-masked AI coaching rationale under `CAREER_GUIDANCE` region when `refreshAi=true` AND `EXTERNAL_AI` consent is active, logging to `ai_feature_usage_log` and falling back cleanly to deterministic `reasons[]` (`provenance: "DETERMINISTIC"` | `"AI"`).

3. **Flexible Model Key Reuse + Cross-Provider Failover + TTS Endpoints (`V55`):**
   - Additive migration `V55__wave7_agent_reco_tts_security.sql` (append-only, never modify `V1–V54`!):
     - Add `agent_tts_config` (or extend `agent_model_credential` purpose check to include `'TTS'` + `agent_tts_selection` singleton storing `mode` `BROWSER|OPENAI|DISABLED`, `voice`, `model_name`, `credential_id`).
   - Extend `AgentModelContracts.ModelInput` with backward-compatible optional `String reuseKeyFromModelKey`:
     - On `POST /v2/admin/agent-platform/models` and `/test`: if `reuseKeyFromModelKey` is present and `apiKey` is blank, reuse the stored encrypted credential of that same-provider managed model so Admins can add multiple free-text Model IDs sharing 1 API key OR provide an individual key per model!
     - Relax same-provider-only fallback restriction in `AgentConfigurationPolicy` + `AgentModelFailover` (check `NativeAgentModelProvider` supports dispatching each model key's provider cleanly, and update/preserve all existing `AgentModelFailoverTest` & `AgentPlatformIntegrationTest`!).
   - Implement TTS endpoints on `VoiceConnectionController` (`/v2/admin/jobi-voice/tts` GET/PUT, `/v2/admin/jobi-voice/tts/test` POST) and `JobiVoiceController` (`/v2/agent-sessions/{id}/tts/config` GET, `/v2/agent-sessions/{id}/tts` POST returning `audio/mpeg` when `OPENAI` enabled, bounded 1200 chars, timeout 10s, reuse OpenAI voice/chat key option!).

4. **Security, SSRF/Key Exfiltration Guard, Daily Quota & Sanitized Seed Scripts:**
   - **SSRF & Key Exfiltration Fix:**
     - `AiProviderHttpClient.validateSafeBaseUrl(rawUrl, allowLoopback)`: require `https://` unless `allowLoopback=true`; block loopback/RFC1918/link-local/metadata hosts & resolved private IPs (`app.ai.allow-local-base-url=false` by default in `application.yml`, set `true` in `Wave5AiRegionsAndCvInlineTest`!).
     - `AdminAiFeatureRegionServiceImpl.updateConfig`: **clear `api_key_ciphertext = null`** whenever `safeBaseUrl` or `provider` changes without a new `apiKey` in the same request!
   - **Daily AI Quota Guard (`AiQuotaGuard`):** `app.ai.quota.daily-user-limit` (default `100`), `app.ai.quota.daily-global-limit` (default `1000`); checks today's usage before live LLM calls (returning clean `429` or deterministic fallback).
   - **Strict Prod `SecretCipher`:** refuse `JWT_SIGNING_KEY` fallback when `prod`/`production` Spring profile is active.
   - **Hygiene Scripts:**
     - `scripts/Export-SanitizedSeed.ps1`: exports PostgreSQL demo data from `careersimfresh` with ALL encrypted key/password columns scrubbed to `NULL` + verifies zero raw key patterns exist in output.
     - `scripts/Check-NoSecrets.ps1`: scans git tracked/staged files for `AIza`, `sk-`, `gsk_`, `re_`, `BEGIN PRIVATE KEY`, or `.env` leaks (exit non-zero on match).

---

## Definition of Done (DoD)

1. Pre-code `[CRITIQUE]` sent to Coordinator if any contract edge case or ArchUnit/test impact is spotted.
2. Clean layered architecture (`Controller -> Service -> ServiceImpl -> DAO / Domain`), ArchUnit `LayerDependencyTest` PASS, Spotless AOSP PASS.
3. Comprehensive unit & integration tests covering:
   - `StudentEvidenceTools` latest applications (`NOT_SUITABLE` / `CV_ONLY` / newest-first), `profile.me` (zero private phone/email leak), `jobs.recommend`, and Admin Preview `simulateStudent=true` vs default `false`.
   - `JobRecommendationEngine` (5-factor scoring, cold-start, expired exclusion, canonical skill matching, RIASEC affinity, AI rationale fallback).
   - Model shared-key reuse (`reuseKeyFromModelKey`) & TTS config/test endpoints.
   - SSRF private IP rejection, `baseUrl`/`provider` change clearing stored API key, `AiQuotaGuard`, and prod `SecretCipher` check.
4. Run `cd backend; .\mvnw.cmd verify` — ZERO failures, ZERO Spotless violations; run `.\scripts\Check-NoSecrets.ps1` — clean PASS.
5. Commit cleanly on `jobvibe_dev1_initialization`, write handoff to `.agent/coord/handoffs/TASK-13-dev1.md`, and send `[REVIEW_READY]` to Coordinator (`65251c69-3dfe-424e-b594-41455585e437`).
