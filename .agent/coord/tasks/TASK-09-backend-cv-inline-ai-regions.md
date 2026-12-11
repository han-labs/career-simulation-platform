# TASK-09 — Wave 5 Backend: Inline PDF CV Preview, Robust PDFBox CV–JD Match & Admin AI Functional Regions

- **Owner:** DEV1 (`backend/**`)
- **Branch / Worktree:** `jobvibe_dev1_initialization`
- **Base Commit:** Merge latest `jobvibe_refactor_plan` (Wave 5 contract lock)
- **Exclusive Ownership:** `backend/**` and `.agent/coord/handoffs/TASK-09-dev1.md` ONLY. **Do NOT touch `frontend/**` or modify `V1–V52`.**
- **Wave 5 Special Process Note (PO-approved):** Skip peer cross-review this round to save quota. Perform **extra-thorough self-verification** (`.\mvnw.cmd -o spotless:apply verify`, ArchUnit `LayerDependencyTest` 10/10, and live verification) before reporting `[REVIEW_READY][TASK-09]` to Coordinator.

---

## 1. Objectives & Acceptance Criteria

### A. Inline PDF CV Viewing + Reliable CV–JD Match & Work Sample Visibility
1. **Inline PDF CV Streaming (`ProfileFileResponse.java`, `ApplicationEvaluationController.java`, `EnrollmentController.java` / CV download endpoints):**
   - Update `GET /v2/enterprise/applications/{enrollmentId}/cv` (and legacy `/v2/enterprise/submissions/{submissionId}/cv` if present) to accept `@RequestParam(defaultValue = "false") boolean inline`.
   - When `inline=true` and `mimeType` is `application/pdf` (or `image/png`, `image/jpeg`), return:
     - `Content-Disposition: inline; filename="..."`
     - `Content-Type: application/pdf` (or the validated image MIME type)
     - `Cache-Control: no-store`, `X-Content-Type-Options: nosniff`
   - When `inline=false`, keep existing `Content-Disposition: attachment` + `application/octet-stream` behavior unchanged for existing download tests.
2. **Robust PDFBox CV Text Extraction & Token-Aware CV–JD Matching (`ApplicationEvaluationServiceImpl.java` & `ApplicationEvaluationAiAdapter.java`):**
   - Audit `extractCvEvidenceText(...)` and deterministic/AI CV–JD matching so real uploaded PDF CVs (including skills like `"LLM & Prompting"`, `"RAG"`, `"Python"`, `"FastAPI"`, `"Evaluation"`, `"Spring Boot"`, `"PostgreSQL"`) match cleanly via both exact phrase AND normalized sub-token matching (e.g., `"LLM & Prompting"` matches when CV mentions `"LLM"` or `"Prompt Engineering"`), never returning `0%` or `null` when a real readable PDF CV is present.
   - In `ApplicationEvaluationServiceImpl.getOrEvaluate(...)`: if an existing cached `application_ai_evaluation` row has `cv_match_percent IS NULL` while `context.cvFileId() != null` (or `fit_signal IS NULL`), recompute and persist cleanly so stale empty cached evaluations never stick.
   - Audit `ApplicationEvaluationDao.loadOriginalWorkSample(...)` and `ScenarioAnalyticsDao`: ensure `hasCv`, `cvFileName`, and `originalWorkSample` load cleanly for both Wave 4/5 enrollments AND legacy completed enrollments with `submitted_deliverable` rows.

