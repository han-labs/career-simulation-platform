# Cross-Review Report — TASK-13 (`aa344ee`) vs TASK-14 (`7eec680`)

- **Reviewer:** DEV2 (`dev2_initialization_ready`)
- **Reviewed Commit / Branch:** `aa344ee` on `jobvibe_dev1_initialization` (read-only audit via `git show` / `git diff`)
- **Compared Against:** `7eec680` (`TASK-14` frontend)
- **Overall Assessment:** **APPROVE WITH MINOR INTEGRATION ACTIONS (2 P1, 2 P2, 0 P0)** — Core Wave 7 API paths, HTTP methods, `ApiResponse` vs binary `audio/mpeg` envelopes, DTO fields (under `fail-on-unknown-properties: true`), error propagation (`400`/`409`/`429`), SSRF/secret hygiene, and sandbox/recommendation contracts align cleanly.

---

## 1. Contract & Envelope Verification Summary

| Domain | Endpoints & Methods | Envelope & Fields Check | Status |
|---|---|---|---|
| **Recommendations & Fit Preview** | `GET /v2/me/recommendations?limit=&refreshAi=`, `GET /v2/scenarios/{slug}/fit-preview` | `ApiResponse<RecommendationFeed>` & `ApiResponse<JobFitPreview>`; all fields (`coldStart`, `provenance`, `signalSummary`, `items[]`, `breakdown` integers `0..100`, `fitTier`, `translations`) match `RecommendedJobsSection.jsx` & `JobFitPreviewCard.jsx` 1:1. | **PASS** |
| **Admin TTS** | `GET/PUT /v2/admin/jobi-voice/tts`, `POST /v2/admin/jobi-voice/tts/test` | `AdminTtsConfig` & `AdminTtsUpdate` (`mode`, `model`, `voice`, `apiKey`, `reuseVoiceKey`) match `AdminVoiceTtsCard.jsx`; `/tts/test` returns `audio/mpeg` for `OPENAI` and `ApiResponse` JSON `{ ok, mode, voice }` for `BROWSER`, handled identically by `ttsPlayer.js`. | **PASS** |
| **Student TTS** | `GET /v2/agent-sessions/{id}/tts/config`, `POST /v2/agent-sessions/{id}/tts` | `StudentTtsConfig(mode, voice, available)` and raw `audio/mpeg` (`409` if mode != `OPENAI`) match `StudentAgentChat.jsx` & `ttsPlayer.js` 1:1. | **PASS** |
| **Model Pool & Failover** | `POST /v2/admin/agent-platform/models`, `/models/test`, `AgentConfigurationPolicy` | `ModelInput` (`modelKey`, `provider`, `model`, `apiKey`, `reuseKeyFromModelKey`) & cross-provider failover (`AgentModelFailover`, `StudentAgentServiceImpl`, `ExecutionServiceImpl` `SynExecutionScope`) align structurally; see **P1-1** and **P1-2** below for integration polish. | **P1 (2 items)** |
| **Preview Sandbox & Tools** | `POST .../preview-conversations/{chat}/messages` (`simulateStudent`), `profile.me`, `jobs.recommend` | `AdminPreviewContracts.Message` + `ExecutionServiceImpl.previewSandbox` match `AgentPreview.jsx`; idempotency guards against `simulateStudent` flip (`409`). | **PASS** |
| **Proactive Memory & Error Handling** | `content.memorySuggestions`, `429` `AiQuotaGuard`, `409` Conflict, `400` SSRF | `StudentOutputValidator` enforces `[{ field, value, reason }]` max 3 unique keys matching `StudentMessageExtras.jsx`; `httpClient.js` & `ttsPlayer.js` surface `429`/`409`/`400` `ApiResponse.message` safely in `<FeedbackPanel>` without runtime crashes. | **PASS** |

---

## 2. Findings (P0 / P1 / P2)

### [P1-1] `reuseKeyFromModelKey` rejects non-managed server keys (`managed: false`), while FE `<select>` currently lists them
- **Where:**
  - Backend: `ManagedAgentModels.java` (`validateNew` & `resolveSecretForNew` in `aa344ee`)
  - Frontend: `frontend/src/features/admin/agents/AgentModelControls.jsx` (`reusableSources` in `7eec680`)
