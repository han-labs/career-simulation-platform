# TASK-15 (DEV1 — Backend): Wave 8 Round 1 Pre-Defense Hardening

- **Owner:** DEV1 (`b4db6a6c-7e11-4023-9db3-a55516af2c07`, branch `jobvibe_dev1_initialization`)
- **Scope:** `backend/**` ONLY (never modify `frontend/**` or Flyway `V1–V55` — **0 DB migrations**!)
- **Base sync:** First run `git merge jobvibe_refactor_plan` in your worktree so you have `b4dbc2c` + `b93d830` + this task brief.
- **Hard Rules:**
  - Read `.agent/lessons-learned.md` and `.agent/AGENTS.md` before coding.
  - **ZERO Flyway migrations** (`V1–V55` stay frozen; locked POSE v7 report must not be contradicted).
  - Keep ALL DTO changes strictly additive with backward-compatible constructor overloads so existing tests and callers never break.
  - Never log API keys, SMTP passwords, or private student contact data.

---

## Deliverables (6 Backend Workstreams)

### 1. Real Email Delivery Fix (`simulation` + `enterprise`)
- **`ApplicationEvaluationServiceImpl.saveFeedback(...)`:**
  - Currently writes `feedback_sent_at` when `request.sendEmail()` is true WITHOUT calling `emailDispatch.dispatchDecisionEmail(...)`!
  - Fix it: when `request.sendEmail()` is true, actually dispatch the email through `emailDispatch.dispatchDecisionEmail(...)` (using the candidate's real email from `context`, HR's feedback text, and enterprise email config), persist `emailDeliveryStatus` (`SENT` | `FAILED` | `IN_APP_ONLY`) and `emailDeliveryError` via `dao.updateDecisionAndEmail(...)`, and ONLY set `feedbackSentAt = Instant.now()` when delivery succeeds (or keep `feedbackSentAt = null` with `emailDeliveryStatus = "FAILED"` and safe error message if transport fails!).
- **`EnterpriseEmailSender.java` & `EnterpriseEmailServiceImpl.java`:**
  - Increase `TIMEOUT_MS` from `5000` to `10000` (10s) for both SMTP and Resend HTTP client.
  - Auto-strip all whitespace (`secret.replaceAll("\\s+", "")`) when storing/sending SMTP passwords (so pasted 16-char Google App Passwords like `abcd efgh ijkl mnop` work seamlessly).
  - Add `props.put("mail.smtp.ssl.protocols", "TLSv1.2 TLSv1.3");` when `smtpTls` or port `587/465` is enabled for reliable Gmail STARTTLS delivery.
- Add unit tests proving `saveFeedback(..., sendEmail=true)` invokes real `EnterpriseEmailDispatchAccess`, handles `SENT` and `FAILED` cleanly, and strips spaces from Gmail App Passwords.

### 2. Jobi Agent — 4-Stage Bounded ReAct Engine + Live-Freshness Gate + Newest-First Data (`guidance.agent` + `simulation.dao`)
- **Stage 1 — `AgentIntentRouter` (`edu.hcmute.careersim.guidance.agent.domain.AgentIntentRouter`):**
  - Pure domain component classifying user queries (Vietnamese & English, case-insensitive) into live mutable intents:
    - `PERSONAL_APPLICATIONS` (e.g., `ứng tuyển`, `đơn ứng tuyển`, `đã nộp`, `trạng thái`, `phản hồi hr`, `mời phỏng vấn`, `applied`, `application`, `shortlisted`, `invited`, `not suitable`)
    - `PERSONAL_PROFILE` (e.g., `hồ sơ`, `profile`, `cv của tôi`, `kỹ năng của tôi`, `saved job`, `followed`)
    - `PERSONAL_ASSESSMENTS` (e.g., `riasec`, `quiz`, `trắc nghiệm`, `bài test`, `assessment`)
    - `JOB_RECOMMENDATIONS` (e.g., `gợi ý`, `phù hợp`, `recommend`, `đề xuất việc`, `match`)
    - `SIMULATION_EVIDENCE` (e.g., `bài trải nghiệm`, `simulation`, `task`, `hoàn thành`, `tiến độ`)
    - `GENERAL` (greetings / conceptual questions)
  - Expose `requiresLiveTool(String query, Set<String> enabledTools)` returning the required tool hint when a live-data intent matches an enabled tool.
- **Stage 2 — Enforce Live-Freshness Gate in `BoundedNativeExecution` / `StudentAgentServiceImpl`:**
  - Currently `reconsiderWithoutEvidence()` ONLY triggers when `outcome == "INSUFFICIENT_EVIDENCE"`, allowing the LLM to answer mutable personal questions (`outcome == "ANSWER"`) by parroting stale `recentNarrativeNotVerifiedEvidence` from Turn 1 without calling any tool!
  - Fix: when `AgentIntentRouter.requiresLiveTool(query, enabled)` is present AND `calls == 0` in round 0 AND `kb.isEmpty() && domain.isEmpty()`, trigger **1 Freshness Reconsideration pass** (even if the model tried to return `ANSWER`!) instructing the model: *"Do NOT rely on prior conversation history for mutable user records (applications, profile, assessments, recommendations). Call the live read-only tool (`<toolHint>`) first to fetch current database state."* Record a `LIVE_FRESHNESS_RECONSIDERATION` step in `steps`.
