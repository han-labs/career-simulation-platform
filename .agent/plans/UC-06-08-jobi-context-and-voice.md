# Jobi context, memory and voice

Status: Approved for implementation, 2026-12-07

## Scope and owners

- Extend UC-06 / report US-07 with bounded conversation context, explicit applicant memory, and voice input. UC-08 owns configuration of the independent transcription capability.
- Dev1 owns context storage, retention, selection and budget, model telemetry, memory settings and integration. Dev3 owns the isolated Groq voice adapter, endpoint, composer and microphone policy. Both run browser checks. Preserve published configuration contracts.
- No provider-owned conversation state. Keep the Spring Boot and PostgreSQL architecture, read-only tools and current confirmation rules. Existing published agent versions remain immutable.

## Acceptance

1. A long chat keeps a small recent window and a compact, source-linked checkpoint. The budget drops older narrative before it drops the current prompt. Published JD anchors are looked up again when factual information is required. Deleted or revoked sources cannot re-enter context.
2. Private memory is off until the applicant saves preferences and may be disabled or erased by that owner. Reads are scoped by applicant and Agent. Only relevant saved preferences enter a run. Public profile pages, PWA caches, other users and other Agents receive no memory.
3. An eligible model fallback retains authorized same-run observations. Context size failures carry their own reason. Diagnostics identify actual models and distinguish estimated context size, request bytes and measured provider/cache tokens.
4. Applicant chooses when to record, review the draft and send. Audio is ephemeral, authenticated and skipped inside attempts. Groq credentials stay server-side. Recorder permission, timeout and transcription failure leave text entry usable.
5. Dev1 and Dev3 run their own browser checks and share reproducible evidence. Integrated testing uses an isolated stack and test data before any 8080 rebuild. Label mocked, live and physical-device coverage separately.

## Components

- Reuse the Agent session summary and source tracking for bounded, incremental extractive compaction. Explicit memory uses a separate owner/Agent row, with optimistic revision and no transcript search across chats. Start with lexical selection, before introducing an embedding index or a remote summarization call.
- Reuse the existing model failover and hosting adapter. Cache hit metadata is separate from memory. Stable prompt ordering comes before paid explicit caches.
- Expose GET/PUT on `/api/v2/agents/{agent}/memory`, with a revision, enable flag and short applicant-entered preferences. Saving blank, disabled settings erases preferences. Integrate in the private profile with keyboard-accessible controls.
- Voice owns its authenticated multipart transcription contract, resource bounds, same-origin mic policy and separate settings.

## Verification

- Backend integration and policy tests for fresh/upgrade migration, multiple accounts, context compaction, limit and model switch. Existing UC-06 typed safety and result sharing tests must remain green.
- Local Chromium and WebKit at narrow and wide widths. E2E checks through a built gateway, including role, direct API denial, no-cache and the relevant handset form factors in browser emulation.
- Follow the consolidated lessons on checkout, volumes, migration inventory, rate limits and testing observable outcomes.
