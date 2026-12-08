# UC-08 direct model and voice connections

Admin can enter model IDs and private API keys for independent ordered connections,
including repeated model IDs. The existing runtime's same-provider fallback policy
and immutable configuration versions remain the execution contract. Add and Edit
use typed model IDs, never display saved secrets, and support a targeted connection
test. The separate Groq speech configuration stores its credential using the
existing encrypted store and becomes effective for applicant voice without a
restart or a new chat model version. Keep environment-based voice as a fallback.

Reuse the Admin Studio colour tokens, compact version controls, and responsive
sidebar. Verify duplicate connections, independent tests, speech settings and
visibility, a standalone admin layout at small widths, and the real 8080 gateway.

## Verification

The local build used base commit `bd6f0b1ba0af85def9b97a83c82d9a3cd6b8a430` plus working-tree changes.
Frontend lint, 152 focused frontend tests, 64 targeted backend tests, and production image builds passed.
The existing Compose database migrated to V43. Chromium and WebKit passed the account form and Admin checks on port 8080 at widths from 320 to 1600 CSS pixels. The browser checks used fixture responses for model registration, connection tests, and applicant voice availability. The backend tests covered encrypted storage and role checks. A live Groq call requires an authorized key.

## Layout and restored-draft follow-up

UC-08 steps 1–3 and exception 3.1 cover the Administrator workspace and model validation. Person 3 owns review. Restore the order of distinct connections in legacy browser drafts, preserve explicitly selected individual credentials, and display the provider's safe status on the affected test row. Use the landing navy for a fixed-size desktop sidebar, a tablet icon rail and an accessible mobile drawer. Group the identity, version and Save controls in the Agent toolbar. This revision needs no data migration, new provider behavior or permission change.

The follow-up reproduced the duplicate-connection Save warning in a synthetic old
draft and the sidebar disappearing at 960 px on the prior 8080 build. Chromium
and WebKit verified recovery, the Save payload, row-specific 5xx feedback,
version-dialog focus, and continuous resizing from 320 to 1600 CSS pixels on
the updated gateway. Chromium browser zoom passed from 100% through 250% and
back. A single live check of the saved Gemini connection returned
`PROVIDER_HTTP_UNAVAILABLE`. The repeated UI checks used that status as a
fixture and intercepted the synthetic draft save before it reached the database.
The full frontend suite also exposed two existing OAuth fixtures that load
`/account` without the OAuth completion marker used by the current AccountPage.

## UC-08 multi-provider voice and Admin breadcrumbs

The Administrator selects Groq or OpenAI, types a transcription model, checks
credential access without audio, then checks transcription with the synthetic
sample. Save activates one provider and keeps separately encrypted credentials
for both choices. The V44 migration preserves the V43 Groq ciphertext and its
associated data. Applicant consent names the active provider and the backend
rejects a clip if the provider changed after consent. Typed chat remains
available. The Admin breadcrumb belongs to the main content column above the page
title. Person 3 owns UC-08 review. Verify persistence, both provider contracts,
consent, role/CSRF, and responsive browser interaction.

V44 verification used base commit `bd6f0b1ba0af85def9b97a83c82d9a3cd6b8a430`
plus working-tree changes. Frontend lint and 280 targeted tests passed.
The 51-case PostgreSQL integration suite passed. The first combined backend run
still expected the old migration count. After adding an explicit V43 snapshot
with a synthetic legacy credential, all 16 migration, controller, service and
wire cases passed. V44 also applied to the existing 8080 database after a backup.
Chromium and WebKit checked the Admin flow and breadcrumb placement at
320–1440 px. Chromium additionally recorded with a fake microphone, verified
provider consent in the upload, and requested consent again after a simulated
provider switch. External provider requests used fixtures.