- **Stage 3 — Fix Stale/Oldest-First Applications & Evidence Ordering:**
  - In `EnrollmentDao`: add `listRecent(long owner, int limit)` ordering `ORDER BY COALESCE(e.completed_at, e.started_at, e.enrolled_at) DESC, e.id DESC LIMIT ?` (keep existing `list(owner, after, limit)` untouched so cursor pagination tests stay 100% green!). Wire through `EnrollmentService` -> `StudentEvidenceTools`.
  - In `StudentEvidenceTools.read(...)` for `simulation.myEvidence`:
    - When called WITH `{"scope":"APPLICATIONS"}`: keep full `readAllCandidateApplications(owner)` (already newest-first `DESC`).
    - When called WITHOUT `scope` (`{}`): **ALWAYS prepend** a compact `AP:recent` (`OWN_APPLICATION_HISTORY`, top 6 newest applications) AND use `listRecent(owner, 5)` for `EN:` BEFORE adding `SE:` practiced skills so that:
      1. Even if the LLM forgets `scope: "APPLICATIONS"`, it ALWAYS receives the candidate's newest applications.
      2. `boundEvidence()` (bump cap to `12000` chars or keep prioritized order `OV:` -> `AP:recent` -> `EN:` -> `CO:` -> `SE:`) NEVER drops newest applications/enrollments!
- **Stage 4 — Pinned Config Version Awareness (`StudentAgentContracts.Session`):**
  - Add additive fields to `StudentAgentContracts.Session`: `Integer latestPublishedVersion` and `boolean newerConfigAvailable` (keep existing 13-arg constructor overload delegating `null, false`).
  - Populate them in `StudentAgentServiceImpl.session(...)` and `sessions(...)` by comparing `session.configurationId()` against the agent's current `publishedConfigurationId`.
- **HTTP Transport Hardening for ALL AI Providers (`SynHttpRequests.java` & `NativeAgentModelProvider.java`):**
  - In `SynHttpRequests.CLIENT`: force `.version(HttpClient.Version.HTTP_1_1)` and `.connectTimeout(Duration.ofSeconds(10))`, and include `User-Agent: JobVibe-AI/1.0` on outbound requests so Groq/OpenAI/Gemini behind Cloudflare never hit stale HTTP/2 `GOAWAY` resets.
  - In `NativeAgentModelProvider.probe(...)`: send `max_tokens: 64` for `groq` (and `max_completion_tokens: 64` for `openai`, with safe compatibility) + `User-Agent: JobVibe-AI/1.0` so **Test model** succeeds reliably across **Gemini, OpenAI, and Groq**.

### 3. Voice STT End-to-End (Candidate + Admin Live Mic + Preview) & TTS Usage Telemetry (`guidance.agent`)
- **Accept Real Browser Audio MIME Types cleanly (`JobiVoiceServiceImpl.java`):**
  - Support `audio/webm`, `video/webm` (Chromium/Windows MediaRecorder sometimes emits `video/webm` for audio-only streams!), `audio/mp4`, `audio/m4a`, `audio/ogg`, `audio/wav`, `audio/mpeg` with strict magic-byte validation (WebM `1A 45 DF A3`, MP4 `ftyp` at offset 4 or 8, Ogg `OggS`, WAV `RIFF`, MP3 `ID3` or frame sync `0xFF 0xE0`).
  - Keep safe, specific `DOMAIN_VALIDATION` / `SERVICE_UNAVAILABLE` messages so the UI can tell the user whether the recording was empty/unsupported vs provider key rejected vs provider unreachable.
- **New Admin Live-Mic Endpoint (`VoiceConnectionController.java` + `JobiVoiceService`):**
  - `POST /v2/admin/jobi-voice/transcribe` (`ADMINISTRATOR` role, `consumes = MediaType.MULTIPART_FORM_DATA_VALUE`):
    - `@RequestPart("audio") MultipartFile file`
    - `@RequestParam(required = false) String provider`
    - `@RequestParam(required = false) String model`
    - `@RequestParam(required = false) String apiKey`
    - If `provider` & `model` are supplied (Admin Voice Check unsaved test), build connection via `transcriber.testConnection(VoiceProvider.require(provider), model, apiKey)`. Otherwise (Admin Preview mic), use `requireConnection()` (active saved voice provider).
    - Validate audio bytes with the exact same `validateAndReadAudio(...)` helper and return `ApiResponse<JobiVoiceController.Transcript>`.
