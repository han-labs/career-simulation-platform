# TASK-14 — Frontend: Jobi Natural UX, Unified Memory & TTS, Admin Model/Key Pool + Voice (STT/TTS) + Smooth Preview, and AI Recommendation UI

- **Owner:** DEV2 (`dev2_initialization_ready`)
- **Reviewer:** DEV1
- **Exclusive File Ownership:** `frontend/**`, `.agent/coord/handoffs/TASK-14-dev2.md`
- **Forbidden Paths:** `backend/**`, `scripts/**`, `docker-compose.yml`.
- **Locked Contracts:** See `.agent/coord/BOARD.md` → **Wave 7**.
- **Design Discipline:** Follow `.agent/DESIGN.md` and `ui-ux-pro-max` skill (consistent JobVibe navy `#103458` / slate / emerald accents, clean cards, crisp hierarchy, EN/VI bilingual parity, mobile + desktop responsive, zero clutter, accessible focus/keyboard support).

---

## Objectives & Deliverables

1. **AI Recommendation UI (`Recommended for you` & Job Detail Fit Preview):**
   - **IT Jobs (`/simulations` — `CoreCatalogPage.jsx`) & Candidate Dashboard (`/dashboard` — `CandidateProfilePage.jsx`):**
     - Add a sleek, collapsible/compact **"Recommended for you"** section for signed-in `STUDENT` users consuming `GET /v2/me/recommendations?limit=4`:
       - Shows Top 3–4 personalized IT job cards with match % pill (`STRONG_FIT` emerald / `GOOD_FIT` blue / `EXPLORE` amber), matched skill chips, concise reason line (preferring `aiReason` when present, else deterministic `reasons[0]`), and clickable `"Why this job?"` expandable breakdown showing `matchedSkills`, `missingSkills`, and 5-factor bars (`Skill`, `Role & Level`, `Location`, `Affinity`, `Freshness`).
       - Includes a subtle **"AI Coaching Insights"** refresh button (`refreshAi=true`) that shows honest AI vs Deterministic provenance badge (gracefully keeping deterministic cards if AI is unavailable/consent off).
       - Handles `coldStart: true` gracefully with a clean prompt to add skills or take an optional Career Quiz.
   - **Job Detail (`/simulations/:slug` — `CoreSimulationPage.jsx`):**
     - For signed-in `STUDENT` users, fetch `GET /v2/scenarios/{slug}/fit-preview` and display a compact, scannable **"Your quick fit preview"** card in the right sidebar (above or below Position Highlights) showing match %, matched skills, skills to demonstrate in Job Explore, and zero clutter.

2. **Jobi Candidate Chat Overhaul (`StudentAgentChat.jsx`, `AgentQuickActions.jsx`, `ApplicantMemoryDialog.jsx`):**
   - **Sync Realistic Quick Actions (`agentQuickActions.js`):**
     - **Student Quick Actions** (bilingual EN/VI):
       1. `Recommend IT jobs for me` → `"Based on my profile and skills, which open IT jobs on JobVibe fit me best?"`
       2. `Check my applications` → `"What is the latest status of all my submitted job applications?"`
       3. `Analyze my profile & gaps` → `"Review my current profile and career quiz results, and suggest what skills or Job Explore tasks I should try next."`
       4. `How to apply on JobVibe` → `"Walk me through how to apply with CV + Job Explore and track HR feedback on JobVibe."`
     - **Admin Preview Quick Actions** (bilingual EN/VI, realistic JobVibe prompts instead of legacy CareerSim examples!):
       1. `"Recommend open IT roles for a Backend or AI Intern."`
       2. `"Explain how to apply with CV and Job Explore on JobVibe."`
       3. `"What is the latest status of my job applications?"` *(works smoothly with Sandbox Student Persona toggle!)*
       4. `"Summarize the career quiz options available on JobVibe."`
   - **Unified Jobi Memory Experience (Right Inside Jobi Header!):**
     - Add a clear **Memory / Preferences** icon button (`Brain` / `Sparkles` from `lucide-react`) directly in `StudentAgentChat.jsx`'s header opening the upgraded `ApplicantMemoryDialog.jsx`:
       - Displays a clean read-only **"Synced from your Profile"** summary chip bar (skills, major, location loaded from `/v2/me/candidate-profile`) so candidates understand Jobi already knows their profile, PLUS editable preference fields (`Career goal`, `Preferred role`, `Preferred location`) with a clean On/Off toggle and Forget confirmation.
     - **Proactive Memory Save Chips:** When an assistant message includes `content.memorySuggestions` (`[{ field, value, reason }]`), render a compact inline chip below that message: *"Remember preference: `<value>`"* with a 1-click **Save to Jobi memory** button (calling `PUT /v2/agents/{agent}/memory` with current revision) and Dismiss button!
   - **Text-to-Speech (TTS) Playback in Jobi Chat:**
     - On each assistant message bubble, add a subtle **Listen / Stop (`Volume2` / `Square`)** icon button!
     - Fetch `GET /v2/agent-sessions/{id}/tts/config`:
       - When `mode === 'BROWSER'`, speak cleanly via `window.speechSynthesis` (auto-selecting Vietnamese `vi-VN` or English `en-US` voice matching the text!).
       - When `mode === 'OPENAI'`, call `POST /v2/agent-sessions/{id}/tts` and play the returned `audio/mpeg` blob with proper loading/stop cleanup (falling back to browser speech if unavailable).
       - Hide button cleanly when `mode === 'DISABLED'`.

