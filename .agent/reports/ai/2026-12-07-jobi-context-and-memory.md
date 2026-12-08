# Jobi context and memory verification

## Delivery

- Dev1 implemented applicant-controlled preferences, source-linked conversation checkpoints, bounded context packing, continuation across published configurations, and cache-token reporting.
- Dev3 implemented Groq transcription and the recording and Admin test controls. Dev1 reviewed the combined changes and independently reran the voice browser fixture. See the [voice report](2026-12-07-jobi-voice.md).
- The context checkpoint is extractive. It saves few bounded snippets and the last verified public job reference without another model call. Cross-chat preference selection uses explicit stored fields and lexical matching. The existing same-provider failover still transfers authorized observations.

## Evidence

| Area | Checked result |
|---|---|
| Backend integration | 35 targeted tests, 34 passed and 1 existing skip. Includes a 30-turn conversation, reference invalidation, same-Agent continuation, stale preference revision, owner isolation, input packing and V42 upgrade with the prior sealed configuration unchanged. |
| Model regression | 26 native-adapter tests and 24 controlled Agent evaluation cases passed in the preceding iteration. |
| Frontend | 519 tests, lint and production build with both feature flags enabled. |
| Memory browser | Chromium and WebKit tested widths from 320 to 1440 CSS px, saving, reopening, forgetting, and explicit continuation through the current published version. These browser runs used deterministic HTTP fixtures. |
| Local gateway | The standard Start script rebuilt localhost:8080 on the existing volumes after a verified database backup. API health is UP and Flyway reports V42. Chromium and WebKit exercised real authenticated memory saves, reopen and forget, and verified no-store and Cache Storage. Chromium also verified the real continuation request and the same-origin microphone header. |
| Voice browser | Dev1 reproduced the Chromium and WebKit fixtures, including permission denial, manual send, hidden attempt UI, and Admin sample. Chromium produced WebM with the native encoder and synthetic audio. WebKit used synthetic MP4 fixture data. |
| Voice backend | Dev3 reported 12 passing backend tests with mocked outbound Groq, plus gateway limits and microphone policy checks. |

Groq access depends on the configured server key. The checks do not claim live Groq or physical iOS recording. Provider cache effectiveness has not been benchmarked. Concurrent test timeouts were diagnosed by layer and rerun against isolated PostgreSQL, with no changes to user data.