### B. Admin AI Functional Regions (`V53`, Runtime Config, Usage Logs & Test Endpoint)
3. **Append-Only Migration `V53__ai_feature_regions_and_wave5_polish.sql`:**
   - **Do NOT modify `V1–V52`.**
   - Create `public.ai_feature_region_config`:
     ```sql
     CREATE TABLE IF NOT EXISTS public.ai_feature_region_config (
         region_key VARCHAR(64) PRIMARY KEY,
         display_name VARCHAR(160) NOT NULL,
         description VARCHAR(500) NOT NULL,
         provider VARCHAR(32) NOT NULL DEFAULT 'SYSTEM_DEFAULT',
         model_name VARCHAR(160),
         base_url VARCHAR(500),
         api_key_ciphertext TEXT,
         enabled BOOLEAN NOT NULL DEFAULT TRUE,
         timeout_ms INTEGER NOT NULL DEFAULT 25000,
         updated_by BIGINT REFERENCES public.app_users(id),
         updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
         CONSTRAINT ck_ai_region_provider CHECK (
             provider IN ('SYSTEM_DEFAULT', 'GEMINI', 'OPENAI', 'GROQ', 'DISABLED')
         ),
         CONSTRAINT ck_ai_region_timeout CHECK (timeout_ms BETWEEN 1000 AND 120000)
     );
     ```
   - Create `public.ai_feature_usage_log`:
     ```sql
     CREATE TABLE IF NOT EXISTS public.ai_feature_usage_log (
         id BIGSERIAL PRIMARY KEY,
         region_key VARCHAR(64) NOT NULL REFERENCES public.ai_feature_region_config(region_key),
         provider VARCHAR(64),
         model_name VARCHAR(160),
         outcome VARCHAR(32) NOT NULL,
         latency_ms INTEGER,
         actor_user_id BIGINT,
         reference_id VARCHAR(120),
         summary VARCHAR(500),
         created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
         CONSTRAINT ck_ai_feature_usage_outcome CHECK (
             outcome IN ('SUCCEEDED', 'FALLBACK', 'FAILED', 'REFUSED')
         )
     );
     CREATE INDEX IF NOT EXISTS idx_ai_feature_usage_region_created
         ON public.ai_feature_usage_log (region_key, created_at DESC);
     CREATE INDEX IF NOT EXISTS idx_ai_feature_usage_created
         ON public.ai_feature_usage_log (created_at DESC);
     ```
   - Seed the **5 AI Functional Regions** idempotently (`ON CONFLICT (region_key) DO NOTHING`):
     1. `JOBI_AGENT` — `Jobi Career Agent` — `Student & Enterprise AI assistant conversations and Admin Studio Preview.` (`provider='SYSTEM_DEFAULT'`, `model_name='Agent Builder Managed'`)
     2. `ENTERPRISE_JD_GENERATOR` — `JD to Job Explore Generator` — `Generates structured practical Job Explore tasks, rubrics, and screening quizzes from employer JDs.` (`provider='SYSTEM_DEFAULT'`, `model_name='gemini-2.5-flash'`)
     3. `HR_FIT_EVALUATION` — `HR Candidate Fit & Feedback Evaluator` — `3-pillar CV–JD match analysis, Job Explore rubric summary, Quiz summary, and HR feedback drafts.` (`provider='SYSTEM_DEFAULT'`, `model_name='gemini-2.5-flash'`)
     4. `JOBI_VOICE` — `Jobi Voice Transcription` — `Speech-to-text voice input transcription for Jobi via Groq or OpenAI.` (`provider='SYSTEM_DEFAULT'`, `model_name='Voice Config Managed'`)
     5. `CAREER_GUIDANCE` — `Career Quizzes & Guidance` — `RIASEC career exploration reports and personalized guidance narratives.` (`provider='SYSTEM_DEFAULT'`, `model_name='gemini-2.5-flash'`)
   - Update `MigrationPreflightService.java` (expected head `53`) and `AgentExperienceUpgradeTest.java` (expected count/head `53`) so all migration tests pass.

