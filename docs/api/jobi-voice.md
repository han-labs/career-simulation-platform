# Jobi voice input

Jobi turns a short clip into an editable chat draft. Recording starts after the applicant confirms a per-clip notice naming the active speech provider. The browser requests microphone permission at that point. The applicant stops or cancels recording, then chooses whether to send the resulting text as a chat message.

## Enable and check

In **Admin Studio → AI Agents → Voice**, select Groq or OpenAI, type a speech
model ID and enter an API key. **Test API key** fetches metadata for that model.
**Test voice** transcribes a synthetic sample and displays the text. Both actions
can use unsaved values. **Save and activate** stores the provider's encrypted
key and makes that provider active across applicant chat. Each provider retains
its saved credentials. Existing stored keys may be reused when the key field
is blank. The V44 migration retains the V43 Groq configuration.

Changes take effect without restarting or publishing an Agent version. The
Groq environment connection uses `JOBI_VOICE_ENABLED=true` and
`GROQ_STT_API_KEY` when there is no saved active provider. Run on HTTPS or
localhost so the browser can grant microphone permission.

## Contract and limits

- `GET /api/v2/agent-sessions/{id}/voice` returns `{available, provider}`. The caller must own an authorized Student Agent session.
- `POST /api/v2/agent-sessions/{id}/voice` requires that same scoped session, CSRF and a multipart `audio` part with `confirmed=true` and the confirmed `provider`. Requests from older clients without a provider are treated as Groq consent. A provider change returns HTTP 409 before dispatch. The browser negotiates WebM/Opus, MP4 or Ogg. The backend checks type, container signature and a 4 MiB file limit, then returns `{text}`.
- `GET /api/v2/admin/jobi-voice` checks configuration. `POST` on that Admin-only path transcribes the built-in WAV and returns `{text}`. It accepts no audio from users.
- `GET /api/v2/admin/jobi-voice/connection?provider=groq` returns `{available, stored, model, provider, activeProvider}`. Omit the query to load the active provider. Admins can `PUT` `{provider, model, apiKey}` to save and activate the connection. A missing provider in a legacy save defaults to Groq. Speech credentials are excluded from the chat model priority list.
- Admin-only `POST` to `/api/v2/admin/jobi-voice/connection/test-key` or `/test-voice` under the same connection path takes `{provider, model, apiKey}`, does not persist input, and returns `{connected}` or `{text}`. Server-side provider endpoints are fixed.
- The composer stops after 45 seconds. Closing or hiding the chat, entering an attempt, switching accounts or cancelling discards pending audio, stops tracks and ignores late results. The server enforces byte, time, concurrency and gateway rate bounds. The 45-second timer is a browser recording limit.
- JobVibe does not save audio in the application database or file library. Upload data and provider requests are temporary. Voice API responses use `no-store`. Returned text enters the existing account-scoped draft when there is room. A provider error leaves typing and the existing draft usable.

Provider references [Groq Speech to Text](https://console.groq.com/docs/speech-to-text) and [OpenAI Speech to text](https://platform.openai.com/docs/api-reference/audio/createTranscription).
