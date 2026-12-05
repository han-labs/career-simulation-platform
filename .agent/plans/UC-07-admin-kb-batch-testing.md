# UC-07 / US-08 — Admin KB batch testing

Status: implemented in `feature/admin-kb-batch-testing`. Owner per current team assignments: Person 3. Base: `origin/main@75771b8`.

## Scope

Extend the current Test KB tab for the selected authorized Knowledge Base. Keep the existing single-question workflow. Add Batch Test for a pasted list with one question per non-empty line. Each row can optionally pick an expected published source and keep the version reference for comparison. Use the existing Top K setting and offer Retrieve passages as the default. Answer with sources is an explicit mode and uses the existing model selection.

## Workflow and results

1. Admin reviews the cases, mode and selected KB, then starts one batch. Record the submitted values for all rows. Process up to 20 cases in order with one active execution at a time.
2. Reuse the existing `POST /admin/knowledge-bases/{kb}/tests` and execution reads. Supply a stable request ID for each case. Hold the latest batch metadata in the browser tab, scoped to the Admin and KB. Reload and refocus read accepted execution IDs. Stop prevents further submissions while an accepted execution can finish. Switching KBs or accounts stops scheduling. Rate limits stop the submission queue. Saved reads can retry once after the requested wait.
3. Show a scrollable results grid with sticky headers, progress counts and a status filter. Each row shows the submitted question, execution state, source count, top matching source and rank, latency when reported, and a short diagnostic. The case detail dialog shows retrieved passages and the answer or provider error when relevant.
4. Separate execution state from retrieval quality. Mark **Expected source found** or **Expected source missing** only when an expected source was selected. Use **Needs review** for questions without an expected source, **No evidence** for a retrieval with no authorized passages, **Execution error** for a failed request or run, and **Assessment unavailable** when execution or source access cannot be confirmed. Show retained passages separately if answer generation fails. An expected source match alone does not establish answer correctness.

## Code path and safety

- [KnowledgeBaseTestPanel](../../frontend/src/features/admin/knowledge/KnowledgeBaseTestPanel.jsx) is the current entry point. Reuse its modes and source inspection with [ExecutionResult](../../frontend/src/features/admin/agentPlatform/ExecutionResult.jsx).
- [Current contract](../../docs/api/agent-platform-p3-p4.md) uses independent KB_TEST executions with scoped authorization, published evidence and no Student session. Keep the existing API, publication behavior and provider handling. The proposed first slice needs no new tables or background service.
- Capture the Admin and KB at start. Cancel local continuation when either scope changes. Validate count and question lengths before starting. Reuse recorded evidence references for inspection and recheck source access through the existing API. Show configured, measured or unknown metrics as such.
- Retrieval-only may still request query embeddings. Starting Batch is the sole action that schedules requests. Avoid automatic generation and silent paid retries.

## Acceptance

- Single-question testing behaves as before. Running several cases uses exactly one scoped execution per accepted case. The grid keeps earlier successes when another row fails, and scrolling and keyboard navigation work at narrow widths.
- Tests distinguish correct source, missing source, no evidence, no expectation, answer failure with evidence, duplicate click, stop, and account or KB switch. Reload and refocus never create new executions. Verify with deterministic fixtures and local Admin browser interaction. Live model quality remains a separate review.

## Verification evidence

- `npm run check` passed with 493 tests, including nine batch-specific cases. `AgentPlatformIntegrationTest` passed all 49 cases. Docker Compose configuration validation passed.
- An isolated local PostgreSQL database used two synthetic published sources. Chromium at 1440 px and WebKit at 390 px exercised retrieval, filtering, source inspection, reload, single-test behavior, and KB isolation. Chromium at 430 px verified stop behavior, the full 20-case batch, keyboard scrolling, sticky headers, and Vietnamese labels. Guest and Student accounts were denied Admin access.
- Browser verification used lexical retrieval with the model and embedding providers disabled. Answer-generation failure was exercised with a deterministic fixture.