4. **ArchUnit-Clean Runtime Access (`LayerDependencyTest` 10/10!):**
   - Check `LayerDependencyTest.java` BEFORE placing new classes!
   - Put the lightweight read/log SPI + DTOs in an ArchUnit-allowed shared package (e.g. `edu.hcmute.careersim.common.ai`: `AiFeatureRegionAccess`, `AiRegionRuntimeConfig`, `AiRegionUsageRecord`) or `system` — verify `simulation` and `guidance` can both depend on it cleanly!
   - Put the Admin REST controller (`AdminAiFeatureRegionController`) and admin service/DAO in `edu.hcmute.careersim.guidance.agent.controller` / `service` / `dao` (or `system`), protected by `actors.admin(principal)` (`ADMIN` role required; non-admin gets `403`, unauthenticated gets `401`).
   - Encrypt `apiKey` via existing `SecretCipher` (`common.security.SecretCipher`) using AAD `"ai-region:" + regionKey`. **NEVER return raw `apiKey` or `apiKeyCiphertext` in any API response or log!**

5. **EXACT Locked REST API Contract (Jackson `fail-on-unknown-properties: true`):**
   - **`GET /v2/admin/ai-regions?range=7d`** (`range`: `24h | 7d | 30d | 366d`, default `7d`):
     Returns `ApiResponse<RegionListResponse>`:
     ```json
     {
       "range": "7d",
       "items": [
         {
           "regionKey": "HR_FIT_EVALUATION",
           "displayName": "HR Candidate Fit & Feedback Evaluator",
           "description": "...",
           "provider": "SYSTEM_DEFAULT",
           "modelName": "gemini-2.5-flash",
           "baseUrl": "",
           "enabled": true,
           "hasApiKey": false,
           "timeoutMs": 25000,
           "managedBy": "REGION_CONFIG",
           "requests": 1,
           "succeeded": 0,
           "fallback": 1,
           "failed": 0,
           "avgLatencyMs": 14,
           "lastUsedAt": "2026-12-11T04:00:00Z",
           "updatedAt": "2026-12-11T04:00:00Z"
         }
       ]
     }
     ```
     - `managedBy`: `"AGENT_BUILDER"` for `JOBI_AGENT` and `JOBI_VOICE`; `"REGION_CONFIG"` for `ENTERPRISE_JD_GENERATOR`, `HR_FIT_EVALUATION`, `CAREER_GUIDANCE`.
     - Metrics aggregation for the requested `range`:
       - `JOBI_AGENT`: aggregate from `agent_execution` (`SUCCEEDED`, `FAILED`/`REFUSED`, avg latency, last used).
       - `HR_FIT_EVALUATION`: aggregate from `ai_feature_usage_log` (plus fallback/historical count from `application_ai_evaluation` if `ai_feature_usage_log` is empty for that window!).
       - `CAREER_GUIDANCE`: aggregate from `ai_feature_usage_log` + `guidance_report`.
       - `ENTERPRISE_JD_GENERATOR` & `JOBI_VOICE`: aggregate from `ai_feature_usage_log`.
   - **`GET /v2/admin/ai-regions/{regionKey}/logs?limit=25`** (`limit` clamped `1..100`, default `25`):
     Returns `ApiResponse<RegionLogsResponse>`:
     ```json
     {
       "regionKey": "HR_FIT_EVALUATION",
       "items": [
         {
           "id": "12",
           "regionKey": "HR_FIT_EVALUATION",
           "provider": "FALLBACK",
           "modelName": "deterministic-rubric-v2",
           "outcome": "FALLBACK",
           "latencyMs": 15,
           "referenceId": "enrollment:11",
           "summary": "3-pillar fit evaluation (CV match 100%)",
           "createdAt": "2026-12-11T04:00:00Z"
         }
       ]
     }
     ```
     - For `JOBI_AGENT`, return recent `agent_execution` rows mapped to this exact schema!
     - For `HR_FIT_EVALUATION`, combine `ai_feature_usage_log` and recent `application_ai_evaluation` rows cleanly (newest first, up to `limit`).
   - **`PUT /v2/admin/ai-regions/{regionKey}/config`**:
     Request body (`RegionConfigUpdateRequest` — EXACT field names!):
     ```json
     {
       "provider": "GEMINI",
       "modelName": "gemini-2.5-flash",
       "baseUrl": "",
       "apiKey": "",
       "enabled": true,
       "timeoutMs": 25000
     }
     ```
     - Validation: `provider` in `SYSTEM_DEFAULT | GEMINI | OPENAI | GROQ | DISABLED`; `timeoutMs` `1000..120000`; `baseUrl` if non-blank must be valid `http://` or `https://` URL (SSRF/protocol guard); blank `apiKey` preserves existing encrypted key; `clearApiKey` optional `Boolean` (if `true`, clears stored key).
     - Returns updated `RegionSummary` (`hasApiKey`, never raw key!).
   - **`POST /v2/admin/ai-regions/{regionKey}/test`**:
     Request body optional (`@RequestBody(required = false) RegionTestRequest(String samplePrompt)`).
     Returns `ApiResponse<RegionTestResult>`:
     ```json
     {
       "ok": true,
       "provider": "SYSTEM_DEFAULT",
       "modelName": "gemini-2.5-flash",
       "latencyMs": 8,
       "message": "Region is configured in SYSTEM_DEFAULT mode (uses server environment key if set, otherwise deterministic fallback)."
     }
     ```
     - When `provider` is `DISABLED`: returns `ok: false`, clear message.
     - When `provider` is `GEMINI` / `OPENAI` / `GROQ` without an API key (neither custom stored nor env): returns `ok: false`, clear message `"API key is required for custom provider."`.
     - When a real API key is saved for `GEMINI`/`OPENAI`/`GROQ`: performs a real lightweight bounded probe with timeout (honestly reporting `ok: true` or `ok: false` + exact HTTP/transport reason; never fabricates success!).

