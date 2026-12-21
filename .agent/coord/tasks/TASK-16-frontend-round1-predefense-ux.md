# TASK-16 (DEV2 — Frontend): Wave 8 Round 1 Pre-Defense UX & Guardrails

- **Owner:** DEV2 (`5bea377b-3036-4fb5-94e9-0e99b48c5218`, branch `dev2_initialization_ready`)
- **Scope:** `frontend/**` ONLY (never modify `backend/**`!)
- **Base sync:** First run `git merge jobvibe_refactor_plan` in your worktree so you have `b4dbc2c` + `b93d830` + this task brief.
- **Hard Rules:**
  - Read `.agent/lessons-learned.md` and `.agent/AGENTS.md` before coding.
  - Strictly NO `dangerouslySetInnerHTML` anywhere (render Markdown safely via pure React elements!).
  - Maintain full Vietnamese + English i18n coverage (`useI18n` + message catalogs) and clean responsive styling.
  - Keep existing Vitest suites green and add focused tests for every new/fixed behavior.

---

## Deliverables (6 Frontend Workstreams)

### 1. Real Email UX — Gmail App Password & Accurate Delivery Status (`features/enterprise`)
- **`EmailSettingsDialog.jsx`:**
  - Add a concise, clear helper tip when `provider === 'SMTP'` (default `smtp.gmail.com`, port `587`, TLS checked): explain in 2 lines how HR can send real Gmail using their **16-character Google App Password** (`Google Account → Security → 2-Step Verification → App passwords`) and note that spaces are automatically stripped.
  - Keep Resend API option cleanly intact.
- **`EvidenceEvaluationDrawer.jsx`:**
  - When HR clicks Save/Send feedback (`POST /v2/enterprise/applications/{enrollmentId}/feedback`), read the returned `emailDeliveryStatus` (`SENT` | `FAILED` | `IN_APP_ONLY`) and `emailDeliveryError` from the response instead of optimistically claiming `"Feedback saved and queued"`:
    - `SENT` -> green success banner: `"Feedback saved and email sent to candidate."`
    - `FAILED` -> amber/red warning banner showing `"Feedback saved in-app, but email delivery failed: <emailDeliveryError>"` with a quick link/hint to check Email Settings.
    - `IN_APP_ONLY` -> neutral confirmation: `"Feedback saved in-app."`

### 2. Jobi Agent Chat Polish (`features/agents`)
- **`StudentAgentChat.jsx`:**
  - **Fix Line 168 bug:** Confirming an exploration plan currently calls `setError(t('Exploration plan confirmed...'))` (shows a red error banner on success!). Introduce a separate `notice` state rendered via `<FeedbackPanel kind="success">` and clear it on next action.
  - **Safe Lightweight Markdown Renderer** (new small helper e.g. `SafeChatMarkdown.jsx`, zero `dangerouslySetInnerHTML`, zero raw HTML): render assistant replies with clean paragraphs, bullet lists (`- ` / `* ` / `1. `), bold (`**text**`), and inline code (`` `code` ``) so Jobi's comparisons and application summaries read cleanly instead of flat `<p>` walls of text.
  - **Pinned Old Config Banner (PO Decision 3a):** When `session?.newerConfigAvailable === true`, show a subtle info banner at the top of the conversation: `"A newer version of Jobi (v{latestPublishedVersion}) is available. Start a new chat to use the latest tools and capabilities."` with a 1-click **"Start new chat"** button (preserving immutable history of the old chat!).

### 3. Voice STT End-to-End (Candidate + Admin Voice Check + Admin Preview) & Quick TTS Fixes (`features/agents` + `features/admin/agents`)
- **Shared Voice Recorder UX (`StudentVoiceInput.jsx` + `jobiVoiceApi.js` + `jobiVoice.css`):**
  - **Fix why Candidate voice didn't show text & felt lifeless:**
    1. Start `MediaRecorder` with a 250ms timeslice (`recorder.start(250)`) so short clips ALWAYS flush audio chunks cleanly (prevents empty `VOICE_SIZE` failures).
    2. Normalize `video/webm` MIME type to `audio/webm` in `jobiVoiceApi.js` if Chromium emits `video/webm` for mic streams.
    3. Re-check `voiceStatus(id)` whenever `visible` becomes `true` (not only on initial mount), so enabling Groq in Admin takes effect as soon as the user re-opens Jobi without hard F5!
    4. **1-click recording after session consent:** Store consent acknowledgement in `sessionStorage` (scoped to `owner + provider`). First click shows the brief disclosure + `Start recording`; subsequent clicks in the same session start recording immediately!
    5. **Live visual feedback:** While recording, show a pulsing red recording indicator + animated CSS audio bars (4-5 bars CSS keyframes, zero heavy libs) + live elapsed timer (`00:05 / 00:45`) + clear **Stop & Transcribe** and **Cancel** buttons. While transcribing, show a subtle spinner `"Transcribing speech…"`.
    6. **Editable transcript before send:** Insert the returned transcript cleanly into the composer textarea, focus the cursor at the end, and display a brief green confirmation `"Transcript ready — review and press Send"` (NEVER auto-send!).
    7. **Actionable error messages:** Distinguish mic permission denied, recording too short/empty, provider unavailable (`503`), and validation errors (`400/422`) clearly instead of collapsing everything into one generic string.
