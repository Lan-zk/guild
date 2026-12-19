---
name: checkup
description: Audit or maintain an agent setup when changing models, pruning instructions, investigating context costs, or checking drift between rules, tools, docs, and verifiers.
---

Help the agent follow the right constraints with less unnecessary work. Preserve security and credential boundaries, gates on irreversible or external actions, explicit user preferences, and business invariants.

## Scope the investigation

Start with the requested files or behavior in the current repository. Follow dependencies that could change the conclusion. For a full audit, consider rules, skills, memory, permissions, hooks, MCP, runtime settings, engineering docs, and automated checks together. Include personal or cross-project settings only when requested.

For a broad survey, run the bundled read-only inventory with Python 3 from the repository root:

```bash
python3 <skill-dir>/scripts/inventory.py .
```

Use `--json` for structured output and `--global` for authorized user-level inspection. Direct inspection is sufficient for focused questions or when Python is unavailable. See [client surfaces](references/surfaces.md) for candidate locations and host-specific checks.

## Judge the effect

Treat inventory results as leads. The JSON field `file_sizes` reports UTF-8 bytes for the inspected scopes. An `unscoped` rule has no detected path filter. Its applicability depends on the host. To assess context cost, establish which host, version, scope, and settings apply. Separate actual runtime measurements from estimates and unknowns. Check discovery, precedence, and truncation before attributing cost or recommending cuts.

Ask which failure a rule prevents and what useful behavior it might block on the current model. Prefer a reliable place for each constraint, including mechanical enforcement where appropriate. Check relevant claims against actual commands, files, and verifiers. See [diagnostic criteria](references/diagnosis.md) for common failure patterns and placement tradeoffs.

## Act within scope

For a review, report the most consequential findings with evidence, impact, recommended changes, and material coverage gaps. Keep reviews read-only. If the user wants to approve a plan first, wait for that approval.

For authorized maintenance, make the requested changes directly. Resolve consequential ambiguities before acting and respect separate authorization requirements for deletion, external actions, and privilege changes. When moving a constraint, establish that its destination applies in the right circumstances before removing the original.

Verify the affected behavior, links, and repository checks as applicable. State what changed, what was verified, and what remains uncertain. An uninspected surface has unknown status.