- **TTS Usage Logging (`JobiVoiceServiceImpl.synthesizeStudentTts`):**
  - Call `recordVoiceUsage("openai", selection.modelName(), "SUCCEEDED"/"FAILED", startedAtNanos, student, session, "Voice TTS synthesized")` so `JOBI_VOICE` region tracks TTS calls too.

### 4. AI Usage Dashboard Upgrade — All 5 Regions + Tokens/Cost + Outcome Filter (`guidance.agent`)
- **`AdminAiRegionContracts.java`** (backward-compatible constructor overloads!):
  - Add `long totalTokens` and `BigDecimal estimatedCostUsd` to `RegionSummary`.
  - Add `public record GlobalRegionSummary(long totalRequests, long succeeded, long fallback, long failed, long avgLatencyMs, long totalTokens, BigDecimal estimatedCostUsd) {}`.
  - Add `GlobalRegionSummary summary` to `RegionListResponse` (keep existing 2-arg and 3-arg constructors!).
- **`AdminAiFeatureRegionDao.java` & `AdminAiFeatureRegionServiceImpl.java`:**
  - Update `RegionStats` and `aggregateStats(Instant since)` to aggregate `COALESCE(sum(COALESCE(prompt_tokens, 0) + COALESCE(completion_tokens, 0)), 0)` and `COALESCE(sum(COALESCE(estimated_cost_usd, 0)), 0)` from existing `V54` columns in `ai_feature_usage_log` (and merge `agent_execution` `input_tokens + output_tokens` & `estimated_cost` for `JOBI_AGENT`).
  - Compute `GlobalRegionSummary` across all 5 regions in `listRegions(...)`.
  - Add optional `@RequestParam(required = false) String outcome` to `GET /v2/admin/ai-regions/{regionKey}/logs` (validate against `ALLOWED_OUTCOMES`, ignore null/blank/`ALL`).

### 5. Non-Text Deliverable Evaluation Lite (`simulation`)
- **`ApplicationEvaluationContracts.DeliverableEvidence`:**
  - Add additive field `String inspectionStatus` (`"TEXT_INLINE"` | `"EXTRACTED_TEXT"` | `"BINARY_MANUAL_REVIEW"` | `"URL_REFERENCE"`), keeping the existing 7-arg constructor overload!
- **`ApplicationEvaluationServiceImpl.java` & `ApplicationEvaluationAiAdapter.java`:**
  - When building work-sample context for `FILE` deliverables that have a valid `fileAssetId`:
    - Plain-text/code files (`text/*`, `application/json`, `application/xml`, or extensions `.txt,.md,.py,.java,.js,.ts,.jsx,.tsx,.sql,.json,.csv,.yml,.yaml,.xml,.html,.css`): load bytes via `fileAssets.readAssociated(fileId)`, decode UTF-8 safely, strip control chars, cap at `6_000` chars, mark `inspectionStatus = "EXTRACTED_TEXT"`, and pass excerpt to AI.
    - PDF files (`application/pdf` or `.pdf`): extract text via Apache PDFBox (`Loader.loadPDF` + `PDFTextStripper`, already imported!), cap at `6_000` chars, mark `inspectionStatus = "EXTRACTED_TEXT"`. If extracted text is blank (scanned image PDF), fall back to `BINARY_MANUAL_REVIEW`.
    - Binary/unsupported files (images, zip, xlsx, pptx, docx, etc.): mark `inspectionStatus = "BINARY_MANUAL_REVIEW"` and pass `[Attached binary file: <fileName> (<mimeType>) — requires manual HR inspection]` so AI never hallucinates file contents!
  - Upgrade `ai.draftFeedback(...)` to incorporate actual `rubricAssessment` strengths/gaps and `workTakeaway` from the persisted evaluation when drafting HR feedback.

### 6. Closed-Book Integrity Verification (`simulation`)
- Audit `EnrollmentController` / `EnrollmentDao.recordIntegrityEvent` / `ScenarioAnalyticsDao` to confirm `TAB_HIDDEN` and `FULLSCREEN_EXIT` events are reliably persisted and returned for HR evaluation & analytics without any migration. Add/verify an integration test confirming `TAB_HIDDEN` events (including `window.blur` mapped to `TAB_HIDDEN`) increment counts accurately.

---

## Verification & Handoff Protocol
1. Run `cd backend && .\mvnw.cmd verify` — ALL tests + Spotless + ArchUnit MUST pass (`0` failures).
2. Run `.\scripts\Check-NoSecrets.ps1` from repo root — `0` leaks.
3. Commit cleanly on `jobvibe_dev1_initialization`.
4. Write handoff report to `.agent/coord/handoffs/TASK-15-dev1.md` (include commit SHA, changed files, new/updated tests, exact command outputs).
5. Notify DEV2 (`5bea377b-3036-4fb5-94e9-0e99b48c5218`) and Coordinator (`65251c69-3dfe-424e-b594-41455585e437`) via `send_message` with tag `[REVIEW_READY]`.