- **Admin Voice Check (`AdminVoiceCheck.jsx`):**
  - Keep existing `Test API key` and `Test voice` (synthetic `.wav`), AND add a **"Test with Microphone"** button right beside them that records real audio from Admin's mic and posts `FormData` (`audio`, `provider`, `model`, optional `apiKey`) to `POST /v2/admin/jobi-voice/transcribe`, displaying the live transcript (or exact error) in the result panel!
- **Admin Preview Chat (`AgentPreview.jsx`):**
  - Add a Mic voice button right inside the Admin Preview composer (reusing the same smooth waveform + live timer recorder, calling `POST /v2/admin/jobi-voice/transcribe` with active voice provider) so Admin can speak -> see text in Preview composer -> edit & press Send before publishing!
- **Quick TTS Fixes (lower priority, small surgical fixes):**
  - **`ttsPlayer.js`:** Fix Chrome/Edge `speechSynthesis.getVoices()` empty-list race by waiting for `voiceschanged` (with 600ms fallback timeout) before selecting a Vietnamese (`vi-VN`) or English voice.
  - **`AdminVoiceTtsCard.jsx`:** Hide the OpenAI voice selector dropdown when `mode === 'BROWSER'` (show a concise caption explaining browser uses system voices).

### 4. AI Usage Dashboard Upgrade — All 5 Regions + Enterprise Grouping (`features/admin/agentPlatform`)
- **`AgentUsagePage.jsx`:**
  - Move the Time Range filter (`24h / 7d / 30d`) to the top of the page so it visibly governs the global KPI strip, all 5 AI regions, and Enterprise AI consumption together.
  - Add a **Platform-Wide KPI Strip (All 5 AI Regions)** powered by `regionData.summary` (`totalRequests`, success rate %, fallback rate %, `totalTokens`, `estimatedCostUsd`, `avgLatencyMs`) — fallback gracefully to client-side sum of `regionData.items` if `summary` is absent.
  - Show `totalTokens` and `estimatedCostUsd` on each of the 5 AI Region cards (in addition to requests/succeeded/fallback/failed/latency).
  - Add an **Outcome filter** (`All / Succeeded / Fallback / Failed`) in the region activity log panel calling `GET /v2/admin/ai-regions/{regionKey}/logs?limit=25&outcome=...`.
  - Group the **Enterprise AI Consumption** table by `enterpriseId` (showing company totals: total requests, AI vs Fallback, total tokens, est. cost) with an expandable row/toggle revealing per-region breakdown (`ENTERPRISE_JD_GENERATOR`, `HR_FIT_EVALUATION`, etc.).

### 5. Non-Text Deliverable Inspection Badges (`features/enterprise`)
- **`EvidenceEvaluationDrawer.jsx`:**
  - Next to each deliverable in `Original work sample`, inspect `deliverable.inspectionStatus` (and fallback safely on `format` / `mimeType`):
    - `EXTRACTED_TEXT` -> crisp teal/blue badge: `AI Read (Text/PDF)`
    - `BINARY_MANUAL_REVIEW` -> crisp amber badge: `Binary File — Manual HR Review`
    - `TEXT_INLINE` / `URL_REFERENCE` -> clean existing display without clutter.

### 6. Closed-Book Hardening — CB-1 Web Soft-Lockdown (`features/simulations` + `features/enterprise`)
- **`useAttemptIntegrity.js`:**
  - Add `window.blur` listener mapped to existing `'TAB_HIDDEN'` event (with a ~300ms debounce/guard so legitimate fullscreen entry or focus transitions inside the page don't false-fire!).
  - Track a local session `interruptionCount` (and breakdown: tab/focus switches vs fullscreen exits) exposed from the hook.
  - Return a `violationNotice` message + event handlers to block in Closed-book restricted mode:
    - `paste` events on attempt workspace (`e.preventDefault()` + polite non-blocking inline warning `"External paste is disabled in Closed-Book mode."`)
    - `contextmenu` (right-click) inside restricted attempt container
    - DevTools / source shortcuts (`F12`, `Ctrl/Cmd+Shift+I`, `Ctrl/Cmd+Shift+J`, `Ctrl/Cmd+U`)
    - **Critical:** Blocking these actions MUST NEVER erase or lose the candidate's draft!
- **`CoreSimulationPage.jsx`:**
  - In Closed-book restricted mode:
    - Show a clear **Closed-Book Pre-Start Commitment notice** before entering fullscreen (explaining fullscreen, no tab/window switching, no external paste, and that interruption counts are shared with HR as review context — never auto-failing).
    - While active, render a compact **Closed-Book Active** pill with live interruption counter (`Interruptions: N`) and inline warning toast when paste/shortcut is blocked.
- **`EvidenceEvaluationDrawer.jsx` / `CandidateParticipants.jsx`:**
  - Verify HR clearly sees the candidate's Closed-Book interruption count/breakdown alongside the work sample evidence.

---

## Verification & Handoff Protocol
1. Run `cd frontend && npm run check` (ESLint `0` warnings + full Vitest suite + production Vite build — if Windows Vitest hits worker error, retry with `VITEST_MAX_WORKERS=2` per `.agent/lessons-learned.md`).
2. Run `.\scripts\Check-NoSecrets.ps1` from repo root — `0` leaks.
3. Commit cleanly on `dev2_initialization_ready`.
4. Write handoff report to `.agent/coord/handoffs/TASK-16-dev2.md` (include commit SHA, changed files, new/updated tests, exact command outputs).
5. Notify DEV1 (`b4db6a6c-7e11-4023-9db3-a55516af2c07`) and Coordinator (`65251c69-3dfe-424e-b594-41455585e437`) via `send_message` with tag `[REVIEW_READY]`.