6. **Runtime Integration & Usage Logging:**
   - Wire `GeminiExperienceDraftGenerator` (`ENTERPRISE_JD_GENERATOR`) and `ApplicationEvaluationAiAdapter` (`HR_FIT_EVALUATION`) to read `AiFeatureRegionAccess` when available (null-safe for unit tests!).
     - If `enabled == false` or `provider == 'DISABLED'`: skip external LLM call and use deterministic fallback immediately.
     - If custom `GEMINI` / `OPENAI` / `GROQ` key & model are configured in DB: use them (with bounded timeout and fallback on error).
     - Record every execution outcome (`SUCCEEDED`, `FALLBACK`, `FAILED`), latency ms, provider, model, referenceId, and concise non-PII summary into `ai_feature_usage_log` (best-effort, never breaks primary user flow if logging fails).

---

## 2. Verification & Deliverables (DoD)
- Add unit & integration tests:
  - `AdminAiFeatureRegionControllerTest` (RBAC: 401/403 non-admin, 200 admin, GET regions, GET logs, PUT config never leaks raw key, POST test, unknown field rejected).
  - `ApplicationEvaluationControllerTest` / `Wave4RecruitmentV4IntegrationTest` (or new `Wave5AiRegionsAndCvInlineTest`): verify `?inline=true` returns `Content-Disposition: inline` + `Content-Type: application/pdf`, verify PDFBox CV–JD match on `AI Engineer Intern` skills (`Python`, `LLM & Prompting`, `RAG`, `FastAPI`, `Evaluation`), verify `V52 -> V53` upgrade & region config encryption round-trip!
- Run `cd backend; .\mvnw.cmd -o spotless:apply verify` — **100% PASS** (`0` failures, `0` errors, `LayerDependencyTest` 10/10, Spotless clean).
- Commit cleanly on `jobvibe_dev1_initialization`, write `.agent/coord/handoffs/TASK-09-dev1.md`, and send `[REVIEW_READY][TASK-09]` with commit SHA + exact test results to Coordinator (`65251c69-3dfe-424e-b594-41455585e437`).