3. **Admin Studio Agent Builder Overhaul (`AgentModelControls.jsx`, `AgentModelPriority.jsx`, `AdminVoiceCheck.jsx`, `AgentPreview.jsx`, `agentConfiguration.js`):**
   - **Flexible Model & API Key Dialog (`AgentModelControls.jsx` & `AgentModelPriority.jsx`):**
     - Free-text `Model ID` input with helpful `<datalist>` quick suggestions (e.g. `gemini-2.5-flash`, `gemini-2.5-pro`, `gemini-2.0-flash`, `gpt-4o-mini`, `gpt-4.1-mini`, `llama-3.3-70b-versatile`) — NEVER locks admin to a hardcoded dropdown!
     - **Shared vs Dedicated API Key toggle:** When existing managed connections exist for the chosen provider, let admin choose **"Reuse saved provider API key"** (selecting an existing connection → sends `reuseKeyFromModelKey`, no need to re-type the key!) **OR** **"Enter dedicated API key for this model"**.
     - Allow cross-provider fallback models cleanly (remove `lockProvider` restriction on fallback rows, matching updated backend `AgentConfigurationPolicy`!).
     - Keep live **Test model** button right inside the dialog AND on each priority row with clear latency + status feedback.
   - **Unified Voice Configuration — STT & TTS (`AdminVoiceCheck.jsx`):**
     - Clean 2-card/2-section layout inside Voice tab:
       1. **Speech-to-Text (STT — Microphone Input):** Provider (`Groq` / `OpenAI`), free-text `Model ID` with suggestions (`whisper-large-v3-turbo`, `gpt-4o-mini-transcribe`), API key, **Test API key**, **Test voice sample**, **Save & activate**.
       2. **Text-to-Speech (TTS — Read Replies Aloud):** Mode selector (`Browser built-in (Free, EN/VI)` | `OpenAI TTS API` | `Disabled`), when `OPENAI`: free-text `Model ID` (`gpt-4o-mini-tts`, `tts-1`), Voice selector (`alloy`, `coral`, `nova`, `shimmer`, `echo`, `onyx`), optional dedicated API key or checkbox **"Reuse saved OpenAI Voice key"**, sample text box + live **Test TTS playback** button (actually plays audio right there!) + **Save TTS settings**.
   - **Updated `agentConfiguration.js` (`jobiConfiguration` & `agentTools`):**
     - Add `profile.me` and `jobs.recommend` to `agentTools` checkboxes (max 6 tools in `validateConfiguration`) and enable them by default in `jobiConfiguration()` alongside updated natural Jobi starter prompt!
   - **Smoother Admin Preview (`AgentPreview.jsx`):**
     - Add a clean **"Test as Demo Candidate (Sandbox)"** toggle in Preview header (`simulateStudent: true/false`), allowing Admin to seamlessly test `"My applications"`, `"Recommend IT jobs"`, and `"Profile analysis"` right in Preview!
     - Upgrade Preview execution polling / live status (use SSE `streamExecution` when available or fast responsive status updates so Preview feels as smooth as published Student Chat), plus show a clear 1-click **"Save & preview"** hint when `hasEdits` is true.

4. **Full EN/VI Localization (`frontend/src/shared/i18n/*`):**
   - Add Vietnamese translations for all new UI labels, tooltips, badges, and messages; ensure `translate.test.js` passes cleanly!

---

## Definition of Done (DoD)

1. Pre-code `[CRITIQUE]` sent to Coordinator if any backend contract detail needs clarification.
2. Responsive desktop + mobile layout verified cleanly (no horizontal overflow, clean alignment, accessible labels & keyboard focus).
3. Unit/component Vitest tests covering:
   - Recommended IT Jobs panel + `"Why this job?"` breakdown + cold-start + Job Detail fit preview.
   - Jobi Memory drawer inside chat + 1-click `memorySuggestions` save chip + TTS listen/stop button.
   - Admin Model dialog (`reuseKeyFromModelKey` vs dedicated key, free-text model ID, cross-provider fallback), Voice STT + TTS test UI, and Admin Preview `simulateStudent` toggle.
4. Run `cd frontend; $env:VITE_CORE_V2_ENABLED = 'true'; npm run check` — **0 ESLint warnings, 100% Vitest pass, clean Vite production build**.
5. Verify against live running UI when possible; commit cleanly on `dev2_initialization_ready`, write handoff to `.agent/coord/handoffs/TASK-14-dev2.md`, and send `[REVIEW_READY]` to Coordinator (`65251c69-3dfe-424e-b594-41455585e437`).
