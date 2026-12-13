# Diagnostic Criteria and Layer Placement

Load this reference during step 2 of `checkup` to classify findings, decide target layers, and preserve hard boundaries.

## 1. Model-Migration and Instruction Smells

Ask of every passage: *what observable failure would become more likely if this were removed?*

| Smell | What to look for | Fix |
| --- | --- | --- |
| **No-op defaults** | Instructions capable models already follow ("read code before editing", "handle edge cases", "write clean code"). | `delete` the sentence. Keep only repo-specific exceptions or non-obvious traps. |
| **Mandatory rituals & sprawl** | "Read A, B, and C before every change", "always run the entire test suite". | `edit` into conditional pointers with front-loaded triggers ("When changing schema, read `docs/db.md`"). |
| **Over-braking** | "Ask before every action", "stop after the first draft for approval". Causes premature stops. | `edit` to state checkable completion criteria ("done when X passes"); reserve pauses for one-way doors or genuine ambiguity. |
| **Step-by-step recipes** | Prescriptive step lists where several paths reach the same result. | `edit` down to goal, constraints, and completion criteria. Keep exact order only when order itself is the constraint (reproduce before fix, verify before publish). |
| **Vague or bloated skill triggers** | Broad `description` ("for database work"), synonym/multilingual keyword stuffing, or large `SKILL.md` with no `references/`. | `edit` `description` to state crisp `what` + `when` + short `Not for` exclusion; `move` branch-specific details into `references/`. |
| **Conflicts, duplicates & precedence** | Contradictory rules, repeated guidance across files, unclear override order. | Consolidate to one canonical source; state explicitly that current user instructions take precedence over standing skill instructions. |
| **Stale model/runtime config** | Hardcoded old model IDs, retired reasoning/mode/tier flags, obsolete tool workarounds (e.g., manual frame extraction when native multimodal is supported). | `fix` or `delete` after checking current runtime docs/settings. |
| **Emotional / negation-heavy phrasing** | ALL CAPS, "NEVER EVER", "catastrophic consequences", or long lists of "don't do X" without stating what to do. | `edit` to calm, causal wording stating the positive target behavior and the concrete reason ("Keep X because Y"). |
| **Environment caches & sediment** | Restated directory trees, `package.json` script copies, or old incident stories/dates/logs. | `delete` caches the agent can look up in one command; extract the stable rule + cause and drop incident narrative (keep decision IDs or maintainer dates if authoritative). |

## 2. Layer Placement and Prose vs. Guardrails

Put each surviving rule in the lowest-cost layer that triggers reliably:

| Content | Target Layer | Why |
| --- | --- | --- |
| Cross-project hard constraints & personal defaults | Global rules (`~/.claude/CLAUDE.md`, `~/.codex/AGENTS.md`, etc.) | Applies everywhere without repeating per repo. |
| Repo commands, unwritten conventions, silent traps | Project guide (`AGENTS.md` / `CLAUDE.md`) | Always loaded for the repo; keep lean. |
| Reusable multi-step workflow or domain expertise | Skill (`SKILL.md` + `references/`) | Zero body cost until triggered. |
| Deterministic lookup, formatting, or validation | Script (`scripts/`), linter, or typecheck | Same input, same output; never drifts like prose. |
| Zero-exception mechanical invariants | Permissions, hooks (`PreToolUse`), CI gates | Prose instructions ("always read X before Y", "never touch Z") fail unreliably; enforce mechanically. |

### Permission vs. Instruction Nuance

- An allowlist entry (e.g., `git push` in allow) next to an instruction ("push only when asked") is **not** automatically a contradiction: instructions govern *when* to act, permissions govern *whether the host re-prompts*.
- Escalate (`harden`) only when:
  - Broad wildcard allow (`allowedTools: ["*"]`) or permission-skip flags (`--dangerously-skip-permissions`) combine with destructive/external actions.
  - Tracked project settings override API base URLs (`ANTHROPIC_BASE_URL` / `OPENAI_BASE_URL`) or auto-trust project MCP servers without justification.
  - Commands the rules forbid outright (`git reset --hard`, force-push, pipe-to-shell installers) lack permission/hook blocks.

## 3. Engineering Docs and Verifier Coupling

Rules, docs, and checks decay together. Cross-check all three:

- **Unverified critical rules**: If a rule states a mechanical invariant ("never import X from Y", "docs must stay in sync", "schema changes require migration") with no linter, test, or CI check backing it, recommend `harden` with a concrete verifier.
- **Doc ↔ Reality drift**: Compare commands, paths, and scripts named in `AGENTS.md`, `CLAUDE.md`, `README*.md`, and `docs/` against actual files (`package.json`, `pyproject.toml`, `Makefile`, CI workflows). Flag dead paths and nonexistent commands as `fix`.
- **Parallel unlinked guides**: If `AGENTS.md`, `CLAUDE.md`, and `.cursorrules` sit side by side with independent prose, consolidate into one canonical guide (`AGENTS.md`) and make tool-specific files thin imports/pointers (e.g., `@AGENTS.md`) — unless the project targets a tool that ignores `AGENTS.md`.
- **CI guidance blind spots**: Flag `.github/workflows/*.yml` that use `paths-ignore` on `*.md`, `AGENTS.md`, or `.claude/**` when those workflows are expected to validate docs, skills, or guidance budgets.

## 4. Hard-Preservation Floor

Never compress, paraphrase away, or delete:
- **Security & credential boundaries**: SSH/cloud/GPG/`gh` key paths, `credentials*`/`secrets*`, `.env` handling policy (must be explicit either in permission deny or instruction boundary), pipe-to-shell blocks.
- **One-way doors & external effects**: deleting or moving user data, payments/billing, publishing/deploying, privilege escalation, rewriting pushed git history.
- **Business hard constraints & legal/licensing rules**: domain invariants, compliance rules, explicit decision IDs, and user preferences.

When moving any of these across layers, **move the wording intact first**, then verify the destination still loads when the governed files or actions are in scope.
