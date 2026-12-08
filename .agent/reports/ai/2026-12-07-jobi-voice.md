# AI assistance log — Jobi voice

Date 2026-12-07
Human owner/reviewer pending Team Lead
Scope UC-06 Consult career agent and UC-08 Admin connection check, on `feature/admin-studio-polish` at base `bd6f0b1`

## Source material

The [approved context and voice plan](../../plans/UC-06-08-jobi-context-and-voice.md), team assignments, development rules, JobVibe lessons and existing Student Agent session controller establish the boundary. Groq documents multilingual transcription at its dedicated audio endpoint.

## Implementation assisted by Codex

The Student composer's mic control requests approval for each clip before asking for microphone access. Stopping transfers the clip through the existing same-origin HTTP client. The typed draft is preserved and the transcript is appended without submitting a message. A closed or hidden popup, an account change and the existing simulation attempt boundary stop the recorder and discard late results.

`JobiVoiceController` uses existing identity and CSRF protection. `JobiVoiceServiceImpl` reuses the public Student Agent session facade, checks the clip, and admits bounded dispatches. `GroqVoiceTranscriber` owns the fixed provider origin, model, timeouts and sanitized errors. The Admin sample uses synthesized speech and requires Admin authority. The backend stores no uploaded audio or transcript. Provisioning remains server-side. No migration or change to core Agent execution was required. See the [contract](../../../docs/api/jobi-voice.md).

## Verification

| Check | Result |
|---|---|
| `backend: ./mvnw.cmd -Dtest=JobiVoice*Test,GroqVoiceTranscriberTest test` | 12 passed. MockMvc security filters and no-store, mocked session authority and Groq transport. |
| `frontend: npm run check` | Initial parallel run had three test timeouts. With `VITEST_MAX_WORKERS=2`, lint, 519 tests and production build passed. |
| Focused frontend suites after composer layout adjustment | 103 passed in Student Agent, AppShell, Agent Builder and static translations. Production build with both Agent/Core flags also passed. |
| Playwright from Vite and the production bundle served by the isolated gateway | Chromium and WebKit passed the Student draft, no auto-send, denied permission, close/hide, pending cancel, 45-second stop, server error, disabled mode, simulation attempt and Admin sample. Chromium also recorded a native WebM from a synthetic Web Audio stream. |
| Isolated Windows Nginx gateway and frontend | Actual HTTP response included the two policies with `microphone=(self)`. Requests above 5 MiB were rejected with 413. A burst was limited with 503 while the typed route still received 200 from the test upstream. Successful voice GET preserved `no-store`. |
| `git diff --check` | Passed. |

Browser handoff artifacts are in the local temporary folder `jobi-voice-fixture-20261207` as `voice-smoke.mjs`, `voice-chromium-draft.png`, `voice-webkit-draft.png` and the Admin screenshots. The fixture uses a loopback development server on 5197 or an isolated built gateway on 5198. Source control contains no fixture credentials or raw recordings from people.

## Changed files

- Student composer `StudentAgentChat.jsx`, `StudentVoiceInput.jsx`, `jobiVoiceApi.js`, `jobiVoice.css`, `jobiVoiceMessages.js` and the shared dictionary import.
- Admin `AgentConfigurationForm.jsx` and `AdminVoiceCheck.jsx`.
- Backend `JobiVoiceController.java`, `JobiVoiceService.java`, `JobiVoiceServiceImpl.java`, `VoiceTranscriber.java`, `GroqVoiceTranscriber.java` and the built-in synthetic WAV.
- `JobiVoiceControllerTest.java`, `JobiVoiceServiceTest.java` and `GroqVoiceTranscriberTest.java`.
- `deployment/nginx/default.conf`, `frontend/nginx.conf`, `docker-compose.yml`, `.env.example` and `docs/api/jobi-voice.md`.

## Remaining limitations

The 45-second limit applies to the browser recorder. The server enforces file size, dispatch time and concurrency and the gateway enforces request rate. Live Groq verification needs a configured voice key. Native recording in Windows WebKit and on physical devices remains unverified. The existing 8080 stack and database were outside this verification. Team Lead integration and human review remain pending.
