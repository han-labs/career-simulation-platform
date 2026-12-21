# JobVibe Agent Sessions Registry (Direct `send_message` Coordination)

> **Protocol:** All agents communicate directly via `send_message` using the Conversation IDs below and persist source-of-truth specs/handoffs/reviews via Git commits under `.agent/coord/`. Do **not** ask the Product Owner to copy-paste between chats.

| Role | Model | Conversation ID | Branch | Worktree |
|---|---|---|---|---|
| **Coordinator** | Gemini 4 Neon (High) | `65251c69-3dfe-424e-b594-41455585e437` | `feature/wave8-pack-b-kanban-talent-discovery` | `C:/Users/huynh/.gemini/antigravity/worktrees/career-simulation-platform/jobvibe_refactor_plan` |
| **DEV1** | Hydrogen XHigh | `b4db6a6c-7e11-4023-9db3-a55516af2c07` | `jobvibe_dev1_initialization` | `C:/Users/huynh/.gemini/antigravity/worktrees/career-simulation-platform/jobvibe_dev1_initialization` |
| **DEV2** | Hydrogen XHigh | `5bea377b-3036-4fb5-94e9-0e99b48c5218` | `dev2_initialization_ready` | `C:/Users/huynh/.gemini/antigravity/worktrees/career-simulation-platform/dev2_initialization_ready` |

---

## Direct Messaging & Git Sync Protocol

1. **Git is the shared disk between worktrees:** Every task brief, session update, implementation, handoff report, and cross-review report MUST be committed on your branch before pinging the recipient via `send_message`.
2. **Pull latest coordination updates:** Before starting a task or review, run `git merge jobvibe_refactor_plan` in your own worktree.
3. **Standard `send_message` event tags** (always send to Coordinator `65251c69-3dfe-424e-b594-41455585e437`):
   - `[ACK]` — Confirm received task + branch ready.
   - `[CRITIQUE]` — Pre-code challenge / flaw / risk found in spec before coding.
   - `[BLOCKED]` — Concrete blocker + options tried + needed decision.
   - `[REVIEW_READY]` — Task implemented, self-tested (including real browser/API test), committed (`<SHA>`), handoff written to `.agent/coord/handoffs/<TASK-ID>-<dev>.md`.
   - `[REVIEW_DONE]` — Independent cross-review completed (`PASS` or `CHANGES_REQUESTED`), committed (`<SHA>`), review written to `.agent/coord/reviews/<TASK-ID>-review.md`.
4. **Never edit another agent's worktree directly** — only merge committed branches via Git.