- **Detail:** `ManagedAgentModels.validateNew` enforces `reuseKeyFromModelKey` matching `(openai|gemini|groq)/managed-[0-9a-f-]{36}`. Server environment entries in `options.models` have `managed: false` (e.g. `gemini/gemini-3.5-flash-lite`). On the frontend (`7eec680`), `reusableSources` filters `item?.provider === provider && item?.available` without checking `item?.managed`. Selecting a `Server key` option triggers `400 DOMAIN_VALIDATION`.
- **Action:** In the Wave 7 integration pass on frontend, filter `reusableSources` to `item?.managed && item?.provider === provider && item?.available` (or additionally allow reusing env keys server-side if intended, though scoping reuse strictly to DB-managed encrypted keys is safer).

### [P1-2] `groq` Chat LLM support added in DEV1 backend (`aa344ee`), currently omitted from FE Provider `<select>` (`7eec680`)
- **Where:**
  - Backend: `V55__wave7_agent_reco_tts_security.sql`, `ManagedAgentModels.java`, `NativeAgentModelProvider.java` (`aa344ee`)
  - Frontend: `frontend/src/features/admin/agents/AgentModelControls.jsx` (`7eec680`)
- **Detail:** Following `[CRITIQUE_APPROVED]` prior to `aa344ee` landing, FE kept the chat provider dropdown scoped to `gemini` and `openai`. DEV1's `aa344ee` now supports `groq` chat models end-to-end (`V55` `CHAT IN ('openai', 'gemini', 'groq')`, `MANAGED_GROQ = "https://api.groq.com/openai/v1"`).
- **Action:** Enable `<option value="groq">Groq</option>` and `MODEL_SUGGESTIONS.groq = ['llama-3.3-70b-versatile', 'llama-3.1-8b-instant']` in `AgentModelControls.jsx` once `aa344ee` + `7eec680` merge together.

### [P2-1] Silent deterministic fallback on explicit `AI Coaching Insights` click (`refreshAi=true`)
- **Where:**
  - Backend: `JobRecommendationServiceImpl.java` (`enrichWithAi` in `aa344ee`)
  - Frontend: `RecommendedJobsSection.jsx` (`refreshWithAi` in `7eec680`)
- **Detail:** When `refreshAi=true` hits quota exhaustion (`quotaGuard.tryConsume == false`), missing AI consent, or unconfigured AI region/key, backend cleanly returns HTTP `200` with deterministic matches (`provenance: "DETERMINISTIC"`, `aiReason: null`). No UI crash occurs, though the candidate receives no reason why AI coaching text did not appear.
- **Action (Optional Polish):** Surface a non-blocking info note in FE when an explicit `refreshAi=true` request returns `provenance === 'DETERMINISTIC'`.

### [P2-2] Live PostgreSQL 17 integration suite for `V55` / DAOs blocked during `TASK-13` due to stopped Docker daemon
- **Where:** `.agent/coord/handoffs/TASK-13-dev1.md` (Section 6–8), `V55__wave7_agent_reco_tts_security.sql`, `RecommendationEvidenceDao.java`, `AgentTtsConfigDao.java`
- **Detail:** Non-Docker unit/MVC/ArchUnit tests (465 tests) and Spotless checks passed in `aa344ee`, while `Wave7IntegrationTest`, `AgentExperienceUpgradeTest`, `AgentPlatformIntegrationTest`, and `StudentAgentIntegrationTest` are `BLOCKED` pending Docker Desktop.
- **Action:** Run `cd backend; .\mvnw.cmd verify` once Docker is available upon branch integration.

---

## 3. Conclusion
Backend commit `aa344ee` cleanly satisfies the locked Wave 7 API/security/feature contracts with **0 P0 blockers**. Recommend merging `TASK-13` (`aa344ee`) + `TASK-14` (`7eec680`), applying the two tiny P1 integration updates in `AgentModelControls.jsx` (`item?.managed` guard on reuse + adding `groq` chat option), and executing full-stack PostgreSQL + live browser smoke verification.
