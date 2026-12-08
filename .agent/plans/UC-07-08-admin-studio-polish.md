# UC-07 / UC-08 Admin Studio refinement

Approved in the 2026-12-07 request. Person 3 owns the Admin scope. The project lead reviews credential storage and provider handling.

## Scope and acceptance

- [UC-07 / US-08](../../docs/requirements/use-cases/UC-07-manage-knowledge-base.md) keeps revision-checked document authoring and provenance. Use compact cards, an inspector summary, and adjacent Documents, Test KB, and Batch test tabs. Confirm KB archive through the existing DELETE API, with recovery through the archived list.
- [UC-08 / US-09](../../docs/requirements/use-cases/UC-08-create-ai-agent.md) keeps immutable Save → exact Preview → Publish, followed by explicit role activation. Simplify the layout and publication status. Hide the enterprise shortcut for signed-in administrators.
- An Administrator can enter an OpenAI or Gemini model and API key, explicitly probe the exact model with a synthetic generation, and save the model for use in Agent configuration. Established server-configured models stay available under their existing policy. Model tests neither invoke tools nor provide publication evidence.
- Jobi configuration, production data, broad provider support, and live-provider evaluation are outside this change. Provide a proposal after Studio verification.

## Design and failure paths

- Admin Studio → Agent model DTO endpoints → registry service → credential store and existing provider adapter. The store uses V40 encrypted records and a separate backend master key. Keys arrive write-only, never in model options, drafts, traces, or error payloads.
- A managed model retains its provider namespace for the existing fallback policy. Its key is sent only to the built-in HTTPS endpoint for its provider. The probe is opt-in, bounded, returns safe status/latency, and uses no candidate, Agent, or KB data. Missing storage configuration disables saving and preserves existing environment-backed models.
- KB archive retains provenance and removes the base from retrieval. Existing revision conflicts and publication requirements stay enforced.

## Verification

- Check admin and wrong-role API paths, encrypted persistence, tamper rejection, safe provider outcomes, exact model choice, and unchanged Preview requirements.
- Check list/detail navigation, tab switching, keyboard controls, form status, mobile layout, and the integrated local gateway.
- Run Maven verify, frontend check with Core and Agent Platform enabled, and Compose config validation. Document observed evidence and any human/live review pending.
